import { createHash } from "node:crypto";

import type { Prisma } from "../../../generated/prisma/client.js";
import { logger } from "../../../lib/logger.js";
import { prisma } from "../../../lib/prisma.js";
import { emitToMatch } from "../../../realtime/emitters.js";
import { AIError } from "../ai.errors.js";
import {
    inningsSummaryOutputSchema,
    type InningsSummaryOutput,
} from "../ai.schema.js";
import { generateAIStructured } from "../ai.service.js";
import {
    buildInningsSummaryMessages,
    INNINGS_SUMMARY_PROMPT_VERSION,
} from "../prompts/innings-summary.prompt.js";
import {
    findInningsSummary,
    upsertInningsSummaryRecord,
} from "../repositories/ai.repository.js";
import { requireMatchCore } from "../tools/match-data.tool.js";
import { getInningsScorecardData } from "../tools/scorecard.tool.js";
import { roundTo } from "../../statistics/calculations/statistics.helpers.js";

interface SummaryFacts {
    inningsId: string;
    inningsNumber: number;
    status: string;
    live: boolean;
    format: string;
    battingTeam: string;
    bowlingTeam: string;
    score: string;
    totalRuns: number;
    wickets: number;
    overs: string;
    runRate: number | null;
    target: number | null;
    isDeclared: boolean;
    boundaries: { fours: number; sixes: number };
    extras: number;
    topBatters: Array<{
        playerId: string;
        name: string | null;
        runs: number;
        ballsFaced: number;
        fours: number;
        sixes: number;
        strikeRate: number | null;
        isNotOut: boolean;
    }>;
    topBowlers: Array<{
        playerId: string;
        name: string | null;
        overs: string;
        maidens: number;
        runsConceded: number;
        wickets: number;
        economy: number | null;
    }>;
    partnerships: Array<{
        partnershipNumber: number;
        batters: Array<string | null>;
        runs: number;
        balls: number;
        startScore: number;
        endScore: number;
        startOver: string | null;
        endOver: string | null;
        unbroken: boolean;
    }>;
    fallOfWickets: Array<{
        wicketNumber: number;
        score: string;
        batsman: string | null;
        over: string;
        wicketType: string | null;
        bowler: string | null;
    }>;
    phases: Array<{
        label: string;
        overs: string;
        runs: number;
        wickets: number;
        runRate: number | null;
    }>;
    runContext: {
        currentRunRate: number | null;
        requiredRunRate: number | null;
        remainingRuns: number | null;
        remainingLegalBalls: number | null;
        target: number | null;
    };
    powerplay: {
        overs: number;
        runs: number;
        wickets: number;
        runRate: number | null;
    } | null;
    recentOvers: Array<{
        overNumber: number;
        runs: number;
        wickets: number;
        cumulativeScore: string;
        runRate: number | null;
    }>;
}

interface StoredSummaryContent {
    type: "INNINGS_SUMMARY";
    inningsId: string;
    matchId: string;
    inningsNumber: number;
    status: string;
    live: boolean;
    format: string;
    ai: InningsSummaryOutput;
    verifiedFacts: SummaryFacts;
    provider: string;
    model: string;
    promptVersion: string;
    generatedAt: string;
    sourceVersion: string;
}

interface SummaryResult {
    generated: boolean;
    stored: StoredSummaryContent;
    recordId: string;
}

const inflightSummaries = new Map<string, Promise<SummaryResult>>();

function toInputJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function normalizeAIError(error: unknown): AIError {
    if (error instanceof AIError) return error;
    return new AIError(
        "Unable to generate innings summary",
        502,
        "AI_PROVIDER_ERROR",
    );
}

function calculateSourceVersion(input: {
    inningsId: string;
    matchId: string;
    status: string;
    totalRuns: number;
    wickets: number;
    legalBalls: number;
    target: number | null;
    isDeclared: boolean;
    updatedAt: Date;
    ballCount: number;
}) {
    return createHash("sha256")
        .update(JSON.stringify(input))
        .digest("hex");
}

