import { createHash } from "node:crypto";

import type { Prisma } from "../../../generated/prisma/client.js";
import { logger } from "../../../lib/logger.js";
import { prisma } from "../../../lib/prisma.js";
import { emitToMatch } from "../../../realtime/emitters.js";
import { roundTo } from "../../statistics/calculations/statistics.helpers.js";
import { AIError } from "../ai.errors.js";
import {
    matchInsightsOutputSchema,
    type MatchInsightsOutput,
} from "../ai.schema.js";
import { generateAIStructured } from "../ai.service.js";
import {
    buildMatchInsightsMessages,
    MATCH_INSIGHTS_PROMPT_VERSION,
} from "../prompts/match-insights.prompt.js";
import {
    findMatchInsights,
    upsertMatchInsightsRecord,
} from "../repositories/ai.repository.js";
import { requireMatchCore } from "../tools/match-data.tool.js";
import { getMatchScorecardData } from "../tools/scorecard.tool.js";

interface MatchInsightsFacts {
    match: {
        id: string;
        title: string;
        format: string;
        status: string;
        venue: string | null;
        teamA: { id: string | null; name: string };
        teamB: { id: string | null; name: string };
        result: {
            available: boolean;
            resultType: string | null;
            resultSummary: string | null;
            winnerTeamId: string | null;
            winnerTeam: string | null;
            completedAt: Date | null;
        };
        playerOfMatch: { id: string; name: string } | null;
    };
    teams: Array<{ id: string | null; name: string }>;
    innings: Array<{
        inningsId: string;
        inningsNumber: number;
        status: string;
        battingTeam: string | null;
        bowlingTeam: string | null;
        score: string;
        totalRuns: number;
        wickets: number;
        overs: string;
        runRate: number | null;
        target: number | null;
        isDeclared: boolean;
    }>;
    wicketTimeline: Array<{
        inningsId: string;
        inningsNumber: number;
        wicketNumber: number;
        score: string;
        over: string;
        batsman: string | null;
        wicketType: string | null;
        bowler: string | null;
    }>;
}

interface MatchInsightsStatistics {
    teamAggregates: Array<{
        teamId: string | null;
        teamName: string;
        innings: number;
        runs: number;
        wickets: number;
        legalBalls: number;
        overs: string;
        runRate: number | null;
        fours: number;
        sixes: number;
        extras: number;
    }>;
    innings: Array<{
        inningsId: string;
        inningsNumber: number;
        status: string;
        battingTeam: string | null;
        score: string;
        overs: string;
        runRate: number | null;
        boundaries: { fours: number; sixes: number };
        extras: number;
        topBatters: Array<{
            playerId: string;
            playerName: string | null;
            runs: number;
            ballsFaced: number;
            fours: number;
            sixes: number;
            strikeRate: number | null;
            isNotOut: boolean;
        }>;
        topBowlers: Array<{
            playerId: string;
            playerName: string | null;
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
            unbroken: boolean;
        }>;
        phases: Array<{
            label: string;
            runs: number;
            wickets: number;
            runRate: number | null;
        }>;
        recentOvers: Array<{
            overNumber: number;
            runs: number;
            wickets: number;
            cumulativeScore: string;
            runRate: number | null;
        }>;
        runContext: {
            currentRunRate: number | null;
            requiredRunRate: number | null;
            remainingRuns: number | null;
            remainingLegalBalls: number | null;
            target: number | null;
        };
    }>;
    pressure: {
        inningsId: string;
        inningsNumber: number;
        runContext: {
            currentRunRate: number | null;
            requiredRunRate: number | null;
            remainingRuns: number | null;
            remainingLegalBalls: number | null;
            target: number | null;
        };
    } | null;
}

interface StoredInsightsContent {
    type: "MATCH_INSIGHTS";
    matchId: string;
    ai: MatchInsightsOutput;
    verifiedFacts: MatchInsightsFacts;
    calculatedStatistics: MatchInsightsStatistics;
    provider: string;
    model: string;
    promptVersion: string;
    generatedAt: string;
    sourceVersion: string;
}

