import { Router } from "express";

import {
    getInningsAnalyticsController,
    getLeaderboardController,
    getMatchAnalyticsController,
    getMatchFallOfWicketsController,
    getMatchOversController,
    getMatchPartnershipsController,
    getPlayerBattingController,
    getPlayerBowlingController,
    getPlayerCareerController,
    getPlayerFieldingController,
    getPlayerMatchesController,
    getPlayerRecentPerformancesController,
    getTeamMatchesController,
    getTeamStatisticsController,
} from "./statistics.controller.js";

export const statisticsRouter = Router();

statisticsRouter.get(
    "/players/:playerId",
    getPlayerCareerController,
);
statisticsRouter.get(
    "/players/:playerId/batting",
    getPlayerBattingController,
);
statisticsRouter.get(
    "/players/:playerId/bowling",
    getPlayerBowlingController,
);
statisticsRouter.get(
    "/players/:playerId/fielding",
    getPlayerFieldingController,
);
statisticsRouter.get(
    "/players/:playerId/recent",
    getPlayerRecentPerformancesController,
);
statisticsRouter.get(
    "/players/:playerId/matches",
    getPlayerMatchesController,
);

statisticsRouter.get(
    "/teams/:teamId",
    getTeamStatisticsController,
);
statisticsRouter.get(
    "/teams/:teamId/matches",
    getTeamMatchesController,
);

statisticsRouter.get(
    "/matches/:matchId",
    getMatchAnalyticsController,
);
statisticsRouter.get(
    "/matches/:matchId/innings/:inningsId",
    getInningsAnalyticsController,
);
statisticsRouter.get(
    "/matches/:matchId/partnerships",
    getMatchPartnershipsController,
);
statisticsRouter.get(
    "/matches/:matchId/fall-of-wickets",
    getMatchFallOfWicketsController,
);
statisticsRouter.get(
    "/matches/:matchId/overs",
    getMatchOversController,
);

statisticsRouter.get(
    "/leaderboards/:discipline",
    getLeaderboardController,
);
