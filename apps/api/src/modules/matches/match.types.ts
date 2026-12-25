
import type { z } from "zod";

import {
    applyFollowOnSchema,
    createMatchSchema,
    finalizeMatchParamsSchema,
    finalizeMatchSchema,
    listMatchesSchema,
    matchFormatSchema,
    matchIdParamsSchema,
    matchStatusSchema,
    updateMatchSchema,
} from "./match.schema.js";

export type CreateMatchInput = z.infer<typeof createMatchSchema>;

export type UpdateMatchInput = z.infer<typeof updateMatchSchema>;

export type ListMatchesQuery = z.infer<typeof listMatchesSchema>;

export type MatchStatusFilter = z.infer<typeof matchStatusSchema>;

export type MatchFormat = z.infer<typeof matchFormatSchema>;

export type MatchIdParams = z.infer<typeof matchIdParamsSchema>;

export type FinalizeMatchInput = z.infer<typeof finalizeMatchSchema>;

export type FinalizeMatchParams = z.infer<typeof finalizeMatchParamsSchema>;

export type ApplyFollowOnInput = z.infer<typeof applyFollowOnSchema>;
