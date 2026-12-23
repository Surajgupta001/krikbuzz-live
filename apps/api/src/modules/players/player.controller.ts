
import type { Request, Response, NextFunction } from "express";

import { assignPlayerTeamSchema, createPlayerSchema, listPlayersSchema, playerIdSchema, updatePlayerSchema } from "./player.schema.js";

import { assignPlayerToTeam, createPlayer, deletePlayer, getPlayerById, getPlayers, updatePlayer } from "./player.service.js";

function handleError(error: unknown, next: NextFunction) {
    if (error instanceof Error) {
        if (error.message === "Player not found." || error.message === "Team not found.") {
            return next(Object.assign(new Error(error.message), { statusCode: 404 }));
        }
    }

    return next(error);
}

export async function createPlayerController(req: Request, res: Response, next: NextFunction) {
    try {
        const input = createPlayerSchema.parse(req.body);
        const player = await createPlayer(input);

        return res.status(201).json({
            success: true,
            message: "Player created successfully.",
            data: player,
        });
    } catch (error) {
        return handleError(error, next);
    }
}

export async function getPlayersController(req: Request, res: Response, next: NextFunction) {
    try {
        const query = listPlayersSchema.parse(req.query);
        const result = await getPlayers(query);

        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return next(error);
    }
}

export async function getPlayerByIdController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { id } = playerIdSchema.parse(req.params);
        const player = await getPlayerById(id);

        return res.status(200).json({ success: true, data: player });
    } catch (error) {
        return handleError(error, next);
    }
}

export async function updatePlayerController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { id } = playerIdSchema.parse(req.params);
        const input = updatePlayerSchema.parse(req.body);
        const player = await updatePlayer(id, input);

        return res.status(200).json({
            success: true,
            message: "Player updated successfully.",
            data: player,
        });
    } catch (error) {
        return handleError(error, next);
    }
}

export async function deletePlayerController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { id } = playerIdSchema.parse(req.params);
        const result = await deletePlayer(id);

        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return handleError(error, next);
    }
}

export async function assignPlayerTeamController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { id } = playerIdSchema.parse(req.params);
        const { teamId } = assignPlayerTeamSchema.parse(req.body);

        const player = await assignPlayerToTeam(id, teamId);

        return res.status(200).json({
            success: true,
            message: teamId
                ? "Player assigned to team successfully."
                : "Player removed from team successfully.",
            data: player,
        });
    } catch (error) {
        return handleError(error, next);
    }
}
