import argon2 from "argon2";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { app } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { Role, type Prisma } from "../../generated/prisma/client.js";
import { signAccessToken } from "../auth/token.service.js";

const testId = crypto.randomUUID();
const titlePrefix = "Statistics Integration ";
const playerPrefix = "Statistics Player ";
const teamPrefix = "Statistics Team ";
const adminEmailPrefix = "statistics-admin-";
const fanEmailPrefix = "statistics-fan-";

let adminId = "";
let fanId = "";
let adminToken = "";
let fanToken = "";
let teamAId = "";
let teamBId = "";
let teamAName = "";
let teamBName = "";
let teamAShortName = "";
let teamBShortName = "";
let a1Id = "";
let a2Id = "";
let a3Id = "";
let a4Id = "";
let b1Id = "";
let b2Id = "";
let match1Id = "";
let match2Id = "";
let innings1Id = "";
let innings2Id = "";
let match2Innings1Id = "";
let match2Innings2Id = "";
let ball5Id = "";
let ball14Id = "";
const playerIds: string[] = [];
const matchIds: string[] = [];
const teamIds: string[] = [];
const userIds: string[] = [];

const match1CompletedAt = new Date("2026-01-15T10:00:00.000Z");
const match2CompletedAt = new Date("2026-02-20T10:00:00.000Z");

async function seedMatchOneBalls(
    matchId: string,
    inningsId: string,
): Promise<void> {
    const ids = Array.from({ length: 14 }, () => crypto.randomUUID());

    const base = (
        seq: number,
        over: number,
        ballInOver: number,
        strikerId: string,
    ): Prisma.BallCreateManyInput => ({
        id: ids[seq - 1],
        matchId,
        inningsId,
        innings: 1,
        seq,
        over,
        ballInOver,
        strikerId,
        nonStrikerId: a2Id,
        bowlerId: b1Id,
        batterRuns: 0,
        extras: 0,
        totalRuns: 0,
        extraType: "NONE",
        wideRuns: 0,
        noBallRuns: 0,
        byeRuns: 0,
        legByeRuns: 0,
        penaltyRuns: 0,
        isLegal: true,
        isWicket: false,
        wicketType: null,
        dismissedPlayerId: null,
        fielderId: null,
        commentary: `Ball ${seq}`,
    });

    const balls: Prisma.BallCreateManyInput[] = [
        {
            ...base(1, 0, 1, a1Id),
            batterRuns: 4,
            totalRuns: 4,
        },
        {
            ...base(2, 0, 1, a1Id),
            batterRuns: 1,
            extras: 1,
            totalRuns: 2,
            extraType: "NO_BALL",
            noBallRuns: 1,
            isLegal: false,
        },
        {
            ...base(3, 0, 1, a1Id),
            extras: 2,
            totalRuns: 2,
            extraType: "WIDE",
            wideRuns: 2,
            isLegal: false,
        },
        {
            ...base(4, 0, 2, a1Id),
            batterRuns: 6,
            totalRuns: 6,
        },
        {
            ...base(5, 0, 3, a1Id),
            isWicket: true,
            wicketType: "LBW",
            dismissedPlayerId: a1Id,
        },
        {
            ...base(6, 0, 4, a3Id),
            batterRuns: 2,
            totalRuns: 2,
        },
        base(7, 0, 5, a3Id),
        base(8, 0, 6, a3Id),
        base(9, 1, 1, a3Id),
        base(10, 1, 2, a3Id),
        base(11, 1, 3, a3Id),
        base(12, 1, 4, a3Id),
        base(13, 1, 5, a3Id),
        {
            ...base(14, 1, 6, a3Id),
            isWicket: true,
            wicketType: "CAUGHT",
            dismissedPlayerId: a3Id,
            fielderId: b2Id,
        },
    ];

    await prisma.ball.createMany({ data: balls });
    ball5Id = ids[4];
    ball14Id = ids[13];
}

beforeAll(async () => {
    const oldMatches = await prisma.match.findMany({
        where: { title: { startsWith: titlePrefix } },
        select: { id: true },
    });
    if (oldMatches.length > 0) {
        await prisma.match.deleteMany({
            where: { id: { in: oldMatches.map((match) => match.id) } },
        });
    }

    const oldTeams = await prisma.team.findMany({
        where: { name: { startsWith: teamPrefix } },
        select: { id: true },
    });
    if (oldTeams.length > 0) {
        const oldTeamIds = oldTeams.map((team) => team.id);
        await prisma.player.deleteMany({
            where: { teamId: { in: oldTeamIds } },
        });
        await prisma.team.deleteMany({
            where: { id: { in: oldTeamIds } },
        });
    }

    await prisma.user.deleteMany({
        where: {
            OR: [
                { email: { startsWith: adminEmailPrefix } },
                { email: { startsWith: fanEmailPrefix } },
            ],
        },
    });

    const passwordHash = await argon2.hash("StatisticsTest@123", {
        type: argon2.argon2id,
    });

    const [admin, fan] = await Promise.all([
        prisma.user.create({
            data: {
                name: "Statistics Test Admin",
                email: `${adminEmailPrefix}${testId}@example.test`,
                passwordHash,
                role: Role.ADMIN,
            },
        }),
        prisma.user.create({
            data: {
                name: "Statistics Test Fan",
                email: `${fanEmailPrefix}${testId}@example.test`,
                passwordHash,
                role: Role.FAN,
            },
        }),
    ]);
    adminId = admin.id;
    fanId = fan.id;
    userIds.push(adminId, fanId);
    [adminToken, fanToken] = await Promise.all([
        signAccessToken(admin.id, admin.role),
        signAccessToken(fan.id, fan.role),
    ]);

    teamAName = `${teamPrefix}A ${testId.slice(0, 8)}`;
    teamBName = `${teamPrefix}B ${testId.slice(0, 8)}`;
    teamAShortName = `STA${testId.slice(0, 5)}`;
    teamBShortName = `STB${testId.slice(0, 5)}`;
    const [teamA, teamB] = await Promise.all([
        prisma.team.create({
            data: {
                name: teamAName,
                shortName: teamAShortName,
                country: "India",
            },
        }),
        prisma.team.create({
            data: {
                name: teamBName,
                shortName: teamBShortName,
                country: "Australia",
            },
        }),
    ]);
    teamAId = teamA.id;
    teamBId = teamB.id;
    teamIds.push(teamAId, teamBId);

    const playerNames = ["A1", "A2", "A3", "A4", "B1", "B2"];
    const players = await Promise.all([
        prisma.player.create({
            data: {
                name: `${playerPrefix}${playerNames[0]} ${testId.slice(0, 5)}`,
                country: "India",
                role: "BATSMAN",
                teamId: teamAId,
            },
        }),
        prisma.player.create({
            data: {
                name: `${playerPrefix}${playerNames[1]} ${testId.slice(0, 5)}`,
                country: "India",
                role: "BATSMAN",
                teamId: teamAId,
            },
        }),
        prisma.player.create({
            data: {
                name: `${playerPrefix}${playerNames[2]} ${testId.slice(0, 5)}`,
                country: "India",
                role: "BATSMAN",
                teamId: teamAId,
            },
        }),
        prisma.player.create({
            data: {
                name: `${playerPrefix}${playerNames[3]} ${testId.slice(0, 5)}`,
                country: "India",
                role: "BATSMAN",
                teamId: teamAId,
            },
        }),
        prisma.player.create({
            data: {
                name: `${playerPrefix}${playerNames[4]} ${testId.slice(0, 5)}`,
                country: "Australia",
                role: "BOWLER",
                teamId: teamBId,
            },
        }),
        prisma.player.create({
            data: {
                name: `${playerPrefix}${playerNames[5]} ${testId.slice(0, 5)}`,
                country: "Australia",
                role: "WICKET_KEEPER",
                teamId: teamBId,
            },
        }),
    ]);
    [a1Id, a2Id, a3Id, a4Id, b1Id, b2Id] = players.map(
        (player) => player.id,
    );
    playerIds.push(...players.map((player) => player.id));

    const match1 = await prisma.match.create({
        data: {
            title: `${titlePrefix}Match 1 ${testId.slice(0, 8)}`,
            teamA: teamAName,
            teamB: teamBName,
            teamAId,
            teamBId,
            venue: "Statistics Ground",
            format: "T20",
            status: "COMPLETED",
            resultType: "TEAM_A_WON",
            winnerTeamId: teamAId,
            resultSummary: "Team A won by 1 run",
            scheduledAt: new Date("2026-01-15T09:00:00.000Z"),
            completedAt: match1CompletedAt,
        },
    });
    match1Id = match1.id;
    matchIds.push(match1Id);

    const innings1 = await prisma.innings.create({
        data: {
            matchId: match1Id,
            inningsNumber: 1,
            battingTeamId: teamAId,
            bowlingTeamId: teamBId,
            totalRuns: 16,
            wickets: 2,
            legalBalls: 12,
            target: 40,
            status: "COMPLETED",
            strikerId: a2Id,
            nonStrikerId: a3Id,
            currentBowlerId: b1Id,
        },
    });
    innings1Id = innings1.id;
    await seedMatchOneBalls(match1Id, innings1Id);

    const innings2 = await prisma.innings.create({
        data: {
            matchId: match1Id,
            inningsNumber: 2,
            battingTeamId: teamBId,
            bowlingTeamId: teamAId,
            totalRuns: 15,
            wickets: 5,
            legalBalls: 18,
            target: 17,
            status: "COMPLETED",
            strikerId: b1Id,
            nonStrikerId: b2Id,
            currentBowlerId: a1Id,
        },
    });
    innings2Id = innings2.id;

    const match2 = await prisma.match.create({
        data: {
            title: `${titlePrefix}Match 2 ${testId.slice(0, 8)}`,
            teamA: teamAName,
            teamB: teamBName,
            teamAId,
            teamBId,
            format: "T20",
            status: "COMPLETED",
            resultType: "TIE",
            winnerTeamId: null,
            resultSummary: "Match tied",
            scheduledAt: new Date("2026-02-20T09:00:00.000Z"),
            completedAt: match2CompletedAt,
        },
    });
    match2Id = match2.id;
    matchIds.push(match2Id);

    const match2Innings1 = await prisma.innings.create({
        data: {
            matchId: match2Id,
            inningsNumber: 1,
            battingTeamId: teamAId,
            bowlingTeamId: teamBId,
            totalRuns: 10,
            wickets: 4,
            legalBalls: 20,
            status: "COMPLETED",
        },
    });
    match2Innings1Id = match2Innings1.id;

    const match2Innings2 = await prisma.innings.create({
        data: {
            matchId: match2Id,
            inningsNumber: 2,
            battingTeamId: teamBId,
            bowlingTeamId: teamAId,
            totalRuns: 10,
            wickets: 6,
            legalBalls: 24,
            target: 11,
            status: "COMPLETED",
        },
    });
    match2Innings2Id = match2Innings2.id;
});

