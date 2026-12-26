export type Role = "FAN" | "ADMIN";
export type MatchStatus = "SCHEDULED" | "LIVE" | "COMPLETED";
export type MatchFormat = "T20" | "ODI" | "TEST";
export type FormatFilter = MatchFormat | "ALL" | "OVERALL";
export type MatchResultType = "TEAM_A_WON" | "TEAM_B_WON" | "TIE" | "DRAW" | "NO_RESULT";
export type InningsStatus = "IN_PROGRESS" | "COMPLETED";
export type PlayerRole = "BATSMAN" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
export type ExtraType = "NONE" | "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE" | "PENALTY";
export type WicketType =
    | "BOWLED"
    | "CAUGHT"
    | "LBW"
    | "RUN_OUT"
    | "STUMPED"
    | "HIT_WICKET"
    | "RETIRED_OUT"
    | "OBSTRUCTING_FIELD"
    | "OTHER";
export type PredictionStatus = "PENDING" | "CORRECT" | "INCORRECT";
export type ReportStatus = "OPEN" | "RESOLVED" | "DISMISSED";
export type ReactionType =
    | "SIX"
    | "FOUR"
    | "WICKET"
    | "AMAZING"
    | "SUPPORT_TEAM_A"
    | "SUPPORT_TEAM_B";
export type NotificationType =
    | "MATCH_STARTED"
    | "MATCH_COMPLETED"
    | "INNINGS_STARTED"
    | "WICKET_FALLEN"
    | "MATCH_RESULT"
    | "PREDICTION_RESULT"
    | "PLAYER_OF_MATCH"
    | "GENERAL";

export interface User {
    id: string;
    name: string;
    email: string;
    role: Role;
    createdAt: string;
}

export interface Pagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

export interface Team {
    id: string;
    name: string;
    shortName: string;
    country: string;
    logo: string | null;
    createdAt?: string;
    updatedAt?: string;
    _count?: { players: number };
}

export interface TeamMini {
    id: string;
    name: string;
    shortName: string;
}

export interface TeamProfile {
    id: string;
    name: string;
    shortName: string;
    country: string;
    logo: string | null;
    createdAt?: string;
}

export interface Player {
    id: string;
    name: string;
    fullName: string | null;
    country: string;
    dateOfBirth?: string | null;
    role: PlayerRole;
    battingStyle: string | null;
    bowlingStyle: string | null;
    image: string | null;
    teamId: string | null;
    team?: Team | null;
    createdAt?: string;
    updatedAt?: string;
}

export interface PlayerMini {
    id: string;
    name: string;
    fullName: string | null;
    country: string;
    role: PlayerRole;
    image?: string | null;
    team: TeamMini | null;
}

export interface PlayerProfile {
    id: string;
    name: string;
    fullName: string | null;
    country: string;
    dateOfBirth: string | null;
    role: PlayerRole | string;
    battingStyle: string | null;
    bowlingStyle: string | null;
    image: string | null;
    teamId: string | null;
    team: TeamProfile | null;
}

export interface Innings {
    id: string;
    matchId: string;
    inningsNumber: number;
    battingTeamId: string;
    bowlingTeamId: string;
    totalRuns: number;
    wickets: number;
    legalBalls: number;
    target: number | null;
    isDeclared: boolean;
    strikerId: string | null;
    nonStrikerId: string | null;
    currentBowlerId: string | null;
    status: InningsStatus;
    createdAt?: string;
    updatedAt?: string;
    battingTeam: Team;
    bowlingTeam: Team;
    striker: Player | null;
    nonStriker: Player | null;
    currentBowler: Player | null;
}

export interface Match {
    id: string;
    title: string;
    teamA: string;
    teamB: string;
    teamAId: string | null;
    teamBId: string | null;
    venue: string | null;
    format: MatchFormat | string;
    testDays: number;
    status: MatchStatus;
    scheduledAt: string | null;
    resultType: MatchResultType | null;
    resultSummary: string | null;
    winnerTeamId: string | null;
    playerOfMatchId?: string | null;
    completedAt: string | null;
    createdAt: string;
    updatedAt: string;
    teamARecord?: Team | null;
    teamBRecord?: Team | null;
    teamAIdSnapshot?: never;
}

export interface MatchDetails extends Match {
    innings: Innings[];
    teamARecord: Team | null;
    teamBRecord: Team | null;
    playerOfMatch?: PlayerMini | null;
    winnerTeam?: Team | null;
}

export interface NotificationItem {
    id: string;
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    data: unknown;
    matchId: string | null;
    isRead: boolean;
    readAt: string | null;
    createdAt: string;
}

export interface ReactionCounts {
    total: number;
    byType: Record<ReactionType, number>;
    supportTeamA: number;
    supportTeamB: number;
}

export interface ChatMessage {
    id: string;
    matchId: string;
    userId: string;
    text: string;
    user: {
        id: string;
        name: string;
        role: Role;
    };
    createdAt: string;
}

export interface ChatReport {
    id: string;
    messageId: string;
    matchId: string;
    reason: string;
    status: ReportStatus;
    resolutionNote: string | null;
    createdAt: string;
    updatedAt: string;
    reviewedAt: string | null;
    reviewedBy: { id: string; name: string } | null;
    reporter?: { id: string; name: string };
    message: {
        id: string;
        text: string;
        isDeleted: boolean;
        createdAt: string;
        user: { id: string; name: string };
    };
}

export interface Prediction {
    id: string;
    userId: string;
    matchId: string;
    predictedWinnerTeamId: string;
    predictedWinner: {
        id: string;
        name: string;
        shortName: string;
        country: string;
    };
    status: PredictionStatus;
    isCorrect: boolean | null;
    evaluatedAt: string | null;
    createdAt: string;
    updatedAt: string;
    match: {
        id: string;
        title: string;
        teamA: string;
        teamB: string;
        teamAId: string | null;
        teamBId: string | null;
        format: string;
        status: MatchStatus;
        scheduledAt: string | null;
        resultType: MatchResultType | null;
        resultSummary: string | null;
        winnerTeamId: string | null;
        completedAt: string | null;
    };
}

export interface PredictionSummary {
    matchId: string;
    matchTitle: string;
    format: string;
    status: MatchStatus;
    scheduledAt: string | null;
    completedAt: string | null;
    resultType: MatchResultType | null;
    resultSummary: string | null;
    winnerTeamId: string | null;
    locked: boolean;
    predictionDeadline: string | null;
    totalPredictions: number;
    participants: number;
    distribution: Array<{
        teamId: string;
        teamName: string;
        shortName: string;
        predictions: number;
        percentage: number;
    }>;
    teamAPercent: number;
    teamBPercent: number;
}

export interface PredictionStats {
    totalPredictions: number;
    pendingPredictions: number;
    correctPredictions: number;
    incorrectPredictions: number;
    settledPredictions: number;
    predictionAccuracy: number;
}

export interface EngagementOverview {
    userId: string;
    totalPredictions: number;
    correctPredictions: number;
    incorrectPredictions: number;
    pendingPredictions: number;
    settledPredictions: number;
    predictionAccuracy: number;
    totalChatMessages: number;
    deletedChatMessages: number;
    reactionsSent: number;
    reactionBreakdown: Record<ReactionType, number>;
    totalEngagementActions: number;
    recentEngagementActivity: Array<{
        type: "PREDICTION" | "CHAT_MESSAGE" | "REACTION";
        id: string;
        timestamp: string;
        matchId: string;
        matchTitle: string;
        status?: PredictionStatus;
        predictedWinnerTeamId?: string;
        text?: string;
        reaction?: ReactionType;
        count?: number;
    }>;
}
