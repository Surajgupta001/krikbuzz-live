import { createServer } from "node:http";
import { io as createSocket } from "socket.io-client";
import type { Socket as ClientSocket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { app } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { createInnings } from "../modules/innings/innings.service.js";
import { recordBall, undoLastBall } from "../modules/scoring/scoring.service.js";
import { recordBallSchema } from "../modules/scoring/scoring.schema.js";
import { closeSocket, initializeSocket } from "./socket.js";

interface JoinResponse {
    success: boolean;
    message: string;
    match?: {
        id: string;
        innings: Array<{ id: string }>;
    };
}

interface ScoreUpdate {
    inningsId: string;
    ball: { id: string; totalRuns: number };
    innings: {
        totalRuns: number;
        wickets: number;
        legalBalls: number;
    };
    overCompleted: boolean;
    inningsCompleted: boolean;
}

interface RealtimePayload {
    inningsId: string;
    innings?: {
        id: string;
        totalRuns: number;
        wickets: number;
        legalBalls: number;
    };
    ball?: { id: string; totalRuns: number };
    undoneBall?: { id: string };
}

const testId = crypto.randomUUID();

let httpServer: ReturnType<typeof createServer> | undefined;
let client: ClientSocket | undefined;
let matchId = "";
let battingTeamId = "";
let bowlingTeamId = "";
let strikerId = "";
let nonStrikerId = "";
let replacementBatterId = "";
let bowlerId = "";
let fielderId = "";
let inningsId = "";

function getClient(): ClientSocket {
    if (!client) {
        throw new Error("Socket client is not connected");
    }

    return client;
}

function waitForEvent<T>(eventName: string): Promise<T> {
    const socket = getClient();

    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            socket.off(eventName, listener);
            reject(new Error(`Timed out waiting for ${eventName}`));
        }, 3000);

        const listener = (payload: T) => {
            clearTimeout(timeout);
            resolve(payload);
        };

        socket.once(eventName, listener);
    });
}

function joinMatch(id: string): Promise<JoinResponse> {
    const socket = getClient();

    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error("Timed out waiting for match:join acknowledgement"));
        }, 3000);

        socket.emit("match:join", id, (response: JoinResponse) => {
            clearTimeout(timeout);
            resolve(response);
        });
    });
}

async function recordDelivery(
    input: Record<string, unknown>,
    expectedEvent?: string,
) {
    const scoreUpdated = waitForEvent<ScoreUpdate>("score:updated");
    const additionalEvent = expectedEvent
        ? waitForEvent<RealtimePayload>(expectedEvent)
        : Promise.resolve(undefined);

    const result = await recordBall(inningsId, recordBallSchema.parse(input));
    const [update, extra] = await Promise.all([
        scoreUpdated,
        additionalEvent,
    ]);

    expect(update.ball.id).toBe(result.ball.id);
    expect(update.innings.totalRuns).toBe(result.innings.totalRuns);

    return { result, extra };
}

