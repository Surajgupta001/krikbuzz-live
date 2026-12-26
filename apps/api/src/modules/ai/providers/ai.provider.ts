import { z } from "zod";

import { env } from "../../../config/env.js";
import { AIError } from "../ai.errors.js";
import type {
    AIProvider,
    AIProviderConfig,
} from "../ai.types.js";
import { LLMProvider } from "./llm.provider.js";

const providerNameSchema = z.enum(["groq", "openai", "openai-compatible"]);

const rawConfigSchema = z.object({
    provider: z.string().trim().optional(),
    apiKey: z.string().trim().optional(),
    model: z.string().trim().optional(),
    baseUrl: z.string().trim().optional(),
    timeoutMs: z.coerce.number().int().min(1000).max(120000).optional(),
    maxTokens: z.coerce.number().int().min(1).max(32000).optional(),
    temperature: z.coerce.number().min(0).max(2).optional(),
    maxRetries: z.coerce.number().int().min(0).max(5).optional(),
    retryDelayMs: z.coerce.number().int().min(0).max(10000).optional(),
    rateLimitMax: z.coerce.number().int().min(1).max(10000).optional(),
    rateLimitWindowMs: z.coerce.number().int().min(1000).optional(),
});

const defaultsByProvider: Record<
    AIProviderConfig["provider"],
    { baseUrl: string; model: string }
> = {
    groq: {
        baseUrl: "https://api.groq.com/openai/v1",
        model: "llama-3.1-8b-instant",
    },
    openai: {
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-4o-mini",
    },
    "openai-compatible": {
        baseUrl: "",
        model: "",
    },
};

let providerOverride: AIProvider | null = null;

function readEnvValue(name: string, fallback?: string): string | undefined {
    const value = process.env[name];
    if (typeof value === "string" && value.trim()) {
        return value.trim();
    }
    if (typeof fallback === "string" && fallback.trim()) {
        return fallback.trim();
    }
    return undefined;
}

function readNumberEnv(name: string, fallback?: number): number | undefined {
    const value = process.env[name];
    if (value === undefined || value.trim() === "") {
        return fallback;
    }
    return Number(value);
}