function buildPhases(
    overByOver: Array<{
        over: number;
        runs: number;
        wickets: number;
        legalBalls: number;
        runRate: number | null;
    }>,
    format: string,
) {
    if (overByOver.length === 0) return [];

    const normalizedFormat = format.toUpperCase();
    const ranges: Array<{ label: string; start: number; end: number }> = [];

    if (normalizedFormat === "T20") {
        ranges.push(
            { label: "Powerplay (overs 1-6)", start: 0, end: 5 },
            { label: "Middle overs (overs 7-15)", start: 6, end: 14 },
            { label: "Death overs (overs 16-20)", start: 15, end: 19 },
        );
    } else if (normalizedFormat === "ODI") {
        ranges.push(
            { label: "Powerplay (overs 1-10)", start: 0, end: 9 },
            { label: "Middle overs (overs 11-40)", start: 10, end: 39 },
            { label: "Death overs (overs 41-50)", start: 40, end: 49 },
        );
    } else {
        const maxOver = Math.max(...overByOver.map((over) => over.over));
        for (let start = 0; start <= maxOver; start += 10) {
            const end = Math.min(maxOver, start + 9);
            ranges.push({
                label: `Overs ${start + 1}-${end + 1}`,
                start,
                end,
            });
        }
    }

    return ranges
        .map((range) => {
            const overs = overByOver.filter(
                (over) => over.over >= range.start && over.over <= range.end,
            );
            if (overs.length === 0) return null;
            const runs = overs.reduce((total, over) => total + over.runs, 0);
            const wickets = overs.reduce(
                (total, over) => total + over.wickets,
                0,
            );
            const legalBalls = overs.reduce(
                (total, over) => total + over.legalBalls,
                0,
            );
            const firstOver = Math.min(...overs.map((over) => over.over));
            const lastOver = Math.max(...overs.map((over) => over.over));
            return {
                label: range.label,
                overs:
                    firstOver === lastOver
                        ? `${firstOver + 1}`
                        : `${firstOver + 1}-${lastOver + 1}`,
                runs,
                wickets,
                runRate:
                    legalBalls > 0
                        ? roundTo((runs * 6) / legalBalls)
                        : null,
            };
        })
        .filter((phase): phase is NonNullable<typeof phase> => phase !== null);
}

