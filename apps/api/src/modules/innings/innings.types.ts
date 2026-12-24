import type { z } from "zod";
import type { createInningsSchema, getInningsParamsSchema, getMatchInningsParamsSchema } from "./innings.schema.js";

export type CreateInningsInput = z.infer<typeof createInningsSchema>;
export type GetInningsParams = z.infer<typeof getInningsParamsSchema>;
export type GetMatchInningsParams = z.infer<typeof getMatchInningsParamsSchema>;