import { z } from "zod";

export const createInningsSchema = z
    .object({
        matchId: z.string().uuid(),
        battingTeamId: z.string().uuid(),
        bowlingTeamId: z.string().uuid(),
        strikerId: z.string().uuid(),
        nonStrikerId: z.string().uuid(),
        currentBowlerId: z.string().uuid(),
    })
    .strict()
    .refine((data) => data.battingTeamId !== data.bowlingTeamId, {
        message: "Batting and bowling teams must be different",
        path: ["bowlingTeamId"],
    })
    .refine((data) => data.strikerId !== data.nonStrikerId, {
        message: "Opening batters must be different players",
        path: ["nonStrikerId"],
    });

export const getInningsParamsSchema = z.object({
    id: z.string().uuid(),
});

export const getMatchInningsParamsSchema = z.object({
    matchId: z.string().uuid(),
});