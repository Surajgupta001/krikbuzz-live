import type { Request, Response, NextFunction } from "express";

import type { Role } from "../../generated/prisma/client.js";
import {
    adminCreateNotificationSchema,
    notificationIdParamsSchema,
    notificationListQuerySchema,
} from "./notifications.schema.js";
import {
    createAdminNotification,
    deleteNotification,
    getUnreadNotificationCount,
    listNotifications,
    markAllNotificationsRead,
    markNotificationRead,
} from "./notifications.service.js";

function getUserId(res: Response) {
    const auth = res.locals.auth as
        | { userId: string; role: Role }
        | undefined;

    if (!auth) {
        throw new Error("Authenticated user is required");
    }

    return auth.userId;
}

export async function listNotificationsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const query = notificationListQuerySchema.parse(req.query);
        const result = await listNotifications(getUserId(res), query);

        res.status(200).json({
            success: true,
            data: result.data,
            notifications: result.data,
            pagination: result.pagination,
        });
    } catch (error) {
        next(error);
    }
}

export async function getUnreadNotificationCountController(
    _req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const unreadCount = await getUnreadNotificationCount(getUserId(res));

        res.status(200).json({
            success: true,
            data: { unreadCount },
        });
    } catch (error) {
        next(error);
    }
}

export async function markNotificationReadController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { notificationId } = notificationIdParamsSchema.parse(req.params);
        const result = await markNotificationRead(
            getUserId(res),
            notificationId,
        );

        res.status(200).json({
            success: true,
            message: "Notification marked as read",
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

export async function markAllNotificationsReadController(
    _req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const result = await markAllNotificationsRead(getUserId(res));

        res.status(200).json({
            success: true,
            message: "All notifications marked as read",
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

export async function deleteNotificationController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { notificationId } = notificationIdParamsSchema.parse(req.params);
        const result = await deleteNotification(
            getUserId(res),
            notificationId,
        );

        res.status(200).json({
            success: true,
            message: "Notification deleted successfully",
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

export async function createAdminNotificationController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const input = adminCreateNotificationSchema.parse(req.body);
        const result = await createAdminNotification(input);

        res.status(201).json({
            success: true,
            message: "Notification created successfully",
            data: result,
            count: result.count,
            notifications: result.notifications,
        });
    } catch (error) {
        next(error);
    }
}
