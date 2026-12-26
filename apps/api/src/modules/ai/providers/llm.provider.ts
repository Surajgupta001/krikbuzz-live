import { consumeRateLimit } from "../../../lib/rate-limit.js";
import { AIError } from "../ai.errors.js";
import type {
    AIProvider,
    AIProviderConfig,
    AIProviderGenerationRequest,
    AIProviderResult,
    AIProviderStructuredRequest,
    AIProviderStructuredResult,
    AIMessageInput,
    AIUsageMetrics,
} from "../ai.types.js";

type FetchLike = typeof fetch;

export interface LLMProviderDependencies {
    fetch?: FetchLike;
    sleep?: (milliseconds: number) => Promise<void>;
    now?: () => number;
}

interface ChatCompletionResponse {
    model?: string;
    choices?: Array<{
        message?: {
            content?: string | null;
        };
    }>;
    usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
    };
}

function defaultSleep(milliseconds: number) {
    return new Promise<void>((resolve) => {
        setTimeout(resolve, milliseconds);
    });
}

function extractRetryAfterMs(value: string | null): number | null {
    if (!value) return null;
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(5000, Math.ceil(seconds * 1000));
    }
    const date = Date.parse(value);
    if (!Number.isNaN(date)) {
        return Math.min(5000, Math.max(0, date - Date.now()));
    }
    return null;
}

function looksLikeModelError(status: number, body: string): boolean {
    if (status === 404) return true;
    if (status !== 400 && status !== 422) return false;
    return (
        /model/i.test(body) &&
        /(not found|does not exist|invalid|unsupported|decommission|not_found)/i.test(
            body,
        )
    );
}

function normalizeUsage(
    usage: ChatCompletionResponse["usage"],
): AIUsageMetrics {
    const promptTokens =
        typeof usage?.prompt_tokens === "number"
            ? usage.prompt_tokens
            : null;
    const completionTokens =
        typeof usage?.completion_tokens === "number"
            ? usage.completion_tokens
            : null;
    const totalTokens =
        typeof usage?.total_tokens === "number"
            ? usage.total_tokens
            : promptTokens !== null && completionTokens !== null
              ? promptTokens + completionTokens
              : null;

    return { promptTokens, completionTokens, totalTokens };
}

function parseStructuredJson(text: string): unknown {
    const trimmed = text.trim();
    const withoutFence = trimmed.startsWith("```")
        ? trimmed
              .replace(/^```(?:json)?\s*/i, "")
              .replace(/\s*```$/i, "")
              .trim()
        : trimmed;

    try {
        return JSON.parse(withoutFence) as unknown;
    } catch {
        throw new AIError(
            "AI provider returned malformed JSON",
            502,
            "AI_INVALID_RESPONSE",
        );
    }
}

export class LLMProvider implements AIProvider {
    readonly name: string;
    readonly model: string;

    private readonly config: AIProviderConfig;
    private readonly fetchImpl: FetchLike;
    private readonly sleep: (milliseconds: number) => Promise<void>;
    private readonly now: () => number;

    constructor(
        config: AIProviderConfig,
        dependencies: LLMProviderDependencies = {},
    ) {
        this.config = config;
        this.name = config.provider;
        this.model = config.model;
        this.fetchImpl = dependencies.fetch ?? fetch;
        this.sleep = dependencies.sleep ?? defaultSleep;
        this.now = dependencies.now ?? Date.now;
    }

