import { prisma } from "../../../lib/prisma.js";
import {
    calculateRunContext,
    calculateOverSummaries,
} from "../../statistics/calculations/over-analysis.calculator.js";
import { roundTo } from "../../statistics/calculations/statistics.helpers.js";
import {
    getInningsAnalytics,
    getMatchAnalytics,
} from "../../statistics/services/match-analytics.service.js";
import { AIError } from "../ai.errors.js";

export async function getMatchScorecardData(matchId: string) {
    return getMatchAnalytics(matchId);
}

export async function getInningsScorecardData(
    matchId: string,
    inningsId: string,
) {
    return getInningsAnalytics(matchId, inningsId);
}

function playerName(
    player: { name: string } | null | undefined,
): string | null {
    return player?.name ?? null;
}

export async function getRecentDeliveries(
    matchId: string,
    options: {
        inningsId?: string;
        inningsNumber?: number;
        beforeSeq?: number;
        limit?: number;
    } = {},
) {
    const limit = Math.min(Math.max(options.limit ?? 12, 1), 30);
    const balls = await prisma.ball.findMany({
        where: {
            matchId,
            ...(options.inningsId ? { inningsId: options.inningsId } : {}),
            ...(options.inningsNumber !== undefined
                ? { innings: options.inningsNumber }
                : {}),
            ...(options.beforeSeq !== undefined
                ? { seq: { lt: options.beforeSeq } }
                : {}),
        },
        orderBy: { seq: "desc" },
        take: limit,
        include: {
            striker: { select: { id: true, name: true } },
            nonStriker: { select: { id: true, name: true } },
            bowler: { select: { id: true, name: true } },
            dismissedPlayer: { select: { id: true, name: true } },
            fielder: { select: { id: true, name: true } },
        },
    });

    return balls.reverse().map((ball) => ({
        ballId: ball.id,
        seq: ball.seq,
        inningsNumber: ball.innings,
        over: ball.over,
        ballInOver: ball.ballInOver,
        delivery: `${ball.over}.${ball.ballInOver}`,
        striker: playerName(ball.striker),
        nonStriker: playerName(ball.nonStriker),
        bowler: playerName(ball.bowler),
        batterRuns: ball.batterRuns,
        extras: ball.extras,
        totalRuns: ball.totalRuns,
        extraType: ball.extraType,
        isLegal: ball.isLegal,
        isWicket: ball.isWicket,
        wicketType: ball.wicketType,
        dismissedPlayer: playerName(ball.dismissedPlayer),
        fielder: playerName(ball.fielder),
        originalCommentary: ball.commentary,
        createdAt: ball.createdAt,
    }));
}

