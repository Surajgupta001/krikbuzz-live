import argon2 from "argon2";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { app } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { Role } from "../../generated/prisma/client.js";
import { signAccessToken } from "../auth/token.service.js";

const testId = crypto.randomUUID();
let adminToken = "";
let fanToken = "";
let adminId = "";
let fanId = "";
let teamAId = "";
let teamBId = "";
let matchId = "";
let drawMatchId = "";
let noResultMatchId = "";
let shortLeadMatchId = "";
let strikerAId = "";
let nonStrikerAId = "";
let bowlerAId = "";
let strikerBId = "";
let nonStrikerBId = "";
let bowlerBId = "";
const matchIds: string[] = [];

async function createInnings(
    id: string,
    battingTeamId: string,
    bowlingTeamId: string,
    strikerId: string,
    nonStrikerId: string,
    currentBowlerId: string,
) {
    const response = await request(app)
        .post("/api/innings")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
            matchId: id,
            battingTeamId,
            bowlingTeamId,
            strikerId,
            nonStrikerId,
            currentBowlerId,
        });
    expect(response.status).toBe(201);
    return response.body.innings as { id: string; inningsNumber: number };
}

async function createTestMatch(title: string) {
    const match = await prisma.match.create({
        data: {
            title,
            teamA: "Match Result Team A",
            teamB: "Match Result Team B",
            teamAId,
            teamBId,
            format: "TEST",
            testDays: 3,
            status: "SCHEDULED",
        },
    });
    matchIds.push(match.id);
    return match;
}

beforeAll(async () => {
    const passwordHash = await argon2.hash("MatchResultTest@123", {
        type: argon2.argon2id,
    });
    const admin = await prisma.user.create({
        data: {
            name: "Match Result Admin",
            email: `match-result-admin-${testId}@example.test`,
            passwordHash,
            role: Role.ADMIN,
        },
    });
    const fan = await prisma.user.create({
        data: {
            name: "Match Result Fan",
            email: `match-result-fan-${testId}@example.test`,
            passwordHash,
            role: Role.FAN,
        },
    });
    adminId = admin.id;
    fanId = fan.id;
    adminToken = await signAccessToken(admin.id, admin.role);
    fanToken = await signAccessToken(fan.id, fan.role);

    const teamA = await prisma.team.create({
        data: {
            name: `Match Result A ${testId.slice(0, 8)}`,
            shortName: `MRA${testId.slice(0, 5)}`,
            country: "India",
        },
    });
    const teamB = await prisma.team.create({
        data: {
            name: `Match Result B ${testId.slice(0, 8)}`,
            shortName: `MRB${testId.slice(0, 5)}`,
            country: "Australia",
        },
    });
    teamAId = teamA.id;
    teamBId = teamB.id;

    strikerAId = (await prisma.player.create({
        data: { name: `Result Batter A1 ${testId.slice(0, 5)}`, country: "India", role: "BATSMAN", teamId: teamAId },
    })).id;
    nonStrikerAId = (await prisma.player.create({
        data: { name: `Result Batter A2 ${testId.slice(0, 5)}`, country: "India", role: "BATSMAN", teamId: teamAId },
    })).id;
    bowlerAId = (await prisma.player.create({
        data: { name: `Result Bowler A ${testId.slice(0, 5)}`, country: "India", role: "BOWLER", teamId: teamAId },
    })).id;
    strikerBId = (await prisma.player.create({
        data: { name: `Result Batter B1 ${testId.slice(0, 5)}`, country: "Australia", role: "BATSMAN", teamId: teamBId },
    })).id;
    nonStrikerBId = (await prisma.player.create({
        data: { name: `Result Batter B2 ${testId.slice(0, 5)}`, country: "Australia", role: "BATSMAN", teamId: teamBId },
    })).id;
    bowlerBId = (await prisma.player.create({
        data: { name: `Result Bowler B ${testId.slice(0, 5)}`, country: "Australia", role: "BOWLER", teamId: teamBId },
    })).id;

    const followOnMatch = await createTestMatch(`Follow-on Result ${testId.slice(0, 8)}`);
    matchId = followOnMatch.id;
    const first = await createInnings(matchId, teamAId, teamBId, strikerAId, nonStrikerAId, bowlerBId);
    await prisma.innings.update({
        where: { id: first.id },
        data: { totalRuns: 100, status: "COMPLETED" },
    });
    const second = await createInnings(matchId, teamBId, teamAId, strikerBId, nonStrikerBId, bowlerAId);
    await prisma.innings.update({
        where: { id: second.id },
        data: { totalRuns: 251, status: "COMPLETED" },
    });
});

afterAll(async () => {
    if (matchIds.length) {
        await prisma.match.deleteMany({ where: { id: { in: matchIds } } });
    }
    await prisma.player.deleteMany({
        where: { id: { in: [strikerAId, nonStrikerAId, bowlerAId, strikerBId, nonStrikerBId, bowlerBId].filter(Boolean) } },
    });
    await prisma.team.deleteMany({
        where: { id: { in: [teamAId, teamBId].filter(Boolean) } },
    });
    await prisma.user.deleteMany({
        where: { id: { in: [adminId, fanId].filter(Boolean) } },
    });
});

