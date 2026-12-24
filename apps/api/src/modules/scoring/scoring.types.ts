import type { z } from "zod";
import type {
    recordBallSchema,
    scoringParamsSchema,
} from "./scoring.schema.js";

export type RecordBallInput = z.infer<typeof recordBallSchema>;

export type ScoringParams = z.infer<
    typeof scoringParamsSchema
>;