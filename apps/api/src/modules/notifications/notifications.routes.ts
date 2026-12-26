import { Router } from "express";

import { Role } from "../../generated/prisma/client.js";
import { authenticate, authorize } from "../auth/auth.middleware.js";
import {
    createAdminNotificationController,
    deleteNotificationController,
    getUnreadNotificationCountController,
    listNotificationsController,
    markAllNotificationsReadController,
    markNotificationReadController,
} from "./notifications.controller.js";

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get("/", listNotificationsController);
notificationsRouter.get(
    "/unread-count",
    getUnreadNotificationCountController,
);
notificationsRouter.get(
    "/unread",
    getUnreadNotificationCountController,
);
notificationsRouter.patch(
    "/read-all",
    markAllNotificationsReadController,
);
notificationsRouter.patch(
    "/mark-all-read",
    markAllNotificationsReadController,
);
notificationsRouter.patch(
    "/:notificationId/read",
    markNotificationReadController,
);
notificationsRouter.delete(
    "/:notificationId",
    deleteNotificationController,
);
notificationsRouter.post(
    "/",
    authorize(Role.ADMIN),
    createAdminNotificationController,
);
