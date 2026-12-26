import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import { app } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { signAccessToken } from "../auth/token.service.js";
import { flushReactionAggregates } from "./reactions.service.js";

const runId = crypto.randomUUID().slice(0, 8);

let adminId = "";
let fan1Id = "";
let fan2Id = "";
let adminToken = "";
let fan1Token = "";
let fan2Token = "";
let teamAId = "";
let teamBId = "";
let matchId = "";
let scheduledMatchId = "";
let liveMatchId = "";
const createdMatchIds: string[] = [];

async function createUser(
    role: "FAN" | "ADMIN",
    label: string,
) {
    const user = await prisma.user.create({
        data: {
            name: `${label} ${runId}`,
            email: `${label}-${runId}@example.test`,
            passwordHash: "test-password-hash",
            role,
        },
    });
    const token = await signAccessToken(user.id, user.role);
    return { user, token };
}

beforeAll(async () => {
    await prisma.$connect();

    const admin = await createUser("ADMIN", "eng-admin");
    const fan1 = await createUser("FAN", "eng-fan-1");
    const fan2 = await createUser("FAN", "eng-fan-2");
    adminId = admin.user.id;
    fan1Id = fan1.user.id;
    fan2Id = fan2.user.id;
    adminToken = admin.token;
    fan1Token = fan1.token;
    fan2Token = fan2.token;

    const teamA = await prisma.team.create({
        data: {
            name: `Engagement Team A ${runId}`,
            shortName: `EA${runId.slice(0, 4)}`,
            country: "India",
        },
    });
    const teamB = await prisma.team.create({
        data: {
            name: `Engagement Team B ${runId}`,
            shortName: `EB${runId.slice(0, 4)}`,
            country: "Australia",
        },
    });
    teamAId = teamA.id;
    teamBId = teamB.id;

    const scheduledMatch = await prisma.match.create({
        data: {
            title: `Engagement Scheduled ${runId}`,
            teamA: teamA.name,
            teamB: teamB.name,
            teamAId,
            teamBId,
            format: "T20",
            status: "SCHEDULED",
            scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
    });
    const liveMatch = await prisma.match.create({
        data: {
            title: `Engagement Live ${runId}`,
            teamA: teamA.name,
            teamB: teamB.name,
            teamAId,
            teamBId,
            format: "T20",
            status: "LIVE",
        },
    });
    scheduledMatchId = scheduledMatch.id;
    liveMatchId = liveMatch.id;
    matchId = scheduledMatchId;
    createdMatchIds.push(scheduledMatchId, liveMatchId);
});

afterAll(async () => {
    await flushReactionAggregates().catch(() => undefined);
    if (createdMatchIds.length > 0) {
        await prisma.notification.deleteMany({
            where: { matchId: { in: createdMatchIds } },
        });
        await prisma.match.deleteMany({
            where: { id: { in: createdMatchIds } },
        });
    }
    await prisma.team.deleteMany({
        where: { id: { in: [teamAId, teamBId].filter(Boolean) } },
    });
    await prisma.user.deleteMany({
        where: {
            id: {
                in: [adminId, fan1Id, fan2Id].filter(Boolean),
            },
        },
    });
    await prisma.$disconnect();
});

describe("predictions, chat, reactions, notifications and engagement", () => {
    it("creates, updates and summarizes predictions and enforces locks", async () => {
        const metadata = await createUser("FAN", "eng-predictor");
        const token = metadata.token;
        const userId = metadata.user.id;

        try {
            const created = await request(app)
                .post(`/api/predictions/${scheduledMatchId}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ predictedWinnerTeamId: teamAId });

            expect(created.status).toBe(201);
            expect(created.body.prediction.status).toBe("PENDING");
            const predictionId = created.body.prediction.id as string;

            const duplicate = await request(app)
                .post(`/api/predictions/${scheduledMatchId}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ predictedWinnerTeamId: teamAId });
            expect(duplicate.status).toBe(409);

            const updated = await request(app)
                .patch(`/api/predictions/${predictionId}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ predictedWinnerTeamId: teamBId });
            expect(updated.status).toBe(200);
            expect(updated.body.prediction.predictedWinnerTeamId).toBe(teamBId);

            const summary = await request(app).get(
                `/api/predictions/${scheduledMatchId}/summary`,
            );
            expect(summary.status).toBe(200);
            expect(summary.body.isLocked ?? summary.body.locked).toBe(false);
            expect(summary.body.totalPredictions).toBe(1);
            expect(summary.body.teamBPercent).toBe(100);

            const getMine = await request(app)
                .get(`/api/predictions/${scheduledMatchId}`)
                .set("Authorization", `Bearer ${token}`);
            expect(getMine.status).toBe(200);
            expect(getMine.body.userPrediction.id).toBe(predictionId);

            const locked = await request(app)
                .post(`/api/predictions/${liveMatchId}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ predictedWinnerTeamId: teamAId });
            expect(locked.status).toBe(409);
            expect(locked.body.error.code).toBe("PREDICTION_LOCKED");

            const myPredictions = await request(app)
                .get("/api/predictions/me")
                .set("Authorization", `Bearer ${token}`);
            expect(myPredictions.status).toBe(200);
            expect(myPredictions.body.statistics.totalPredictions).toBe(1);

            const history = await request(app)
                .get("/api/predictions/me/history?page=1&limit=10")
                .set("Authorization", `Bearer ${token}`);
            expect(history.status).toBe(200);
            expect(history.body.data).toHaveLength(1);
        } finally {
            await prisma.notification.deleteMany({ where: { userId } });
            await prisma.prediction.deleteMany({ where: { userId } });
            await prisma.user.delete({ where: { id: userId } });
        }
    });

    it("sends chat, moderates reports, soft-deletes and enforces owner rules", async () => {
        const messageResponse = await request(app)
            .post(`/api/chat/${scheduledMatchId}`)
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({ text: "Great match coming up!" });
        expect(messageResponse.status).toBe(201);
        const messageId = messageResponse.body.data.id as string;

        const duplicateMessage = await request(app)
            .post(`/api/chat/${scheduledMatchId}`)
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({ text: "Great match coming up!" });
        expect(duplicateMessage.status).toBe(409);
        expect(duplicateMessage.body.error.code).toBe("DUPLICATE_MESSAGE");

        const forbiddenDelete = await request(app)
            .delete(`/api/chat/${messageId}`)
            .set("Authorization", `Bearer ${fan2Token}`)
            .send({});
        expect(forbiddenDelete.status).toBe(403);

        const report = await request(app)
            .post(`/api/chat/${messageId}/report`)
            .set("Authorization", `Bearer ${fan2Token}`)
            .send({ reason: "Spam or abusive content" });
        expect(report.status).toBe(201);
        expect(report.body.report.status).toBe("OPEN");

        const duplicateReport = await request(app)
            .post(`/api/chat/${messageId}/report`)
            .set("Authorization", `Bearer ${fan2Token}`)
            .send({ reason: "Reporting again" });
        expect(duplicateReport.status).toBe(409);

        const fanReports = await request(app)
            .get(`/api/chat/${scheduledMatchId}/reports`)
            .set("Authorization", `Bearer ${fan1Token}`);
        expect(fanReports.status).toBe(200);
        expect(fanReports.body.data).toHaveLength(0);

        const adminReports = await request(app)
            .get(`/api/chat/${scheduledMatchId}/reports?status=OPEN`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(adminReports.status).toBe(200);
        expect(adminReports.body.data).toHaveLength(1);
        expect(adminReports.body.data[0].reporter.id).toBe(fan2Id);

        const deleted = await request(app)
            .delete(`/api/chat/${messageId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ reason: "Moderated abusive message" });
        expect(deleted.status).toBe(200);

        const stored = await prisma.chatMessage.findUnique({
            where: { id: messageId },
            include: { reports: true },
        });
        expect(stored?.isDeleted).toBe(true);
        expect(stored?.text).toBe("Great match coming up!");
        expect(stored?.deletedById).toBe(adminId);
        expect(stored?.reports[0]?.status).toBe("RESOLVED");
        expect(stored?.reports[0]?.reviewedById).toBe(adminId);

        const history = await request(app).get(
            `/api/chat/${scheduledMatchId}`,
        );
        expect(history.status).toBe(200);
        expect(
            history.body.data.some(
                (message: { id: string }) => message.id === messageId,
            ),
        ).toBe(false);

        const adminDelete = await request(app)
            .delete(`/api/chat/${messageId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({});
        expect(adminDelete.status).toBe(404);
    });

    it("allows dismissing reports and rejects non-admin report review", async () => {
        const created = await request(app)
            .post(`/api/chat/${scheduledMatchId}`)
            .set("Authorization", `Bearer ${fan2Token}`)
            .send({ text: "Reaction test message" });
        expect(created.status).toBe(201);
        const messageId = created.body.data.id as string;

        const report = await request(app)
            .post(`/api/chat/${messageId}/report`)
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({ reason: "Needs review" });
        expect(report.status).toBe(201);
        const reportId = report.body.report.id as string;

        const fanAttempt = await request(app)
            .patch(`/api/chat/reports/${reportId}`)
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({ status: "DISMISSED" });
        expect(fanAttempt.status).toBe(403);

        const dismissed = await request(app)
            .patch(`/api/chat/reports/${reportId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ status: "DISMISSED", resolutionNote: "No violation" });
        expect(dismissed.status).toBe(200);
        expect(dismissed.body.report.status).toBe("DISMISSED");
        expect(dismissed.body.report.resolutionNote).toBe("No violation");
    });

    it("aggregates reactions and exposes engagement analytics", async () => {
        const first = await request(app)
            .post(`/api/engagement/matches/${scheduledMatchId}/reactions`)
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({ type: "SIX" });
        expect(first.status).toBe(201);
        expect(first.body.data.counts.byType.SIX).toBe(1);

        const second = await request(app)
            .post(`/api/engagement/matches/${scheduledMatchId}/reactions`)
            .set("Authorization", `Bearer ${fan2Token}`)
            .send({ reaction: "SUPPORT_TEAM_A" });
        expect(second.status).toBe(201);
        expect(second.body.data.counts.supportTeamA).toBe(1);

        const reactions = await request(app).get(
            `/api/engagement/matches/${scheduledMatchId}/reactions`,
        );
        expect(reactions.status).toBe(200);
        expect(reactions.body.data.counts.byType.SIX).toBe(1);
        expect(reactions.body.data.counts.byType.SUPPORT_TEAM_A).toBe(1);
        expect(reactions.body.data.totalReactions).toBe(2);

        const matchEngagement = await request(app).get(
            `/api/engagement/matches/${scheduledMatchId}`,
        );
        expect(matchEngagement.status).toBe(200);
        expect(matchEngagement.body.data.totalReactions).toBe(2);
        expect(matchEngagement.body.data.totalChatMessages).toBeGreaterThanOrEqual(1);

        const userEngagement = await request(app)
            .get("/api/engagement/me")
            .set("Authorization", `Bearer ${fan1Token}`);
        expect(userEngagement.status).toBe(200);
        expect(userEngagement.body.data.reactionsSent).toBeGreaterThanOrEqual(1);

        const forbidden = await request(app)
            .post(`/api/engagement/matches/${scheduledMatchId}/reactions`)
            .send({ type: "SIX" });
        expect(forbidden.status).toBe(401);
    });

    it("supports admin and user notifications with read lifecycle", async () => {
        const forbidden = await request(app)
            .post("/api/notifications")
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({ userId: fan1Id, title: "Nope", message: "Nope" });
        expect(forbidden.status).toBe(403);

        const created = await request(app)
            .post("/api/notifications")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                userId: fan1Id,
                type: "GENERAL",
                title: "League update",
                message: "A new match has been announced.",
                matchId: scheduledMatchId,
                data: { source: "test" },
            });
        expect(created.status).toBe(201);
        expect(created.body.notifications).toHaveLength(1);
        const notificationId = created.body.notifications[0].id as string;

        const unread = await request(app)
            .get("/api/notifications/unread-count")
            .set("Authorization", `Bearer ${fan1Token}`);
        expect(unread.status).toBe(200);
        expect(unread.body.data.unreadCount).toBeGreaterThanOrEqual(1);

        const list = await request(app)
            .get("/api/notifications?unreadOnly=true")
            .set("Authorization", `Bearer ${fan1Token}`);
        expect(list.status).toBe(200);
        expect(
            list.body.data.some(
                (notification: { id: string }) =>
                    notification.id === notificationId,
            ),
        ).toBe(true);

        const read = await request(app)
            .patch(`/api/notifications/${notificationId}/read`)
            .set("Authorization", `Bearer ${fan1Token}`);
        expect(read.status).toBe(200);
        expect(read.body.data.notification.isRead).toBe(true);

        const markAll = await request(app)
            .patch("/api/notifications/read-all")
            .set("Authorization", `Bearer ${fan2Token}`);
        expect(markAll.status).toBe(200);

        const otherUser = await request(app)
            .patch(`/api/notifications/${notificationId}/read`)
            .set("Authorization", `Bearer ${fan2Token}`);
        expect(otherUser.status).toBe(404);

        const removed = await request(app)
            .delete(`/api/notifications/${notificationId}`)
            .set("Authorization", `Bearer ${fan1Token}`);
        expect(removed.status).toBe(200);
    });

    it("evaluates predictions and notifies fans when a match result is finalized", async () => {
        const metadata = await createUser("FAN", "eng-eval");
        const token = metadata.token;
        const userId = metadata.user.id;
        const evalMatch = await prisma.match.create({
            data: {
                title: `Engagement Eval ${runId}`,
                teamA: `Team A ${runId}`,
                teamB: `Team B ${runId}`,
                teamAId,
                teamBId,
                format: "T20",
                status: "SCHEDULED",
            },
        });
        createdMatchIds.push(evalMatch.id);

        try {
            const prediction = await request(app)
                .post(`/api/predictions/${evalMatch.id}`)
                .set("Authorization", `Bearer ${token}`)
                .send({ predictedWinnerTeamId: teamAId });
            expect(prediction.status).toBe(201);

            const finalized = await request(app)
                .post(`/api/matches/${evalMatch.id}/finalize/no-result`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ summary: "Washed out" });
            expect(finalized.status).toBe(200);

            const updated = await prisma.prediction.findUnique({
                where: {
                    userId_matchId: { userId, matchId: evalMatch.id },
                },
            });
            expect(updated?.status).toBe("INCORRECT");
            expect(updated?.evaluatedAt).not.toBeNull();

            const predictionNotifications = await prisma.notification.findMany({
                where: {
                    userId,
                    type: "PREDICTION_RESULT",
                    matchId: evalMatch.id,
                },
            });
            expect(predictionNotifications).toHaveLength(1);

            const resultNotifications = await prisma.notification.findMany({
                where: {
                    userId: fan1Id,
                    matchId: evalMatch.id,
                    type: { in: ["MATCH_RESULT", "MATCH_COMPLETED"] },
                },
            });
            expect(resultNotifications.length).toBe(2);
        } finally {
            await prisma.notification.deleteMany({
                where: { matchId: evalMatch.id },
            });
            await prisma.prediction.deleteMany({
                where: { matchId: evalMatch.id },
            });
            await prisma.match.delete({ where: { id: evalMatch.id } });
            createdMatchIds.splice(createdMatchIds.indexOf(evalMatch.id), 1);
            await prisma.user.delete({ where: { id: userId } });
        }
    });
});