    private async enforceRateLimit(request: AIProviderGenerationRequest) {
        const key =
            request.userId ??
            (request.matchId ? `match:${request.matchId}` : "anonymous");
        const result = await consumeRateLimit(
            `ai:${this.config.provider}:${key}`,
            this.config.rateLimitMax,
            this.config.rateLimitWindowMs,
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

    private async fetchCompletion(
        payload: Record<string, unknown>,
        request: AIProviderGenerationRequest,
    ): Promise<Response> {
        await this.enforceRateLimit(request);

        const url = `${this.config.baseUrl}/chat/completions`;
        let lastError: AIError | null = null;

        for (let attempt = 0; attempt <= this.config.maxRetries; attempt += 1) {
            const controller = new AbortController();
            const timer = setTimeout(
                () => controller.abort(),
                this.config.timeoutMs,
            );

            let response: Response | null = null;
            try {
                response = await this.fetchImpl(url, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${this.config.apiKey}`,
                    },
                    body: JSON.stringify(payload),
                    signal: controller.signal,
                });
            } catch (error) {
                clearTimeout(timer);
                const name =
                    typeof error === "object" && error !== null && "name" in error
                        ? String(error.name)
                        : "";
                const isAbort =
                    controller.signal.aborted ||
                    name === "AbortError" ||
                    name === "TimeoutError";

                if (isAbort) {
                    throw new AIError(
                        "AI provider request timed out",
                        504,
                        "AI_TIMEOUT",
                    );
                }

                lastError = new AIError(
                    "AI provider is unavailable",
                    503,
                    "AI_PROVIDER_UNAVAILABLE",
                );
            } finally {
                clearTimeout(timer);
            }

            if (!response) {
                if (attempt < this.config.maxRetries) {
                    await this.sleep(
                        this.config.retryDelayMs * 2 ** attempt,
                    );
                    continue;
                }
                throw lastError ??
                    new AIError(
                        "AI provider is unavailable",
                        503,
                        "AI_PROVIDER_UNAVAILABLE",
                    );
            }

            if (response.ok) {
                return response;
            }

            const errorBody = await response.text().catch(() => "");
            const retryAfterMs = extractRetryAfterMs(
                response.headers.get("retry-after"),
            );

            if (looksLikeModelError(response.status, errorBody)) {
                throw new AIError(
                    "Configured AI model is invalid or unavailable",
                    502,
                    "AI_MODEL_INVALID",
                );
            }

            if (response.status === 401 || response.status === 403) {
                throw new AIError(
                    "AI provider authentication failed",
                    502,
                    "AI_AUTH_ERROR",
                );
            }

            const retryable =
                response.status === 408 ||
                response.status === 429 ||
                response.status >= 500;

            if (retryable && attempt < this.config.maxRetries) {
                const delay =
                    retryAfterMs ??
                    this.config.retryDelayMs * 2 ** attempt;
                await this.sleep(delay);
                continue;
            }

            if (response.status === 429) {
                throw new AIError(
                    "AI provider rate limit exceeded",
                    429,
                    "AI_RATE_LIMITED",
                    retryAfterMs !== null
                        ? Math.max(1, Math.ceil(retryAfterMs / 1000))
                        : undefined,
                );
            }

            if (response.status >= 500 || response.status === 408) {
                throw new AIError(
                    "AI provider is unavailable",
                    503,
                    "AI_PROVIDER_UNAVAILABLE",
                );
            }

            throw new AIError(
                "AI provider rejected the request",
                502,
                "AI_PROVIDER_ERROR",
            );
        }

        throw lastError ??
            new AIError(
                "AI provider is unavailable",
                503,
                "AI_PROVIDER_UNAVAILABLE",
            );
    }

    private buildPayload(
        request: AIProviderGenerationRequest,
        options: { stream?: boolean; json?: boolean } = {},
    ): Record<string, unknown> {
        const payload: Record<string, unknown> = {
            model: this.config.model,
            messages: request.messages satisfies AIMessageInput[],
            temperature: request.temperature ?? this.config.temperature,
            max_tokens: request.maxTokens ?? this.config.maxTokens,
        };

        if (options.stream) {
            payload.stream = true;
        }

        if (options.json) {
            payload.response_format = { type: "json_object" };
        }

        return payload;
    }

    private async execute(
        request: AIProviderGenerationRequest,
        options: { json?: boolean } = {},
    ): Promise<{
        text: string;
        provider: string;
        model: string;
        usage: AIUsageMetrics;
        latencyMs: number;
    }> {
        const startedAt = this.now();
        const response = await this.fetchCompletion(
            this.buildPayload(request, options),
            request,
        );

        let payload: ChatCompletionResponse;
        try {
            payload = (await response.json()) as ChatCompletionResponse;
        } catch {
            throw new AIError(
                "AI provider returned an unreadable response",
                502,
                "AI_INVALID_RESPONSE",
            );
        }

        const text = payload.choices?.[0]?.message?.content;
        if (typeof text !== "string" || !text.trim()) {
            throw new AIError(
                "AI provider returned an empty response",
                502,
                "AI_INVALID_RESPONSE",
            );
        }

        return {
            text,
            provider: this.config.provider,
            model:
                typeof payload.model === "string" && payload.model.trim()
                    ? payload.model
                    : this.config.model,
            usage: normalizeUsage(payload.usage),
            latencyMs: Math.max(0, this.now() - startedAt),
        };
    }

    async generateText(
        request: AIProviderGenerationRequest,
    ): Promise<AIProviderResult> {
        return this.execute(request);
    }

    async generateStructured<T>(
        request: AIProviderStructuredRequest<T>,
    ): Promise<AIProviderStructuredResult<T>> {
        const result = await this.execute(request, { json: true });
        const parsed = parseStructuredJson(result.text);
        const validation = request.schema.safeParse(parsed);

        if (!validation.success) {
            throw new AIError(
                "AI provider returned invalid structured data",
                502,
                "AI_INVALID_RESPONSE",
            );
        }

        return {
            ...result,
            data: validation.data as T,
        };
    }

    async *streamText(
        request: AIProviderGenerationRequest,
    ): AsyncIterable<string> {
        const response = await this.fetchCompletion(
            this.buildPayload(request, { stream: true }),
            request,
        );

        if (!response.body) {
            throw new AIError(
                "AI provider returned an empty stream",
                502,
                "AI_INVALID_RESPONSE",
            );
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });

                const lines = buffer.split(/\r?\n/);
                buffer = lines.pop() ?? "";

                for (const rawLine of lines) {
                    const line = rawLine.trim();
                    if (!line.startsWith("data:")) continue;
                    const data = line.slice(5).trim();
                    if (!data || data === "[DONE]") continue;

                    try {
                        const parsed = JSON.parse(data) as {
                            choices?: Array<{
                                delta?: { content?: string | null };
                            }>;
                        };
                        const content =
                            parsed.choices?.[0]?.delta?.content;
                        if (typeof content === "string" && content) {
                            yield content;
                        }
                    } catch {
                        throw new AIError(
                            "AI provider returned a malformed stream chunk",
                            502,
                            "AI_INVALID_RESPONSE",
                        );
                    }
                }
            }
        } finally {
            reader.releaseLock();
        }
    }
}
