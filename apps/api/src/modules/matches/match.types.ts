
import type { z } from "zod";

import { createMatchSchema, updateMatchSchema, listMatchesSchema, matchStatusSchema, matchFormatSchema } from "./match.schema.js";

export type CreateMatchInput = z.infer<typeof createMatchSchema>;

export type UpdateMatchInput = z.infer<typeof updateMatchSchema>;

export type ListMatchesQuery = z.infer<typeof listMatchesSchema>;

export type MatchStatusFilter = z.infer<typeof matchStatusSchema>;

export type MatchFormat = z.infer<typeof matchFormatSchema>;