interface InsightsResult {
    generated: boolean;
    stored: StoredInsightsContent;
    recordId: string;
}

const inflightInsights = new Map<string, Promise<InsightsResult>>();

function toInputJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function normalizeAIError(error: unknown): AIError {
    if (error instanceof AIError) return error;
    return new AIError(
        "Unable to generate match insights",
        502,
        "AI_PROVIDER_ERROR",
    );
}

function calculateInsightsSourceVersion(input: {
    matchId: string;
    status: string;
    resultType: string | null;
    resultSummary: string | null;
    winnerTeamId: string | null;
    playerOfMatchId: string | null;
    completedAt: Date | null;
    innings: Array<{
        id: string;
        status: string;
        totalRuns: number;
        wickets: number;
        legalBalls: number;
        target: number | null;
        isDeclared: boolean;
        updatedAt: Date;
    }>;
    ballCount: number;
}) {
    return createHash("sha256").update(JSON.stringify(input)).digest("hex");
}

function oversDisplay(legalBalls: number) {
    return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function buildPhaseSnapshot(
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
            { label: "Powerplay", start: 0, end: 5 },
            { label: "Middle overs", start: 6, end: 14 },
            { label: "Death overs", start: 15, end: 19 },
        );
    } else if (normalizedFormat === "ODI") {
        ranges.push(
            { label: "Powerplay", start: 0, end: 9 },
            { label: "Middle overs", start: 10, end: 39 },
            { label: "Death overs", start: 40, end: 49 },
        );
    } else {
        const maxOver = Math.max(...overByOver.map((over) => over.over));
        for (let start = 0; start <= maxOver; start += 10) {
            ranges.push({
                label: `Overs ${start + 1}-${Math.min(maxOver, start + 9) + 1}`,
                start,
                end: start + 9,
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
            return {
                label: range.label,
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

async function buildInsightsData(matchId: string) {
    const match = await requireMatchCore(matchId);
    const analytics = await getMatchScorecardData(matchId);
    const ballCount = await prisma.ball.count({ where: { matchId } });

    const sourceVersion = calculateInsightsSourceVersion({
        matchId: match.id,
        status: match.status,
        resultType: match.resultType,
        resultSummary: match.resultSummary,
        winnerTeamId: match.winnerTeamId,
        playerOfMatchId: match.playerOfMatchId,
        completedAt: match.completedAt,
        innings: match.innings.map((innings) => ({
            id: innings.id,
            status: innings.status,
            totalRuns: innings.totalRuns,
            wickets: innings.wickets,
            legalBalls: innings.legalBalls,
            target: innings.target,
            isDeclared: innings.isDeclared,
            updatedAt: innings.updatedAt,
        })),
        ballCount,
    });

    const winnerTeamName =
        match.winnerTeam?.name ??
        (match.winnerTeamId === match.teamAId
            ? match.teamA
            : match.winnerTeamId === match.teamBId
              ? match.teamB
              : null);

    const verifiedFacts: MatchInsightsFacts = {
        match: {
            id: match.id,
            title: match.title,
            format: match.format,
            status: match.status,
            venue: match.venue,
            teamA: { id: match.teamAId, name: match.teamARecord?.name ?? match.teamA },
            teamB: { id: match.teamBId, name: match.teamBRecord?.name ?? match.teamB },
            result: {
                available:
                    match.status === "COMPLETED" &&
                    Boolean(match.resultType),
                resultType: match.resultType,
                resultSummary: match.resultSummary,
                winnerTeamId: match.winnerTeamId,
                winnerTeam: winnerTeamName,
                completedAt: match.completedAt,
            },
            playerOfMatch: match.playerOfMatch
                ? { id: match.playerOfMatch.id, name: match.playerOfMatch.name }
                : null,
        },
        teams: [
            { id: match.teamAId, name: match.teamARecord?.name ?? match.teamA },
            { id: match.teamBId, name: match.teamBRecord?.name ?? match.teamB },
        ],
        innings: analytics.innings.map((innings) => ({
            inningsId: innings.innings.id,
            inningsNumber: innings.innings.inningsNumber,
            status: innings.innings.status,
            battingTeam: innings.innings.battingTeam?.name ?? null,
            bowlingTeam: innings.innings.bowlingTeam?.name ?? null,
            score: innings.innings.score,
            totalRuns: innings.innings.totalRuns,
            wickets: innings.innings.wickets,
            overs: innings.innings.overs,
            runRate:
                innings.innings.legalBalls > 0
                    ? roundTo(
                          (innings.innings.totalRuns * 6) /
                              innings.innings.legalBalls,
                      )
                    : null,
            target: innings.innings.target,
            isDeclared: innings.innings.isDeclared,
        })),
        wicketTimeline: analytics.innings.flatMap((innings) =>
            innings.fallOfWickets.map((wicket) => ({
                inningsId: innings.innings.id,
                inningsNumber: innings.innings.inningsNumber,
                wicketNumber: wicket.wicketNumber,
                score: wicket.scoreDisplay,
                over: wicket.overDisplay,
                batsman: wicket.player?.name ?? null,
                wicketType: wicket.wicketType,
                bowler: wicket.bowler?.name ?? null,
            })),
        ),
    };

    const aggregateMap = new Map<
        string,
        MatchInsightsStatistics["teamAggregates"][number]
    >();
    for (const innings of analytics.innings) {
        const teamId = innings.innings.battingTeamId;
        const teamName = innings.innings.battingTeam?.name ?? teamId;
        const current = aggregateMap.get(teamId) ?? {
            teamId,
            teamName,
            innings: 0,
            runs: 0,
            wickets: 0,
            legalBalls: 0,
            overs: "0.0",
            runRate: null,
            fours: 0,
            sixes: 0,
            extras: 0,
        };
        current.innings += 1;
        current.runs += innings.innings.totalRuns;
        current.wickets += innings.innings.wickets;
        current.legalBalls += innings.innings.legalBalls;
        current.overs = oversDisplay(current.legalBalls);
        current.runRate =
            current.legalBalls > 0
                ? roundTo((current.runs * 6) / current.legalBalls)
                : null;
        current.fours += innings.batting.reduce(
            (total, row) => total + row.fours,
            0,
        );
        current.sixes += innings.batting.reduce(
            (total, row) => total + row.sixes,
            0,
        );
        current.extras += innings.overByOver.reduce(
            (total, over) => total + over.extras,
            0,
        );
        aggregateMap.set(teamId, current);
    }

    const inningsStatistics: MatchInsightsStatistics["innings"] =
        analytics.innings.map((innings) => ({
            inningsId: innings.innings.id,
            inningsNumber: innings.innings.inningsNumber,
            status: innings.innings.status,
            battingTeam: innings.innings.battingTeam?.name ?? null,
            score: innings.innings.score,
            overs: innings.innings.overs,
            runRate:
                innings.innings.legalBalls > 0
                    ? roundTo(
                          (innings.innings.totalRuns * 6) /
                              innings.innings.legalBalls,
                      )
                    : null,
            boundaries: {
                fours: innings.batting.reduce(
                    (total, row) => total + row.fours,
                    0,
                ),
                sixes: innings.batting.reduce(
                    (total, row) => total + row.sixes,
                    0,
                ),
            },
            extras: innings.overByOver.reduce(
                (total, over) => total + over.extras,
                0,
            ),
            topBatters: [...innings.batting]
                .sort(
                    (a, b) =>
                        b.runs - a.runs ||
                        a.playerId.localeCompare(b.playerId),
                )
                .slice(0, 4)
                .map((row) => ({
                    playerId: row.playerId,
                    playerName: row.player?.name ?? null,
                    runs: row.runs,
                    ballsFaced: row.ballsFaced,
                    fours: row.fours,
                    sixes: row.sixes,
                    strikeRate: row.strikeRate,
                    isNotOut: row.isNotOut,
                })),
            topBowlers: [...innings.bowling]
                .sort(
                    (a, b) =>
                        b.wickets - a.wickets ||
                        a.runsConceded - b.runsConceded ||
                        a.playerId.localeCompare(b.playerId),
                )
                .slice(0, 4)
                .map((row) => ({
                    playerId: row.playerId,
                    playerName: row.player?.name ?? null,
                    overs: row.overs,
                    maidens: row.maidens,
                    runsConceded: row.runsConceded,
                    wickets: row.wickets,
                    economy: row.economy,
                })),
            partnerships: [...innings.partnerships]
                .sort((a, b) => b.runs - a.runs)
                .slice(0, 4)
                .map((partnership) => ({
                    partnershipNumber: partnership.partnershipNumber,
                    batters: partnership.batters.map((player) =>
                        player ? player.name : null,
                    ),
                    runs: partnership.runs,
                    balls: partnership.balls,
                    startScore: partnership.startScore,
                    endScore: partnership.endScore,
                    unbroken: partnership.isUnbroken,
                })),
            phases: buildPhaseSnapshot(
                innings.overByOver,
                match.format,
            ).map((phase) => ({
                label: phase.label,
                runs: phase.runs,
                wickets: phase.wickets,
                runRate: phase.runRate,
            })),
            recentOvers: innings.overByOver.slice(-6).map((over) => ({
                overNumber: over.overNumber,
                runs: over.runs,
                wickets: over.wickets,
                cumulativeScore: over.cumulativeScore,
                runRate: over.runRate,
            })),
            runContext: innings.runSummary,
        }));

    const latest = analytics.innings[analytics.innings.length - 1] ?? null;
    const calculatedStatistics: MatchInsightsStatistics = {
        teamAggregates: Array.from(aggregateMap.values()),
        innings: inningsStatistics,
        pressure: latest
            ? {
                  inningsId: latest.innings.id,
                  inningsNumber: latest.innings.inningsNumber,
                  runContext: latest.runSummary,
              }
            : null,
    };

    return {
        match,
        analytics,
        verifiedFacts,
        calculatedStatistics,
        sourceVersion,
        context: {
            generatedAt: new Date().toISOString(),
            match: verifiedFacts.match,
            verifiedFacts,
            calculatedStatistics,
            sources: [
                "match",
                "innings",
                "phase4.7_match_analytics",
                "ball_records",
            ],
        },
    };
}

function buildSections(data: MatchInsightsOutput) {
    const sections: Array<{
        key: keyof MatchInsightsOutput;
        label: string;
        type: "AI_INTERPRETATION";
        content: string;
    }> = [
        {
            key: "battingMomentum",
            label: "Batting Momentum",
            type: "AI_INTERPRETATION",
            content: data.battingMomentum,
        },
        {
            key: "bowlingPerformance",
            label: "Bowling Performance",
            type: "AI_INTERPRETATION",
            content: data.bowlingPerformance,
        },
        {
            key: "runRateComparison",
            label: "Run Rate Comparison",
            type: "AI_INTERPRETATION",
            content: data.runRateComparison,
        },
        {
            key: "partnershipImpact",
            label: "Partnership Impact",
            type: "AI_INTERPRETATION",
            content: data.partnershipImpact,
        },
        {
            key: "wicketImpact",
            label: "Wicket Impact",
            type: "AI_INTERPRETATION",
            content: data.wicketImpact,
        },
        {
            key: "teamComparison",
            label: "Team Comparison",
            type: "AI_INTERPRETATION",
            content: data.teamComparison,
        },
        {
            key: "pressureAssessment",
            label: "Pressure Assessment",
            type: "AI_INTERPRETATION",
            content: data.pressureAssessment,
        },
        {
            key: "interpretation",
            label: "Overall Interpretation",
            type: "AI_INTERPRETATION",
            content: data.interpretation,
        },
    ];
    return sections;
}

function toInsightsResponse(
    stored: StoredInsightsContent,
    recordId: string,
    generated: boolean,
) {
    return {
        generated,
        cached: !generated,
        match: stored.verifiedFacts.match,
        verifiedFacts: stored.verifiedFacts,
        calculatedStatistics: stored.calculatedStatistics,
        aiInterpretation: stored.ai,
        insights: stored.ai,
        sections: buildSections(stored.ai),
        dataAvailable: stored.ai.dataAvailable,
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

function readStoredContent(value: Prisma.JsonValue): StoredInsightsContent {
    return value as unknown as StoredInsightsContent;
}

async function runInsightsGeneration(input: {
    matchId: string;
    force: boolean;
    requestedBy: string | null;
}): Promise<InsightsResult> {
    const built = await buildInsightsData(input.matchId);

    if (!input.force) {
        const existing = await findMatchInsights(input.matchId);
        if (
            existing &&
            existing.sourceVersion === built.sourceVersion
        ) {
            return {
                generated: false,
                stored: readStoredContent(existing.content),
                recordId: existing.id,
            };
        }
    }

    emitToMatch(input.matchId, "ai:insights:requested", {
        matchId: input.matchId,
        force: input.force,
    });

    try {
        const result = await generateAIStructured({
            operation: "match_insights",
            schema: matchInsightsOutputSchema,
            schemaName: "match_insights",
            messages: buildMatchInsightsMessages(built.context),
            userId: input.requestedBy,
            matchId: input.matchId,
            rateLimitKey:
                input.requestedBy ?? `public:${input.matchId}`,
            maxTokens: 1800,
            temperature: 0.45,
        });

        const generatedAt = new Date();
        const stored: StoredInsightsContent = {
            type: "MATCH_INSIGHTS",
            matchId: input.matchId,
            ai: result.data,
            verifiedFacts: built.verifiedFacts,
            calculatedStatistics: built.calculatedStatistics,
            provider: result.provider,
            model: result.model,
            promptVersion: MATCH_INSIGHTS_PROMPT_VERSION,
            generatedAt: generatedAt.toISOString(),
            sourceVersion: built.sourceVersion,
        };

        const record = await upsertMatchInsightsRecord({
            matchId: input.matchId,
            content: toInputJson(stored),
            sourceVersion: built.sourceVersion,
            provider: result.provider,
            model: result.model,
            promptVersion: MATCH_INSIGHTS_PROMPT_VERSION,
            generatedAt,
        });

        emitToMatch(input.matchId, "ai:insights:generated", {
            matchId: input.matchId,
            insights: stored.ai,
            sections: buildSections(stored.ai),
            dataAvailable: stored.ai.dataAvailable,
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
        logger.warn(
            { error, matchId: input.matchId },
            "AI match insights generation failed",
        );
        emitToMatch(input.matchId, "ai:insights:failed", {
            matchId: input.matchId,
            code: normalized.code,
            message: normalized.message,
        });
        throw normalized;
    }
}

export async function generateMatchInsights(
    matchId: string,
    options: {
        force?: boolean;
        requestedBy?: string | null;
    } = {},
) {
    const force = options.force ?? false;
    const existingPromise = inflightInsights.get(matchId);

    if (existingPromise) {
        if (!force) {
            const result = await existingPromise;
            return toInsightsResponse(
                result.stored,
                result.recordId,
                result.generated,
            );
        }
        await existingPromise.catch(() => undefined);
    }

    const promise = runInsightsGeneration({
        matchId,
        force,
        requestedBy: options.requestedBy ?? null,
    }).finally(() => {
        if (inflightInsights.get(matchId) === promise) {
            inflightInsights.delete(matchId);
        }
    });

    inflightInsights.set(matchId, promise);
    const result = await promise;
    return toInsightsResponse(result.stored, result.recordId, result.generated);
}

export async function getMatchInsights(
    matchId: string,
    options: {
        force?: boolean;
        requestedBy?: string | null;
    } = {},
) {
    return generateMatchInsights(matchId, options);
}