export function resolveAIConfig(
    overrides: Partial<AIProviderConfig> = {},
): AIProviderConfig {
    const providerRaw =
        overrides.provider ??
        readEnvValue("AI_PROVIDER", env.AI_PROVIDER) ??
        "groq";

    const providerResult = providerNameSchema.safeParse(providerRaw);
    if (!providerResult.success) {
        throw new AIError(
            "Unsupported AI_PROVIDER value",
            503,
            "AI_NOT_CONFIGURED",
        );
    }
    const provider = providerResult.data;
    const defaults = defaultsByProvider[provider];

    const fallbackKey =
        provider === "groq"
            ? readEnvValue("GROQ_API_KEY", env.GROQ_API_KEY)
            : provider === "openai"
              ? readEnvValue("OPENAI_API_KEY", env.OPENAI_API_KEY)
              : undefined;

    const parsed = rawConfigSchema.safeParse({
        provider,
        apiKey:
            overrides.apiKey ??
            readEnvValue("AI_API_KEY", env.AI_API_KEY) ??
            fallbackKey,
        model:
            overrides.model ??
            readEnvValue("AI_MODEL", env.AI_MODEL) ??
            (provider === "groq"
                ? readEnvValue("GROQ_MODEL", env.GROQ_MODEL)
                : undefined) ??
            defaults.model,
        baseUrl:
            overrides.baseUrl ??
            readEnvValue("AI_BASE_URL", env.AI_BASE_URL) ??
            defaults.baseUrl,
        timeoutMs:
            overrides.timeoutMs ??
            readNumberEnv("AI_TIMEOUT_MS", env.AI_TIMEOUT_MS) ??
            30000,
        maxTokens:
            overrides.maxTokens ??
            readNumberEnv("AI_MAX_TOKENS", env.AI_MAX_TOKENS) ??
            1000,
        temperature:
            overrides.temperature ??
            readNumberEnv("AI_TEMPERATURE", env.AI_TEMPERATURE) ??
            0.4,
        maxRetries:
            overrides.maxRetries ??
            readNumberEnv("AI_MAX_RETRIES", env.AI_MAX_RETRIES) ??
            2,
        retryDelayMs:
            overrides.retryDelayMs ??
            readNumberEnv("AI_RETRY_DELAY_MS", env.AI_RETRY_DELAY_MS) ??
            250,
        rateLimitMax:
            overrides.rateLimitMax ??
            readNumberEnv("AI_RATE_LIMIT_MAX", env.AI_RATE_LIMIT_MAX) ??
            30,
        rateLimitWindowMs:
            overrides.rateLimitWindowMs ??
            readNumberEnv(
                "AI_RATE_LIMIT_WINDOW_MS",
                env.AI_RATE_LIMIT_WINDOW_MS,
            ) ??
            60000,
    });

    if (!parsed.success) {
        throw new AIError(
            "AI provider configuration is invalid",
            503,
            "AI_NOT_CONFIGURED",
        );
    }

    const raw = parsed.data;
    const baseUrl =
        overrides.baseUrl ??
        readEnvValue("AI_BASE_URL", env.AI_BASE_URL) ??
        raw.baseUrl ??
        defaults.baseUrl;

    if (!raw.apiKey) {
        throw new AIError(
            "AI provider is not configured. Set AI_API_KEY.",
            503,
            "AI_NOT_CONFIGURED",
        );
    }

    if (!baseUrl) {
        throw new AIError(
            "AI_BASE_URL is required for this provider",
            503,
            "AI_NOT_CONFIGURED",
        );
    }

    const baseUrlValidation = z.string().url().safeParse(baseUrl);
    if (!baseUrlValidation.success) {
        throw new AIError(
            "AI_BASE_URL must be a valid URL",
            503,
            "AI_NOT_CONFIGURED",
        );
    }

    const model =
        overrides.model ??
        readEnvValue("AI_MODEL", env.AI_MODEL) ??
        (provider === "groq"
            ? readEnvValue("GROQ_MODEL", env.GROQ_MODEL)
            : undefined) ??
        raw.model ??
        defaults.model;

    if (!model) {
        throw new AIError(
            "AI_MODEL is required for this provider",
            503,
            "AI_NOT_CONFIGURED",
        );
    }

    return {
        provider,
        apiKey: raw.apiKey,
        model,
        baseUrl: baseUrlValidation.data.replace(/\/+$/, ""),
        timeoutMs:
            overrides.timeoutMs ??
            readNumberEnv("AI_TIMEOUT_MS", env.AI_TIMEOUT_MS) ??
            30000,
        maxTokens:
            overrides.maxTokens ??
            readNumberEnv("AI_MAX_TOKENS", env.AI_MAX_TOKENS) ??
            1000,
        temperature:
            overrides.temperature ??
            readNumberEnv("AI_TEMPERATURE", env.AI_TEMPERATURE) ??
            0.4,
        maxRetries:
            overrides.maxRetries ??
            readNumberEnv("AI_MAX_RETRIES", env.AI_MAX_RETRIES) ??
            2,
        retryDelayMs:
            overrides.retryDelayMs ??
            readNumberEnv("AI_RETRY_DELAY_MS", env.AI_RETRY_DELAY_MS) ??
            250,
        rateLimitMax:
            overrides.rateLimitMax ??
            readNumberEnv("AI_RATE_LIMIT_MAX", env.AI_RATE_LIMIT_MAX) ??
            30,
        rateLimitWindowMs:
            overrides.rateLimitWindowMs ??
            readNumberEnv(
                "AI_RATE_LIMIT_WINDOW_MS",
                env.AI_RATE_LIMIT_WINDOW_MS,
            ) ??
            60000,
    };
}

export function setAIProviderOverride(provider: AIProvider | null) {
    providerOverride = provider;
}

export function isAIProviderConfigured(): boolean {
    if (providerOverride) return true;

    try {
        resolveAIConfig();
        return true;
    } catch {
        return false;
    }
}

export function getAIProvider(): AIProvider {
    if (providerOverride) return providerOverride;
    return new LLMProvider(resolveAIConfig());
}

export function createAIProvider(
    config: AIProviderConfig,
): AIProvider {
    return new LLMProvider(config);
}
