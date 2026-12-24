import { Router } from "express";
import { Role } from "../../generated/prisma/client.js";

import { authenticate, authorize } from "../auth/auth.middleware.js";

import {
    recordBallController,
    getScorecardController,
    undoLastBallController,
} from "./scoring.controller.js";

export const scoringRouter = Router();

scoringRouter.get(
    "/:inningsId/scorecard",
    getScorecardController,
);

scoringRouter.post(
    "/:inningsId/balls",
    authenticate,
    authorize(Role.ADMIN),
    recordBallController,
);

scoringRouter.delete(
    "/:inningsId/balls/latest",
    authenticate,
    authorize(Role.ADMIN),
    undoLastBallController,
);