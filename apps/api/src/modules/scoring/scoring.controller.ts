import type { Request, Response, NextFunction } from "express";

import {
    recordBallSchema,
    scoringParamsSchema,
} from "./scoring.schema.js";

import {
    recordBall,
    getScorecard,
    undoLastBall,
} from "./scoring.service.js";

export async function recordBallController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { inningsId } = scoringParamsSchema.parse(req.params);
        const input = recordBallSchema.parse(req.body);

        const result = await recordBall(inningsId, input);

        res.status(201).json({
            success: true,
            message: "Delivery recorded successfully",
            ...result,
        });
    } catch (error) {
        next(error);
    }
}

export async function getScorecardController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { inningsId } = scoringParamsSchema.parse(req.params);
        const scorecard = await getScorecard(inningsId);

        res.status(200).json({
            success: true,
            scorecard,
        });
    } catch (error) {
        next(error);
    }
}

export async function undoLastBallController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { inningsId } = scoringParamsSchema.parse(req.params);
        const result = await undoLastBall(inningsId);

        res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        next(error);
    }
}