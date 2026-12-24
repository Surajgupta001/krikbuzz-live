import argon2 from "argon2";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { app } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { Role } from "../../generated/prisma/client.js";
import { signAccessToken } from "../auth/token.service.js";

const testId = crypto.randomUUID();
const testPassword = "ScoringTest@123";

let adminId = "";
let fanId = "";
let adminToken = "";
let fanToken = "";
let battingTeamId = "";
let bowlingTeamId = "";
let matchId = "";
let inningsId = "";
let strikerId = "";
let nonStrikerId = "";
let replacementBatterId = "";
let bowlerId = "";
let fielderId = "";
const extraMatchIds: string[] = [];

beforeAll(async () => {
    const oldTestMatches = await prisma.match.findMany({
        where: {
            OR: [
                { title: { startsWith: "Scoring Integration " } },
                { title: { startsWith: "Empty Undo " } },
            ],
        },
        select: { id: true },
    });
    await prisma.match.deleteMany({
        where: { id: { in: oldTestMatches.map((match) => match.id) } },
    });

    const oldTestTeams = await prisma.team.findMany({
        where: {
            OR: [
                { name: { startsWith: "Scoring Batting " } },
                { name: { startsWith: "Scoring Bowling " } },
            ],
        },
        select: { id: true },
    });
    await prisma.player.deleteMany({
        where: { teamId: { in: oldTestTeams.map((team) => team.id) } },
    });
    await prisma.team.deleteMany({
        where: { id: { in: oldTestTeams.map((team) => team.id) } },
    });
    await prisma.user.deleteMany({
        where: {
            OR: [
                { email: { startsWith: "scoring-admin-" } },
                { email: { startsWith: "scoring-fan-" } },
            ],
        },
    });

    const passwordHash = await argon2.hash(testPassword, {
        type: argon2.argon2id,
    });

    const [admin, fan] = await Promise.all([
        prisma.user.create({
            data: {
                name: "Scoring Test Admin",
                email: `scoring-admin-${testId}@example.test`,
                passwordHash,
                role: Role.ADMIN,
            },
        }),
        prisma.user.create({
            data: {
                name: "Scoring Test Fan",
                email: `scoring-fan-${testId}@example.test`,
                passwordHash,
                role: Role.FAN,
            },
        }),
    ]);
    adminId = admin.id;
    fanId = fan.id;
    [adminToken, fanToken] = await Promise.all([
        signAccessToken(admin.id, admin.role),
        signAccessToken(fan.id, fan.role),
    ]);

    const [battingTeam, bowlingTeam] = await Promise.all([
        prisma.team.create({
            data: {
                name: `Scoring Batting ${testId.slice(0, 8)}`,
                shortName: `SB${testId.slice(0, 6)}`,
                country: "India",
            },
        }),
        prisma.team.create({
            data: {
                name: `Scoring Bowling ${testId.slice(0, 8)}`,
                shortName: `SW${testId.slice(0, 6)}`,
                country: "Australia",
            },
        }),
    ]);
    battingTeamId = battingTeam.id;
    bowlingTeamId = bowlingTeam.id;

    const players = await Promise.all([
        prisma.player.create({
            data: { name: "Scoring Striker", country: "India", role: "BATSMAN", teamId: battingTeamId },
        }),
        prisma.player.create({
            data: { name: "Scoring Non Striker", country: "India", role: "BATSMAN", teamId: battingTeamId },
        }),
        prisma.player.create({
            data: { name: "Scoring Replacement", country: "India", role: "BATSMAN", teamId: battingTeamId },
        }),
        prisma.player.create({
            data: { name: "Scoring Bowler", country: "Australia", role: "BOWLER", teamId: bowlingTeamId },
        }),
        prisma.player.create({
            data: { name: "Scoring Fielder", country: "Australia", role: "WICKET_KEEPER", teamId: bowlingTeamId },
        }),
    ]);
    [strikerId, nonStrikerId, replacementBatterId, bowlerId, fielderId] =
        players.map((player) => player.id);

    const match = await prisma.match.create({
        data: {
            title: `Scoring Integration ${testId.slice(0, 8)}`,
            teamA: battingTeam.name,
            teamB: bowlingTeam.name,
            teamAId: battingTeamId,
            teamBId: bowlingTeamId,
            format: "T20",
            status: "SCHEDULED",
        },
    });
    matchId = match.id;
});

