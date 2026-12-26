import type { Request, Response, NextFunction } from "express";

import { StatisticsError } from "./statistics.errors.js";
import {
    assignPlayerOfMatchSchema,
    battingLeaderboardQuerySchema,
    bowlingLeaderboardQuerySchema,
    fieldingLeaderboardQuerySchema,
    leaderboardDisciplineSchema,
    matchIdParamsSchema,
    matchInningsParamsSchema,
    playerIdParamsSchema,
    playerMatchesQuerySchema,
    playerRecentPerformancesQuerySchema,
    playerStatisticsQuerySchema,
    teamIdParamsSchema,
    teamMatchesQuerySchema,
    teamStatisticsQuerySchema,
} from "./statistics.schema.js";
import { getPlayerBattingStatistics } from "./services/batting-statistics.service.js";
import { getPlayerBowlingStatistics } from "./services/bowling-statistics.service.js";
import { getPlayerFieldingStatistics } from "./services/fielding-statistics.service.js";
import { getPlayerCareerProfile } from "./services/player-statistics.service.js";
import {
    getPlayerMatchHistory,
    getPlayerRecentPerformances,
} from "./services/recent-performances.service.js";
import {
    getTeamMatchHistory,
    getTeamStatistics,
} from "./services/team-statistics.service.js";
import {
    getInningsAnalytics,
    getMatchAnalytics,
    getMatchFallOfWickets,
    getMatchOvers,
    getMatchPartnerships,
} from "./services/match-analytics.service.js";
import { getLeaderboard } from "./services/leaderboard.service.js";
import { assignPlayerOfMatch } from "./services/player-of-match.service.js";

export async function getPlayerCareerController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { playerId } = playerIdParamsSchema.parse(req.params);
        const query = playerStatisticsQuerySchema.parse(req.query);
        const data = await getPlayerCareerProfile(playerId, query.format);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getPlayerBattingController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { playerId } = playerIdParamsSchema.parse(req.params);
        const query = playerStatisticsQuerySchema.parse(req.query);
        const data = await getPlayerBattingStatistics(
            playerId,
            query.format,
        );
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getPlayerBowlingController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { playerId } = playerIdParamsSchema.parse(req.params);
        const query = playerStatisticsQuerySchema.parse(req.query);
        const data = await getPlayerBowlingStatistics(
            playerId,
            query.format,
        );
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getPlayerFieldingController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { playerId } = playerIdParamsSchema.parse(req.params);
        const query = playerStatisticsQuerySchema.parse(req.query);
        const data = await getPlayerFieldingStatistics(
            playerId,
            query.format,
        );
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getPlayerRecentPerformancesController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { playerId } = playerIdParamsSchema.parse(req.params);
        const query = playerRecentPerformancesQuerySchema.parse(
            req.query,
        );
        const data = await getPlayerRecentPerformances(playerId, {
            format: query.format,
            limit: query.limit,
        });
        res.status(200).json({
            success: true,
            filters: {
                format: query.format ?? null,
                limit: query.limit,
            },
            data,
        });
    } catch (error) {
        next(error);
    }
}

export async function getPlayerMatchesController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { playerId } = playerIdParamsSchema.parse(req.params);
        const query = playerMatchesQuerySchema.parse(req.query);
        const result = await getPlayerMatchHistory(playerId, {
            format: query.format,
            page: query.page,
            limit: query.limit,
        });
        res.status(200).json({ success: true, ...result });
    } catch (error) {
        next(error);
    }
}

export async function getTeamStatisticsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { teamId } = teamIdParamsSchema.parse(req.params);
        const query = teamStatisticsQuerySchema.parse(req.query);
        const data = await getTeamStatistics(teamId, query);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getTeamMatchesController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { teamId } = teamIdParamsSchema.parse(req.params);
        const query = teamMatchesQuerySchema.parse(req.query);
        const result = await getTeamMatchHistory(teamId, query);
        res.status(200).json({ success: true, ...result });
    } catch (error) {
        next(error);
    }
}

export async function getMatchAnalyticsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = matchIdParamsSchema.parse(req.params);
        const data = await getMatchAnalytics(matchId);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getInningsAnalyticsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId, inningsId } = matchInningsParamsSchema.parse(
            req.params,
        );
        const data = await getInningsAnalytics(matchId, inningsId);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getMatchPartnershipsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = matchIdParamsSchema.parse(req.params);
        const data = await getMatchPartnerships(matchId);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getMatchFallOfWicketsController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = matchIdParamsSchema.parse(req.params);
        const data = await getMatchFallOfWickets(matchId);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getMatchOversController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = matchIdParamsSchema.parse(req.params);
        const data = await getMatchOvers(matchId);
        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
}

export async function getLeaderboardController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const discipline = leaderboardDisciplineSchema.parse(
            req.params.discipline,
        );

        switch (discipline) {
            case "batting": {
                const query = battingLeaderboardQuerySchema.parse(
                    req.query,
                );
                const result = await getLeaderboard("batting", query);
                res.status(200).json({ success: true, ...result });
                return;
            }
            case "bowling": {
                const query = bowlingLeaderboardQuerySchema.parse(
                    req.query,
                );
                const result = await getLeaderboard("bowling", query);
                res.status(200).json({ success: true, ...result });
                return;
            }
            case "fielding": {
                const query = fieldingLeaderboardQuerySchema.parse(
                    req.query,
                );
                const result = await getLeaderboard("fielding", query);
                res.status(200).json({ success: true, ...result });
                return;
            }
            default:
                throw new StatisticsError(
                    "Invalid leaderboard discipline",
                    400,
                    "INVALID_DISCIPLINE",
                );
        }
    } catch (error) {
        next(error);
    }
}

export async function assignPlayerOfMatchController(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { matchId } = matchIdParamsSchema.parse(req.params);
        const input = assignPlayerOfMatchSchema.parse(req.body);
        const result = await assignPlayerOfMatch(matchId, input);

        res.status(200).json({
            success: true,
            message:
                input.playerId === null
                    ? "Player of the Match cleared successfully"
                    : "Player of the Match assigned successfully",
            match: result.match,
            playerOfMatch: result.playerOfMatch,
        });
    } catch (error) {
        next(error);
    }
}