async function buildSummaryFactsAndContext(
    matchId: string,
    inningsId: string,
) {
    const match = await requireMatchCore(matchId);
    const inningsRecord = match.innings.find(
        (innings) => innings.id === inningsId,
    );

    if (!inningsRecord) {
        throw new AIError(
            "Innings not found for this match",
            404,
            "INNINGS_NOT_FOUND",
        );
    }

    const analytics = await getInningsScorecardData(matchId, inningsId);
    const ballCount = await prisma.ball.count({
        where: { matchId, inningsId },
    });

    const sourceVersion = calculateSourceVersion({
        inningsId: inningsRecord.id,
        matchId: inningsRecord.matchId,
        status: inningsRecord.status,
        totalRuns: inningsRecord.totalRuns,
        wickets: inningsRecord.wickets,
        legalBalls: inningsRecord.legalBalls,
        target: inningsRecord.target,
        isDeclared: inningsRecord.isDeclared,
        updatedAt: inningsRecord.updatedAt,
        ballCount,
    });

    const sortedBatting = [...analytics.batting].sort(
        (a, b) => b.runs - a.runs || a.playerId.localeCompare(b.playerId),
    );
    const sortedBowling = [...analytics.bowling].sort(
        (a, b) =>
            b.wickets - a.wickets ||
            a.runsConceded - b.runsConceded ||
            a.playerId.localeCompare(b.playerId),
    );

    const totalFours = analytics.batting.reduce(
        (total, row) => total + row.fours,
        0,
    );
    const totalSixes = analytics.batting.reduce(
        (total, row) => total + row.sixes,
        0,
    );
    const extras = analytics.overByOver.reduce(
        (total, over) => total + over.extras,
        0,
    );

    const facts: SummaryFacts = {
        inningsId:inningsRecord.id,
        inningsNumber: inningsRecord.inningsNumber,
        status: inningsRecord.status,
        live: inningsRecord.status === "IN_PROGRESS",
        format: match.format,
        battingTeam: inningsRecord.battingTeam.name,
        bowlingTeam: inningsRecord.bowlingTeam.name,
        score: `${inningsRecord.totalRuns}/${inningsRecord.wickets}`,
        totalRuns: inningsRecord.totalRuns,
        wickets: inningsRecord.wickets,
        overs: `${Math.floor(inningsRecord.legalBalls / 6)}.${inningsRecord.legalBalls % 6}`,
        runRate:
            inningsRecord.legalBalls > 0
                ? roundTo(
                      (inningsRecord.totalRuns * 6) /
                          inningsRecord.legalBalls,
                  )
                : null,
        target: inningsRecord.target,
        isDeclared: inningsRecord.isDeclared,
        boundaries: { fours: totalFours, sixes: totalSixes },
        extras,
        topBatters: sortedBatting.slice(0, 6).map((row) => ({
            playerId: row.playerId,
            name: row.player?.name ?? null,
            runs: row.runs,
            ballsFaced: row.ballsFaced,
            fours: row.fours,
            sixes: row.sixes,
            strikeRate: row.strikeRate,
            isNotOut: row.isNotOut,
        })),
        topBowlers: sortedBowling.slice(0, 5).map((row) => ({
            playerId: row.playerId,
            name: row.player?.name ?? null,
            overs: row.overs,
            maidens: row.maidens,
            runsConceded: row.runsConceded,
            wickets: row.wickets,
            economy: row.economy,
        })),
        partnerships: [...analytics.partnerships]
            .sort((a, b) => b.runs - a.runs)
            .slice(0, 6)
            .map((partnership) => ({
                partnershipNumber: partnership.partnershipNumber,
                batters: partnership.batters.map((batter) =>
                    batter ? batter.name : null,
                ),
                runs: partnership.runs,
                balls: partnership.balls,
                startScore: partnership.startScore,
                endScore: partnership.endScore,
                startOver: partnership.startOver,
                endOver: partnership.endOver,
                unbroken: partnership.isUnbroken,
            })),
        fallOfWickets: analytics.fallOfWickets.map((wicket) => ({
            wicketNumber: wicket.wicketNumber,
            score: wicket.scoreDisplay,
            batsman: wicket.player?.name ?? null,
            over: wicket.overDisplay,
            wicketType: wicket.wicketType,
            bowler: wicket.bowler?.name ?? null,
        })),
        phases: buildPhases(analytics.overByOver, match.format),
        runContext: analytics.runSummary,
        powerplay: analytics.powerplay
            ? {
                  overs: analytics.powerplay.overs,
                  runs: analytics.powerplay.runs,
                  wickets: analytics.powerplay.wickets,
                  runRate: analytics.powerplay.runRate,
              }
            : null,
        recentOvers: analytics.overByOver.slice(-8).map((over) => ({
            overNumber: over.overNumber,
            runs: over.runs,
            wickets: over.wickets,
            cumulativeScore: over.cumulativeScore,
            runRate: over.runRate,
        })),
    };

    const context = {
        generatedAt: new Date().toISOString(),
        match: {
            id: match.id,
            title: match.title,
            format: match.format,
            status: match.status,
            resultType: match.resultType,
            resultSummary: match.resultSummary,
        },
        facts,
        sources: ["match", "innings", "phase4.7_innings_analytics", "ball_records"],
    };

    return {
        facts,
        context,
        sourceVersion,
        inningsRecord,
        match,
    };
}

function toSummaryResponse(
    stored: StoredSummaryContent,
    recordId: string,
    generated: boolean,
) {
    return {
        generated,
        cached: !generated,
        summary: stored.ai,
        aiInterpretation: stored.ai,
        verifiedFacts: stored.verifiedFacts,
        innings: {
            id: stored.inningsId,
            matchId: stored.matchId,
            inningsNumber: stored.inningsNumber,
            status: stored.status,
            live: stored.live,
            format: stored.format,
        },
        metadata: {
            recordId,
            provider: stored.provider,
            model: stored.model,
            promptVersion: stored.promptVersion,
            generatedAt: stored.generatedAt,
            sourceVersion: stored.sourceVersion,
        },
    };
}

