import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import type { PaginationMeta } from "../ai.types.js";

function buildPagination(
    page: number,
    limit: number,
    total: number,
): PaginationMeta {
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    return {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1 && total > 0,
    };
}

export async function createConversationRecord(input: {
    userId: string;
    matchId: string;
    title: string;
}) {
    return prisma.aIConversation.create({
        data: input,
    });
}

export async function findConversationById(conversationId: string) {
    return prisma.aIConversation.findUnique({
        where: { id: conversationId },
    });
}

export async function listConversationsForUser(
    userId: string,
    matchId: string,
    page: number,
    limit: number,
) {
    const where = { userId, matchId };
    const [conversations, total] = await prisma.$transaction([
        prisma.aIConversation.findMany({
            where,
            orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
            skip: (page - 1) * limit,
            take: limit,
            include: { _count: { select: { messages: true } } },
        }),
        prisma.aIConversation.count({ where }),
    ]);

    return {
        conversations: conversations.map((conversation) => ({
            id: conversation.id,
            userId: conversation.userId,
            matchId: conversation.matchId,
            title: conversation.title,
            createdAt: conversation.createdAt,
            updatedAt: conversation.updatedAt,
            messageCount: conversation._count.messages,
        })),
        pagination: buildPagination(page, limit, total),
    };
}

export async function listConversationMessages(
    conversationId: string,
    page: number,
    limit: number,
) {
    const where = { conversationId };
    const [messages, total] = await prisma.$transaction([
        prisma.aIMessage.findMany({
            where,
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            skip: (page - 1) * limit,
            take: limit,
        }),
        prisma.aIMessage.count({ where }),
    ]);

    return {
        messages,
        pagination: buildPagination(page, limit, total),
    };
}

export async function getRecentConversationMessages(
    conversationId: string,
    limit = 8,
) {
    const messages = await prisma.aIMessage.findMany({
        where: { conversationId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit,
        select: { role: true, content: true },
    });

    return messages.reverse();
}

export async function createConversationMessage(input: {
    conversationId: string;
    role: "USER" | "ASSISTANT";
    content: string;
}) {
    return prisma.aIMessage.create({
        data: input,
    });
}

export async function touchConversation(
    conversationId: string,
    data: { title?: string } = {},
) {
    return prisma.aIConversation.update({
        where: { id: conversationId },
        data: {
            ...(data.title ? { title: data.title } : {}),
            updatedAt: new Date(),
        },
    });
}

export async function deleteConversationRecord(conversationId: string) {
    return prisma.aIConversation.delete({
        where: { id: conversationId },
    });
}

export async function findCommentaryByBallId(ballId: string) {
    return prisma.aICommentary.findUnique({
        where: { ballId },
    });
}

export async function upsertCommentaryRecord(input: {
    ballId: string;
    matchId: string;
    inningsId: string | null;
    content: string;
    provider: string;
    model: string;
    promptVersion: string;
    generatedAt: Date;
}) {
    return prisma.aICommentary.upsert({
        where: { ballId: input.ballId },
        create: input,
        update: {
            content: input.content,
            provider: input.provider,
            model: input.model,
            promptVersion: input.promptVersion,
            generatedAt: input.generatedAt,
        },
    });
}

export async function listCommentaryForMatch(input: {
    matchId: string;
    inningsId?: string;
    page: number;
    limit: number;
}) {
    const where = {
        matchId: input.matchId,
        ...(input.inningsId ? { inningsId: input.inningsId } : {}),
    };

    const [rows, total] = await prisma.$transaction([
        prisma.aICommentary.findMany({
            where,
            orderBy: [{ ball: { seq: "asc" } }],
            skip: (input.page - 1) * input.limit,
            take: input.limit,
            include: {
                ball: {
                    include: {
                        striker: { select: { id: true, name: true } },
                        nonStriker: { select: { id: true, name: true } },
                        bowler: { select: { id: true, name: true } },
                        dismissedPlayer: { select: { id: true, name: true } },
                        fielder: { select: { id: true, name: true } },
                    },
                },
            },
        }),
        prisma.aICommentary.count({ where }),
    ]);

    return {
        rows,
        pagination: buildPagination(input.page, input.limit, total),
    };
}

export async function listMatchDeliveriesForCommentary(input: {
    matchId: string;
    inningsId?: string;
    page: number;
    limit: number;
}) {
    const where = {
        matchId: input.matchId,
        ...(input.inningsId ? { inningsId: input.inningsId } : {}),
    };

    const [balls, total] = await prisma.$transaction([
        prisma.ball.findMany({
            where,
            orderBy: [{ innings: "asc" }, { seq: "asc" }],
            skip: (input.page - 1) * input.limit,
            take: input.limit,
            include: {
                striker: { select: { id: true, name: true } },
                nonStriker: { select: { id: true, name: true } },
                bowler: { select: { id: true, name: true } },
                dismissedPlayer: { select: { id: true, name: true } },
                fielder: { select: { id: true, name: true } },
                aiCommentary: true,
            },
        }),
        prisma.ball.count({ where }),
    ]);

    return {
        balls,
        pagination: buildPagination(input.page, input.limit, total),
    };
}

export async function findInningsSummary(inningsId: string) {
    return prisma.aIInningsSummary.findUnique({
        where: { inningsId },
    });
}

export async function upsertInningsSummaryRecord(input: {
    inningsId: string;
    matchId: string;
    content: Prisma.InputJsonValue;
    sourceVersion: string;
    provider: string;
    model: string;
    promptVersion: string;
    generatedAt: Date;
}) {
    return prisma.aIInningsSummary.upsert({
        where: { inningsId: input.inningsId },
        create: input,
        update: {
            content: input.content,
            sourceVersion: input.sourceVersion,
            provider: input.provider,
            model: input.model,
            promptVersion: input.promptVersion,
            generatedAt: input.generatedAt,
        },
    });
}

export async function findMatchInsights(matchId: string) {
    return prisma.aIInsights.findUnique({
        where: { matchId },
    });
}

export async function upsertMatchInsightsRecord(input: {
    matchId: string;
    content: Prisma.InputJsonValue;
    sourceVersion: string;
    provider: string;
    model: string;
    promptVersion: string;
    generatedAt: Date;
}) {
    return prisma.aIInsights.upsert({
        where: { matchId: input.matchId },
        create: input,
        update: {
            content: input.content,
            sourceVersion: input.sourceVersion,
            provider: input.provider,
            model: input.model,
            promptVersion: input.promptVersion,
            generatedAt: input.generatedAt,
        },
    });
}

export async function recordAIUsage(input: {
    userId?: string | null;
    matchId?: string | null;
    operation: string;
    provider: string;
    model: string;
    success: boolean;
    errorCode?: string | null;
    promptTokens?: number | null;
    completionTokens?: number | null;
    totalTokens?: number | null;
    latencyMs: number;
}) {
    return prisma.aIUsage.create({
        data: {
            userId: input.userId ?? null,
            matchId: input.matchId ?? null,
            operation: input.operation,
            provider: input.provider,
            model: input.model,
            success: input.success,
            errorCode: input.errorCode ?? null,
            promptTokens: input.promptTokens ?? null,
            completionTokens: input.completionTokens ?? null,
            totalTokens: input.totalTokens ?? null,
            latencyMs: input.latencyMs,
        },
    });
}
