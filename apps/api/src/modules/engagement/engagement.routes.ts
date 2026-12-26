import { Router } from "express";

import { authenticate } from "../auth/auth.middleware.js";
import {
    getMatchEngagementController,
    getMatchReactionsController,
    getUserEngagementController,
    sendReactionController,
} from "./engagement.controller.js";

export const engagementRouter = Router();

engagementRouter.get("/me", authenticate, getUserEngagementController);
engagementRouter.get(
    "/matches/:matchId/reactions",
    getMatchReactionsController,
);
engagementRouter.post(
    "/matches/:matchId/reactions",
    authenticate,
    sendReactionController,
);
engagementRouter.get(
    "/matches/:matchId",
    getMatchEngagementController,
);
