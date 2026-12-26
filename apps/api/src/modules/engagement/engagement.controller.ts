import type { Request, Response, NextFunction } from "express";

import type { Role } from "../../generated/prisma/client.js";
import {
    engagementMatchParamsSchema,
    sendReactionSchema,
} from "./engagement.schema.js";
import {
    getMatchEngagement,
    getMatchReactionSummary,
    getUserEngagement,
} from "./engagement.service.js";
import { sendReaction } from "./reactions.service.js";

function getUserId(res: Response) {
    const auth = res.locals.auth as
        | { userId: string; role: Role }
        | undefined;

    if (!auth) {
        throw new Error("Authenticated user is required");
    }

    return auth.userId;
}

export async function getUserEngagementController(
    _req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const data = await getUserEngagement(getUserId(res));
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function getMatchEngagementController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = engagementMatchParamsSchema.parse(req.params);
        const data = await getMatchEngagement(matchId);
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function getMatchReactionsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = engagementMatchParamsSchema.parse(req.params);
        const data = await getMatchReactionSummary(matchId);
        res.status(200).json({ success: true, data, ...data });
    } catch (error) {
        next(error);
    }
}

export async function sendReactionController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = engagementMatchParamsSchema.parse(req.params);
        const input = sendReactionSchema.parse(req.body);
        const data = await sendReaction(
            getUserId(res),
            matchId,
            input.reaction,
        );

        res.status(201).json({
            success: true,
            message: "Reaction sent successfully",
            data,
            ...data,
        });
    } catch (error) {
        next(error);
    }
}
