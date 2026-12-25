import type { Request, Response, NextFunction } from "express";

import { createInningsSchema, getInningsParamsSchema, getMatchInningsParamsSchema } from "./innings.schema.js";

import { createInnings, declareInnings, getInningsById, getInningsByMatchId } from "./innings.service.js";

export async function createInningsController(req: Request, res: Response, next: NextFunction) {
    try {
        const input = createInningsSchema.parse(req.body);
        const innings = await createInnings(input);

        res.status(201).json({
            success: true,
            message: "Innings created successfully",
            innings,
        });
    } catch (error) {
        next(error);
    }
}

export async function getInningsController(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = getInningsParamsSchema.parse(req.params);
        const innings = await getInningsById(id);

        res.status(200).json({
            success: true,
            innings,
        });
    } catch (error) {
        next(error);
    }
}

export async function getMatchInningsController(req: Request, res: Response, next: NextFunction) {
    try {
        const { matchId } = getMatchInningsParamsSchema.parse(req.params);
        const innings = await getInningsByMatchId(matchId);

        res.status(200).json({
            success: true,
            innings,
        });
    } catch (error) {
        next(error);
    }
}

export async function declareInningsController(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = getInningsParamsSchema.parse(req.params);
        const innings = await declareInnings(id);

        res.status(200).json({
            success: true,
            message: "Innings declared successfully",
            innings,
        });
    } catch (error) {
        next(error);
    }
}