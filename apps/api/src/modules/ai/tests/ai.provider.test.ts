import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { resetRateLimit } from "../../../lib/rate-limit.js";
import { AIError } from "../ai.errors.js";
import type {
    AIProvider,
    AIProviderConfig,
    AIProviderGenerationRequest,
} from "../ai.types.js";
import {
    getAIProvider,
    isAIProviderConfigured,
    resolveAIConfig,
    setAIProviderOverride,
} from "../providers/ai.provider.js";
import { LLMProvider } from "../providers/llm.provider.js";

const envNames = [
    "AI_PROVIDER",
    "AI_API_KEY",
    "AI_MODEL",
    "AI_BASE_URL",
    "AI_TIMEOUT_MS",
    "AI_MAX_TOKENS",
    "AI_TEMPERATURE",
    "AI_MAX_RETRIES",
    "AI_RETRY_DELAY_MS",
    "AI_RATE_LIMIT_MAX",
    "AI_RATE_LIMIT_WINDOW_MS",
    "GROQ_API_KEY",
    "GROQ_MODEL",
    "OPENAI_API_KEY",
];

const savedEnv: Record<string, string | undefined> = {};

function restoreEnv() {
    for (const name of envNames) {
        if (savedEnv[name] === undefined) {
            delete process.env[name];
        } else {
            process.env[name] = savedEnv[name];
        }
    }
}

function clearAINEnv() {
    for (const name of envNames) {
        delete process.env[name];
    }
}

function makeConfig(
    overrides: Partial<AIProviderConfig> = {},
): AIProviderConfig {
    return {
        provider: "groq",
        apiKey: "test-key",
        model: "test-model",
        baseUrl: "https://ai.example.test/v1",
        timeoutMs: 1000,
        maxTokens: 500,
        temperature: 0.4,
        maxRetries: 2,
        retryDelayMs: 5,
        rateLimitMax: 100,
        rateLimitWindowMs: 60000,
        ...overrides,
    };
}

function jsonResponse(data: unknown, init: ResponseInit = {}) {
    return new Response(JSON.stringify(data), {
        status: init.status ?? 200,
        headers: {
            "content-type": "application/json",
            ...(init.headers ?? {}),
        },
    });
}

function completionResponse(
    content: string,
    extras: Record<string, unknown> = {},
) {
    return jsonResponse({
        model: "response-model",
        choices: [{ message: { content } }],
        usage: {
            prompt_tokens: 12,
            completion_tokens: 8,
            total_tokens: 20,
        },
        ...extras,
    });
}

function makeRequest(
    overrides: Partial<AIProviderGenerationRequest> = {},
): AIProviderGenerationRequest {
    return {
        messages: [
            { role: "system", content: "system" },
            { role: "user", content: "question" },
        ],
        ...overrides,
    };
}

beforeEach(() => {
    for (const name of envNames) {
        savedEnv[name] = process.env[name];
    }
    clearAINEnv();
    resetRateLimit();
    setAIProviderOverride(null);
});

afterEach(() => {
    restoreEnv();
    resetRateLimit();
    setAIProviderOverride(null);
    vi.restoreAllMocks();
});

