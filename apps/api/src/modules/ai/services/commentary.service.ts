import { logger } from "../../../lib/logger.js";
import { emitToMatch } from "../../../realtime/emitters.js";
import { AIError } from "../ai.errors.js";
import { commentaryOutputSchema } from "../ai.schema.js";
import { generateAIStructured } from "../ai.service.js";
import {
    buildCommentaryMessages,
    COMMENTARY_PROMPT_VERSION,
} from "../prompts/commentary.prompt.js";
import {
    findCommentaryByBallId,
    listMatchDeliveriesForCommentary,
    upsertCommentaryRecord,
} from "../repositories/ai.repository.js";
import { isAIProviderConfigured } from "../providers/ai.provider.js";
import { requireMatchExists } from "../tools/match-data.tool.js";
import { getDeliveryCommentaryContext } from "../tools/scorecard.tool.js";

export interface GeneratedCommentaryView {
    ballId: string;
    matchId: string;
    inningsId: string | null;
    content: string;
    provider: string;
    model: string;
    promptVersion: string;
    generatedAt: Date;
}

interface CommentaryResult {
    generated: boolean;
    commentary: GeneratedCommentaryView;
}

const inflightCommentary = new Map<string, Promise<CommentaryResult>>();

function normalizeAIError(error: unknown): AIError {
    if (error instanceof AIError) return error;
    return new AIError(
        "Unable to generate AI commentary",
        502,
        "AI_PROVIDER_ERROR",
    );
}

function toCommentaryView(record: {
    ballId: string;
    matchId: string;
    inningsId: string | null;
    content: string;
    provider: string;
    model: string;
    promptVersion: string;
    generatedAt: Date;
}): GeneratedCommentaryView {
    return {
        ballId: record.ballId,
        matchId: record.matchId,
        inningsId: record.inningsId,
        content: record.content,
        provider: record.provider,
        model: record.model,
        promptVersion: record.promptVersion,
        generatedAt: record.generatedAt,
    };
}

async function runCommentaryGeneration(input: {
    matchId: string;
    ballId: string;
    force: boolean;
    requestedBy: string | null;
    trigger: "manual" | "auto";
}): Promise<CommentaryResult> {
    const context = await getDeliveryCommentaryContext(
        input.matchId,
        input.ballId,
    );

    emitToMatch(input.matchId, "ai:commentary:requested", {
        matchId: input.matchId,
        ballId: input.ballId,
        inningsId: context.innings.id,
        trigger: input.trigger,
    });

    try {
        const result = await generateAIStructured({
            operation: "ball_commentary",
            schema: commentaryOutputSchema,
            schemaName: "commentary",
            messages: buildCommentaryMessages(context),
            userId: input.requestedBy,
            matchId: input.matchId,
            rateLimitKey:
                input.requestedBy ?? `auto:${input.matchId}`,
            maxTokens: 300,
            temperature: 0.5,
        });

        const generatedAt = new Date();
        const saved = await upsertCommentaryRecord({
            ballId: input.ballId,
            matchId: input.matchId,
            inningsId: context.innings.id,
            content: result.data.commentary,
            provider: result.provider,
            model: result.model,
            promptVersion: COMMENTARY_PROMPT_VERSION,
            generatedAt,
        });

        const commentary = toCommentaryView(saved);

        emitToMatch(input.matchId, "ai:commentary:generated", {
            matchId: input.matchId,
            ballId: input.ballId,
            inningsId: context.innings.id,
            commentary: commentary.content,
            source: "AI",
            provider: commentary.provider,
            model: commentary.model,
            generatedAt: commentary.generatedAt,
            trigger: input.trigger,
        });

        return { generated: true, commentary };
    } catch (error) {
        const normalized = normalizeAIError(error);
        emitToMatch(input.matchId, "ai:commentary:failed", {
            matchId: input.matchId,
            ballId: input.ballId,
            inningsId: context.innings.id,
            code: normalized.code,
            message: normalized.message,
            trigger: input.trigger,
        });
        throw normalized;
    }
}

export async function generateBallCommentary(
    matchId: string,
    ballId: string,
    options: {
        force?: boolean;
        requestedBy?: string | null;
        trigger?: "manual" | "auto";
    } = {},
): Promise<CommentaryResult> {
    const force = options.force ?? false;
    const existingPromise = inflightCommentary.get(ballId);

    if (existingPromise) {
        if (!force) return existingPromise;
        await existingPromise.catch(() => undefined);
    }

    const promise = Promise.resolve()
        .then(async (): Promise<CommentaryResult> => {
            if (!force) {
                const existing = await findCommentaryByBallId(ballId);
                if (existing && existing.matchId === matchId) {
                    return {
                        generated: false,
                        commentary: toCommentaryView(existing),
                    };
                }
            }

            return runCommentaryGeneration({
                matchId,
                ballId,
                force,
                requestedBy: options.requestedBy ?? null,
                trigger: options.trigger ?? "manual",
            });
        })
        .finally(() => {
            if (inflightCommentary.get(ballId) === promise) {
                inflightCommentary.delete(ballId);
            }
        });

    inflightCommentary.set(ballId, promise);
    return promise;
}

export function scheduleBallCommentaryAfterCommit(
    matchId: string,
    ballId: string,
) {
    if (!isAIProviderConfigured()) return;

    queueMicrotask(() => {
        void generateBallCommentary(matchId, ballId, {
            trigger: "auto",
            requestedBy: null,
        }).catch((error) => {
            logger.warn(
                {
                    matchId,
                    ballId,
                    code: error instanceof AIError ? error.code : undefined,
                },
                "Asynchronous AI commentary generation failed",
            );
        });
    });
}

export async function getMatchCommentary(input: {
    matchId: string;
    inningsId?: string;
    page: number;
    limit: number;
}) {
    const match = await requireMatchExists(input.matchId);

    const { balls, pagination } =
        await listMatchDeliveriesForCommentary({
            matchId: input.matchId,
            inningsId: input.inningsId,
            page: input.page,
            limit: input.limit,
        });

    return {
        matchId: input.matchId,
        matchTitle: match.title,
        matchStatus: match.status,
        commentary: balls.map((ball) => ({
            ballId: ball.id,
            matchId: ball.matchId,
            inningsId: ball.inningsId,
            inningsNumber: ball.innings,
            seq: ball.seq,
            over: ball.over,
            ballInOver: ball.ballInOver,
            delivery: `${ball.over}.${ball.ballInOver}`,
            striker: ball.striker?.name ?? null,
            nonStriker: ball.nonStriker?.name ?? null,
            bowler: ball.bowler?.name ?? null,
            batterRuns: ball.batterRuns,
            extras: ball.extras,
            totalRuns: ball.totalRuns,
            extraType: ball.extraType,
            isLegal: ball.isLegal,
            isWicket: ball.isWicket,
            wicketType: ball.wicketType,
            dismissedPlayer: ball.dismissedPlayer?.name ?? null,
            fielder: ball.fielder?.name ?? null,
            originalCommentary: ball.commentary,
            commentary: ball.aiCommentary?.content ?? ball.commentary ?? null,
            source: ball.aiCommentary ? "AI" : "SCORING",
            provider: ball.aiCommentary?.provider ?? null,
            model: ball.aiCommentary?.model ?? null,
            generatedAt: ball.aiCommentary?.generatedAt ?? null,
        })),
        pagination,
    };
}
