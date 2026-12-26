import { z } from "zod";

import { NotificationType } from "../../generated/prisma/client.js";

const notificationTypeSchema = z.enum(NotificationType);

export const notificationIdParamsSchema = z.object({
    notificationId: z.string().uuid(),
});

export const notificationListQuerySchema = z
    .object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(20),
        type: notificationTypeSchema.optional(),
        unreadOnly: z
            .enum(["true", "false"])
            .transform((value) => value === "true")
            .optional(),
        unread: z
            .enum(["true", "false"])
            .transform((value) => value === "true")
            .optional(),
        isRead: z
            .enum(["true", "false"])
            .transform((value) => value === "true")
            .optional(),
    })
    .transform((value) => ({
        page: value.page,
        limit: value.limit,
        type: value.type,
        unreadOnly:
            value.unreadOnly ??
            value.unread ??
            (value.isRead === undefined ? undefined : !value.isRead),
    }));

export const adminCreateNotificationSchema = z.object({
    userId: z.string().uuid().optional(),
    matchId: z.string().uuid().optional(),
    type: notificationTypeSchema.default(NotificationType.GENERAL),
    title: z.string().trim().min(1).max(120),
    message: z.string().trim().min(1).max(500),
    data: z.record(z.string(), z.unknown()).optional(),
    dedupeKey: z.string().trim().min(1).max(160).optional(),
});

export type NotificationListQuery = z.infer<
    typeof notificationListQuerySchema
>;
export type AdminCreateNotificationInput = z.infer<
    typeof adminCreateNotificationSchema
>;