describe("AI provider configuration", () => {
    it("uses Groq defaults with AI_API_KEY", () => {
        process.env.AI_API_KEY = "groq-key";
        const config = resolveAIConfig();
        expect(config.provider).toBe("groq");
        expect(config.baseUrl).toBe("https://api.groq.com/openai/v1");
        expect(config.model).toBe("llama-3.1-8b-instant");
        expect(config.apiKey).toBe("groq-key");
        expect(config.rateLimitMax).toBe(30);
    });

    it("falls back to GROQ_API_KEY and GROQ_MODEL", () => {
        process.env.GROQ_API_KEY = "legacy-groq-key";
        process.env.GROQ_MODEL = "llama-custom";
        const config = resolveAIConfig();
        expect(config.apiKey).toBe("legacy-groq-key");
        expect(config.model).toBe("llama-custom");
    });

    it("supports OpenAI and OpenAI-compatible configuration", () => {
        process.env.AI_PROVIDER = "openai";
        process.env.OPENAI_API_KEY = "openai-key";
        const openai = resolveAIConfig();
        expect(openai.provider).toBe("openai");
        expect(openai.baseUrl).toBe("https://api.openai.com/v1");
        expect(openai.model).toBe("gpt-4o-mini");
        expect(openai.apiKey).toBe("openai-key");

        const compatible = resolveAIConfig({
            provider: "openai-compatible",
            apiKey: "local-key",
            baseUrl: "http://localhost:11434/v1",
            model: "local-model",
        });
        expect(compatible.provider).toBe("openai-compatible");
        expect(compatible.baseUrl).toBe("http://localhost:11434/v1");
        expect(compatible.model).toBe("local-model");
    });

    it("fails with AI_NOT_CONFIGURED for missing or invalid settings", () => {
        expect(() => resolveAIConfig()).toThrowError(AIError);
        try {
            resolveAIConfig();
        } catch (error) {
            expect(error).toMatchObject({
                statusCode: 503,
                code: "AI_NOT_CONFIGURED",
            });
        }

        process.env.AI_API_KEY = "key";
        process.env.AI_PROVIDER = "unknown-provider";
        expect(() => resolveAIConfig()).toThrowError(AIError);

        clearAINEnv();
        process.env.AI_PROVIDER = "openai-compatible";
        process.env.AI_API_KEY = "key";
        expect(() => resolveAIConfig()).toThrowError(AIError);

        process.env.AI_BASE_URL = "not-a-url";
        expect(() => resolveAIConfig()).toThrowError(AIError);
    });

    it("reports configuration state and honors provider overrides", () => {
        expect(isAIProviderConfigured()).toBe(false);
        expect(() => getAIProvider()).toThrowError(AIError);

        const override: AIProvider = {
            name: "mock",
            model: "mock-model",
            generateText: async () => ({
                text: "ok",
                provider: "mock",
                model: "mock-model",
                usage: {
                    promptTokens: 1,
                    completionTokens: 1,
                    totalTokens: 2,
                },
                latencyMs: 1,
            }),
            generateStructured: async () => {
                throw new Error("not used");
            },
            async *streamText() {
                yield "ok";
            },
        };

        setAIProviderOverride(override);
        expect(isAIProviderConfigured()).toBe(true);
        expect(getAIProvider()).toBe(override);
        setAIProviderOverride(null);
    });

    it("validates numeric configuration overrides", () => {
        expect(() =>
            resolveAIConfig({
                apiKey: "key",
                timeoutMs: 10,
            }),
        ).toThrowError(AIError);

        const config = resolveAIConfig({
            apiKey: "key",
            timeoutMs: 5000,
            maxTokens: 123,
            temperature: 0.2,
            maxRetries: 1,
            retryDelayMs: 50,
            rateLimitMax: 5,
            rateLimitWindowMs: 5000,
        });
        expect(config).toMatchObject({
            timeoutMs: 5000,
            maxTokens: 123,
            temperature: 0.2,
            maxRetries: 1,
            retryDelayMs: 50,
            rateLimitMax: 5,
            rateLimitWindowMs: 5000,
        });
    });
});