beforeAll(async () => {
    await prisma.$connect();

    const [battingTeam, bowlingTeam] = await Promise.all([
        prisma.team.create({
            data: {
                name: `Realtime Batting ${testId.slice(0, 8)}`,
                shortName: `RB${testId.slice(0, 6)}`,
                country: "India",
            },
        }),
        prisma.team.create({
            data: {
                name: `Realtime Bowling ${testId.slice(0, 8)}`,
                shortName: `RW${testId.slice(0, 6)}`,
                country: "Australia",
            },
        }),
    ]);
    battingTeamId = battingTeam.id;
    bowlingTeamId = bowlingTeam.id;

    const players = await Promise.all([
        prisma.player.create({
            data: { name: "Realtime Striker", country: "India", role: "BATSMAN", teamId: battingTeamId },
        }),
        prisma.player.create({
            data: { name: "Realtime Non Striker", country: "India", role: "BATSMAN", teamId: battingTeamId },
        }),
        prisma.player.create({
            data: { name: "Realtime Replacement", country: "India", role: "BATSMAN", teamId: battingTeamId },
        }),
        prisma.player.create({
            data: { name: "Realtime Bowler", country: "Australia", role: "BOWLER", teamId: bowlingTeamId },
        }),
        prisma.player.create({
            data: { name: "Realtime Fielder", country: "Australia", role: "WICKET_KEEPER", teamId: bowlingTeamId },
        }),
    ]);
    [strikerId, nonStrikerId, replacementBatterId, bowlerId, fielderId] =
        players.map((player) => player.id);

    const match = await prisma.match.create({
        data: {
            title: `Realtime Integration ${testId.slice(0, 8)}`,
            teamA: battingTeam.name,
            teamB: bowlingTeam.name,
            teamAId: battingTeamId,
            teamBId: bowlingTeamId,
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
        throw new Error("Unable to determine Socket.IO test server address");
    }

    const socket = createSocket(`http://127.0.0.1:${address.port}`, {
        transports: ["websocket"],
    });
    client = socket;

    await new Promise<void>((resolve, reject) => {
        socket.once("connect", resolve);
        socket.once("connect_error", reject);
    });
});

afterAll(async () => {
    client?.disconnect();
    await closeSocket();

    if (matchId) {
        await prisma.match.deleteMany({ where: { id: matchId } });
    }
    await prisma.player.deleteMany({
        where: { id: { in: [strikerId, nonStrikerId, replacementBatterId, bowlerId, fielderId].filter(Boolean) } },
    });
    await prisma.team.deleteMany({
        where: { id: { in: [battingTeamId, bowlingTeamId].filter(Boolean) } },
    });
    await prisma.$disconnect();
});

describe("Socket.IO match rooms and scoring broadcasts", () => {
    it("rejects invalid or missing matches and safely handles non-function acknowledgements", async () => {
        expect((await joinMatch("not-a-uuid")).success).toBe(false);
        expect((
            await joinMatch("00000000-0000-4000-8000-000000000000")
        ).success).toBe(false);

        getClient().emit("match:join", matchId, "not-a-callback");

        const joined = await joinMatch(matchId);
        expect(joined.success).toBe(true);
        expect(joined.match?.id).toBe(matchId);
        expect(joined.match?.innings).toEqual([]);
    });

    it("broadcasts innings, delivery, wicket, boundary, over, and correction events", async () => {
        const inningsStarted = waitForEvent<RealtimePayload>("innings:started");
        const created = await createInnings({
            matchId,
            battingTeamId,
            bowlingTeamId,
            strikerId,
            nonStrikerId,
            currentBowlerId: bowlerId,
        });
        inningsId = created.id;
        expect((await inningsStarted).innings?.id).toBe(inningsId);

        const four = await recordDelivery({ batterRuns: 4 }, "boundary:four");
        expect(four.extra?.ball?.totalRuns).toBe(4);

        const wicket = await recordDelivery({
            isWicket: true,
            wicketType: "CAUGHT",
            dismissedPlayerId: strikerId,
            replacementBatterId,
            fielderId,
        }, "wicket:fallen");
        expect(wicket.extra?.innings?.wickets).toBe(1);

        const six = await recordDelivery({ batterRuns: 6 }, "boundary:six");
        expect(six.extra?.ball?.totalRuns).toBe(6);

        await recordDelivery({ batterRuns: 0 });
        await recordDelivery({ batterRuns: 0 });
        const lastDelivery = await recordDelivery(
            { batterRuns: 0 },
            "over:completed",
        );
        expect(lastDelivery.extra?.innings?.legalBalls).toBe(6);

        const correctedEvent = waitForEvent<RealtimePayload>("score:corrected");
        const correction = await undoLastBall(inningsId);
        const corrected = await correctedEvent;
        expect(corrected.undoneBall?.id).toBe(correction.undoneBall.id);
        expect(corrected.innings?.legalBalls).toBe(5);

        const persisted = await prisma.innings.findUnique({
            where: { id: inningsId },
        });
        expect(persisted?.totalRuns).toBe(10);
        expect(persisted?.wickets).toBe(1);
        expect(persisted?.legalBalls).toBe(5);

        await prisma.innings.update({
            where: { id: inningsId },
            data: { target: 11 },
        });
        const inningsCompleted = waitForEvent<RealtimePayload>("innings:completed");
        const finalDelivery = await recordDelivery(
            { batterRuns: 1 },
            "over:completed",
        );
        expect(finalDelivery.result.inningsCompleted).toBe(true);
        expect((await inningsCompleted).innings?.totalRuns).toBe(11);

        const completedInnings = await prisma.innings.findUnique({
            where: { id: inningsId },
        });
        expect(completedInnings?.status).toBe("COMPLETED");
    });
});
