import type { ReactionType } from "../../generated/prisma/client.js";

export interface ReactionCounts {
    total: number;
    byType: Record<ReactionType, number>;
    supportTeamA: number;
    supportTeamB: number;
}
