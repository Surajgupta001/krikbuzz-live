
import { z } from "zod";

export const createTeamSchema = z.object({
    name: z.string().trim().min(2).max(100),
    shortName: z.string().trim().min(2).max(10),
    country: z.string().trim().min(2).max(100),
    logo: z.string().url().optional().nullable(),
});

export const updateTeamSchema = createTeamSchema.partial();

export const listTeamsSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().optional(),
    country: z.string().trim().optional(),
});

export const teamIdSchema = z.object({
    id: z.string().uuid(),
});

export type CreateTeamInput = z.infer<typeof createTeamSchema>;
export type UpdateTeamInput = z.infer<typeof updateTeamSchema>;
export type ListTeamsInput = z.infer<typeof listTeamsSchema>;
