import { AIError } from "../ai.errors.js";
import { askAnswerOutputSchema } from "../ai.schema.js";
import { generateAIStructured } from "../ai.service.js";
import type {
    AIMessageInput,
    AskMatchInput,
    ConversationListQuery,
} from "../ai.types.js";
import {
    ASK_MATCH_PROMPT_VERSION,
    buildAskMatchMessages,
} from "../prompts/ask-match.prompt.js";
import {
    createConversationMessage,
    createConversationRecord,
    deleteConversationRecord,
    findConversationById,
    getRecentConversationMessages,
    listConversationMessages,
    listConversationsForUser,
    touchConversation,
} from "../repositories/ai.repository.js";
import { requireMatchExists } from "../tools/match-data.tool.js";
import { buildAskMatchContext } from "./match-context.service.js";

function requireOwnedConversation(
    conversation: Awaited<ReturnType<typeof findConversationById>>,
    userId: string,
) {
    if (!conversation || conversation.userId !== userId) {
        throw new AIError(
            "Conversation not found",
            404,
            "CONVERSATION_NOT_FOUND",
        );
    }
    return conversation;
}

function serializeConversation(
    conversation: {
        id: string;
        userId: string;
        matchId: string;
        title: string;
        createdAt: Date;
        updatedAt: Date;
    },
    messageCount?: number,
) {
    return {
        id: conversation.id,
        userId: conversation.userId,
        matchId: conversation.matchId,
        title: conversation.title,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        ...(messageCount !== undefined ? { messageCount } : {}),
    };
}

function serializeMessage(message: {
    id: string;
    conversationId: string;
    role: "USER" | "ASSISTANT";
    content: string;
    createdAt: Date;
}) {
    return {
        id: message.id,
        conversationId: message.conversationId,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt,
    };
}

function historyToMessages(
    history: Array<{ role: "USER" | "ASSISTANT"; content: string }>,
): AIMessageInput[] {
    return history.map((message) => ({
        role: message.role === "USER" ? "user" : "assistant",
        content: message.content,
    }));
}

export async function listConversations(
    userId: string,
    matchId: string,
    query: ConversationListQuery,
) {
    await requireMatchExists(matchId);
    const result = await listConversationsForUser(
        userId,
        matchId,
        query.page,
        query.limit,
    );

    return {
        matchId,
        conversations: result.conversations.map((conversation) =>
            serializeConversation(conversation, conversation.messageCount),
        ),
        pagination: result.pagination,
    };
}

export async function createConversation(
    userId: string,
    matchId: string,
    input: { title?: string },
) {
    await requireMatchExists(matchId);
    const title = input.title?.trim() || "Ask the Match";
    const conversation = await createConversationRecord({
        userId,
        matchId,
        title: title.slice(0, 120),
    });

    return serializeConversation(conversation, 0);
}

export async function getConversationMessages(
    userId: string,
    conversationId: string,
    query: { page: number; limit: number },
) {
    const conversation = requireOwnedConversation(
        await findConversationById(conversationId),
        userId,
    );
    const result = await listConversationMessages(
        conversation.id,
        query.page,
        query.limit,
    );

    return {
        conversation: serializeConversation(conversation),
        messages: result.messages.map(serializeMessage),
        pagination: result.pagination,
    };
}

export async function deleteConversation(
    userId: string,
    conversationId: string,
) {
    const conversation = requireOwnedConversation(
        await findConversationById(conversationId),
        userId,
    );
    await deleteConversationRecord(conversation.id);

    return {
        deleted: true,
        conversationId: conversation.id,
        message: "Conversation deleted successfully",
    };
}

export async function askMatch(
    userId: string,
    matchId: string,
    input: AskMatchInput,
) {
    const match = await requireMatchExists(matchId);

    let conversation = input.conversationId
        ? requireOwnedConversation(
              await findConversationById(input.conversationId),
              userId,
          )
        : null;

    if (conversation && conversation.matchId !== match.id) {
        throw new AIError(
            "Conversation not found",
            404,
            "CONVERSATION_NOT_FOUND",
        );
    }

    if (!conversation) {
        conversation = await createConversationRecord({
            userId,
            matchId: match.id,
            title: input.question.slice(0, 80) || "Ask the Match",
        });
    }

    const recentHistory = await getRecentConversationMessages(
        conversation.id,
        8,
    );

    const userMessage = await createConversationMessage({
        conversationId: conversation.id,
        role: "USER",
        content: input.question,
    });

    const context = await buildAskMatchContext({
        matchId: match.id,
        question: input.question,
    });

    const generatedAt = new Date();
    const result = await generateAIStructured({
        operation: "ask_match",
        schema: askAnswerOutputSchema,
        schemaName: "ask_match_answer",
        messages: buildAskMatchMessages({
            context,
            history: historyToMessages(recentHistory),
            question: input.question,
        }),
        userId,
        matchId: match.id,
        rateLimitKey: userId,
        maxTokens: 1200,
        temperature: 0.4,
    });

    const assistantMessage = await createConversationMessage({
        conversationId: conversation.id,
        role: "ASSISTANT",
        content: result.data.answer,
    });
    const updatedConversation = await touchConversation(conversation.id);

    return {
        conversation: serializeConversation(updatedConversation),
        conversationId: conversation.id,
        userMessage: serializeMessage(userMessage),
        assistantMessage: serializeMessage(assistantMessage),
        message: serializeMessage(assistantMessage),
        answer: result.data.answer,
        dataAvailable: result.data.dataAvailable,
        factsUsed: result.data.factsUsed,
        provider: result.provider,
        model: result.model,
        usage: result.usage,
        latencyMs: result.latencyMs,
        promptVersion: ASK_MATCH_PROMPT_VERSION,
        generatedAt,
    };
}
