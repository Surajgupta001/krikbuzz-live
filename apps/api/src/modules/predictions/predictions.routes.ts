import { Router } from "express";

import {
    authenticate,
    optionalAuthenticate,
} from "../auth/auth.middleware.js";
import {
    createPredictionController,
    getMatchPredictionController,
    getMyPredictionHistoryController,
    getMyPredictionsController,
    getPredictionSummaryController,
    updatePredictionController,
} from "./predictions.controller.js";

export const predictionsRouter = Router();

predictionsRouter.get(
    "/me/history",
    authenticate,
    getMyPredictionHistoryController,
);
predictionsRouter.get("/me", authenticate, getMyPredictionsController);

predictionsRouter.get(
    "/:matchId/summary",
    getPredictionSummaryController,
);
predictionsRouter.get(
    "/:matchId",
    optionalAuthenticate,
    getMatchPredictionController,
);
predictionsRouter.post(
    "/:matchId",
    authenticate,
    createPredictionController,
);
predictionsRouter.patch(
    "/:predictionId",
    authenticate,
    updatePredictionController,
);
