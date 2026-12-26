import type {
    Notification,
    NotificationType,
    Prisma,
} from "../../generated/prisma/client.js";

export interface CreateNotificationInput {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    data?: Prisma.InputJsonValue;
    dedupeKey?: string;
    matchId?: string;
}

export interface NotificationView {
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
}

export type NotificationRecord = Notification;
