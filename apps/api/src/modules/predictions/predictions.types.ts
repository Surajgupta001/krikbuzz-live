import type {
    MatchResultType,
    MatchStatus,
    PredictionStatus,
} from "../../generated/prisma/client.js";

export interface PredictionTeamInfo {
    id: string;
    name: string;
    shortName: string;
    country: string;
}

export interface PredictionMatchInfo {
    id: string;
    title: string;
    teamA: string;
    teamB: string;
    teamAId: string | null;
    teamBId: string | null;
    format: string;
    status: MatchStatus;
    scheduledAt: Date | null;
    resultType: MatchResultType | null;
    resultSummary: string | null;
    winnerTeamId: string | null;
    completedAt: Date | null;
    teamARecord: PredictionTeamInfo | null;
    teamBRecord: PredictionTeamInfo | null;
}

export interface PredictionRecord {
    id: string;
    userId: string;
    matchId: string;
    predictedWinnerTeamId: string;
    status: PredictionStatus;
    evaluatedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
}
