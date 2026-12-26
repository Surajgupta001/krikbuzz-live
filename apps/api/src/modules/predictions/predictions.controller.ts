import type { Request, Response, NextFunction } from "express";

import type { Role } from "../../generated/prisma/client.js";
import {
    createPrediction,
    getMyPredictionHistory,
    getMyPredictions,
    getPredictionForMatch,
    getPredictionSummary,
    updatePrediction,
} from "./predictions.service.js";
import {
    createPredictionSchema,
    predictionHistoryQuerySchema,
    predictionIdParamsSchema,
    predictionMatchParamsSchema,
    updatePredictionSchema,
} from "./predictions.schema.js";

function getAuth(res: Response) {
    const auth = res.locals.auth as
        | { userId: string; role: Role }
        | undefined;

    if (!auth) {
        throw new Error("Authenticated user is required");
    }

    return auth;
}

export async function createPredictionController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = predictionMatchParamsSchema.parse(req.params);
        const input = createPredictionSchema.parse(req.body);
        const prediction = await createPrediction(
            getAuth(res).userId,
            matchId,
            input,
        );

        res.status(201).json({
            success: true,
            message: "Prediction created successfully",
            prediction,
            data: prediction,
        });
    } catch (error) {
        next(error);
    }
}

export async function getMatchPredictionController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = predictionMatchParamsSchema.parse(req.params);
        const auth = res.locals.auth as
            | { userId: string; role: Role }
            | undefined;
        const data = await getPredictionForMatch(matchId, auth?.userId);

        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function getPredictionSummaryController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = predictionMatchParamsSchema.parse(req.params);
        const data = await getPredictionSummary(matchId);

        res.status(200).json({ success: true, data, summary: data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function getMyPredictionsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const data = await getMyPredictions(getAuth(res).userId);
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function getMyPredictionHistoryController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const query = predictionHistoryQuerySchema.parse(req.query);
        const result = await getMyPredictionHistory(getAuth(res).userId, query);

        res.status(200).json({
            success: true,
            data: result.data,
            predictions: result.data,
            pagination: result.pagination,
        });
    } catch (error) {
        next(error);
    }
}

export async function updatePredictionController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { predictionId } = predictionIdParamsSchema.parse(req.params);
        const input = updatePredictionSchema.parse(req.body);
        const prediction = await updatePrediction(
            getAuth(res).userId,
            predictionId,
            input,
        );

        res.status(200).json({
            success: true,
            message: "Prediction updated successfully",
            prediction,
            data: prediction,
        });
    } catch (error) {
        next(error);
    }
}
