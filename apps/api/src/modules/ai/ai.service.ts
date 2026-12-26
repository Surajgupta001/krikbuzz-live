import type { z } from "zod";

import { env } from "../../config/env.js";
import { logger } from "../../lib/logger.js";
import { consumeRateLimit } from "../../lib/rate-limit.js";
import { AIError } from "./ai.errors.js";
import type {
    AIProviderStructuredResult,
    AIMessageInput,
} from "./ai.types.js";
import { getAIProvider } from "./providers/ai.provider.js";
import { recordAIUsage } from "./repositories/ai.repository.js";

function readLimitNumber(name: string, fallback: number): number {
    const raw = process.env[name];
    if (raw === undefined || raw.trim() === "") {
        const envValue = (env as Record<string, unknown>)[name];
        return typeof envValue === "number" ? envValue : fallback;
    }
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : fallback;
}

export async function enforceServiceAIRateLimit(keySuffix: string) {
    const max = readLimitNumber("AI_RATE_LIMIT_MAX", 30);
    const windowMs = readLimitNumber("AI_RATE_LIMIT_WINDOW_MS", 60000);
    const result = await consumeRateLimit(
        `ai:service:${keySuffix}`,
        max,
        windowMs,
    );

    if (!result.allowed) {
        throw new AIError(
            "AI request rate limit exceeded. Please try again shortly.",
            429,
            "AI_RATE_LIMITED",
            result.retryAfterSeconds,
        );
    }
}

export async function generateAIStructured<T>(input: {
    operation: string;
    schema: z.ZodType<T>;
    schemaName: string;
    messages: AIMessageInput[];
    userId?: string | null;
    matchId?: string | null;
    rateLimitKey?: string;
    maxTokens?: number;
    temperature?: number;
}): Promise<AIProviderStructuredResult<T>> {
    await enforceServiceAIRateLimit(
        input.rateLimitKey ??
            input.userId ??
            (input.matchId ? `match:${input.matchId}` : "anonymous"),
    );

    const provider = getAIProvider();
    const startedAt = Date.now();

    try {
        const result = await provider.generateStructured({
            messages: input.messages,
            schema: input.schema,
            schemaName: input.schemaName,
            userId: input.userId ?? undefined,
            matchId: input.matchId ?? undefined,
            operation: input.operation,
            maxTokens: input.maxTokens,
            temperature: input.temperature,
        });

        await recordAIUsage({
            userId: input.userId ?? null,
            matchId: input.matchId ?? null,
            operation: input.operation,
            provider: result.provider,
            model: result.model,
            success: true,
            promptTokens: result.usage.promptTokens,
            completionTokens: result.usage.completionTokens,
            totalTokens: result.usage.totalTokens,
            latencyMs: result.latencyMs,
        }).catch((error) => {
            logger.warn({ error }, "Unable to persist AI usage record");
        });

        return result;
    } catch (error) {
        const normalized =
            error instanceof AIError
                ? error
                : new AIError(
                      "AI provider request failed",
                      502,
                      "AI_PROVIDER_ERROR",
                  );

        await recordAIUsage({
            userId: input.userId ?? null,
            matchId: input.matchId ?? null,
            operation: input.operation,
            provider: provider.name,
            model: provider.model,
            success: false,
            errorCode: normalized.code,
            latencyMs: Math.max(0, Date.now() - startedAt),
        }).catch((logError) => {
            logger.warn({ error: logError }, "Unable to persist AI usage failure");
        });

        throw normalized;
    }
}