afterAll(async () => {
    await prisma.match.deleteMany({
        where: { id: { in: [matchId, ...extraMatchIds].filter(Boolean) } },
    });
    await prisma.player.deleteMany({
        where: { id: { in: [strikerId, nonStrikerId, replacementBatterId, bowlerId, fielderId] } },
    });
    await prisma.team.deleteMany({
        where: { id: { in: [battingTeamId, bowlingTeamId] } },
    });
    await prisma.user.deleteMany({
        where: { id: { in: [adminId, fanId] } },
    });
});

describe("innings API", () => {
    it("requires an ADMIN to create innings", async () => {
        const payload = {
            matchId,
            battingTeamId,
            bowlingTeamId,
            strikerId,
            nonStrikerId,
            currentBowlerId: bowlerId,
        };

        expect((await request(app).post("/api/innings").send(payload)).status).toBe(401);
        expect((await request(app)
            .post("/api/innings")
            .set("Authorization", `Bearer ${fanToken}`)
            .send(payload)).status).toBe(403);
    });

    it("validates payloads and creates innings from match teams and players", async () => {
        const invalid = await request(app)
            .post("/api/innings")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ matchId: "not-a-uuid" });
        expect(invalid.status).toBe(422);

        const created = await request(app)
            .post("/api/innings")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                matchId,
                battingTeamId,
                bowlingTeamId,
                strikerId,
                nonStrikerId,
                currentBowlerId: bowlerId,
            });

        expect(created.status).toBe(201);
        inningsId = created.body.innings.id;
        expect(created.body.innings.inningsNumber).toBe(1);
        expect(created.body.innings.status).toBe("IN_PROGRESS");
        expect(created.body.innings.strikerId).toBe(strikerId);

        const persisted = await prisma.innings.findUnique({ where: { id: inningsId } });
        const updatedMatch = await prisma.match.findUnique({ where: { id: matchId } });
        expect(persisted?.battingTeamId).toBe(battingTeamId);
        expect(updatedMatch?.status).toBe("LIVE");
    });

    it("includes innings teams and players in match details", async () => {
        const detail = await request(app).get(`/api/matches/${matchId}`);

        expect(detail.status).toBe(200);
        expect(detail.body.match.innings).toHaveLength(1);
        expect(detail.body.match.innings[0].battingTeam.name).toContain("Scoring Batting");
        expect(detail.body.match.innings[0].bowlingTeam.name).toContain("Scoring Bowling");
        expect(detail.body.match.innings[0].striker.id).toBe(strikerId);
        expect(detail.body.match.innings[0].nonStriker.id).toBe(nonStrikerId);
        expect(detail.body.match.innings[0].currentBowler.id).toBe(bowlerId);
    });

    it("returns innings by id and by match, and handles missing/invalid IDs", async () => {
        const detail = await request(app).get(`/api/innings/${inningsId}`);
        expect(detail.status).toBe(200);
        expect(detail.body.innings.id).toBe(inningsId);

        const byMatch = await request(app).get(`/api/innings/match/${matchId}`);
        expect(byMatch.status).toBe(200);
        expect(byMatch.body.innings).toHaveLength(1);

        expect((await request(app).get("/api/innings/not-a-uuid")).status).toBe(422);
        expect((await request(app).get("/api/innings/match/not-a-uuid")).status).toBe(422);
        expect((await request(app).get(
            "/api/innings/00000000-0000-4000-8000-000000000000",
        )).status).toBe(404);
        expect((await request(app).get(
            "/api/innings/match/00000000-0000-4000-8000-000000000000",
        )).status).toBe(404);
    });

    it("rejects incorrect teams, players, and duplicate opening batters", async () => {
        const sameTeam = await request(app)
            .post("/api/innings")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                matchId,
                battingTeamId,
                bowlingTeamId: battingTeamId,
                strikerId,
                nonStrikerId,
                currentBowlerId: bowlerId,
            });
        expect(sameTeam.status).toBe(422);

        const duplicateBatters = await request(app)
            .post("/api/innings")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                matchId,
                battingTeamId,
                bowlingTeamId,
                strikerId,
                nonStrikerId: strikerId,
                currentBowlerId: bowlerId,
            });
        expect(duplicateBatters.status).toBe(422);

        const wrongBowler = await request(app)
            .post("/api/innings")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                matchId: crypto.randomUUID(),
                battingTeamId,
                bowlingTeamId,
                strikerId,
                nonStrikerId,
                currentBowlerId: strikerId,
            });
        expect(wrongBowler.status).toBe(404);
    });
});

