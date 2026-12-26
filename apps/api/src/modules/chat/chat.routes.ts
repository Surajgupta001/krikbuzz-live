import { Router } from "express";

import { authenticate } from "../auth/auth.middleware.js";
import {
    createChatMessageController,
    deleteChatMessageController,
    dismissChatReportController,
    listChatMessagesController,
    listChatReportsController,
    reportChatMessageController,
    updateChatReportController,
} from "./chat.controller.js";

export const chatRouter = Router();

chatRouter.get("/:matchId/reports", authenticate, listChatReportsController);
chatRouter.get(
    "/matches/:matchId/reports",
    authenticate,
    listChatReportsController,
);
chatRouter.patch(
    "/reports/:reportId",
    authenticate,
    updateChatReportController,
);
chatRouter.patch(
    "/reports/:reportId/status",
    authenticate,
    updateChatReportController,
);
chatRouter.post(
    "/reports/:reportId/dismiss",
    authenticate,
    dismissChatReportController,
);
chatRouter.get(
    "/matches/:matchId",
    listChatMessagesController,
);
chatRouter.post(
    "/matches/:matchId",
    authenticate,
    createChatMessageController,
);
chatRouter.delete(
    "/messages/:messageId",
    authenticate,
    deleteChatMessageController,
);
chatRouter.post(
    "/messages/:messageId/report",
    authenticate,
    reportChatMessageController,
);
chatRouter.get("/:matchId", listChatMessagesController);
chatRouter.post("/:matchId", authenticate, createChatMessageController);
chatRouter.delete(
    "/:messageId",
    authenticate,
    deleteChatMessageController,
);
chatRouter.post(
    "/:messageId/report",
    authenticate,
    reportChatMessageController,
);