function readStoredContent(value: Prisma.JsonValue): StoredSummaryContent {
    return value as unknown as StoredSummaryContent;
}

async function generateSummary(input: {
    matchId: string;
    inningsId: string;
    force: boolean;
    requestedBy: string | null;
}): Promise<SummaryResult> {
    const existingValues = await buildSummaryFactsAndContext(
        input.matchId,
        input.inningsId,
    );

    if (!input.force) {
        const existing = await findInningsSummary(input.inningsId);
        if (
            existing &&
            existing.sourceVersion === existingValues.sourceVersion
        ) {
            return {
                generated: false,
                stored: readStoredContent(existing.content),
                recordId: existing.id,
            };
        }
    }

    emitToMatch(input.matchId, "ai:summary:requested", {
        matchId: input.matchId,
        inningsId: input.inningsId,
        force: input.force,
    });

    try {
        const result = await generateAIStructured({
            operation: "innings_summary",
            schema: inningsSummaryOutputSchema,
            schemaName: "innings_summary",
            messages: buildInningsSummaryMessages(existingValues.context),
            userId: input.requestedBy,
            matchId: input.matchId,
            rateLimitKey:
                input.requestedBy ?? `public:${input.matchId}`,
            maxTokens: 1000,
            temperature: 0.35,
        });

        const generatedAt = new Date();
        const stored: StoredSummaryContent = {
            type: "INNINGS_SUMMARY",
            inningsId: input.inningsId,
            matchId: input.matchId,
            inningsNumber: existingValues.inningsRecord.inningsNumber,
            status: existingValues.inningsRecord.status,
            live: existingValues.inningsRecord.status === "IN_PROGRESS",
            format: existingValues.match.format,
            ai: result.data,
            verifiedFacts: existingValues.facts,
            provider: result.provider,
            model: result.model,
            promptVersion: INNINGS_SUMMARY_PROMPT_VERSION,
            generatedAt: generatedAt.toISOString(),
            sourceVersion: existingValues.sourceVersion,
        };

        const record = await upsertInningsSummaryRecord({
            inningsId: input.inningsId,
            matchId: input.matchId,
            content: toInputJson(stored),
            sourceVersion: existingValues.sourceVersion,
            provider: result.provider,
            model: result.model,
            promptVersion: INNINGS_SUMMARY_PROMPT_VERSION,
            generatedAt,
        });

        emitToMatch(input.matchId, "ai:summary:generated", {
            matchId: input.matchId,
            inningsId: input.inningsId,
            inningsNumber: stored.inningsNumber,
            summary: stored.ai,
            live: stored.live,
            generatedAt: stored.generatedAt,
            source: "AI",
        });

        return {
            generated: true,
            stored,
            recordId: record.id,
        };
    } catch (error) {
        const normalized = normalizeAIError(error);
        emitToMatch(input.matchId, "ai:summary:failed", {
            matchId: input.matchId,
            inningsId: input.inningsId,
            code: normalized.code,
            message: normalized.message,
        });
        throw normalized;
    }
}

export async function generateInningsSummary(
    matchId: string,
    inningsId: string,
    options: {
        force?: boolean;
        requestedBy?: string | null;
    } = {},
) {
    const force = options.force ?? false;
    const existingPromise = inflightSummaries.get(inningsId);

    if (existingPromise) {
        if (!force) {
            const result = await existingPromise;
            return toSummaryResponse(
                result.stored,
                result.recordId,
                result.generated,
            );
        }
        await existingPromise.catch(() => undefined);
    }

    const promise = generateSummary({
        matchId,
        inningsId,
        force,
        requestedBy: options.requestedBy ?? null,
    }).finally(() => {
        if (inflightSummaries.get(inningsId) === promise) {
            inflightSummaries.delete(inningsId);
        }
    });

    inflightSummaries.set(inningsId, promise);
    const result = await promise;
    return toSummaryResponse(result.stored, result.recordId, result.generated);
}

export async function getInningsSummary(
    matchId: string,
    inningsId: string,
    options: {
        force?: boolean;
        requestedBy?: string | null;
    } = {},
) {
    return generateInningsSummary(matchId, inningsId, options);
}
