import { prisma } from "../../lib/prisma.js";
import { consumeRateLimit } from "../../lib/rate-limit.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { emitToChat } from "../../realtime/emitters.js";
import { ChatError } from "./chat.errors.js";
import type {
    ChatActor,
    ChatReportView,
} from "./chat.types.js";
import type {
    ChatHistoryQuery,
    ChatReportsQuery,
    DeleteChatMessageInput,
    ReportChatMessageInput,
    SendChatMessageInput,
    UpdateChatReportInput,
} from "./chat.schema.js";

const chatUserSelect = {
    id: true,
    name: true,
    role: true,
} satisfies Prisma.UserSelect;

const CHAT_RATE_LIMIT = 8;
const CHAT_RATE_WINDOW_MS = 10_000;
const DUPLICATE_WINDOW_MS = 30_000;

function serializeMessage(
    message: Prisma.ChatMessageGetPayload<{
        include: { user: { select: typeof chatUserSelect } };
    }>,
) {
    return {
        id: message.id,
        matchId: message.matchId,
        userId: message.userId,
        text: message.text,
        user: message.user,
        createdAt: message.createdAt,
    };
}

async function ensureMatchExists(matchId: string) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true },
    });

    if (!match) {
        throw new ChatError("Match not found", 404, "MATCH_NOT_FOUND");
    }
}

function serializeReport(
    report: Prisma.ChatReportGetPayload<{
        include: {
            user: { select: { id: true; name: true } };
            reviewedBy: { select: { id: true; name: true } };
            message: {
                include: {
                    user: { select: { id: true; name: true } };
                };
            };
        };
    }>,
    includeReporter: boolean,
): ChatReportView {
    return {
        id: report.id,
        messageId: report.messageId,
        matchId: report.message.matchId,
        reason: report.reason,
        status: report.status,
        resolutionNote: report.resolutionNote,
        createdAt: report.createdAt,
        updatedAt: report.updatedAt,
        reviewedAt: report.reviewedAt,
        reviewedBy: report.reviewedBy,
        ...(includeReporter
            ? { reporter: report.user }
            : {}),
        message: {
            id: report.message.id,
            text: report.message.text,
            isDeleted: report.message.isDeleted,
            createdAt: report.message.createdAt,
            user: report.message.user,
        },
    };
}

export async function listChatMessages(
    matchId: string,
    query: ChatHistoryQuery,
) {
    await ensureMatchExists(matchId);

    const where: Prisma.ChatMessageWhereInput = {
        matchId,
        isDeleted: false,
    };
    const skip = (query.page - 1) * query.limit;

    const [messages, total] = await prisma.$transaction([
        prisma.chatMessage.findMany({
            where,
            include: { user: { select: chatUserSelect } },
            orderBy: [
                { createdAt: query.order },
                { id: query.order },
            ],
            skip,
            take: query.limit,
        }),
        prisma.chatMessage.count({ where }),
    ]);

    const totalPages = Math.ceil(total / query.limit);

    return {
        data: messages.map(serializeMessage),
        pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages,
            hasNextPage: query.page < totalPages,
            hasPreviousPage: query.page > 1,
        },
    };
}

export async function createChatMessage(
    userId: string,
    matchId: string,
    input: SendChatMessageInput,
) {
    await ensureMatchExists(matchId);

    const rateLimit = await consumeRateLimit(
        `chat:${userId}:${matchId}`,
        CHAT_RATE_LIMIT,
        CHAT_RATE_WINDOW_MS,
    );

    if (!rateLimit.allowed) {
        throw new ChatError(
            "Too many chat messages. Please slow down.",
            429,
            "RATE_LIMITED",
        );
    }

    const duplicate = await prisma.chatMessage.findFirst({
        where: {
            userId,
            matchId,
            text: input.text,
            isDeleted: false,
            createdAt: {
                gte: new Date(Date.now() - DUPLICATE_WINDOW_MS),
            },
        },
        select: { id: true },
    });

    if (duplicate) {
        throw new ChatError(
            "Duplicate message detected. Please wait before sending it again.",
            409,
            "DUPLICATE_MESSAGE",
        );
    }

    const message = await prisma.chatMessage.create({
        data: {
            userId,
            matchId,
            text: input.text,
        },
        include: { user: { select: chatUserSelect } },
    });
    const serialized = serializeMessage(message);

    emitToChat(matchId, "chat:new", {
        matchId,
        message: serialized,
    });

    return serialized;
}

