
import type { Request, Response, NextFunction } from "express";
import { createTeamSchema, listTeamsSchema, teamIdSchema, updateTeamSchema } from "./team.schema.js";
import { createTeam, deleteTeam, getTeamById, getTeamPlayers, getTeams, updateTeam } from "./team.service.js";

function handleError(error: unknown, next: NextFunction) {
    if (error instanceof Error) {
        if (error.message.includes("already exists") || error.message.includes("already uses")) {
            return next(Object.assign(new Error(error.message), { statusCode: 409 }));
        }

        if (error.message === "Team not found.") {
            return next(Object.assign(new Error(error.message), { statusCode: 404 }));
        }
    }

    return next(error);
}

export async function createTeamController(req: Request, res: Response, next: NextFunction) {
    try {
        const input = createTeamSchema.parse(req.body);
        const team = await createTeam(input);

        return res.status(201).json({
            success: true,
            message: "Team created successfully.",
            data: team,
        });
    } catch (error) {
        return handleError(error, next);
    }
}

export async function getTeamsController(req: Request, res: Response, next: NextFunction) {
    try {
        const query = listTeamsSchema.parse(req.query);
        const result = await getTeams(query);

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        return next(error);
    }
}

export async function getTeamByIdController(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = teamIdSchema.parse(req.params);
        const team = await getTeamById(id);

        return res.status(200).json({ success: true, data: team });
    } catch (error) {
        return handleError(error, next);
    }
}

export async function updateTeamController(req: Request, res: Response, next: NextFunction ) {
    try {
        const { id } = teamIdSchema.parse(req.params);
        const input = updateTeamSchema.parse(req.body);
        const team = await updateTeam(id, input);

        return res.status(200).json({
            success: true,
            message: "Team updated successfully.",
            data: team,
        });
    } catch (error) {
        return handleError(error, next);
    }
}

export async function deleteTeamController(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = teamIdSchema.parse(req.params);
        const result = await deleteTeam(id);

        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return handleError(error, next);
    }
}

export async function getTeamPlayersController(req: Request, res: Response, next: NextFunction) {
    try {
        const { id } = teamIdSchema.parse(req.params);
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

        const result = await getTeamPlayers(id, page, limit);

        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return handleError(error, next);
    }
}
