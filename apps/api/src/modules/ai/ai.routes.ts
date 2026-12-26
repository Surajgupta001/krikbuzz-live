import { Router } from "express";

import { Role } from "../../generated/prisma/client.js";
import {
    authenticate,
    authorize,
    optionalAuthenticate,
} from "../auth/auth.middleware.js";
import {
    askMatchController,
    createConversationController,
    deleteConversationController,
    generateCommentaryController,
    generateInningsSummaryController,
    generateMatchInsightsController,
    getConversationController,
    getInningsSummaryController,
    getMatchInsightsController,
    listCommentaryController,
    listConversationsController,
} from "./ai.controller.js";

export const aiRouter = Router();

aiRouter.get(
    "/matches/:matchId/commentary",
    optionalAuthenticate,
    listCommentaryController,
);
aiRouter.post(
    "/matches/:matchId/commentary/:ballId/generate",
    authenticate,
    authorize(Role.ADMIN),
    generateCommentaryController,
);

aiRouter.post(
    "/matches/:matchId/ask",
    authenticate,
    askMatchController,
);
aiRouter.get(
    "/matches/:matchId/conversations",
    authenticate,
    listConversationsController,
);
aiRouter.post(
    "/matches/:matchId/conversations",
    authenticate,
    createConversationController,
);

aiRouter.get(
    "/conversations/:conversationId",
    authenticate,
    getConversationController,
);
aiRouter.delete(
    "/conversations/:conversationId",
    authenticate,
    deleteConversationController,
);

aiRouter.get(
    "/matches/:matchId/innings/:inningsId/summary",
    optionalAuthenticate,
    getInningsSummaryController,
);
aiRouter.post(
    "/matches/:matchId/innings/:inningsId/summary/generate",
    authenticate,
    authorize(Role.ADMIN),
    generateInningsSummaryController,
);

aiRouter.get(
    "/matches/:matchId/insights",
    optionalAuthenticate,
    getMatchInsightsController,
);
aiRouter.post(
    "/matches/:matchId/insights/generate",
    authenticate,
    authorize(Role.ADMIN),
    generateMatchInsightsController,
);