export async function deleteChatMessage(
    actor: ChatActor,
    messageId: string,
    input: DeleteChatMessageInput,
) {
    const message = await prisma.chatMessage.findUnique({
        where: { id: messageId },
        select: {
            id: true,
            userId: true,
            matchId: true,
            isDeleted: true,
        },
    });

    if (!message || message.isDeleted) {
        throw new ChatError(
            "Chat message not found",
            404,
            "CHAT_MESSAGE_NOT_FOUND",
        );
    }

    if (actor.role !== "ADMIN" && actor.userId !== message.userId) {
        throw new ChatError(
            "You are not allowed to delete this message",
            403,
            "FORBIDDEN",
        );
    }

    const deletedAt = new Date();
    await prisma.$transaction(async (tx) => {
        await tx.chatMessage.update({
            where: { id: messageId },
            data: {
                isDeleted: true,
                deletedAt,
                deletedById: actor.userId,
                deletionReason: input.reason ?? null,
            },
        });

        await tx.chatReport.updateMany({
            where: {
                messageId,
                status: "OPEN",
            },
            data: {
                status: "RESOLVED",
                reviewedById: actor.userId,
                reviewedAt: deletedAt,
                resolutionNote: input.reason ?? "Message deleted by moderator",
            },
        });
    });

    emitToChat(message.matchId, "chat:deleted", {
        matchId: message.matchId,
        messageId,
        deletedAt,
    });

    return {
        id: messageId,
        deleted: true,
        deletedAt,
    };
}

export async function reportChatMessage(
    userId: string,
    messageId: string,
    input: ReportChatMessageInput,
) {
    const message = await prisma.chatMessage.findUnique({
        where: { id: messageId },
        select: { id: true, isDeleted: true },
    });

    if (!message) {
        throw new ChatError(
            "Chat message not found",
            404,
            "CHAT_MESSAGE_NOT_FOUND",
        );
    }

    if (message.isDeleted) {
        throw new ChatError(
            "Deleted messages cannot be reported",
            409,
            "MESSAGE_ALREADY_DELETED",
        );
    }

    try {
        const report = await prisma.chatReport.create({
            data: {
                userId,
                messageId,
                reason: input.reason,
            },
            include: {
                user: { select: { id: true, name: true } },
                reviewedBy: { select: { id: true, name: true } },
                message: {
                    include: {
                        user: { select: { id: true, name: true } },
                    },
                },
            },
        });

        return serializeReport(report, true);
    } catch (error) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
        ) {
            throw new ChatError(
                "You have already reported this message",
                409,
                "REPORT_ALREADY_EXISTS",
            );
        }

        throw error;
    }
}

export async function listChatReports(
    actor: ChatActor,
    matchId: string,
    query: ChatReportsQuery,
) {
    await ensureMatchExists(matchId);

    const where: Prisma.ChatReportWhereInput = {
        message: { matchId },
        ...(actor.role === "ADMIN" ? {} : { userId: actor.userId }),
        ...(query.status ? { status: query.status } : {}),
    };
    const skip = (query.page - 1) * query.limit;

    const [reports, total] = await prisma.$transaction([
        prisma.chatReport.findMany({
            where,
            include: {
                user: { select: { id: true, name: true } },
                reviewedBy: { select: { id: true, name: true } },
                message: {
                    include: {
                        user: { select: { id: true, name: true } },
                    },
                },
            },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            skip,
            take: query.limit,
        }),
        prisma.chatReport.count({ where }),
    ]);

    const totalPages = Math.ceil(total / query.limit);

    return {
        data: reports.map((report) =>
            serializeReport(report, actor.role === "ADMIN"),
        ),
        pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages,
            hasNextPage: query.page < totalPages,
            hasPreviousPage: query.page > 1,
        },
    };
}

export async function updateChatReport(
    actor: ChatActor,
    reportId: string,
    input: UpdateChatReportInput,
) {
    if (actor.role !== "ADMIN") {
        throw new ChatError(
            "You are not allowed to review chat reports",
            403,
            "FORBIDDEN",
        );
    }

    const existing = await prisma.chatReport.findUnique({
        where: { id: reportId },
        select: { id: true },
    });

    if (!existing) {
        throw new ChatError(
            "Chat report not found",
            404,
            "CHAT_REPORT_NOT_FOUND",
        );
    }

    const reviewedAt = new Date();
    const report = await prisma.chatReport.update({
        where: { id: reportId },
        data: {
            status: input.status,
            reviewedById: actor.userId,
            reviewedAt,
            resolutionNote:
                input.resolutionNote ??
                (input.status === "DISMISSED"
                    ? "Report dismissed by moderator"
                    : "Report resolved by moderator"),
        },
        include: {
            user: { select: { id: true, name: true } },
            reviewedBy: { select: { id: true, name: true } },
            message: {
                include: {
                    user: { select: { id: true, name: true } },
                },
            },
        },
    });

    return serializeReport(report, true);
}
