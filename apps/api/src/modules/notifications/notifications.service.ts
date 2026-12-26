import { prisma } from "../../lib/prisma.js";
import type {
    NotificationType,
    Prisma,
} from "../../generated/prisma/client.js";
import { emitToUser } from "../../realtime/emitters.js";
import { NotificationError } from "./notifications.errors.js";
import type {
    AdminCreateNotificationInput,
    NotificationListQuery,
} from "./notifications.schema.js";
import type { CreateNotificationInput } from "./notifications.types.js";

function serializeNotification(notification: {
    id: string;
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    data: Prisma.JsonValue | null;
    matchId: string | null;
    isRead: boolean;
    readAt: Date | null;
    createdAt: Date;
}) {
    return {
        id: notification.id,
        userId: notification.userId,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        data: notification.data,
        matchId: notification.matchId,
        isRead: notification.isRead,
        readAt: notification.readAt,
        createdAt: notification.createdAt,
    };
}

export async function getUnreadNotificationCount(userId: string) {
    return prisma.notification.count({
        where: { userId, isRead: false },
    });
}

async function emitUnreadCount(userId: string) {
    try {
        const unreadCount = await getUnreadNotificationCount(userId);
        emitToUser(userId, "notification:unread-count", { unreadCount });
    } catch {
        return;
    }
}

export async function createNotification(input: CreateNotificationInput) {
    if (input.dedupeKey) {
        const existing = await prisma.notification.findUnique({
            where: {
                userId_dedupeKey: {
                    userId: input.userId,
                    dedupeKey: input.dedupeKey,
                },
            },
        });

        if (existing) {
            return existing;
        }
    }

    try {
        const notification = await prisma.notification.create({
            data: {
                userId: input.userId,
                type: input.type,
                title: input.title,
                message: input.message,
                data: input.data,
                matchId: input.matchId,
                dedupeKey: input.dedupeKey,
            },
        });

        emitToUser(input.userId, "notification:new", {
            notification: serializeNotification(notification),
            unreadCount: await getUnreadNotificationCount(input.userId),
        });

        return notification;
    } catch (error) {
        if (
            input.dedupeKey &&
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
        ) {
            const existing = await prisma.notification.findUnique({
                where: {
                    userId_dedupeKey: {
                        userId: input.userId,
                        dedupeKey: input.dedupeKey,
                    },
                },
            });

            if (existing) return existing;
        }

        throw error;
    }
}

export async function createNotificationsForUsers(
    userIds: string[],
    input: Omit<CreateNotificationInput, "userId">,
) {
    const uniqueIds = [...new Set(userIds)];
    const created = [];

    for (const userId of uniqueIds) {
        created.push(
            await createNotification({
                ...input,
                userId,
            }),
        );
    }

    return created;
}

export async function getFanUserIds() {
    const users = await prisma.user.findMany({
        where: { role: "FAN" },
        select: { id: true },
    });

    return users.map((user) => user.id);
}

export async function notifyAllFans(
    input: Omit<CreateNotificationInput, "userId">,
) {
    const fanIds = await getFanUserIds();
    return createNotificationsForUsers(fanIds, input);
}

export async function notifyMatchStarted(matchId: string) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { id: true, title: true },
    });

    if (!match) return [];

    return notifyAllFans({
        type: "MATCH_STARTED",
        title: "Match started",
        message: `${match.title} has started.`,
        data: { matchId: match.id },
        matchId: match.id,
        dedupeKey: `match-started:${match.id}`,
    });
}

export async function notifyInningsStarted(innings: {
    id: string;
    matchId: string;
    inningsNumber: number;
}) {
    const match = await prisma.match.findUnique({
        where: { id: innings.matchId },
        select: { title: true },
    });

    if (!match) return [];

    return notifyAllFans({
        type: "INNINGS_STARTED",
        title: "Innings started",
        message: `Innings ${innings.inningsNumber} started in ${match.title}.`,
        data: {
            matchId: innings.matchId,
            inningsId: innings.id,
            inningsNumber: innings.inningsNumber,
        },
        matchId: innings.matchId,
        dedupeKey: `innings-started:${innings.id}`,
    });
}

export async function notifyWicketFallen(
    matchId: string,
    ball: {
        id: string;
        inningsId: string | null;
        dismissedPlayerId: string | null;
    },
) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { title: true },
    });

    if (!match) return [];

    return notifyAllFans({
        type: "WICKET_FALLEN",
        title: "Wicket fallen",
        message: `A wicket has fallen in ${match.title}.`,
        data: {
            matchId,
            ballId: ball.id,
            inningsId: ball.inningsId,
            dismissedPlayerId: ball.dismissedPlayerId,
        },
        matchId,
        dedupeKey: `wicket-fallen:${ball.id}`,
    });
}

