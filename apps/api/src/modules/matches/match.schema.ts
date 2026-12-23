
import { z } from "zod";

export const matchStatusSchema = z.enum(["SCHEDULED", "LIVE", "COMPLETED"]);

export const matchFormatSchema = z.enum(["T20", "ODI", "TEST"]);

// Create match validation
export const createMatchSchema = z.object({
    title: z.string().trim().min(3).max(120),
    teamA: z.string().trim().min(2).max(60),
    teamB: z.string().trim().min(2).max(60),
    venue: z.string().trim().max(120).optional(),
    format: matchFormatSchema.default("T20"),
    scheduledAt: z.coerce.date().optional(),
}).refine(
    (data) => data.teamA.toLowerCase() !== data.teamB.toLowerCase(), {
    message: "Team A and Team B must be different",
    path: ["teamB"],
});

// Update match validation
export const updateMatchSchema = z.object({
    title: z.string().trim().min(3).max(120).optional(),
    venue: z.string().trim().max(120).nullable().optional(),
    scheduledAt: z.coerce.date().nullable().optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
});

// List matches validation

export const listMatchesSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    status: matchStatusSchema.optional(),
});

