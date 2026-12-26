import { createServer } from "node:http";
import { io as createSocket, type Socket as ClientSocket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import { app } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { signAccessToken } from "../modules/auth/token.service.js";
import { flushReactionAggregates } from "../modules/engagement/reactions.service.js";
import { closeSocket, initializeSocket } from "./socket.js";

const runId = crypto.randomUUID().slice(0, 8);

let httpServer: ReturnType<typeof createServer> | undefined;
let serverUrl = "";
let adminId = "";
let fan1Id = "";
let fan2Id = "";
let adminToken = "";
let fan1Token = "";
let fan2Token = "";
let teamAId = "";
let teamBId = "";
let matchId = "";
const clients: ClientSocket[] = [];

function createClient(token?: string): ClientSocket {
    const client = createSocket(serverUrl, {
        transports: ["websocket"],
        auth: token ? { token } : undefined,
        reconnection: false,
    });
    clients.push(client);
    return client;
}

function waitForConnect(socket: ClientSocket) {
    return new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
            reject(new Error("Socket connection timed out"));
        }, 4000);
        socket.once("connect", () => {
            clearTimeout(timer);
            resolve();
        });
        socket.once("connect_error", (error) => {
            clearTimeout(timer);
            reject(error);
        });
    });
}

function waitForEvent<T>(
    socket: ClientSocket,
    event: string,
    timeoutMs = 4000,
): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            socket.off(event, listener);
            reject(new Error(`Timed out waiting for ${event}`));
        }, timeoutMs);
        const listener = (payload: T) => {
            clearTimeout(timer);
            resolve(payload);
        };
        socket.once(event, listener);
    });
}

function emitWithAck<T>(
    socket: ClientSocket,
    event: string,
    payload?: unknown,
): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            reject(new Error(`Timed out waiting for ${event} acknowledgement`));
        }, 4000);
        const callback = (response: T) => {
            clearTimeout(timer);
            resolve(response);
        };
        if (payload === undefined) {
            socket.emit(event, callback);
        } else {
            socket.emit(event, payload, callback);
        }
    });
}