export async function getDeliveryCommentaryContext(
    matchId: string,
    ballId: string,
) {
    const ball = await prisma.ball.findUnique({
        where: { id: ballId },
        include: {
            match: {
                include: {
                    teamARecord: true,
                    teamBRecord: true,
                },
            },
            inningsRecord: {
                include: {
                    battingTeam: true,
                    bowlingTeam: true,
                },
            },
            striker: { select: { id: true, name: true } },
            nonStriker: { select: { id: true, name: true } },
            bowler: { select: { id: true, name: true } },
            dismissedPlayer: { select: { id: true, name: true } },
            fielder: { select: { id: true, name: true } },
        },
    });

    if (!ball || ball.matchId !== matchId) {
        throw new AIError(
            "Delivery not found for this match",
            404,
            "BALL_NOT_FOUND",
        );
    }

    const inningsBalls = await prisma.ball.findMany({
        where: {
            matchId,
            innings: ball.innings,
            seq: { lte: ball.seq },
        },
        orderBy: { seq: "asc" },
        select: {
            id: true,
            seq: true,
            over: true,
            ballInOver: true,
            isLegal: true,
            isWicket: true,
            totalRuns: true,
            batterRuns: true,
            extraType: true,
        },
    });

    const laterBallCount = await prisma.ball.count({
        where: {
            matchId,
            innings: ball.innings,
            seq: { gt: ball.seq },
        },
    });

    const scoreAtDelivery = inningsBalls.reduce(
        (total, delivery) => ({
            runs: total.runs + delivery.totalRuns,
            wickets: total.wickets + (delivery.isWicket ? 1 : 0),
            legalBalls: total.legalBalls + (delivery.isLegal ? 1 : 0),
        }),
        { runs: 0, wickets: 0, legalBalls: 0 },
    );

    const { runs, wickets, legalBalls } = scoreAtDelivery;
    const runContext = calculateRunContext({
        totalRuns: runs,
        legalBalls,
        target: ball.inningsRecord?.target ?? null,
        format: ball.match.format,
    });

    const previousBalls = await prisma.ball.findMany({
        where: {
            matchId,
            innings: ball.innings,
            seq: { lt: ball.seq },
        },
        orderBy: { seq: "desc" },
        take: 6,
        include: {
            striker: { select: { name: true } },
            bowler: { select: { name: true } },
            dismissedPlayer: { select: { name: true } },
        },
    });

    const overBalls = inningsBalls.filter(
        (delivery) => delivery.over === ball.over,
    );
    const overSummaries = calculateOverSummaries(
        inningsBalls.map((delivery) => ({
            ...delivery,
            extras: delivery.totalRuns - delivery.batterRuns,
        })),
    );
    const currentOverSummary =
        overSummaries.find((over) => over.over === ball.over) ?? null;

    return {
        match: {
            id: ball.match.id,
            title: ball.match.title,
            format: ball.match.format,
            status: ball.match.status,
            teamA: ball.match.teamARecord?.name ?? ball.match.teamA,
            teamB: ball.match.teamBRecord?.name ?? ball.match.teamB,
            resultType: ball.match.resultType,
            resultSummary: ball.match.resultSummary,
            completedAt: ball.match.completedAt,
        },
        innings: {
            id: ball.inningsRecord?.id ?? ball.inningsId,
            inningsNumber: ball.innings,
            status: ball.inningsRecord?.status ?? null,
            battingTeam:
                ball.inningsRecord?.battingTeam.name ??
                (ball.match.teamAId === ball.inningsRecord?.battingTeamId
                    ? ball.match.teamA
                    : ball.match.teamB),
            bowlingTeam:
                ball.inningsRecord?.bowlingTeam.name ??
                (ball.match.teamAId === ball.inningsRecord?.bowlingTeamId
                    ? ball.match.teamA
                    : ball.match.teamB),
            target: ball.inningsRecord?.target ?? null,
            isDeclared: ball.inningsRecord?.isDeclared ?? false,
        },
        delivery: {
            ballId: ball.id,
            seq: ball.seq,
            over: ball.over,
            ballInOver: ball.ballInOver,
            deliveryNumber: `${ball.over}.${ball.ballInOver}`,
            striker: playerName(ball.striker),
            nonStriker: playerName(ball.nonStriker),
            bowler: playerName(ball.bowler),
            batterRuns: ball.batterRuns,
            extras: ball.extras,
            totalRuns: ball.totalRuns,
            extraType: ball.extraType,
            wideRuns: ball.wideRuns,
            noBallRuns: ball.noBallRuns,
            byeRuns: ball.byeRuns,
            legByeRuns: ball.legByeRuns,
            penaltyRuns: ball.penaltyRuns,
            isLegal: ball.isLegal,
            isWicket: ball.isWicket,
            wicketType: ball.wicketType,
            dismissedPlayer: playerName(ball.dismissedPlayer),
            fielder: playerName(ball.fielder),
            originalCommentary: ball.commentary,
            createdAt: ball.createdAt,
        },
        scoreAtDelivery: {
            runs,
            wickets,
            score: `${runs}/${wickets}`,
            legalBalls,
            overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
            runRate:
                legalBalls > 0 ? roundTo((runs * 6) / legalBalls) : null,
            target: runContext.target,
            runsNeeded: runContext.remainingRuns,
            requiredRunRate: runContext.requiredRunRate,
            remainingLegalBalls: runContext.remainingLegalBalls,
        },
        over: {
            overNumber: ball.over + 1,
            deliveriesInOverSoFar: overBalls.length,
            summary: currentOverSummary,
        },
        events: {
            overCompleted: ball.isLegal && ball.ballInOver === 6,
            inningsCompleted:
                laterBallCount === 0 &&
                (ball.inningsRecord?.status === "COMPLETED" ||
                    ball.match.status === "COMPLETED"),
            matchCompleted: ball.match.status === "COMPLETED",
        },
        recentPreviousDeliveries: previousBalls.reverse().map((previous) => ({
            ballId: previous.id,
            seq: previous.seq,
            delivery: `${previous.over}.${previous.ballInOver}`,
            striker: previous.striker?.name ?? null,
            bowler: previous.bowler?.name ?? null,
            batterRuns: previous.batterRuns,
            extras: previous.extras,
            totalRuns: previous.totalRuns,
            extraType: previous.extraType,
            isWicket: previous.isWicket,
            wicketType: previous.wicketType,
            dismissedPlayer: previous.dismissedPlayer?.name ?? null,
        })),
    };
}
