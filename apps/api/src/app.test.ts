import argon2 from "argon2";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { app } from "./app.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";
import { Role } from "./generated/prisma/client.js";

const runId = crypto.randomUUID();
const testEmails = {
    admin: `admin-${runId}@example.test`,
    fan: `fan-${runId}@example.test`,
};
const passwords = {
    admin: "AdminTest@123",
    fan: "FanTest@123",
};

let adminToken = "";
let fanToken = "";
let fanId = "";
let adminId = "";
let teamAId = "";
let teamBId = "";
let matchId = "";
let playerId = "";

async function deleteTestRecords() {
    if (matchId) {
        await prisma.match.deleteMany({ where: { id: matchId } });
    }
    if (playerId) {
        await prisma.player.deleteMany({ where: { id: playerId } });
    }
    await prisma.team.deleteMany({
        where: { id: { in: [teamAId, teamBId].filter(Boolean) } },
    });
    await prisma.user.deleteMany({
        where: { id: { in: [adminId, fanId].filter(Boolean) } },
    });
    await prisma.user.deleteMany({
        where: { email: { contains: runId } },
    });
}

beforeAll(async () => {
    await prisma.$connect();

    const adminHash = await argon2.hash(passwords.admin, { type: argon2.argon2id });
    const fanHash = await argon2.hash(passwords.fan, { type: argon2.argon2id });

    const admin = await prisma.user.create({
        data: {
            name: "Integration Admin",
            email: testEmails.admin,
            passwordHash: adminHash,
            role: Role.ADMIN,
        },
    });
    adminId = admin.id;

    const fan = await prisma.user.create({
        data: {
            name: "Integration Fan",
            email: testEmails.fan,
            passwordHash: fanHash,
            role: Role.FAN,
        },
    });
    fanId = fan.id;

    const adminLogin = await request(app)
        .post("/api/auth/login")
        .send({ email: testEmails.admin, password: passwords.admin });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;

    const fanLogin = await request(app)
        .post("/api/auth/login")
        .send({ email: testEmails.fan, password: passwords.fan });
    expect(fanLogin.status).toBe(200);
    fanToken = fanLogin.body.token;
});

afterAll(async () => {
    await deleteTestRecords();
    await prisma.$disconnect();
    if (redis.status === "ready" || redis.status === "connecting") {
        await redis.quit();
    }
});

describe("health endpoints", () => {
    it("returns service health", async () => {
        const response = await request(app).get("/api/health");
        expect(response.status).toBe(200);
        expect(response.body).toEqual({ status: "ok" });
    });

    it("returns infrastructure readiness", async () => {
        const response = await request(app).get("/api/health/ready");
        expect([200, 503]).toContain(response.status);
        expect(response.body).toHaveProperty("checks.database");
        expect(response.body).toHaveProperty("checks.redis");
    });
});

