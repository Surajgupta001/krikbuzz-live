import type { z } from "zod";

import type {
    askMatchSchema,
    commentaryListQuerySchema,
    conversationListQuerySchema,
    createConversationSchema,
    generateOptionsSchema,
    generationQuerySchema,
} from "./ai.schema.js";

export interface AIMessageInput {
    role: "system" | "user" | "assistant";
    content: string;
}

export interface AIUsageMetrics {
    promptTokens: number | null;
    completionTokens: number | null;
    totalTokens: number | null;
}

export interface AIProviderGenerationRequest {
    messages: AIMessageInput[];
    temperature?: number;
    maxTokens?: number;
    userId?: string;
    matchId?: string;
    operation?: string;
}

export interface AIProviderStructuredRequest<T> extends AIProviderGenerationRequest {
    schema: z.ZodType<T>;
    schemaName?: string;
}

export interface AIProviderResult {
    text: string;
    provider: string;
    model: string;
    usage: AIUsageMetrics;
    latencyMs: number;
}

export interface AIProviderStructuredResult<T> extends AIProviderResult {
    data: T;
}

export interface AIProvider {
    readonly name: string;
    readonly model: string;
    generateText(
        request: AIProviderGenerationRequest,
    ): Promise<AIProviderResult>;
    generateStructured<T>(
        request: AIProviderStructuredRequest<T>,
    ): Promise<AIProviderStructuredResult<T>>;
    streamText(
        request: AIProviderGenerationRequest,
    ): AsyncIterable<string>;
}

export interface AIProviderConfig {
    provider: "groq" | "openai" | "openai-compatible";
    apiKey: string;
    model: string;
    baseUrl: string;
    timeoutMs: number;
    maxTokens: number;
    temperature: number;
    maxRetries: number;
    retryDelayMs: number;
    rateLimitMax: number;
    rateLimitWindowMs: number;
}

export type AskMatchInput = z.infer<typeof askMatchSchema>;
export type CreateConversationInput = z.infer<
    typeof createConversationSchema
>;
export type ConversationListQuery = z.infer<
    typeof conversationListQuerySchema
>;
export type CommentaryListQuery = z.infer<
    typeof commentaryListQuerySchema
>;
export type GenerateOptionsInput = z.infer<typeof generateOptionsSchema>;
export type GenerationQuery = z.infer<typeof generationQuerySchema>;

export interface ConversationSummary {
    id: string;
    userId: string;
    matchId: string;
    title: string;
    createdAt: Date;
    updatedAt: Date;
    messageCount?: number;
}

export interface ConversationMessageView {
    id: string;
    conversationId: string;
    role: "USER" | "ASSISTANT";
    content: string;
    createdAt: Date;
}

export interface PaginationMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}
