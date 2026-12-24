
import { z } from "zod";

export const playerRoleValues = [
    "BATSMAN",
    "BOWLER",
    "ALL_ROUNDER",
    "WICKET_KEEPER",
] as const;

export const createPlayerSchema = z.object({
    name: z.string().trim().min(2).max(100),
    fullName: z.string().trim().max(150).optional().nullable(),
    country: z.string().trim().min(2).max(100),
    dateOfBirth: z.coerce.date().optional().nullable(),
    role: z.enum(playerRoleValues),
    battingStyle: z.string().trim().max(50).optional().nullable(),
    bowlingStyle: z.string().trim().max(100).optional().nullable(),
    image: z.string().url().optional().nullable(),
    teamId: z.string().uuid().optional().nullable(),
}).strict();

export const updatePlayerSchema = createPlayerSchema.partial().strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field must be provided" },
);

export const listPlayersSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().optional(),
    country: z.string().trim().optional(),
    role: z.enum(playerRoleValues).optional(),
    teamId: z.string().uuid().optional(),
});

export const assignPlayerTeamSchema = z.object({
    teamId: z.string().uuid().nullable(),
});

export const playerIdSchema = z.object({
    id: z.string().uuid(),
});

export type CreatePlayerInput = z.infer<typeof createPlayerSchema>;
export type UpdatePlayerInput = z.infer<typeof updatePlayerSchema>;
export type ListPlayersInput = z.infer<typeof listPlayersSchema>;