describe("authentication endpoints", () => {
    it("signs up a FAN and persists the user", async () => {
        const email = `signup-${runId}@example.test`;
        const response = await request(app).post("/api/auth/signup").send({
            name: "Signup User",
            email,
            password: "SignupPass@123",
            role: "ADMIN",
        });

        expect(response.status).toBe(422);

        const valid = await request(app).post("/api/auth/signup").send({
            name: "Signup User",
            email,
            password: "SignupPass@123",
        });
        expect(valid.status).toBe(201);
        expect(valid.body.user.role).toBe("FAN");
        expect(valid.headers["set-cookie"][0]).toContain("krikbuzz_access=");

        const persisted = await prisma.user.findUnique({ where: { email } });
        expect(persisted).not.toBeNull();
        expect(persisted?.role).toBe("FAN");
    });

    it("rejects duplicate signup", async () => {
        const response = await request(app).post("/api/auth/signup").send({
            name: "Duplicate Fan",
            email: testEmails.fan,
            password: passwords.fan,
        });
        expect(response.status).toBe(409);
        expect(response.body.error.code).toBe("EMAIL_ALREADY_EXISTS");
    });

    it("rejects invalid login and accepts valid login", async () => {
        const invalid = await request(app).post("/api/auth/login").send({
            email: testEmails.fan,
            password: "WrongPassword",
        });
        expect(invalid.status).toBe(401);

        const valid = await request(app).post("/api/auth/login").send({
            email: testEmails.fan,
            password: passwords.fan,
        });
        expect(valid.status).toBe(200);
        expect(valid.body.token).toBeTruthy();
        expect(valid.body.user.id).toBe(fanId);
    });

    it("returns the authenticated user using bearer authentication", async () => {
        const response = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${fanToken}`);
        expect(response.status).toBe(200);
        expect(response.body.user.id).toBe(fanId);
    });

    it("returns the authenticated user using the cookie", async () => {
        const login = await request(app).post("/api/auth/login").send({
            email: testEmails.fan,
            password: passwords.fan,
        });
        const cookie = login.headers["set-cookie"][0];
        const response = await request(app)
            .get("/api/auth/me")
            .set("Cookie", cookie);
        expect(response.status).toBe(200);
    });

    it("rejects missing and invalid tokens", async () => {
        expect((await request(app).get("/api/auth/me")).status).toBe(401);
        const invalid = await request(app)
            .get("/api/auth/me")
            .set("Authorization", "Bearer not-a-jwt");
        expect(invalid.status).toBe(401);
        expect(invalid.body.error.code).toBe("INVALID_TOKEN");
    });

    it("logs out and clears the auth cookie", async () => {
        const response = await request(app).post("/api/auth/logout");
        expect(response.status).toBe(200);
        expect(response.headers["set-cookie"][0]).toContain("krikbuzz_access=");
    });

    it("validates signup and login bodies", async () => {
        expect((await request(app).post("/api/auth/signup").send({
            name: "A",
            email: "bad",
            password: "short",
        })).status).toBe(422);
        expect((await request(app).post("/api/auth/login").send({
            email: "bad",
            password: "",
        })).status).toBe(422);
    });
});

describe("team endpoints", () => {
    it("lists teams publicly", async () => {
        const response = await request(app).get("/api/teams?page=1&limit=10");
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.data)).toBe(true);
        expect(response.body.pagination).toBeTruthy();
    });

    it("creates, updates, persists, and deletes teams as ADMIN", async () => {
        const createA = await request(app)
            .post("/api/teams")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                name: `Test India ${runId.slice(0, 8)}`,
                shortName: `TI${runId.slice(0, 6)}`,
                country: "India",
                logo: "https://example.com/india.png",
            });
        expect(createA.status).toBe(201);
        teamAId = createA.body.data.id;

        const createB = await request(app)
            .post("/api/teams")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                name: `Test Australia ${runId.slice(0, 8)}`,
                shortName: `TA${runId.slice(0, 6)}`,
                country: "Australia",
            });
        expect(createB.status).toBe(201);
        teamBId = createB.body.data.id;

        const persisted = await prisma.team.findUnique({ where: { id: teamAId } });
        expect(persisted?.country).toBe("India");

        const update = await request(app)
            .patch(`/api/teams/${teamAId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ country: "Test India" });
        expect(update.status).toBe(200);
        expect(update.body.data.country).toBe("Test India");
    });

    it("rejects team mutations for FAN and unauthenticated users", async () => {
        expect((await request(app)
            .post("/api/teams")
            .set("Authorization", `Bearer ${fanToken}`)
            .send({ name: "Forbidden Team", shortName: "FOR", country: "Nowhere" })).status).toBe(403);
        expect((await request(app)
            .post("/api/teams")
            .send({ name: "Forbidden Team", shortName: "FOR", country: "Nowhere" })).status).toBe(401);
    });

    it("validates team payloads and IDs", async () => {
        expect((await request(app)
            .post("/api/teams")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ name: "", shortName: "", country: "" })).status).toBe(422);
        expect((await request(app).get("/api/teams/not-a-uuid")).status).toBe(422);
        expect((await request(app).patch("/api/teams/not-a-uuid")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ country: "India" })).status).toBe(422);
    });

    it("returns team details, search results, and not-found cases", async () => {
        const detail = await request(app).get(`/api/teams/${teamAId}`);
        expect(detail.status).toBe(200);

        const search = await request(app).get("/api/teams?search=Test&country=India");
        expect(search.status).toBe(200);

        const missing = await request(app).get(
            "/api/teams/00000000-0000-4000-8000-000000000000",
        );
        expect(missing.status).toBe(404);
    });

    it("detects duplicate teams and rejects empty updates", async () => {
        const duplicate = await request(app)
            .post("/api/teams")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                name: `Test India ${runId.slice(0, 8)}`,
                shortName: `TI${runId.slice(0, 6)}`,
                country: "India",
            });
        expect(duplicate.status).toBe(409);

        expect((await request(app)
            .patch(`/api/teams/${teamAId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({})).status).toBe(422);
    });

    it("lists team players", async () => {
        const response = await request(app).get(`/api/teams/${teamAId}/players`);
        expect(response.status).toBe(200);
        expect(response.body.team.id).toBe(teamAId);
        expect(Array.isArray(response.body.players)).toBe(true);
    });
});

describe("player endpoints", () => {
    it("creates and persists a player as ADMIN", async () => {
        const response = await request(app)
            .post("/api/players")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                name: `Test Batter ${runId.slice(0, 8)}`,
                fullName: "Test Integration Batter",
                country: "India",
                dateOfBirth: "1995-01-15",
                role: "BATSMAN",
                battingStyle: "RIGHT_HAND",
                teamId: teamAId,
            });
        expect(response.status).toBe(201);
        playerId = response.body.data.id;

        const persisted = await prisma.player.findUnique({ where: { id: playerId } });
        expect(persisted?.teamId).toBe(teamAId);
    });

    it("rejects player mutations for FAN and unauthenticated users", async () => {
        expect((await request(app)
            .post("/api/players")
            .set("Authorization", `Bearer ${fanToken}`)
            .send({ name: "No Access", country: "India", role: "BOWLER" })).status).toBe(403);
        expect((await request(app)
            .post("/api/players")
            .send({ name: "No Access", country: "India", role: "BOWLER" })).status).toBe(401);
    });

    it("lists, filters, and gets players publicly", async () => {
        const list = await request(app).get(
            `/api/players?page=1&limit=10&country=India&role=BATSMAN&teamId=${teamAId}`,
        );
        expect(list.status).toBe(200);
        expect(Array.isArray(list.body.data)).toBe(true);

        const detail = await request(app).get(`/api/players/${playerId}`);
        expect(detail.status).toBe(200);
        expect(detail.body.data.id).toBe(playerId);
    });

    it("validates player payloads and invalid team references", async () => {
        expect((await request(app)
            .post("/api/players")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ name: "", country: "", role: "INVALID" })).status).toBe(422);

        const missingTeam = await request(app)
            .post("/api/players")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                name: "Missing Team Player",
                country: "India",
                role: "BOWLER",
                teamId: "00000000-0000-4000-8000-000000000000",
            });
        expect(missingTeam.status).toBe(404);
        expect((await request(app).get("/api/players/not-a-uuid")).status).toBe(422);
    });

    it("updates, assigns, unassigns, and persists player data", async () => {
        const update = await request(app)
            .patch(`/api/players/${playerId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ battingStyle: "LEFT_HAND" });
        expect(update.status).toBe(200);
        expect(update.body.data.battingStyle).toBe("LEFT_HAND");

        const assign = await request(app)
            .patch(`/api/players/${playerId}/team`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ teamId: teamBId });
        expect(assign.status).toBe(200);
        expect(assign.body.data.teamId).toBe(teamBId);

        const unassign = await request(app)
            .patch(`/api/players/${playerId}/team`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ teamId: null });
        expect(unassign.status).toBe(200);
        expect(unassign.body.data.teamId).toBeNull();
    });

    it("returns not-found and rejects empty updates", async () => {
        const missing = await request(app).get(
            "/api/players/00000000-0000-4000-8000-000000000000",
        );
        expect(missing.status).toBe(404);

        expect((await request(app)
            .patch(`/api/players/${playerId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({})).status).toBe(422);
    });

    it("deletes a player as ADMIN", async () => {
        const response = await request(app)
            .delete(`/api/players/${playerId}`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(response.status).toBe(200);
        expect(await prisma.player.findUnique({ where: { id: playerId } })).toBeNull();
        playerId = "";
    });
});

describe("match endpoints", () => {
    it("creates, lists, filters, updates, and gets matches as ADMIN", async () => {
        const create = await request(app)
            .post("/api/matches")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                title: `Integration Match ${runId.slice(0, 8)}`,
                teamAId,
                teamBId,
                venue: "Test Stadium",
                format: "T20",
                scheduledAt: "2027-01-15T14:30:00.000Z",
            });
        expect(create.status).toBe(201);
        matchId = create.body.match.id;

        const persisted = await prisma.match.findUnique({
            where: { id: matchId },
            include: { teamARecord: true, teamBRecord: true },
        });
        expect(persisted?.teamAId).toBe(teamAId);
        expect(persisted?.teamBId).toBe(teamBId);

        const detail = await request(app).get(`/api/matches/${matchId}`);
        expect(detail.status).toBe(200);
        expect(detail.body.match.title).toContain("Integration Match");

        const list = await request(app).get("/api/matches?page=1&limit=50");
        expect(list.status).toBe(200);
        expect(list.body.data.some((match: { id: string }) => match.id === matchId)).toBe(true);

        const filtered = await request(app).get("/api/matches?status=SCHEDULED&limit=5");
        expect(filtered.status).toBe(200);

        const update = await request(app)
            .patch(`/api/matches/${matchId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                title: "Updated Integration Match",
                status: "LIVE",
                format: "ODI",
                venue: "Updated Stadium",
            });
        expect(update.status).toBe(200);
        expect(update.body.match.status).toBe("LIVE");
        expect(update.body.match.format).toBe("ODI");
    });

    it("rejects match mutations for FAN and unauthenticated users", async () => {
        expect((await request(app)
            .post("/api/matches")
            .set("Authorization", `Bearer ${fanToken}`)
            .send({ title: "Forbidden Match", teamAId, teamBId })).status).toBe(403);
        expect((await request(app)
            .post("/api/matches")
            .send({ title: "Forbidden Match", teamAId, teamBId })).status).toBe(401);
    });

    it("validates match payloads, teams, IDs, and pagination", async () => {
        expect((await request(app)
            .post("/api/matches")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ title: "AB", teamAId, teamBId: teamAId })).status).toBe(422);

        const missingTeam = await request(app)
            .post("/api/matches")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                title: "Missing Team Match",
                teamAId: "00000000-0000-4000-8000-000000000000",
                teamBId,
            });
        expect(missingTeam.status).toBe(404);

        expect((await request(app).get("/api/matches?status=INVALID")).status).toBe(422);
        expect((await request(app).get("/api/matches?page=0")).status).toBe(422);
        expect((await request(app).get("/api/matches/not-a-uuid")).status).toBe(422);
        expect((await request(app).patch(`/api/matches/${matchId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({})).status).toBe(422);
    });

    it("returns match not-found cases", async () => {
        const missing = await request(app).get(
            "/api/matches/00000000-0000-4000-8000-000000000000",
        );
        expect(missing.status).toBe(404);

        const missingUpdate = await request(app)
            .patch("/api/matches/00000000-0000-4000-8000-000000000000")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ title: "Does Not Exist" });
        expect(missingUpdate.status).toBe(404);
    });

    it("deletes teams as ADMIN and preserves match records", async () => {
        const deleteA = await request(app)
            .delete(`/api/teams/${teamAId}`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(deleteA.status).toBe(200);

        const persistedMatch = await prisma.match.findUnique({
            where: { id: matchId },
        });
        expect(persistedMatch).not.toBeNull();

        const deleteB = await request(app)
            .delete(`/api/teams/${teamBId}`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(deleteB.status).toBe(200);

        teamAId = "";
        teamBId = "";
    });
});

describe("not-found and global error handling", () => {
    it("returns the standard route-not-found response", async () => {
        const response = await request(app).get("/api/does-not-exist");
        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe("NOT_FOUND");
    });
});