afterAll(async () => {
    if (matchIds.length > 0) {
        await prisma.match.deleteMany({
            where: { id: { in: matchIds.filter(Boolean) } },
        });
    }
    if (playerIds.length > 0) {
        await prisma.player.deleteMany({
            where: { id: { in: playerIds.filter(Boolean) } },
        });
    }
    if (teamIds.length > 0) {
        await prisma.team.deleteMany({
            where: { id: { in: teamIds.filter(Boolean) } },
        });
    }
    if (userIds.length > 0) {
        await prisma.user.deleteMany({
            where: { id: { in: userIds.filter(Boolean) } },
        });
    }
});

describe("player statistics endpoints", () => {
    it("returns a complete career profile with format breakdowns and records", async () => {
        const response = await request(app).get(
            `/api/statistics/players/${a1Id}`,
        );

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.player).toMatchObject({
            id: a1Id,
            country: "India",
            role: "BATSMAN",
            team: {
                id: teamAId,
                name: teamAName,
                shortName: teamAShortName,
            },
        });
        expect(response.body.data.filters).toEqual({ format: null });
        expect(response.body.data.matchesPlayed).toBe(1);
        expect(response.body.data.batting).toMatchObject({
            matches: 1,
            matchesPlayed: 1,
            innings: 1,
            runs: 11,
            notOuts: 0,
            dismissals: 1,
            highestScore: 11,
            highestScoreNotOut: false,
            highestScoreDisplay: "11",
            average: 11,
            strikeRate: 275,
            ballsFaced: 4,
            balls: 4,
            fours: 1,
            sixes: 1,
            ducks: 0,
            scores30Plus: 0,
            halfCenturies: 0,
            centuries: 0,
            doubleCenturies: 0,
            boundaryPercentage: 90.91,
        });
        expect(response.body.data.bowling).toMatchObject({
            matches: 0,
            matchesBowled: 0,
            innings: 0,
            legalBalls: 0,
            runsConceded: 0,
            wickets: 0,
            overs: "0.0",
            economy: null,
            average: null,
            strikeRate: null,
            bestBowling: null,
            bestBowlingFigures: null,
        });
        expect(response.body.data.fielding).toEqual({
            catches: 0,
            runOuts: 0,
            stumpings: 0,
            totalDismissals: 0,
        });
        expect(response.body.data.playerOfMatchAwards).toBe(0);
        expect(response.body.data.playerOfMatchMatches).toEqual([]);
        expect(response.body.data.careerRecords).toEqual({
            highestScore: {
                runs: 11,
                notOut: false,
                display: "11",
            },
            bestBowling: null,
            centuries: 0,
            fiveWicketHauls: 0,
        });
        expect(response.body.data.byFormat.overall.matchesPlayed).toBe(1);
        expect(response.body.data.byFormat.T20).toMatchObject({
            matchesPlayed: 1,
            batting: { runs: 11, innings: 1 },
            bowling: { wickets: 0, innings: 0 },
        });
        expect(response.body.data.byFormat.ODI.matchesPlayed).toBe(0);
        expect(response.body.data.byFormat.TEST.matchesPlayed).toBe(0);
        expect(response.body.data.recentPerformances).toHaveLength(1);
        expect(response.body.data.recentPerformances[0]).toMatchObject({
            matchId: match1Id,
            status: "COMPLETED",
            format: "T20",
            teamA: teamAName,
            teamB: teamBName,
            teamAId,
            teamBId,
            resultType: "TEAM_A_WON",
            resultSummary: "Team A won by 1 run",
            winnerTeamId: teamAId,
            playerOfMatch: false,
            playerOfMatchId: null,
            date: match1CompletedAt.toISOString(),
            batting: {
                innings: 1,
                runs: 11,
                ballsFaced: 4,
                balls: 4,
                fours: 1,
                sixes: 1,
                strikeRate: 275,
                dismissed: true,
                notOut: false,
                dismissals: 1,
            },
            bowling: null,
            fielding: {
                catches: 0,
                runOuts: 0,
                stumpings: 0,
                totalDismissals: 0,
            },
        });
    });

    it("handles format filters for player career and sub-statistics", async () => {
        const t20 = await request(app).get(
            `/api/statistics/players/${a1Id}?format=t20`,
        );
        expect(t20.status).toBe(200);
        expect(t20.body.data.filters).toEqual({ format: "T20" });
        expect(t20.body.data.matchesPlayed).toBe(1);
        expect(t20.body.data.batting.runs).toBe(11);

        const overall = await request(app).get(
            `/api/statistics/players/${a1Id}?format=ALL`,
        );
        expect(overall.status).toBe(200);
        expect(overall.body.data.filters).toEqual({ format: null });
        expect(overall.body.data.matchesPlayed).toBe(1);

        const odi = await request(app).get(
            `/api/statistics/players/${a1Id}?format=ODI`,
        );
        expect(odi.status).toBe(200);
        expect(odi.body.data.filters).toEqual({ format: "ODI" });
        expect(odi.body.data.matchesPlayed).toBe(0);
        expect(odi.body.data.batting).toMatchObject({
            matches: 0,
            matchesPlayed: 0,
            innings: 0,
            runs: 0,
            average: null,
            strikeRate: null,
            highestScoreDisplay: "0",
        });
        expect(odi.body.data.recentPerformances).toEqual([]);

        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${a1Id}?format=T10`,
                )
            ).status,
        ).toBe(422);

        const batting = await request(app).get(
            `/api/statistics/players/${a1Id}/batting?format=T20`,
        );
        expect(batting.status).toBe(200);
        expect(batting.body.data.player.id).toBe(a1Id);
        expect(batting.body.data.filters).toEqual({ format: "T20" });
        expect(batting.body.data).toMatchObject({
            matchesPlayed: 1,
            matches: 1,
            innings: 1,
            runs: 11,
            average: 11,
            strikeRate: 275,
            boundaryPercentage: 90.91,
        });

        const bowling = await request(app).get(
            `/api/statistics/players/${a1Id}/bowling`,
        );
        expect(bowling.status).toBe(200);
        expect(bowling.body.data).toMatchObject({
            matchesPlayed: 1,
            matches: 0,
            innings: 0,
            wickets: 0,
            bestBowling: null,
        });

        const fielding = await request(app).get(
            `/api/statistics/players/${a1Id}/fielding`,
        );
        expect(fielding.status).toBe(200);
        expect(fielding.body.data).toMatchObject({
            matchesPlayed: 1,
            catches: 0,
            runOuts: 0,
            stumpings: 0,
            totalDismissals: 0,
        });
    });

    it("returns bowling and fielding statistics for the relevant players", async () => {
        const bowling = await request(app).get(
            `/api/statistics/players/${b1Id}/bowling?format=T20`,
        );
        expect(bowling.status).toBe(200);
        expect(bowling.body.data).toMatchObject({
            player: { id: b1Id, country: "Australia", role: "BOWLER" },
            filters: { format: "T20" },
            matchesPlayed: 1,
            matches: 1,
            matchesBowled: 1,
            innings: 1,
            legalBalls: 12,
            balls: 12,
            overs: "2.0",
            runsConceded: 16,
            runs: 16,
            wickets: 2,
            maidens: 1,
            economy: 8,
            average: 8,
            strikeRate: 6,
            bestBowling: {
                wickets: 2,
                runs: 16,
                figures: "2/16",
            },
            bestBowlingFigures: "2/16",
            threeWicketHauls: 0,
            fourWicketHauls: 0,
            fiveWicketHauls: 0,
        });

        const fielding = await request(app).get(
            `/api/statistics/players/${b2Id}/fielding`,
        );
        expect(fielding.status).toBe(200);
        expect(fielding.body.data).toMatchObject({
            player: {
                id: b2Id,
                country: "Australia",
                role: "WICKET_KEEPER",
            },
            filters: { format: null },
            matchesPlayed: 1,
            catches: 1,
            runOuts: 0,
            stumpings: 0,
            totalDismissals: 1,
        });

        const fielderBowling = await request(app).get(
            `/api/statistics/players/${b2Id}/bowling`,
        );
        expect(fielderBowling.status).toBe(200);
        expect(fielderBowling.body.data).toMatchObject({
            matchesPlayed: 1,
            matches: 0,
            innings: 0,
            wickets: 0,
        });
    });

    it("does not create batting innings for a player who never faced a ball", async () => {
        const profile = await request(app).get(
            `/api/statistics/players/${a2Id}`,
        );
        expect(profile.status).toBe(200);
        expect(profile.body.data.matchesPlayed).toBe(1);
        expect(profile.body.data.batting).toMatchObject({
            matches: 1,
            innings: 0,
            runs: 0,
            ballsFaced: 0,
            notOuts: 0,
            dismissals: 0,
            highestScore: 0,
            highestScoreDisplay: "0",
            average: null,
            strikeRate: null,
            boundaryPercentage: null,
        });
        expect(profile.body.data.careerRecords.highestScore).toBeNull();
        expect(profile.body.data.recentPerformances).toHaveLength(1);
        expect(profile.body.data.recentPerformances[0]).toMatchObject({
            matchId: match1Id,
            batting: null,
            bowling: null,
            fielding: {
                catches: 0,
                runOuts: 0,
                stumpings: 0,
                totalDismissals: 0,
            },
        });

        const batting = await request(app).get(
            `/api/statistics/players/${a2Id}/batting`,
        );
        expect(batting.status).toBe(200);
        expect(batting.body.data).toMatchObject({
            matchesPlayed: 1,
            matches: 1,
            innings: 0,
            runs: 0,
            average: null,
            strikeRate: null,
        });
    });

    it("returns recent performances with format and limit filters", async () => {
        const defaults = await request(app).get(
            `/api/statistics/players/${a1Id}/recent`,
        );
        expect(defaults.status).toBe(200);
        expect(defaults.body.success).toBe(true);
        expect(defaults.body.filters).toEqual({
            format: null,
            limit: 5,
        });
        expect(defaults.body.data).toHaveLength(1);
        expect(defaults.body.data[0].matchId).toBe(match1Id);

        const limited = await request(app).get(
            `/api/statistics/players/${a1Id}/recent?format=t20&limit=1`,
        );
        expect(limited.status).toBe(200);
        expect(limited.body.filters).toEqual({
            format: "T20",
            limit: 1,
        });
        expect(limited.body.data).toHaveLength(1);

        const odi = await request(app).get(
            `/api/statistics/players/${a1Id}/recent?format=ODI`,
        );
        expect(odi.status).toBe(200);
        expect(odi.body.data).toEqual([]);

        const overall = await request(app).get(
            `/api/statistics/players/${a1Id}/recent?format=all`,
        );
        expect(overall.status).toBe(200);
        expect(overall.body.filters).toEqual({
            format: null,
            limit: 5,
        });

        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${a1Id}/recent?limit=0`,
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${a1Id}/recent?limit=21`,
                )
            ).status,
        ).toBe(422);
    });

    it("returns paginated player match history with format filters", async () => {
        const page = await request(app).get(
            `/api/statistics/players/${a1Id}/matches?page=1&limit=1`,
        );
        expect(page.status).toBe(200);
        expect(page.body.success).toBe(true);
        expect(page.body.data).toHaveLength(1);
        expect(page.body.data[0]).toMatchObject({
            matchId: match1Id,
            title: `${titlePrefix}Match 1 ${testId.slice(0, 8)}`,
            format: "T20",
            status: "COMPLETED",
            playerOfMatch: false,
            playerOfMatchId: null,
            batting: { runs: 11, ballsFaced: 4, strikeRate: 275 },
        });
        expect(page.body.pagination).toEqual({
            page: 1,
            limit: 1,
            total: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
        });

        const t20 = await request(app).get(
            `/api/statistics/players/${a1Id}/matches?format=T20`,
        );
        expect(t20.status).toBe(200);
        expect(t20.body.pagination.total).toBe(1);

        const odi = await request(app).get(
            `/api/statistics/players/${a1Id}/matches?format=ODI`,
        );
        expect(odi.status).toBe(200);
        expect(odi.body.data).toEqual([]);
        expect(odi.body.pagination).toEqual({
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false,
        });

        const overall = await request(app).get(
            `/api/statistics/players/${a1Id}/matches?format=OVERALL`,
        );
        expect(overall.status).toBe(200);
        expect(overall.body.pagination.total).toBe(1);

        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${a1Id}/matches?page=0`,
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${a1Id}/matches?limit=101`,
                )
            ).status,
        ).toBe(422);
    });

    it("returns 404 and 422 for invalid or missing player statistics", async () => {
        const missingId = "00000000-0000-4000-8000-000000000000";

        const missingProfile = await request(app).get(
            `/api/statistics/players/${missingId}`,
        );
        expect(missingProfile.status).toBe(404);
        expect(missingProfile.body.error).toEqual({
            code: "PLAYER_NOT_FOUND",
            message: "Player not found",
        });

        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${missingId}/batting`,
                )
            ).status,
        ).toBe(404);
        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${missingId}/bowling`,
                )
            ).status,
        ).toBe(404);
        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${missingId}/fielding`,
                )
            ).status,
        ).toBe(404);
        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${missingId}/recent`,
                )
            ).status,
        ).toBe(404);
        expect(
            (
                await request(app).get(
                    `/api/statistics/players/${missingId}/matches`,
                )
            ).status,
        ).toBe(404);
        expect(
            (await request(app).get("/api/statistics/players/not-a-uuid"))
                .status,
        ).toBe(422);
    });
});

describe("team statistics endpoints", () => {
    it("returns overall and per-format team statistics with recent results", async () => {
        const response = await request(app).get(
            `/api/statistics/teams/${teamAId}`,
        );

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.team).toMatchObject({
            id: teamAId,
            name: teamAName,
            shortName: teamAShortName,
            country: "India",
        });
        expect(response.body.data.filters).toEqual({ format: null });
        expect(response.body.data).toMatchObject({
            matchesPlayed: 2,
            wins: 1,
            losses: 0,
            ties: 1,
            draws: 0,
            noResults: 0,
            winPercentage: 50,
            runsScored: 26,
            runsConceded: 25,
            highestScore: 16,
            lowestScore: 10,
            averageScore: 13,
            battingInnings: 2,
            bowlingInnings: 2,
        });
        expect(response.body.data.recentResults).toHaveLength(2);
        expect(response.body.data.recentResults[0]).toMatchObject({
            matchId: match2Id,
            format: "T20",
            date: match2CompletedAt.toISOString(),
            opponent: { id: teamBId, name: teamBName },
            outcome: "TIE",
            resultType: "TIE",
            resultSummary: "Match tied",
            teamRuns: 10,
            opponentRuns: 10,
            teamWickets: 4,
            opponentWickets: 6,
        });
        expect(response.body.data.recentResults[1]).toMatchObject({
            matchId: match1Id,
            format: "T20",
            date: match1CompletedAt.toISOString(),
            opponent: { id: teamBId, name: teamBName },
            outcome: "WIN",
            resultType: "TEAM_A_WON",
            resultSummary: "Team A won by 1 run",
            teamRuns: 16,
            opponentRuns: 15,
            teamWickets: 2,
            opponentWickets: 5,
        });
        expect(response.body.data.byFormat.overall.matchesPlayed).toBe(2);
        expect(response.body.data.byFormat.T20.matchesPlayed).toBe(2);
        expect(response.body.data.byFormat.T20.winPercentage).toBe(50);
        expect(response.body.data.byFormat.ODI).toMatchObject({
            matchesPlayed: 0,
            wins: 0,
            losses: 0,
            ties: 0,
            winPercentage: 0,
            runsScored: 0,
            runsConceded: 0,
            highestScore: null,
            lowestScore: null,
            averageScore: null,
            recentResults: [],
        });
        expect(response.body.data.byFormat.TEST.matchesPlayed).toBe(0);
    });

    it("scopes team statistics by format and computes empty filters", async () => {
        const t20 = await request(app).get(
            `/api/statistics/teams/${teamAId}?format=t20`,
        );
        expect(t20.status).toBe(200);
        expect(t20.body.data.filters).toEqual({ format: "T20" });
        expect(t20.body.data.matchesPlayed).toBe(2);
        expect(t20.body.data.wins).toBe(1);
        expect(t20.body.data.runsScored).toBe(26);

        const odi = await request(app).get(
            `/api/statistics/teams/${teamAId}?format=ODI`,
        );
        expect(odi.status).toBe(200);
        expect(odi.body.data.filters).toEqual({ format: "ODI" });
        expect(odi.body.data).toMatchObject({
            matchesPlayed: 0,
            wins: 0,
            losses: 0,
            ties: 0,
            winPercentage: 0,
            runsScored: 0,
            runsConceded: 0,
            highestScore: null,
            lowestScore: null,
            averageScore: null,
            battingInnings: 0,
            bowlingInnings: 0,
            recentResults: [],
        });

        const overall = await request(app).get(
            `/api/statistics/teams/${teamAId}?format=OVERALL`,
        );
        expect(overall.status).toBe(200);
        expect(overall.body.data.filters).toEqual({ format: null });
        expect(overall.body.data.matchesPlayed).toBe(2);

        const teamB = await request(app).get(
            `/api/statistics/teams/${teamBId}`,
        );
        expect(teamB.status).toBe(200);
        expect(teamB.body.data).toMatchObject({
            matchesPlayed: 2,
            wins: 0,
            losses: 1,
            ties: 1,
            winPercentage: 0,
            runsScored: 25,
            runsConceded: 26,
            highestScore: 15,
            lowestScore: 10,
            averageScore: 12.5,
            battingInnings: 2,
            bowlingInnings: 2,
        });
        expect(teamB.body.data.recentResults[0]).toMatchObject({
            matchId: match2Id,
            outcome: "TIE",
            teamRuns: 10,
            opponentRuns: 10,
        });
        expect(teamB.body.data.recentResults[1]).toMatchObject({
            matchId: match1Id,
            outcome: "LOSS",
            teamRuns: 15,
            opponentRuns: 16,
        });

        expect(
            (
                await request(app).get(
                    `/api/statistics/teams/${teamAId}?format=BADCUP`,
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    "/api/statistics/teams/00000000-0000-4000-8000-000000000000",
                )
            ).status,
        ).toBe(404);
        expect(
            (await request(app).get("/api/statistics/teams/not-a-uuid"))
                .status,
        ).toBe(422);
    });

    it("returns paginated team match history with filters and outcomes", async () => {
        const first = await request(app).get(
            `/api/statistics/teams/${teamAId}/matches?page=1&limit=1`,
        );
        expect(first.status).toBe(200);
        expect(first.body.success).toBe(true);
        expect(first.body.data).toHaveLength(1);
        expect(first.body.data[0]).toMatchObject({
            matchId: match2Id,
            title: `${titlePrefix}Match 2 ${testId.slice(0, 8)}`,
            format: "T20",
            status: "COMPLETED",
            teamA: teamAName,
            teamB: teamBName,
            teamAId,
            teamBId,
            resultType: "TIE",
            resultSummary: "Match tied",
            winnerTeamId: null,
            playerOfMatchId: null,
            teamOutcome: "TIE",
            opponent: { id: teamBId, name: teamBName },
            teamARecord: {
                id: teamAId,
                name: teamAName,
                shortName: teamAShortName,
            },
            teamBRecord: {
                id: teamBId,
                name: teamBName,
                shortName: teamBShortName,
            },
        });
        expect(first.body.data[0].innings).toHaveLength(2);
        expect(first.body.pagination).toEqual({
            page: 1,
            limit: 1,
            total: 2,
            totalPages: 2,
            hasNextPage: true,
            hasPreviousPage: false,
        });

        const second = await request(app).get(
            `/api/statistics/teams/${teamAId}/matches?page=2&limit=1`,
        );
        expect(second.status).toBe(200);
        expect(second.body.data[0]).toMatchObject({
            matchId: match1Id,
            teamOutcome: "WIN",
            resultType: "TEAM_A_WON",
            winnerTeamId: teamAId,
            opponent: { id: teamBId, name: teamBName },
        });
        expect(second.body.pagination).toEqual({
            page: 2,
            limit: 1,
            total: 2,
            totalPages: 2,
            hasNextPage: false,
            hasPreviousPage: true,
        });

        const completed = await request(app).get(
            `/api/statistics/teams/${teamAId}/matches?status=COMPLETED`,
        );
        expect(completed.status).toBe(200);
        expect(completed.body.pagination.total).toBe(2);

        const scheduled = await request(app).get(
            `/api/statistics/teams/${teamAId}/matches?status=SCHEDULED`,
        );
        expect(scheduled.status).toBe(200);
        expect(scheduled.body.data).toEqual([]);
        expect(scheduled.body.pagination.total).toBe(0);

        const t20 = await request(app).get(
            `/api/statistics/teams/${teamAId}/matches?format=T20`,
        );
        expect(t20.status).toBe(200);
        expect(t20.body.pagination.total).toBe(2);

        const odi = await request(app).get(
            `/api/statistics/teams/${teamAId}/matches?format=ODI`,
        );
        expect(odi.status).toBe(200);
        expect(odi.body.pagination.total).toBe(0);

        expect(
            (
                await request(app).get(
                    `/api/statistics/teams/${teamAId}/matches?status=INVALID`,
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    `/api/statistics/teams/${teamAId}/matches?format=BAD`,
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    `/api/statistics/teams/${teamAId}/matches?page=0`,
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    "/api/statistics/teams/00000000-0000-4000-8000-000000000000/matches",
                )
            ).status,
        ).toBe(404);
    });
});

describe("match analytics endpoints", () => {
    it("returns complete match analytics with batting, bowling, partnerships, and over data", async () => {
        const response = await request(app).get(
            `/api/statistics/matches/${match1Id}`,
        );

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        const data = response.body.data;
        expect(data.match).toMatchObject({
            id: match1Id,
            title: `${titlePrefix}Match 1 ${testId.slice(0, 8)}`,
            teamA: teamAName,
            teamB: teamBName,
            teamAId,
            teamBId,
            venue: "Statistics Ground",
            format: "T20",
            status: "COMPLETED",
            resultType: "TEAM_A_WON",
            resultSummary: "Team A won by 1 run",
            winnerTeamId: teamAId,
            playerOfMatchId: null,
            playerOfMatch: null,
            completedAt: match1CompletedAt.toISOString(),
        });
        expect(data.result).toEqual({
            resultType: "TEAM_A_WON",
            resultSummary: "Team A won by 1 run",
            winnerTeamId: teamAId,
            winnerTeam: {
                id: teamAId,
                name: teamAName,
                shortName: teamAShortName,
            },
            completedAt: match1CompletedAt.toISOString(),
        });
        expect(data.playerOfMatch).toBeNull();
        expect(data.innings).toHaveLength(2);

        const first = data.innings[0];
        expect(first.innings).toMatchObject({
            id: innings1Id,
            matchId: match1Id,
            inningsNumber: 1,
            status: "COMPLETED",
            battingTeamId: teamAId,
            bowlingTeamId: teamBId,
            totalRuns: 16,
            wickets: 2,
            legalBalls: 12,
            overs: "2.0",
            target: 40,
            isDeclared: false,
            score: "16/2",
            striker: { id: a2Id },
            nonStriker: { id: a3Id },
            currentBowler: { id: b1Id },
        });
        expect(first.innings.battingTeam).toMatchObject({
            id: teamAId,
            name: teamAName,
            shortName: teamAShortName,
        });
        expect(first.innings.bowlingTeam).toMatchObject({
            id: teamBId,
            name: teamBName,
            shortName: teamBShortName,
        });

        expect(first.batting).toHaveLength(2);
        expect(first.batting[0]).toMatchObject({
            playerId: a1Id,
            player: { id: a1Id, country: "India", role: "BATSMAN" },
            runs: 11,
            ballsFaced: 4,
            balls: 4,
            fours: 1,
            sixes: 1,
            strikeRate: 275,
            dismissed: true,
            isNotOut: false,
            dismissal: {
                wicketType: "LBW",
                bowler: { id: b1Id },
                fielder: null,
                ballId: ball5Id,
            },
        });
        expect(first.batting[1]).toMatchObject({
            playerId: a3Id,
            player: { id: a3Id, country: "India", role: "BATSMAN" },
            runs: 2,
            ballsFaced: 9,
            balls: 9,
            fours: 0,
            sixes: 0,
            strikeRate: 22.22,
            dismissed: true,
            isNotOut: false,
            dismissal: {
                wicketType: "CAUGHT",
                bowler: { id: b1Id },
                fielder: { id: b2Id },
                ballId: ball14Id,
            },
        });

        expect(first.bowling).toHaveLength(1);
        expect(first.bowling[0]).toMatchObject({
            playerId: b1Id,
            player: { id: b1Id, country: "Australia", role: "BOWLER" },
            overs: "2.0",
            maidens: 1,
            runsConceded: 16,
            runs: 16,
            wickets: 2,
            legalBalls: 12,
            balls: 12,
            economy: 8,
            average: 8,
            strikeRate: 6,
        });

        expect(first.fallOfWickets).toHaveLength(2);
        expect(first.fallOfWickets[0]).toMatchObject({
            wicketNumber: 1,
            batsmanId: a1Id,
            player: { id: a1Id },
            score: 14,
            scoreDisplay: "14/1",
            over: 0,
            ballInOver: 3,
            overDisplay: "0.3",
            wicketType: "LBW",
            bowlerId: b1Id,
            bowler: { id: b1Id },
            fielderId: null,
            fielder: null,
            ballId: ball5Id,
        });
        expect(first.fallOfWickets[1]).toMatchObject({
            wicketNumber: 2,
            batsmanId: a3Id,
            player: { id: a3Id },
            score: 16,
            scoreDisplay: "16/2",
            over: 1,
            ballInOver: 6,
            overDisplay: "1.6",
            wicketType: "CAUGHT",
            bowlerId: b1Id,
            bowler: { id: b1Id },
            fielderId: b2Id,
            fielder: { id: b2Id },
            ballId: ball14Id,
        });

        expect(first.partnerships).toHaveLength(2);
        expect(first.partnerships[0]).toMatchObject({
            partnershipNumber: 1,
            batterIds: [a1Id, a2Id],
            batters: [{ id: a1Id }, { id: a2Id }],
            runs: 14,
            balls: 3,
            deliveries: 5,
            startScore: 0,
            endScore: 14,
            startOver: "0.1",
            endOver: "0.3",
            isUnbroken: false,
            dismissal: {
                wicketType: "LBW",
                dismissedPlayerId: a1Id,
                dismissedPlayer: { id: a1Id },
                bowler: { id: b1Id },
                fielder: null,
                ballId: ball5Id,
            },
        });
        expect(first.partnerships[1]).toMatchObject({
            partnershipNumber: 2,
            batterIds: [a3Id, a2Id],
            batters: [{ id: a3Id }, { id: a2Id }],
            runs: 2,
            balls: 9,
            deliveries: 9,
            startScore: 14,
            endScore: 16,
            startOver: "0.4",
            endOver: "1.6",
            isUnbroken: false,
            dismissal: {
                wicketType: "CAUGHT",
                dismissedPlayerId: a3Id,
                dismissedPlayer: { id: a3Id },
                bowler: { id: b1Id },
                fielder: { id: b2Id },
                ballId: ball14Id,
            },
        });

        expect(first.overByOver).toEqual([
            {
                over: 0,
                overNumber: 1,
                runs: 16,
                wickets: 1,
                legalBalls: 6,
                deliveries: 8,
                extras: 3,
                fours: 1,
                sixes: 1,
                overRunRate: 16,
                cumulativeRuns: 16,
                cumulativeWickets: 1,
                cumulativeLegalBalls: 6,
                cumulativeScore: "16/1",
                runRate: 16,
            },
            {
                over: 1,
                overNumber: 2,
                runs: 0,
                wickets: 1,
                legalBalls: 6,
                deliveries: 6,
                extras: 0,
                fours: 0,
                sixes: 0,
                overRunRate: 0,
                cumulativeRuns: 16,
                cumulativeWickets: 2,
                cumulativeLegalBalls: 12,
                cumulativeScore: "16/2",
                runRate: 8,
            },
        ]);
        expect(first.runRateProgression).toEqual([
            {
                over: 0,
                overNumber: 1,
                cumulativeRuns: 16,
                cumulativeWickets: 1,
                cumulativeLegalBalls: 6,
                runRate: 16,
            },
            {
                over: 1,
                overNumber: 2,
                cumulativeRuns: 16,
                cumulativeWickets: 2,
                cumulativeLegalBalls: 12,
                runRate: 8,
            },
        ]);
        expect(first.runSummary).toEqual({
            currentRunRate: 8,
            requiredRunRate: 1.33,
            remainingRuns: 24,
            remainingLegalBalls: 108,
            maxOvers: 20,
            target: 40,
        });
        expect(first.powerplay).toEqual({
            format: "T20",
            overs: 6,
            startOver: 0,
            endOver: 5,
            runs: 16,
            wickets: 2,
            legalBalls: 12,
            runRate: 8,
        });

        const second = data.innings[1];
        expect(second.innings).toMatchObject({
            id: innings2Id,
            inningsNumber: 2,
            battingTeamId: teamBId,
            bowlingTeamId: teamAId,
            totalRuns: 15,
            wickets: 5,
            legalBalls: 18,
            overs: "3.0",
            target: 17,
            score: "15/5",
        });
        expect(second.batting).toEqual([]);
        expect(second.bowling).toEqual([]);
        expect(second.fallOfWickets).toEqual([]);
        expect(second.partnerships).toEqual([]);
        expect(second.overByOver).toEqual([]);
        expect(second.runRateProgression).toEqual([]);
        expect(second.runSummary).toEqual({
            currentRunRate: 5,
            requiredRunRate: 0.12,
            remainingRuns: 2,
            remainingLegalBalls: 102,
            maxOvers: 20,
            target: 17,
        });
        expect(second.powerplay).toEqual({
            format: "T20",
            overs: 6,
            startOver: 0,
            endOver: 5,
            runs: 0,
            wickets: 0,
            legalBalls: 0,
            runRate: null,
        });
    });

    it("returns innings analytics and validates match and innings IDs", async () => {
        const innings = await request(app).get(
            `/api/statistics/matches/${match1Id}/innings/${innings1Id}`,
        );
        expect(innings.status).toBe(200);
        expect(innings.body.data.match.id).toBe(match1Id);
        expect(innings.body.data.innings.id).toBe(innings1Id);
        expect(innings.body.data.batting).toHaveLength(2);
        expect(innings.body.data.bowling).toHaveLength(1);
        expect(innings.body.data.fallOfWickets).toHaveLength(2);
        expect(innings.body.data.partnerships).toHaveLength(2);
        expect(innings.body.data.overByOver).toHaveLength(2);
        expect(innings.body.data.runSummary.currentRunRate).toBe(8);

        const emptyInnings = await request(app).get(
            `/api/statistics/matches/${match1Id}/innings/${innings2Id}`,
        );
        expect(emptyInnings.status).toBe(200);
        expect(emptyInnings.body.data.innings.id).toBe(innings2Id);
        expect(emptyInnings.body.data.batting).toEqual([]);
        expect(emptyInnings.body.data.bowling).toEqual([]);
        expect(emptyInnings.body.data.runSummary.currentRunRate).toBe(5);

        expect(
            (
                await request(app).get(
                    `/api/statistics/matches/${match1Id}/innings/00000000-0000-4000-8000-000000000000`,
                )
            ).status,
        ).toBe(404);
        expect(
            (
                await request(app).get(
                    `/api/statistics/matches/00000000-0000-4000-8000-000000000000/innings/${innings1Id}`,
                )
            ).status,
        ).toBe(404);
        expect(
            (
                await request(app).get(
                    "/api/statistics/matches/not-a-uuid/innings/not-a-uuid",
                )
            ).status,
        ).toBe(422);
    });

    it("returns match partnerships, fall of wickets, and overs collections", async () => {
        const partnerships = await request(app).get(
            `/api/statistics/matches/${match1Id}/partnerships`,
        );
        expect(partnerships.status).toBe(200);
        expect(partnerships.body.data.matchId).toBe(match1Id);
        expect(partnerships.body.data.match.id).toBe(match1Id);
        expect(partnerships.body.data.count).toBe(2);
        expect(partnerships.body.data.partnerships).toHaveLength(2);
        expect(partnerships.body.data.partnerships[0]).toMatchObject({
            inningsId: innings1Id,
            inningsNumber: 1,
            battingTeamId: teamAId,
            bowlingTeamId: teamBId,
            partnershipNumber: 1,
            runs: 14,
            startScore: 0,
            endScore: 14,
            startOver: "0.1",
            endOver: "0.3",
            isUnbroken: false,
        });
        expect(partnerships.body.data.partnerships[1]).toMatchObject({
            inningsId: innings1Id,
            inningsNumber: 1,
            partnershipNumber: 2,
            runs: 2,
            startScore: 14,
            endScore: 16,
            startOver: "0.4",
            endOver: "1.6",
            isUnbroken: false,
        });

        const fallOfWickets = await request(app).get(
            `/api/statistics/matches/${match1Id}/fall-of-wickets`,
        );
        expect(fallOfWickets.status).toBe(200);
        expect(fallOfWickets.body.data.matchId).toBe(match1Id);
        expect(fallOfWickets.body.data.count).toBe(2);
        expect(fallOfWickets.body.data.fallOfWickets).toHaveLength(2);
        expect(fallOfWickets.body.data.fallOfWickets[0]).toMatchObject({
            inningsId: innings1Id,
            inningsNumber: 1,
            battingTeamId: teamAId,
            bowlingTeamId: teamBId,
            wicketNumber: 1,
            batsmanId: a1Id,
            score: 14,
            scoreDisplay: "14/1",
            overDisplay: "0.3",
            wicketType: "LBW",
        });
        expect(fallOfWickets.body.data.fallOfWickets[1]).toMatchObject({
            inningsId: innings1Id,
            inningsNumber: 1,
            wicketNumber: 2,
            batsmanId: a3Id,
            score: 16,
            scoreDisplay: "16/2",
            overDisplay: "1.6",
            wicketType: "CAUGHT",
            fielderId: b2Id,
        });

        const overs = await request(app).get(
            `/api/statistics/matches/${match1Id}/overs`,
        );
        expect(overs.status).toBe(200);
        expect(overs.body.data.matchId).toBe(match1Id);
        expect(overs.body.data.count).toBe(2);
        expect(overs.body.data.overs).toHaveLength(2);
        expect(overs.body.data.overs[0]).toMatchObject({
            inningsId: innings1Id,
            inningsNumber: 1,
            battingTeamId: teamAId,
            bowlingTeamId: teamBId,
            over: 0,
            overNumber: 1,
            runs: 16,
            wickets: 1,
            legalBalls: 6,
            deliveries: 8,
            cumulativeScore: "16/1",
            runRate: 16,
        });
        expect(overs.body.data.overs[1]).toMatchObject({
            inningsId: innings1Id,
            inningsNumber: 1,
            over: 1,
            overNumber: 2,
            runs: 0,
            wickets: 1,
            legalBalls: 6,
            cumulativeScore: "16/2",
            runRate: 8,
        });
    });

    it("returns tied match analytics and handles missing matches", async () => {
        const tied = await request(app).get(
            `/api/statistics/matches/${match2Id}`,
        );
        expect(tied.status).toBe(200);
        expect(tied.body.data.match).toMatchObject({
            id: match2Id,
            format: "T20",
            status: "COMPLETED",
            resultType: "TIE",
            resultSummary: "Match tied",
            winnerTeamId: null,
            playerOfMatchId: null,
        });
        expect(tied.body.data.result).toMatchObject({
            resultType: "TIE",
            winnerTeamId: null,
            winnerTeam: null,
        });
        expect(tied.body.data.innings).toHaveLength(2);
        expect(tied.body.data.innings[0].innings).toMatchObject({
            id: match2Innings1Id,
            totalRuns: 10,
            wickets: 4,
            legalBalls: 20,
            score: "10/4",
        });
        expect(tied.body.data.innings[0].batting).toEqual([]);
        expect(tied.body.data.innings[1].innings).toMatchObject({
            id: match2Innings2Id,
            totalRuns: 10,
            wickets: 6,
            legalBalls: 24,
            target: 11,
            score: "10/6",
        });
        expect(tied.body.data.innings[1].batting).toEqual([]);

        const missing = await request(app).get(
            "/api/statistics/matches/00000000-0000-4000-8000-000000000000",
        );
        expect(missing.status).toBe(404);
        expect(missing.body.error).toEqual({
            code: "MATCH_NOT_FOUND",
            message: "Match not found",
        });
        expect(
            (
                await request(app).get(
                    "/api/statistics/matches/not-a-uuid/partnerships",
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    "/api/statistics/matches/00000000-0000-4000-8000-000000000000/fall-of-wickets",
                )
            ).status,
        ).toBe(404);
        expect(
            (
                await request(app).get(
                    "/api/statistics/matches/00000000-0000-4000-8000-000000000000/overs",
                )
            ).status,
        ).toBe(404);
    });
});

describe("leaderboard endpoints", () => {
    it("returns sorted batting leaderboard entries with full stats", async () => {
        const response = await request(app).get(
            "/api/statistics/leaderboards/batting?format=T20&limit=100",
        );
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.discipline).toBe("batting");
        expect(response.body.filters).toEqual({
            format: "T20",
            sortBy: "runs",
            order: "desc",
            minimumQualification: 0,
        });
        expect(response.body.pagination.page).toBe(1);
        expect(response.body.pagination.limit).toBe(100);
        expect(response.body.pagination.total).toBeGreaterThanOrEqual(2);

        const data = response.body.data as Array<{
            playerId: string;
            rank: number;
            [key: string]: unknown;
        }>;
        const a1Index = data.findIndex((entry) => entry.playerId === a1Id);
        const a3Index = data.findIndex((entry) => entry.playerId === a3Id);
        expect(a1Index).toBeGreaterThanOrEqual(0);
        expect(a3Index).toBeGreaterThanOrEqual(0);
        expect(a1Index).toBeLessThan(a3Index);
        expect(data.some((entry) => entry.playerId === a2Id)).toBe(false);
        expect(data[a1Index].rank).toBe(a1Index + 1);
        expect(data[a1Index]).toMatchObject({
            playerId: a1Id,
            playerName: `${playerPrefix}A1 ${testId.slice(0, 5)}`,
            player: {
                id: a1Id,
                country: "India",
                role: "BATSMAN",
                team: {
                    id: teamAId,
                    name: teamAName,
                    shortName: teamAShortName,
                },
            },
            team: {
                id: teamAId,
                name: teamAName,
                shortName: teamAShortName,
            },
            country: "India",
            matches: 1,
            innings: 1,
            runs: 11,
            highestScore: 11,
            highestScoreNotOut: false,
            highestScoreDisplay: "11",
            average: 11,
            strikeRate: 275,
            ballsFaced: 4,
            balls: 4,
            fours: 1,
            sixes: 1,
            dismissals: 1,
            notOuts: 0,
            ducks: 0,
            scores30Plus: 0,
            halfCenturies: 0,
            fifties: 0,
            centuries: 0,
            hundreds: 0,
            doubleCenturies: 0,
            doubleHundreds: 0,
            boundaryPercentage: 90.91,
        });
        expect(data[a3Index]).toMatchObject({
            playerId: a3Id,
            matches: 1,
            innings: 1,
            runs: 2,
            highestScore: 2,
            highestScoreNotOut: false,
            highestScoreDisplay: "2",
            average: 2,
            strikeRate: 22.22,
            ballsFaced: 9,
            fours: 0,
            sixes: 0,
            dismissals: 1,
            notOuts: 0,
            boundaryPercentage: 0,
        });
    });

    it("supports batting sort aliases, ordering, qualification, format, and pagination", async () => {
        const byStrikeRate = await request(app).get(
            "/api/statistics/leaderboards/batting?format=T20&sortBy=strikeRate&limit=100",
        );
        expect(byStrikeRate.status).toBe(200);
        expect(byStrikeRate.body.filters).toMatchObject({
            sortBy: "strikeRate",
            order: "desc",
            minimumQualification: 1,
        });
        const srData = byStrikeRate.body.data as Array<{ playerId: string }>;
        expect(
            srData.findIndex((entry) => entry.playerId === a1Id),
        ).toBeLessThan(
            srData.findIndex((entry) => entry.playerId === a3Id),
        );

        const ascending = await request(app).get(
            "/api/statistics/leaderboards/batting?format=T20&sortBy=runs&order=asc&limit=100",
        );
        expect(ascending.status).toBe(200);
        expect(ascending.body.filters.order).toBe("asc");
        const ascData = ascending.body.data as Array<{ playerId: string }>;
        expect(
            ascData.findIndex((entry) => entry.playerId === a3Id),
        ).toBeLessThan(
            ascData.findIndex((entry) => entry.playerId === a1Id),
        );

        const alias = await request(app).get(
            "/api/statistics/leaderboards/batting?format=T20&sortBy=avg&limit=100",
        );
        expect(alias.status).toBe(200);
        expect(alias.body.filters.sortBy).toBe("average");
        expect(alias.body.filters.order).toBe("desc");

        const minFive = await request(app).get(
            "/api/statistics/leaderboards/batting?format=T20&minimumQualification=5&limit=100",
        );
        expect(minFive.status).toBe(200);
        expect(minFive.body.filters.minimumQualification).toBe(5);
        const minFiveData = minFive.body.data as Array<{ playerId: string }>;
        expect(minFiveData.some((entry) => entry.playerId === a1Id)).toBe(
            false,
        );
        expect(minFiveData.some((entry) => entry.playerId === a3Id)).toBe(
            true,
        );

        const minTen = await request(app).get(
            "/api/statistics/leaderboards/batting?format=T20&minimumQualification=10&limit=100",
        );
        expect(minTen.status).toBe(200);
        const minTenData = minTen.body.data as Array<{ playerId: string }>;
        expect(minTenData.some((entry) => entry.playerId === a1Id)).toBe(
            false,
        );
        expect(minTenData.some((entry) => entry.playerId === a3Id)).toBe(
            false,
        );

        const odi = await request(app).get(
            "/api/statistics/leaderboards/batting?format=ODI&limit=100",
        );
        expect(odi.status).toBe(200);
        expect(odi.body.filters.format).toBe("ODI");
        const odiData = odi.body.data as Array<{ playerId: string }>;
        expect(odiData.some((entry) => entry.playerId === a1Id)).toBe(false);

        const overall = await request(app).get(
            "/api/statistics/leaderboards/batting?format=ALL&limit=100",
        );
        expect(overall.status).toBe(200);
        expect(overall.body.filters.format).toBeNull();

        const pageOne = await request(app).get(
            "/api/statistics/leaderboards/batting?format=T20&page=1&limit=1",
        );
        expect(pageOne.status).toBe(200);
        expect(pageOne.body.data).toHaveLength(1);
        expect(pageOne.body.data[0].rank).toBe(1);
        expect(pageOne.body.pagination).toMatchObject({
            page: 1,
            limit: 1,
            totalPages: pageOne.body.pagination.total,
            hasNextPage: true,
            hasPreviousPage: false,
        });

        const pageTwo = await request(app).get(
            "/api/statistics/leaderboards/batting?format=T20&page=2&limit=1",
        );
        expect(pageTwo.status).toBe(200);
        expect(pageTwo.body.data).toHaveLength(1);
        expect(pageTwo.body.data[0].rank).toBe(2);
        expect(pageTwo.body.pagination).toMatchObject({
            page: 2,
            limit: 1,
            hasNextPage: pageTwo.body.pagination.totalPages > 2,
            hasPreviousPage: true,
        });

        expect(
            (
                await request(app).get(
                    "/api/statistics/leaderboards/batting?sortBy=unknown",
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    "/api/statistics/leaderboards/batting?format=BAD",
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    "/api/statistics/leaderboards/batting?page=0",
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    "/api/statistics/leaderboards/batting?limit=101",
                )
            ).status,
        ).toBe(422);
    });

    it("returns bowling leaderboard entries with aliases, qualification, and ordering", async () => {
        const response = await request(app).get(
            "/api/statistics/leaderboards/bowling?format=T20&limit=100",
        );
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.discipline).toBe("bowling");
        expect(response.body.filters).toEqual({
            format: "T20",
            sortBy: "wickets",
            order: "desc",
            minimumQualification: 0,
        });
        const data = response.body.data as Array<{
            playerId: string;
            rank: number;
            [key: string]: unknown;
        }>;
        const b1Index = data.findIndex((entry) => entry.playerId === b1Id);
        expect(b1Index).toBeGreaterThanOrEqual(0);
        expect(data[b1Index].rank).toBe(b1Index + 1);
        expect(data[b1Index]).toMatchObject({
            playerId: b1Id,
            playerName: `${playerPrefix}B1 ${testId.slice(0, 5)}`,
            player: {
                id: b1Id,
                country: "Australia",
                role: "BOWLER",
                team: {
                    id: teamBId,
                    name: teamBName,
                    shortName: teamBShortName,
                },
            },
            team: {
                id: teamBId,
                name: teamBName,
                shortName: teamBShortName,
            },
            country: "Australia",
            matches: 1,
            innings: 1,
            balls: 12,
            legalBalls: 12,
            overs: "2.0",
            runs: 16,
            runsConceded: 16,
            wickets: 2,
            maidens: 1,
            economy: 8,
            average: 8,
            strikeRate: 6,
            bestBowling: {
                wickets: 2,
                runs: 16,
                figures: "2/16",
            },
            bestBowlingFigures: "2/16",
            threeWicketHauls: 0,
            fourWicketHauls: 0,
            fiveWicketHauls: 0,
        });

        const economy = await request(app).get(
            "/api/statistics/leaderboards/bowling?format=T20&sortBy=economy&limit=100",
        );
        expect(economy.status).toBe(200);
        expect(economy.body.filters).toEqual({
            format: "T20",
            sortBy: "economy",
            order: "asc",
            minimumQualification: 1,
        });
        const economyData = economy.body.data as Array<{ playerId: string }>;
        const economyB1Index = economyData.findIndex(
            (entry) => entry.playerId === b1Id,
        );
        expect(economyB1Index).toBeGreaterThanOrEqual(0);
        expect(economyData[economyB1Index]).toMatchObject({
            playerId: b1Id,
            economy: 8,
        });

        const alias = await request(app).get(
            "/api/statistics/leaderboards/bowling?format=T20&sortBy=econ&limit=100",
        );
        expect(alias.status).toBe(200);
        expect(alias.body.filters.sortBy).toBe("economy");
        expect(alias.body.filters.order).toBe("asc");

        const descendingEconomy = await request(app).get(
            "/api/statistics/leaderboards/bowling?format=T20&sortBy=economy&order=desc&limit=100",
        );
        expect(descendingEconomy.status).toBe(200);
        expect(descendingEconomy.body.filters.order).toBe("desc");

        const qualified = await request(app).get(
            "/api/statistics/leaderboards/bowling?format=T20&minimumQualification=12&limit=100",
        );
        expect(qualified.status).toBe(200);
        const qualifiedData = qualified.body.data as Array<{
            playerId: string;
        }>;
        expect(qualifiedData.some((entry) => entry.playerId === b1Id)).toBe(
            true,
        );

        const tooQualified = await request(app).get(
            "/api/statistics/leaderboards/bowling?format=T20&minimumQualification=13&limit=100",
        );
        expect(tooQualified.status).toBe(200);
        const tooQualifiedData = tooQualified.body.data as Array<{
            playerId: string;
        }>;
        expect(
            tooQualifiedData.some((entry) => entry.playerId === b1Id),
        ).toBe(false);

        expect(
            (
                await request(app).get(
                    "/api/statistics/leaderboards/bowling?sortBy=runs",
                )
            ).status,
        ).toEqual(200);
        expect(
            (
                await request(app).get(
                    "/api/statistics/leaderboards/bowling?sortBy=invalid",
                )
            ).status,
        ).toBe(422);
    });

    it("returns fielding leaderboard entries and validates disciplines", async () => {
        const response = await request(app).get(
            "/api/statistics/leaderboards/fielding?format=T20&limit=100",
        );
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.discipline).toBe("fielding");
        expect(response.body.filters).toEqual({
            format: "T20",
            sortBy: "totalDismissals",
            order: "desc",
            minimumQualification: 0,
        });
        const data = response.body.data as Array<{
            playerId: string;
            rank: number;
            [key: string]: unknown;
        }>;
        const b2Index = data.findIndex((entry) => entry.playerId === b2Id);
        expect(b2Index).toBeGreaterThanOrEqual(0);
        expect(data[b2Index].rank).toBe(b2Index + 1);
        expect(data[b2Index]).toMatchObject({
            playerId: b2Id,
            playerName: `${playerPrefix}B2 ${testId.slice(0, 5)}`,
            player: {
                id: b2Id,
                country: "Australia",
                role: "WICKET_KEEPER",
            },
            team: {
                id: teamBId,
                name: teamBName,
                shortName: teamBShortName,
            },
            country: "Australia",
            matches: 1,
            catches: 1,
            runOuts: 0,
            stumpings: 0,
            totalDismissals: 1,
        });

        const catches = await request(app).get(
            "/api/statistics/leaderboards/fielding?format=T20&sortBy=catches&order=asc&limit=100",
        );
        expect(catches.status).toBe(200);
        expect(catches.body.filters.sortBy).toBe("catches");
        expect(catches.body.filters.order).toBe("asc");

        const alias = await request(app).get(
            "/api/statistics/leaderboards/fielding?format=T20&sortBy=dismissals&limit=100",
        );
        expect(alias.status).toBe(200);
        expect(alias.body.filters.sortBy).toBe("totalDismissals");
        expect(alias.body.filters.order).toBe("desc");

        const qualified = await request(app).get(
            "/api/statistics/leaderboards/fielding?format=T20&minimumQualification=1&limit=100",
        );
        expect(qualified.status).toBe(200);
        const qualifiedData = qualified.body.data as Array<{
            playerId: string;
        }>;
        expect(qualifiedData.some((entry) => entry.playerId === b2Id)).toBe(
            true,
        );

        expect(
            (
                await request(app).get(
                    "/api/statistics/leaderboards/fielding?minimumQualification=-1",
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    "/api/statistics/leaderboards/unknown?limit=100",
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    "/api/statistics/leaderboards/batting?format=BAD",
                )
            ).status,
        ).toBe(422);
    });
});

describe("enhanced scorecard", () => {
    it("includes advanced batting, bowling, and innings fields while preserving existing fields", async () => {
        const response = await request(app).get(
            `/api/scoring/${innings1Id}/scorecard`,
        );
        expect(response.status).toBe(200);
        const scorecard = response.body.scorecard;

        expect(scorecard.innings).toMatchObject({
            id: innings1Id,
            inningsNumber: 1,
            totalRuns: 16,
            wickets: 2,
            legalBalls: 12,
            overs: "2.0",
            runRate: 8,
            status: "COMPLETED",
            target: 40,
        });
        expect(scorecard.innings.battingTeam.id).toBe(teamAId);
        expect(scorecard.innings.bowlingTeam.id).toBe(teamBId);

        expect(scorecard.batting).toHaveLength(2);
        expect(scorecard.batting[0]).toMatchObject({
            playerId: a1Id,
            runs: 11,
            balls: 4,
            ballsFaced: 4,
            fours: 1,
            sixes: 1,
            strikeRate: 275,
            dismissed: true,
            isNotOut: false,
            dismissal: {
                wicketType: "LBW",
                ballId: ball5Id,
            },
        });
        expect(scorecard.batting[0].dismissal.bowler.id).toBe(b1Id);
        expect(scorecard.batting[0].dismissal.fielder).toBeNull();
        expect(scorecard.batting[1]).toMatchObject({
            playerId: a3Id,
            runs: 2,
            balls: 9,
            ballsFaced: 9,
            fours: 0,
            sixes: 0,
            strikeRate: 22.22,
            dismissed: true,
            dismissal: {
                wicketType: "CAUGHT",
                ballId: ball14Id,
            },
        });
        expect(scorecard.batting[1].dismissal.bowler.id).toBe(b1Id);
        expect(scorecard.batting[1].dismissal.fielder.id).toBe(b2Id);

        expect(scorecard.bowling).toHaveLength(1);
        expect(scorecard.bowling[0]).toMatchObject({
            playerId: b1Id,
            runs: 16,
            runsConceded: 16,
            wickets: 2,
            balls: 12,
            legalBalls: 12,
            overs: "2.0",
            maidens: 1,
            economy: 8,
            average: 8,
            strikeRate: 6,
        });

        expect(scorecard.commentary).toHaveLength(14);
        expect(scorecard.commentary[0]).toMatchObject({
            over: "0.1",
            totalRuns: 4,
            isWicket: false,
        });
        expect(scorecard.commentary[13]).toMatchObject({
            over: "1.6",
            totalRuns: 0,
            isWicket: true,
        });
    });

    it("returns empty advanced rows for an innings without deliveries", async () => {
        const response = await request(app).get(
            `/api/scoring/${innings2Id}/scorecard`,
        );
        expect(response.status).toBe(200);
        const scorecard = response.body.scorecard;
        expect(scorecard.innings).toMatchObject({
            id: innings2Id,
            totalRuns: 15,
            wickets: 5,
            legalBalls: 18,
            overs: "3.0",
            runRate: 5,
            status: "COMPLETED",
            target: 17,
        });
        expect(scorecard.batting).toEqual([]);
        expect(scorecard.bowling).toEqual([]);
        expect(scorecard.commentary).toEqual([]);
    });
});

describe("player of the match endpoint", () => {
    it("rejects unauthenticated and non-admin requests", async () => {
        const unauthenticated = await request(app)
            .patch(`/api/matches/${match1Id}/player-of-the-match`)
            .send({ playerId: a1Id });
        expect(unauthenticated.status).toBe(401);

        const fan = await request(app)
            .patch(`/api/matches/${match1Id}/player-of-the-match`)
            .set("Cookie", `krikbuzz_access=${fanToken}`)
            .send({ playerId: a1Id });
        expect(fan.status).toBe(403);
    });

    it("validates the request body, match, player, and participation", async () => {
        const invalidBody = await request(app)
            .patch(`/api/matches/${match1Id}/player-of-the-match`)
            .set("Cookie", `krikbuzz_access=${adminToken}`)
            .send({ playerId: "not-a-uuid" });
        expect(invalidBody.status).toBe(422);

        const missingPlayerField = await request(app)
            .patch(`/api/matches/${match1Id}/player-of-the-match`)
            .set("Cookie", `krikbuzz_access=${adminToken}`)
            .send({});
        expect(missingPlayerField.status).toBe(422);

        const missingMatch = await request(app)
            .patch(
                "/api/matches/00000000-0000-4000-8000-000000000000/player-of-the-match",
            )
            .set("Cookie", `krikbuzz_access=${adminToken}`)
            .send({ playerId: a1Id });
        expect(missingMatch.status).toBe(404);
        expect(missingMatch.body.error).toEqual({
            code: "MATCH_NOT_FOUND",
            message: "Match not found",
        });

        const missingPlayer = await request(app)
            .patch(`/api/matches/${match1Id}/player-of-the-match`)
            .set("Cookie", `krikbuzz_access=${adminToken}`)
            .send({ playerId: "00000000-0000-4000-8000-000000000000" });
        expect(missingPlayer.status).toBe(404);
        expect(missingPlayer.body.error).toEqual({
            code: "PLAYER_NOT_FOUND",
            message: "Player not found",
        });

        const nonParticipant = await request(app)
            .patch(`/api/matches/${match1Id}/player-of-the-match`)
            .set("Cookie", `krikbuzz_access=${adminToken}`)
            .send({ playerId: a4Id });
        expect(nonParticipant.status).toBe(400);
        expect(nonParticipant.body.error).toEqual({
            code: "PLAYER_NOT_IN_MATCH",
            message: "Player did not participate in this match",
        });
    });

    it("assigns, updates, and clears the player of the match across statistics features", async () => {
        const assigned = await request(app)
            .patch(`/api/matches/${match1Id}/player-of-the-match`)
            .set("Cookie", `krikbuzz_access=${adminToken}`)
            .send({ playerId: a1Id });
        expect(assigned.status).toBe(200);
        expect(assigned.body.success).toBe(true);
        expect(assigned.body.message).toBe(
            "Player of the Match assigned successfully",
        );
        expect(assigned.body.playerOfMatch).toMatchObject({
            id: a1Id,
            name: `${playerPrefix}A1 ${testId.slice(0, 5)}`,
            country: "India",
            role: "BATSMAN",
            team: {
                id: teamAId,
                name: teamAName,
                shortName: teamAShortName,
            },
        });
        expect(assigned.body.match.id).toBe(match1Id);
        expect(assigned.body.match.playerOfMatchId).toBe(a1Id);
        expect(assigned.body.match.playerOfMatch.id).toBe(a1Id);

        const storedMatch = await prisma.match.findUnique({
            where: { id: match1Id },
            select: { playerOfMatchId: true },
        });
        expect(storedMatch?.playerOfMatchId).toBe(a1Id);

        const matchDetail = await request(app).get(
            `/api/matches/${match1Id}`,
        );
        expect(matchDetail.status).toBe(200);
        expect(matchDetail.body.match.playerOfMatchId).toBe(a1Id);
        expect(matchDetail.body.match.playerOfMatch).toMatchObject({
            id: a1Id,
            name: `${playerPrefix}A1 ${testId.slice(0, 5)}`,
        });

        const profile = await request(app).get(
            `/api/statistics/players/${a1Id}`,
        );
        expect(profile.status).toBe(200);
        expect(profile.body.data.playerOfMatchAwards).toBe(1);
        expect(profile.body.data.playerOfMatchMatches).toHaveLength(1);
        expect(profile.body.data.playerOfMatchMatches[0]).toMatchObject({
            matchId: match1Id,
            title: `${titlePrefix}Match 1 ${testId.slice(0, 8)}`,
            format: "T20",
            date: match1CompletedAt.toISOString(),
        });
        expect(profile.body.data.recentPerformances[0]).toMatchObject({
            matchId: match1Id,
            playerOfMatch: true,
            playerOfMatchId: a1Id,
        });

        const history = await request(app).get(
            `/api/statistics/players/${a1Id}/matches`,
        );
        expect(history.status).toBe(200);
        expect(history.body.data[0]).toMatchObject({
            matchId: match1Id,
            playerOfMatch: true,
            playerOfMatchId: a1Id,
        });

        const recent = await request(app).get(
            `/api/statistics/players/${a1Id}/recent`,
        );
        expect(recent.status).toBe(200);
        expect(recent.body.data[0]).toMatchObject({
            matchId: match1Id,
            playerOfMatch: true,
            playerOfMatchId: a1Id,
        });

        const analytics = await request(app).get(
            `/api/statistics/matches/${match1Id}`,
        );
        expect(analytics.status).toBe(200);
        expect(analytics.body.data.match.playerOfMatchId).toBe(a1Id);
        expect(analytics.body.data.match.playerOfMatch).toMatchObject({
            id: a1Id,
            name: `${playerPrefix}A1 ${testId.slice(0, 5)}`,
        });
        expect(analytics.body.data.playerOfMatch).toMatchObject({
            id: a1Id,
            name: `${playerPrefix}A1 ${testId.slice(0, 5)}`,
        });

        const reassigned = await request(app)
            .patch(`/api/matches/${match1Id}/player-of-the-match`)
            .set("Cookie", `krikbuzz_access=${adminToken}`)
            .send({ playerId: a3Id });
        expect(reassigned.status).toBe(200);
        expect(reassigned.body.playerOfMatch).toMatchObject({
            id: a3Id,
            name: `${playerPrefix}A3 ${testId.slice(0, 5)}`,
        });

        const oldProfile = await request(app).get(
            `/api/statistics/players/${a1Id}`,
        );
        expect(oldProfile.status).toBe(200);
        expect(oldProfile.body.data.playerOfMatchAwards).toBe(0);
        expect(oldProfile.body.data.playerOfMatchMatches).toEqual([]);
        expect(oldProfile.body.data.recentPerformances[0]).toMatchObject({
            playerOfMatch: false,
            playerOfMatchId: a3Id,
        });

        const newProfile = await request(app).get(
            `/api/statistics/players/${a3Id}`,
        );
        expect(newProfile.status).toBe(200);
        expect(newProfile.body.data.playerOfMatchAwards).toBe(1);
        expect(newProfile.body.data.playerOfMatchMatches).toHaveLength(1);
        expect(newProfile.body.data.playerOfMatchMatches[0].matchId).toBe(
            match1Id,
        );
        expect(newProfile.body.data.recentPerformances[0]).toMatchObject({
            playerOfMatch: true,
            playerOfMatchId: a3Id,
        });

        const cleared = await request(app)
            .patch(`/api/matches/${match1Id}/player-of-the-match`)
            .set("Cookie", `krikbuzz_access=${adminToken}`)
            .send({ playerId: null });
        expect(cleared.status).toBe(200);
        expect(cleared.body.success).toBe(true);
        expect(cleared.body.message).toBe(
            "Player of the Match cleared successfully",
        );
        expect(cleared.body.playerOfMatch).toBeNull();
        expect(cleared.body.match.playerOfMatchId).toBeNull();
        expect(cleared.body.match.playerOfMatch).toBeNull();

        const storedAfterClear = await prisma.match.findUnique({
            where: { id: match1Id },
            select: { playerOfMatchId: true },
        });
        expect(storedAfterClear?.playerOfMatchId).toBeNull();

        const profileAfterClear = await request(app).get(
            `/api/statistics/players/${a3Id}`,
        );
        expect(profileAfterClear.status).toBe(200);
        expect(profileAfterClear.body.data.playerOfMatchAwards).toBe(0);
        expect(profileAfterClear.body.data.playerOfMatchMatches).toEqual([]);

        const analyticsAfterClear = await request(app).get(
            `/api/statistics/matches/${match1Id}`,
        );
        expect(analyticsAfterClear.status).toBe(200);
        expect(analyticsAfterClear.body.data.match.playerOfMatchId).toBeNull();
        expect(analyticsAfterClear.body.data.match.playerOfMatch).toBeNull();
        expect(analyticsAfterClear.body.data.playerOfMatch).toBeNull();
    });
});