export async function notifyMatchResult(match: {
    id: string;
    title: string;
    resultType: string | null;
    resultSummary: string | null;
}) {
    if (!match.resultType) return [];

    const result = await notifyAllFans({
        type: "MATCH_RESULT",
        title: "Match result",
        message:
            match.resultSummary ?? `${match.title} result is available.`,
        data: {
            matchId: match.id,
            resultType: match.resultType,
            resultSummary: match.resultSummary,
        },
        matchId: match.id,
        dedupeKey: `match-result:${match.id}:${match.resultType}`,
    });

    const completed = await notifyAllFans({
        type: "MATCH_COMPLETED",
        title: "Match completed",
        message: `${match.title} has completed.`,
        data: {
            matchId: match.id,
            resultType: match.resultType,
            resultSummary: match.resultSummary,
        },
        matchId: match.id,
        dedupeKey: `match-completed:${match.id}`,
    });

    return [...result, ...completed];
}

export async function notifyPlayerOfMatch(
    matchId: string,
    player: { id: string; name: string },
) {
    const match = await prisma.match.findUnique({
        where: { id: matchId },
        select: { title: true },
    });

    if (!match) return [];

    return notifyAllFans({
        type: "PLAYER_OF_MATCH",
        title: "Player of the Match",
        message: `${player.name} is the Player of the Match for ${match.title}.`,
        data: {
            matchId,
            playerId: player.id,
            playerName: player.name,
        },
        matchId,
        dedupeKey: `player-of-match:${matchId}:${player.id}`,
    });
}

export async function listNotifications(
    userId: string,
    query: NotificationListQuery,
) {
    const where: Prisma.NotificationWhereInput = {
        userId,
        ...(query.type ? { type: query.type } : {}),
        ...(query.unreadOnly ? { isRead: false } : {}),
    };
    const skip = (query.page - 1) * query.limit;

    const [notifications, total] = await prisma.$transaction([
        prisma.notification.findMany({
            where,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            skip,
            take: query.limit,
        }),
        prisma.notification.count({ where }),
    ]);

    const totalPages = Math.ceil(total / query.limit);

    return {
        data: notifications.map(serializeNotification),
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

export async function markNotificationRead(
    userId: string,
    notificationId: string,
) {
    const notification = await prisma.notification.findFirst({
        where: { id: notificationId, userId },
    });

    if (!notification) {
        throw new NotificationError(
            "Notification not found",
            404,
            "NOTIFICATION_NOT_FOUND",
        );
    }

    const updated = notification.isRead
        ? notification
        : await prisma.notification.update({
              where: { id: notificationId },
              data: { isRead: true, readAt: new Date() },
          });

    const unreadCount = await getUnreadNotificationCount(userId);
    emitToUser(userId, "notification:unread-count", { unreadCount });

    return {
        notification: serializeNotification(updated),
        unreadCount,
    };
}

export async function markAllNotificationsRead(userId: string) {
    const result = await prisma.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true, readAt: new Date() },
    });

    emitToUser(userId, "notification:unread-count", { unreadCount: 0 });

    return {
        updatedCount: result.count,
        unreadCount: 0,
    };
}

export async function deleteNotification(
    userId: string,
    notificationId: string,
) {
    const notification = await prisma.notification.findFirst({
        where: { id: notificationId, userId },
    });

    if (!notification) {
        throw new NotificationError(
            "Notification not found",
            404,
            "NOTIFICATION_NOT_FOUND",
        );
    }

    await prisma.notification.delete({ where: { id: notificationId } });
    await emitUnreadCount(userId);

    return { deleted: true, id: notificationId };
}

export async function createAdminNotification(
    input: AdminCreateNotificationInput,
) {
    const type = input.type;
    const payload: Omit<CreateNotificationInput, "userId"> = {
        type,
        title: input.title,
        message: input.message,
        data: input.data as Prisma.InputJsonValue | undefined,
        dedupeKey: input.dedupeKey,
        matchId: input.matchId,
    };

    if (input.matchId) {
        const match = await prisma.match.findUnique({
            where: { id: input.matchId },
            select: { id: true },
        });

        if (!match) {
            throw new NotificationError(
                "Match not found",
                404,
                "MATCH_NOT_FOUND",
            );
        }
    }

    if (input.userId) {
        const user = await prisma.user.findUnique({
            where: { id: input.userId },
            select: { id: true },
        });

        if (!user) {
            throw new NotificationError("User not found", 404, "USER_NOT_FOUND");
        }

        const notification = await createNotification({
            ...payload,
            userId: input.userId,
        });

        return {
            count: 1,
            notifications: [serializeNotification(notification)],
        };
    }

    const created = await notifyAllFans(payload);
    return {
        count: created.length,
        notifications: created.map(serializeNotification),
    };
}