describe("scoring API", () => {
    it("returns an empty scorecard and rejects invalid or missing innings", async () => {
        const scorecard = await request(app).get(`/api/scoring/${inningsId}/scorecard`);
        expect(scorecard.status).toBe(200);
        expect(scorecard.body.scorecard.innings.totalRuns).toBe(0);
        expect(scorecard.body.scorecard.batting).toEqual([]);

        expect((await request(app).get("/api/scoring/not-a-uuid/scorecard")).status).toBe(422);
        expect((await request(app).get(
            "/api/scoring/00000000-0000-4000-8000-000000000000/scorecard",
        )).status).toBe(404);
    });

    it("requires ADMIN authorization and validates ball input", async () => {
        expect((await request(app)
            .post(`/api/scoring/${inningsId}/balls`)
            .send({ batterRuns: 1 })).status).toBe(401);

        expect((await request(app)
            .post(`/api/scoring/${inningsId}/balls`)
            .set("Authorization", `Bearer ${fanToken}`)
            .send({ batterRuns: 1 })).status).toBe(403);
        expect((await request(app)
            .delete(`/api/scoring/${inningsId}/balls/latest`)
            .send()).status).toBe(401);
        expect((await request(app)
            .delete(`/api/scoring/${inningsId}/balls/latest`)
            .set("Authorization", `Bearer ${fanToken}`)).status).toBe(403);

        const invalid = await request(app)
            .post(`/api/scoring/${inningsId}/balls`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ isWicket: true });
        expect(invalid.status).toBe(422);

        expect((await request(app)
            .post("/api/scoring/not-a-uuid/balls")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ batterRuns: 1 })).status).toBe(422);
    });

    it("records legal, extra, and wicket deliveries and recalculates scorecard", async () => {
        const oneRun = await request(app)
            .post(`/api/scoring/${inningsId}/balls`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ batterRuns: 1 });
        expect(oneRun.status).toBe(201);
        expect(oneRun.body.ball.totalRuns).toBe(1);
        expect(oneRun.body.innings.legalBalls).toBe(1);
        expect(oneRun.body.innings.strikerId).toBe(nonStrikerId);

        const wide = await request(app)
            .post(`/api/scoring/${inningsId}/balls`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ extraType: "WIDE", extraRuns: 1 });
        expect(wide.status).toBe(201);
        expect(wide.body.ball.wideRuns).toBe(2);
        expect(wide.body.innings.totalRuns).toBe(3);
        expect(wide.body.innings.legalBalls).toBe(1);

        const wrongFielder = await request(app)
            .post(`/api/scoring/${inningsId}/balls`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                isWicket: true,
                wicketType: "CAUGHT",
                dismissedPlayerId: nonStrikerId,
                fielderId: strikerId,
                replacementBatterId,
            });
        expect(wrongFielder.status).toBe(400);

        const wicket = await request(app)
            .post(`/api/scoring/${inningsId}/balls`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                isWicket: true,
                wicketType: "CAUGHT",
                dismissedPlayerId: nonStrikerId,
                fielderId,
                replacementBatterId,
            });
        expect(wicket.status).toBe(201);
        expect(wicket.body.ball.isWicket).toBe(true);
        expect(wicket.body.innings.wickets).toBe(1);
        expect(wicket.body.innings.strikerId).toBe(replacementBatterId);

        const scorecard = await request(app).get(`/api/scoring/${inningsId}/scorecard`);
        expect(scorecard.status).toBe(200);
        expect(scorecard.body.scorecard.innings.totalRuns).toBe(3);
        expect(scorecard.body.scorecard.innings.legalBalls).toBe(2);
        expect(scorecard.body.scorecard.batting).toHaveLength(2);
        expect(scorecard.body.scorecard.bowling[0].runs).toBe(3);
        expect(scorecard.body.scorecard.commentary).toHaveLength(3);
        expect(scorecard.body.scorecard.commentary[2].isWicket).toBe(true);
    });

    it("rejects invalid dismissals and undo restores persisted innings state", async () => {
        const illegalWicket = await request(app)
            .post(`/api/scoring/${inningsId}/balls`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                extraType: "NO_BALL",
                isWicket: true,
                wicketType: "BOWLED",
                replacementBatterId: strikerId,
            });
        expect(illegalWicket.status).toBe(400);

        const undo = await request(app)
            .delete(`/api/scoring/${inningsId}/balls/latest`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(undo.status).toBe(200);
        expect(undo.body.innings.totalRuns).toBe(3);
        expect(undo.body.innings.wickets).toBe(0);
        expect(undo.body.innings.strikerId).toBe(nonStrikerId);
        expect(await prisma.ball.count({ where: { inningsId } })).toBe(2);

        const afterUndo = await request(app).get(`/api/scoring/${inningsId}/scorecard`);
        expect(afterUndo.body.scorecard.commentary).toHaveLength(2);

        const runOut = await request(app)
            .post(`/api/scoring/${inningsId}/balls`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                isWicket: true,
                wicketType: "RUN_OUT",
                dismissedPlayerId: nonStrikerId,
                replacementBatterId,
            });
        expect(runOut.status).toBe(201);

        const runOutScorecard = await request(app).get(`/api/scoring/${inningsId}/scorecard`);
        expect(runOutScorecard.body.scorecard.innings.wickets).toBe(1);
        expect(runOutScorecard.body.scorecard.bowling[0].wickets).toBe(0);
    });

    it("returns not found when undoing an empty or nonexistent innings", async () => {
        const emptyMatch = await prisma.match.create({
            data: {
                title: `Empty Undo ${testId.slice(0, 8)}`,
                teamA: "A",
                teamB: "B",
                teamAId: battingTeamId,
                teamBId: bowlingTeamId,
                format: "T20",
                status: "LIVE",
            },
        });
        extraMatchIds.push(emptyMatch.id);
        const emptyInnings = await prisma.innings.create({
            data: {
                matchId: emptyMatch.id,
                inningsNumber: 1,
                battingTeamId,
                bowlingTeamId,
                strikerId,
                nonStrikerId,
                currentBowlerId: bowlerId,
            },
        });

        const response = await request(app)
            .delete(`/api/scoring/${emptyInnings.id}/balls/latest`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(response.status).toBe(404);

        await prisma.match.delete({ where: { id: emptyMatch.id } });
        const unknown = await request(app)
            .delete("/api/scoring/00000000-0000-4000-8000-000000000000/balls/latest")
            .set("Authorization", `Bearer ${adminToken}`);
        expect(unknown.status).toBe(404);
    });
});