describe("match result and administrator actions", () => {
    it("enforces follow-on lead, innings order, ADMIN access, and declaration", async () => {
        const players = {
            strikerId: strikerBId,
            nonStrikerId: nonStrikerBId,
            currentBowlerId: bowlerAId,
        };

        const wrongSequence = await request(app)
            .post("/api/innings")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                matchId,
                battingTeamId: teamBId,
                bowlingTeamId: teamAId,
                ...players,
            });
        expect(wrongSequence.status).toBe(400);

        const unauthorized = await request(app)
            .post(`/api/matches/${matchId}/follow-on`)
            .set("Authorization", `Bearer ${fanToken}`)
            .send(players);
        expect(unauthorized.status).toBe(403);

        const followOn = await request(app)
            .post(`/api/matches/${matchId}/follow-on`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send(players);
        expect(followOn.status).toBe(201);
        expect(followOn.body.innings.inningsNumber).toBe(3);
        expect(followOn.body.innings.battingTeamId).toBe(teamBId);
        expect(followOn.body.innings.bowlingTeamId).toBe(teamAId);

        const rescheduleStartedMatch = await request(app)
            .patch(`/api/matches/${matchId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ status: "SCHEDULED" });
        expect(rescheduleStartedMatch.status).toBe(409);

        const changeFormatAfterStart = await request(app)
            .patch(`/api/matches/${matchId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ format: "ODI" });
        expect(changeFormatAfterStart.status).toBe(409);

        const declarationUnauthorized = await request(app)
            .post(`/api/innings/${followOn.body.innings.id}/declare`)
            .set("Authorization", `Bearer ${fanToken}`);
        expect(declarationUnauthorized.status).toBe(403);

        const declaration = await request(app)
            .post(`/api/innings/${followOn.body.innings.id}/declare`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(declaration.status).toBe(200);
        expect(declaration.body.innings.isDeclared).toBe(true);
        expect(declaration.body.innings.status).toBe("COMPLETED");

        const fourthInnings = await createInnings(
            matchId,
            teamAId,
            teamBId,
            strikerAId,
            nonStrikerAId,
            bowlerBId,
        );
        expect(fourthInnings.inningsNumber).toBe(4);
        const persistedFourthInnings = await prisma.innings.findUnique({
            where: { id: fourthInnings.id },
            select: { target: true },
        });
        expect(persistedFourthInnings?.target).toBe(152);
    });

    it("rejects a follow-on below the duration threshold", async () => {
        const match = await createTestMatch(`Short Lead ${testId.slice(0, 8)}`);
        shortLeadMatchId = match.id;
        const first = await createInnings(match.id, teamAId, teamBId, strikerAId, nonStrikerAId, bowlerBId);
        await prisma.innings.update({
            where: { id: first.id },
            data: { totalRuns: 100, status: "COMPLETED" },
        });
        const second = await createInnings(match.id, teamBId, teamAId, strikerBId, nonStrikerBId, bowlerAId);
        await prisma.innings.update({
            where: { id: second.id },
            data: { totalRuns: 249, status: "COMPLETED" },
        });

        const response = await request(app)
            .post(`/api/matches/${match.id}/follow-on`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                strikerId: strikerBId,
                nonStrikerId: nonStrikerBId,
                currentBowlerId: bowlerAId,
            });
        expect(response.status).toBe(409);
    });

    it("finalizes DRAW and NO_RESULT, exposes result details, and validates IDs", async () => {
        const drawMatch = await createTestMatch(`Draw Result ${testId.slice(0, 8)}`);
        drawMatchId = drawMatch.id;
        const activeInnings = await createInnings(
            drawMatch.id,
            teamAId,
            teamBId,
            strikerAId,
            nonStrikerAId,
            bowlerBId,
        );

        const fanDraw = await request(app)
            .post(`/api/matches/${drawMatch.id}/finalize/draw`)
            .set("Authorization", `Bearer ${fanToken}`)
            .send({});
        expect(fanDraw.status).toBe(403);

        const invalidId = await request(app)
            .get("/api/matches/not-a-uuid/result");
        expect(invalidId.status).toBe(422);

        const draw = await request(app)
            .post(`/api/matches/${drawMatch.id}/finalize/draw`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ summary: "Match abandoned after scheduled play" });
        expect(draw.status).toBe(200);
        expect(draw.body.match.resultType).toBe("DRAW");
        expect(draw.body.match.status).toBe("COMPLETED");
        const duplicateDraw = await request(app)
            .post(`/api/matches/${drawMatch.id}/finalize/draw`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({});
        expect(duplicateDraw.status).toBe(409);

        const currentResult = await request(app).get(`/api/matches/${drawMatch.id}/result`);
        expect(currentResult.status).toBe(200);
        expect(currentResult.body.result.resultSummary).toBe("Match abandoned after scheduled play");

        const closedInnings = await prisma.innings.findUnique({ where: { id: activeInnings.id } });
        expect(closedInnings?.status).toBe("COMPLETED");
        const createAfterFinalization = await request(app)
            .post("/api/innings")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                matchId: drawMatch.id,
                battingTeamId: teamBId,
                bowlingTeamId: teamAId,
                strikerId: strikerBId,
                nonStrikerId: nonStrikerBId,
                currentBowlerId: bowlerAId,
            });
        expect(createAfterFinalization.status).toBe(409);

        const noResultMatch = await prisma.match.create({
            data: {
                title: `No Result ${testId.slice(0, 8)}`,
                teamA: "Match Result Team A",
                teamB: "Match Result Team B",
                teamAId,
                teamBId,
                format: "ODI",
            },
        });
        noResultMatchId = noResultMatch.id;
        matchIds.push(noResultMatchId);
        const fanNoResult = await request(app)
            .post(`/api/matches/${noResultMatch.id}/finalize/no-result`)
            .set("Authorization", `Bearer ${fanToken}`)
            .send({});
        expect(fanNoResult.status).toBe(403);

        const noResult = await request(app)
            .post(`/api/matches/${noResultMatch.id}/finalize/no-result`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({});
        expect(noResult.status).toBe(200);
        expect(noResult.body.match.resultType).toBe("NO_RESULT");

        const missing = await request(app).get(
            "/api/matches/00000000-0000-4000-8000-000000000000/result",
        );
        expect(missing.status).toBe(404);
    });
});