beforeAll(async () => {
    await prisma.$connect();

    const admin = await prisma.user.create({
        data: {
            name: `Socket Admin ${runId}`,
            email: `socket-admin-${runId}@example.test`,
            passwordHash: "test-password-hash",
            role: "ADMIN",
        },
    });
    const fan1 = await prisma.user.create({
        data: {
            name: `Socket Fan 1 ${runId}`,
            email: `socket-fan1-${runId}@example.test`,
            passwordHash: "test-password-hash",
            role: "FAN",
        },
    });
    const fan2 = await prisma.user.create({
        data: {
            name: `Socket Fan 2 ${runId}`,
            email: `socket-fan2-${runId}@example.test`,
            passwordHash: "test-password-hash",
            role: "FAN",
        },
    });
    adminId = admin.id;
    fan1Id = fan1.id;
    fan2Id = fan2.id;
    adminToken = await signAccessToken(admin.id, admin.role);
    fan1Token = await signAccessToken(fan1.id, fan1.role);
    fan2Token = await signAccessToken(fan2.id, fan2.role);

    const teamA = await prisma.team.create({
        data: {
            name: `Socket Team A ${runId}`,
            shortName: `SA${runId.slice(0, 4)}`,
            country: "India",
        },
    });
    const teamB = await prisma.team.create({
        data: {
            name: `Socket Team B ${runId}`,
            shortName: `SB${runId.slice(0, 4)}`,
            country: "Australia",
        },
    });
    teamAId = teamA.id;
    teamBId = teamB.id;

    const match = await prisma.match.create({
        data: {
            title: `Socket Match ${runId}`,
            teamA: teamA.name,
            teamB: teamB.name,
            teamAId,
            teamBId,
            format: "T20",
            status: "LIVE",
        },
    });
    matchId = match.id;

    const server = createServer(app);
    httpServer = server;
    initializeSocket(server);
    await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string") {
        throw new Error("Unable to resolve test server address");
    }
    serverUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
    for (const client of clients) {
        client.disconnect();
    }
    await flushReactionAggregates().catch(() => undefined);
    await closeSocket();
    if (httpServer) {
        await new Promise<void>((resolve) => {
            httpServer!.close(() => resolve());
        });
    }
    await prisma.notification.deleteMany({
        where: { matchId },
    });
    await prisma.match.deleteMany({ where: { id: matchId } });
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

describe("Socket.IO engagement real-time flows", () => {
    it("rejects invalid tokens and accepts authenticated and public sockets", async () => {
        const invalid = createClient("not-a-valid-token");
        await expect(waitForConnect(invalid)).rejects.toThrow();

        const publicClient = createClient();
        await waitForConnect(publicClient);
        expect(publicClient.connected).toBe(true);

        const authClient = createClient(fan1Token);
        await waitForConnect(authClient);
        expect(authClient.connected).toBe(true);
        authClient.disconnect();
        publicClient.disconnect();
    });

    it("delivers notifications to the authenticated user's personal room", async () => {
        const fanSocket = createClient(fan1Token);
        await waitForConnect(fanSocket);

        const adminRefresh = createClient(adminToken);
        await waitForConnect(adminRefresh);

        const notificationPromise = waitForEvent<{
            notification: { id: string; title: string };
            unreadCount: number;
        }>(fanSocket, "notification:new");

        const response = await request(app)
            .post("/api/notifications")
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                userId: fan1Id,
                type: "GENERAL",
                title: "Live update",
                message: "Real-time notifications are working.",
                matchId,
            });
        expect(response.status).toBe(201);

        const notification = await notificationPromise;
        expect(notification.notification.title).toBe("Live update");
        expect(notification.unreadCount).toBeGreaterThanOrEqual(1);

        fanSocket.disconnect();
        adminRefresh.disconnect();
    });

    it("broadcasts chat and reaction events to joined rooms", async () => {
        const fan1Socket = createClient(fan1Token);
        const fan2Socket = createClient(fan2Token);
        await Promise.all([
            waitForConnect(fan1Socket),
            waitForConnect(fan2Socket),
        ]);

        const joinResponse = await emitWithAck<{ success: boolean }>(
            fan1Socket,
            "chat:join",
            matchId,
        );
        expect(joinResponse.success).toBe(true);

        const chatPromise = waitForEvent<{
            matchId: string;
            message: { id: string; text: string; user: { id: string } };
        }>(fan1Socket, "chat:new");

        const sendResponse = await emitWithAck<{
            success: boolean;
            message: { id: string; text: string };
            data: { id: string; text: string };
        }>(fan2Socket, "chat:send", {
            matchId,
            text: "Socket chat message",
        });
        expect(sendResponse.success).toBe(true);
        expect(sendResponse.message.text).toBe("Socket chat message");
        expect(sendResponse.data.id).toBe(sendResponse.message.id);

        const chatEvent = await chatPromise;
        expect(chatEvent.matchId).toBe(matchId);
        expect(chatEvent.message.text).toBe("Socket chat message");
        expect(chatEvent.message.user.id).toBe(fan2Id);

        const matchJoin = await emitWithAck<{ success: boolean }>(
            fan1Socket,
            "match:join",
            matchId,
        );
        expect(matchJoin.success).toBe(true);

        const reactionPromise = waitForEvent<{
            matchId: string;
            reaction: string;
            counts: { byType: { SIX: number }; total: number };
        }>(fan1Socket, "reaction:new");

        const reactionAck = await emitWithAck<{
            success: boolean;
            reaction: string;
            counts: { byType: { SIX: number } };
            data: { reaction: string };
        }>(fan2Socket, "reaction:send", {
            matchId,
            reaction: "SIX",
        });
        expect(reactionAck.success).toBe(true);
        expect(reactionAck.reaction).toBe("SIX");
        expect(reactionAck.data.reaction).toBe("SIX");

        const reactionEvent = await reactionPromise;
        expect(reactionEvent.reaction).toBe("SIX");
        expect(reactionEvent.counts.total).toBeGreaterThanOrEqual(1);

        const deletePromise = waitForEvent<{
            messageId: string;
            deletedAt: string;
        }>(fan1Socket, "chat:deleted");

        const deleteResponse = await request(app)
            .delete(`/api/chat/${sendResponse.message.id}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ reason: "Socket test cleanup" });
        expect(deleteResponse.status).toBe(200);
        const deletedEvent = await deletePromise;
        expect(deletedEvent.messageId).toBe(sendResponse.message.id);

        fan1Socket.disconnect();
        fan2Socket.disconnect();
    });

    it("rejects chat sends without authentication and reaction validation errors", async () => {
        const publicSocket = createClient();
        await waitForConnect(publicSocket);

        const unauthorized = await emitWithAck<{
            success: boolean;
            error: { code: string };
        }>(publicSocket, "chat:send", {
            matchId,
            text: "Should not send",
        });
        expect(unauthorized.success).toBe(false);
        expect(unauthorized.error.code).toBe("UNAUTHORIZED");

        const fanSocket = createClient(fan2Token);
        await waitForConnect(fanSocket);
        const invalidReaction = await emitWithAck<{
            success: boolean;
            error: { code: string };
        }>(fanSocket, "reaction:send", {
            matchId,
            reaction: "NOT_A_REACTION",
        });
        expect(invalidReaction.success).toBe(false);
        expect(invalidReaction.error.code).toBe("VALIDATION_ERROR");

        publicSocket.disconnect();
        fanSocket.disconnect();
    });
});
