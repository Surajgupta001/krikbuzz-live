
import { z } from "zod";

export const matchStatusSchema = z.enum(["SCHEDULED", "LIVE", "COMPLETED"]);

export const matchFormatSchema = z.enum(["T20", "ODI", "TEST"]);

const teamIdSchema = z.string().uuid("Invalid team ID");

// Create match validation
export const createMatchSchema = z.object({
    title: z.string().trim().min(3).max(120),

    teamAId: teamIdSchema,
    teamBId: teamIdSchema,

    venue: z.string().trim().max(120).optional(),

    format: matchFormatSchema.default("T20"),

    scheduledAt: z.coerce.date().optional(),
}).strict().refine(
    (data) => data.teamAId !== data.teamBId, {
    message: "Team A and Team B must be different",
    path: ["teamBId"],
});

// Update match validation
export const updateMatchSchema = z.object({
    title: z.string().trim().min(3).max(120).optional(),

    teamAId: teamIdSchema.optional(),
    teamBId: teamIdSchema.optional(),

    venue: z.string().trim().max(120).nullable().optional(),

    scheduledAt: z.coerce.date().nullable().optional(),
    status: matchStatusSchema.optional(),
    format: matchFormatSchema.optional(),
}).strict().refine(
    (data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
}).refine((data) => (data.teamAId === undefined) === (data.teamBId === undefined), {
    message: "Both teamAId and teamBId must be provided together",
    path: ["teamAId"],
}).refine((data) => data.teamAId === undefined || data.teamAId !== data.teamBId, {
    message: "Team A and Team B must be different",
    path: ["teamBId"],
});

// List matches validation
export const listMatchesSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(50).default(10),

    status: matchStatusSchema.optional(),
});
