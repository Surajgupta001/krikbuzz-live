
import type {Request, Response, NextFunction} from "express";
import { z } from "zod";
import {applyFollowOnSchema, createMatchSchema, finalizeMatchParamsSchema, finalizeMatchSchema, listMatchesSchema, matchIdParamsSchema, updateMatchSchema} from "./match.schema.js";
import {createMatch, getMatches, getMatchById, updateMatch } from "./match.service.js";
import { applyFollowOn } from "../innings/innings.service.js";
import { finalizeMatch, getMatchResult } from "./match-result.service.js";

/**
 * Create a new match.
 * ADMIN only.
 */
export async function createMatchController(req: Request, res: Response, next: NextFunction) {
    try {
        const input = createMatchSchema.parse(req.body);

        const match = await createMatch(input);

        res.status(201).json({
            success: true,
            message: "Match created successfully",
            match,
        });
    } catch (error) {
        next(error);
    }
}

/**
 * Get paginated matches.
 * Public endpoint.
 */
export async function listMatchesController(req: Request, res: Response, next: NextFunction) {
    try {
        const query = listMatchesSchema.parse(req.query);

        const result = await getMatches(query);

        res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        next(error);
    }
}

/**
 * Get match details.
 * Public endpoint.
 */
export async function getMatchController(req: Request, res: Response, next: NextFunction) {
    try {
        const id = z.string().uuid().parse(req.params.id);

        const match = await getMatchById(id);

        if (!match) {
            res.status(404).json({
                success: false,
                error: {
                    code: "MATCH_NOT_FOUND",
                    message: "Match not found",
                },
            });
            return;
        }

        res.status(200).json({
            success: true,
            match,
        });
    } catch (error) {
        next(error);
    }
}

/**
 * Update match information.
 * ADMIN only.
 */
export async function updateMatchController(req: Request, res: Response, next: NextFunction) {
    try {
        const id = z.string().uuid().parse(req.params.id);

        const input = updateMatchSchema.parse(req.body);

        const match = await updateMatch(id, input);

        res.status(200).json({
            success: true,
            message: "Match updated successfully",
            match,
        });
    } catch (error) {
        next(error);
    }
}

export async function applyFollowOnController(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = matchIdParamsSchema.parse(req.params);
        const players = applyFollowOnSchema.parse(req.body);
        const innings = await applyFollowOn(id, players);

        res.status(201).json({
            success: true,
            message: "Follow-on applied successfully",
            innings,
        });
    } catch (error) {
        next(error);
    }
}

export async function getMatchResultController(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = matchIdParamsSchema.parse(req.params);
        const result = await getMatchResult(id);
        res.status(200).json({ success: true, result });
    } catch (error) {
        next(error);
    }
}

export async function finalizeMatchController(req: Request, res: Response, next: NextFunction) {
    try {
        const { id, resultType } = finalizeMatchParamsSchema.parse(req.params);
        const { summary } = finalizeMatchSchema.parse(req.body);

        const match = await finalizeMatch(
            id,
            resultType === "draw" ? "DRAW" : "NO_RESULT",
            summary,
        );
        res.status(200).json({
            success: true,
            message: "Match finalized successfully",
            match,
        });
    } catch (error) {
        next(error);
    }
}