describe("LLMProvider", () => {
    it("sends OpenAI-compatible text requests and returns usage", async () => {
        const fetchMock = vi.fn(async () => completionResponse("hello"));
        const provider = new LLMProvider(makeConfig(), {
            fetch: fetchMock as unknown as typeof fetch,
            sleep: async () => undefined,
        });

        const result = await provider.generateText(
            makeRequest({
                userId: crypto.randomUUID(),
                temperature: 0.7,
                maxTokens: 222,
            }),
        );

        expect(result).toMatchObject({
            text: "hello",
            provider: "groq",
            model: "response-model",
            usage: {
                promptTokens: 12,
                completionTokens: 8,
                totalTokens: 20,
            },
        });
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0]!;
        expect(url).toBe("https://ai.example.test/v1/chat/completions");
        expect(init).toMatchObject({
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer test-key",
            },
        });
        const body = JSON.parse(String(init?.body));
        expect(body).toEqual({
            model: "test-model",
            messages: [
                { role: "system", content: "system" },
                { role: "user", content: "question" },
            ],
            temperature: 0.7,
            max_tokens: 222,
        });
    });

    it("generates validated structured JSON and requests JSON mode", async () => {
        const fetchMock = vi.fn(async () =>
            completionResponse("```json\n{\"answer\":\"42\"}\n```"),
        );
        const provider = new LLMProvider(makeConfig(), {
            fetch: fetchMock as unknown as typeof fetch,
            sleep: async () => undefined,
        });

        const result = await provider.generateStructured({
            ...makeRequest({ userId: crypto.randomUUID() }),
            schema: z.object({ answer: z.string() }),
            schemaName: "answer",
        });

        expect(result.data).toEqual({ answer: "42" });
        const [, init] = fetchMock.mock.calls[0]!;
        const body = JSON.parse(String(init?.body));
        expect(body.response_format).toEqual({ type: "json_object" });
    });

    it("rejects malformed or schema-invalid structured output", async () => {
        const invalidJson = new LLMProvider(makeConfig(), {
            fetch: vi.fn(async () =>
                completionResponse("not json"),
            ) as unknown as typeof fetch,
            sleep: async () => undefined,
        });
        await expect(
            invalidJson.generateStructured({
                ...makeRequest({ userId: crypto.randomUUID() }),
                schema: z.object({ answer: z.string() }),
            }),
        ).rejects.toMatchObject({
            statusCode: 502,
            code: "AI_INVALID_RESPONSE",
        });

        const invalidSchema = new LLMProvider(makeConfig(), {
            fetch: vi.fn(async () =>
                completionResponse("{\"answer\": 123}"),
            ) as unknown as typeof fetch,
            sleep: async () => undefined,
        });
        await expect(
            invalidSchema.generateStructured({
                ...makeRequest({ userId: crypto.randomUUID() }),
                schema: z.object({ answer: z.string() }),
            }),
        ).rejects.toMatchObject({
            statusCode: 502,
            code: "AI_INVALID_RESPONSE",
        });
    });

    it("aborts timed-out requests with AI_TIMEOUT", async () => {
        const fetchMock = vi.fn(
            (_url: string | URL | Request, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener("abort", () => {
                        const error = new Error("aborted");
                        error.name = "AbortError";
                        reject(error);
                    });
                }),
        );
        const provider = new LLMProvider(
            makeConfig({
                timeoutMs: 20,
                maxRetries: 0,
            }),
            {
                fetch: fetchMock as unknown as typeof fetch,
                sleep: async () => undefined,
            },
        );

        await expect(provider.generateText(makeRequest())).rejects.toMatchObject({
            statusCode: 504,
            code: "AI_TIMEOUT",
        });
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("retries transient failures and respects Retry-After", async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(
                new Response("rate limited", {
                    status: 429,
                    headers: { "retry-after": "1" },
                }),
            )
            .mockResolvedValueOnce(
                new Response("unavailable", { status: 503 }),
            )
            .mockResolvedValueOnce(completionResponse("recovered"));
        const sleep = vi.fn(async () => undefined);
        const provider = new LLMProvider(
            makeConfig({ maxRetries: 2, retryDelayMs: 10 }),
            {
                fetch: fetchMock as unknown as typeof fetch,
                sleep,
            },
        );

        const result = await provider.generateText(
            makeRequest({ userId: crypto.randomUUID() }),
        );

        expect(result.text).toBe("recovered");
        expect(fetchMock).toHaveBeenCalledTimes(3);
        expect(sleep).toHaveBeenNthCalledWith(1, 1000);
        expect(sleep).toHaveBeenNthCalledWith(2, 20);
    });

    it("normalizes auth, model, server, network and rate-limit errors", async () => {
        const auth = new LLMProvider(makeConfig({ maxRetries: 2 }), {
            fetch: vi.fn(async () =>
                new Response("unauthorized", { status: 401 }),
            ) as unknown as typeof fetch,
            sleep: async () => undefined,
        });
        await expect(
            auth.generateText(makeRequest({ userId: crypto.randomUUID() })),
        ).rejects.toMatchObject({ statusCode: 502, code: "AI_AUTH_ERROR" });

        const model = new LLMProvider(makeConfig({ maxRetries: 0 }), {
            fetch: vi.fn(async () =>
                new Response("model not found", { status: 404 }),
            ) as unknown as typeof fetch,
            sleep: async () => undefined,
        });
        await expect(
            model.generateText(makeRequest({ userId: crypto.randomUUID() })),
        ).rejects.toMatchObject({ statusCode: 502, code: "AI_MODEL_INVALID" });

        const server = new LLMProvider(makeConfig({ maxRetries: 1 }), {
            fetch: vi.fn(async () =>
                new Response("broken", { status: 500 }),
            ) as unknown as typeof fetch,
            sleep: async () => undefined,
        });
        await expect(
            server.generateText(makeRequest({ userId: crypto.randomUUID() })),
        ).rejects.toMatchObject({
            statusCode: 503,
            code: "AI_PROVIDER_UNAVAILABLE",
        });

        const network = new LLMProvider(makeConfig({ maxRetries: 0 }), {
            fetch: vi.fn(async () => {
                throw new TypeError("network down");
            }) as unknown as typeof fetch,
            sleep: async () => undefined,
        });
        await expect(
            network.generateText(makeRequest({ userId: crypto.randomUUID() })),
        ).rejects.toMatchObject({
            statusCode: 503,
            code: "AI_PROVIDER_UNAVAILABLE",
        });

        const providerLimit = new LLMProvider(
            makeConfig({
                rateLimitMax: 1,
                rateLimitWindowMs: 60000,
                maxRetries: 0,
            }),
            {
                fetch: vi.fn(async () => completionResponse("ok")) as unknown as typeof fetch,
                sleep: async () => undefined,
            },
        );
        const userId = crypto.randomUUID();
        await providerLimit.generateText(makeRequest({ userId }));
        await expect(
            providerLimit.generateText(makeRequest({ userId })),
        ).rejects.toMatchObject({
            statusCode: 429,
            code: "AI_RATE_LIMITED",
        });
    });

    it("retries network failures before giving up", async () => {
        const fetchMock = vi
            .fn()
            .mockRejectedValueOnce(new TypeError("offline"))
            .mockResolvedValueOnce(completionResponse("back online"));
        const sleep = vi.fn(async () => undefined);
        const provider = new LLMProvider(
            makeConfig({ maxRetries: 1, retryDelayMs: 15 }),
            {
                fetch: fetchMock as unknown as typeof fetch,
                sleep,
            },
        );
        const result = await provider.generateText(
            makeRequest({ userId: crypto.randomUUID() }),
        );
        expect(result.text).toBe("back online");
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(sleep).toHaveBeenCalledWith(15);
    });

    it("streams text deltas from SSE chunks", async () => {
        const encoder = new TextEncoder();
        const chunks = [
            "data: {\"choices\":[{\"delta\":{\"content\":\"Hel\"}}]}\n\n",
            "data: {\"choices\":[{\"delta\":{\"content\":\"lo\"}}]}\n\ndata: [DONE]\n\n",
        ];
        const response = new Response(
            new ReadableStream({
                start(controller) {
                    for (const chunk of chunks) {
                        controller.enqueue(encoder.encode(chunk));
                    }
                    controller.close();
                },
            }),
            { status: 200 },
        );
        const fetchMock = vi.fn(async () => response);
        const provider = new LLMProvider(makeConfig(), {
            fetch: fetchMock as unknown as typeof fetch,
            sleep: async () => undefined,
        });

        const parts: string[] = [];
        for await (const part of provider.streamText(
            makeRequest({ userId: crypto.randomUUID() }),
        )) {
            parts.push(part);
        }

        expect(parts.join("")).toBe("Hello");
        const [, init] = fetchMock.mock.calls[0]!;
        const body = JSON.parse(String(init?.body));
        expect(body.stream).toBe(true);
    });
});
