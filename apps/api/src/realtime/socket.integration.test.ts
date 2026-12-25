import { createServer } from "node:http";
import { io as createSocket } from "socket.io-client";
import type { Socket as ClientSocket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { app } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { applyFollowOn, createInnings, declareInnings } from "../modules/innings/innings.service.js";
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

interface MatchResultEvent {
    matchId: string;
    match: { status: string; resultType: string | null };
    result: { isFinal: boolean; resultType: string | null };
}

interface FollowOnEvent extends RealtimePayload {
    matchId: string;
    leadRuns: number;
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
const additionalPlayerIds: string[] = [];
const additionalMatchIds: string[] = [];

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

    const battingTeam = await prisma.team.create({
        data: {
            name: `Realtime Batting ${testId.slice(0, 8)}`,
            shortName: `RB${testId.slice(0, 6)}`,
            country: "India",
        },
    });
    const bowlingTeam = await prisma.team.create({
        data: {
            name: `Realtime Bowling ${testId.slice(0, 8)}`,
            shortName: `RW${testId.slice(0, 6)}`,
            country: "Australia",
        },
    });
    battingTeamId = battingTeam.id;
    bowlingTeamId = bowlingTeam.id;

    const players = [];
    for (const data of [
        { name: "Realtime Striker", country: "India", role: "BATSMAN" as const, teamId: battingTeamId },
        { name: "Realtime Non Striker", country: "India", role: "BATSMAN" as const, teamId: battingTeamId },
        { name: "Realtime Replacement", country: "India", role: "BATSMAN" as const, teamId: battingTeamId },
        { name: "Realtime Bowler", country: "Australia", role: "BOWLER" as const, teamId: bowlingTeamId },
        { name: "Realtime Fielder", country: "Australia", role: "WICKET_KEEPER" as const, teamId: bowlingTeamId },
    ]) {
        players.push(await prisma.player.create({ data }));
    }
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
    httpServer?.closeAllConnections();
    await closeSocket();
    if (httpServer?.listening) {
        await new Promise<void>((resolve, reject) => {
            httpServer!.close((error) => error ? reject(error) : resolve());
        });
    }

    const cleanupMatchIds = [matchId, ...additionalMatchIds].filter(Boolean);
    if (cleanupMatchIds.length) {
        await prisma.match.deleteMany({ where: { id: { in: cleanupMatchIds } } });
    }
    await prisma.player.deleteMany({
        where: { id: { in: [strikerId, nonStrikerId, replacementBatterId, bowlerId, fielderId, ...additionalPlayerIds].filter(Boolean) } },
    });
    await prisma.team.deleteMany({
        where: { id: { in: [battingTeamId, bowlingTeamId].filter(Boolean) } },
    });
    await prisma.$disconnect();
}, 20_000);

describe("Socket.IO match rooms and scoring broadcasts", () => {
    it("rejects invalid or missing matches and safely handles invalid acknowledgements", async () => {
        expect((await joinMatch("not-a-uuid")).success).toBe(false);
        expect((
            await joinMatch("00000000-0000-4000-8000-000000000000")
        ).success).toBe(false);

        getClient().emit("match:join", "not-a-uuid", "not-a-callback");

        const joined = await joinMatch(matchId);
        expect(joined.success).toBe(true);
        expect(joined.match?.id).toBe(matchId);
        expect(joined.match?.innings).toEqual([]);
    });

    it("broadcasts scoring and automatic match-result events", async () => {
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

        const chaseStriker = await prisma.player.create({
            data: { name: "Realtime Chase Striker", country: "Australia", role: "BATSMAN", teamId: bowlingTeamId },
        });
        const chaseNonStriker = await prisma.player.create({
            data: { name: "Realtime Chase Non Striker", country: "Australia", role: "BATSMAN", teamId: bowlingTeamId },
        });
        additionalPlayerIds.push(chaseStriker.id, chaseNonStriker.id);

        const chaseStarted = waitForEvent<RealtimePayload>("innings:started");
        const chase = await createInnings({
            matchId,
            battingTeamId: bowlingTeamId,
            bowlingTeamId: battingTeamId,
            strikerId: chaseStriker.id,
            nonStrikerId: chaseNonStriker.id,
            currentBowlerId: strikerId,
        });
        expect((await chaseStarted).innings?.id).toBe(chase.id);
        expect(chase.target).toBe(12);
        inningsId = chase.id;

        const resultUpdated = waitForEvent<MatchResultEvent>("match:result_updated");
        const matchCompleted = waitForEvent<MatchResultEvent>("match:completed");
        await recordDelivery({ batterRuns: 6 });
        const finalChaseDelivery = await recordDelivery(
            { batterRuns: 6 },
            "innings:completed",
        );
        expect(finalChaseDelivery.result.inningsCompleted).toBe(true);
        const [updatedEvent, completedEvent] = await Promise.all([
            resultUpdated,
            matchCompleted,
        ]);
        expect(updatedEvent.matchId).toBe(matchId);
        expect(updatedEvent.result.resultType).toBe("TEAM_B_WON");
        expect(completedEvent.match.status).toBe("COMPLETED");

        const completedMatch = await prisma.match.findUnique({ where: { id: matchId } });
        expect(completedMatch?.resultType).toBe("TEAM_B_WON");
        expect(completedMatch?.winnerTeamId).toBe(bowlingTeamId);

        await expect(
            recordBall(inningsId, recordBallSchema.parse({ batterRuns: 1 })),
        ).rejects.toMatchObject({ statusCode: 409 });

        const correctionResult = waitForEvent<MatchResultEvent>("match:result_updated");
        const resultUndo = await undoLastBall(inningsId);
        const clearedResult = await correctionResult;
        expect(resultUndo.innings.status).toBe("IN_PROGRESS");
        expect(clearedResult.result.isFinal).toBe(false);
        const reopenedMatch = await prisma.match.findUnique({ where: { id: matchId } });
        expect(reopenedMatch?.status).toBe("LIVE");
        expect(reopenedMatch?.resultType).toBeNull();

        const testMatch = await prisma.match.create({
            data: {
                title: `Realtime Test Match ${testId.slice(0, 8)}`,
                teamA: "Realtime Batting",
                teamB: "Realtime Bowling",
                teamAId: battingTeamId,
                teamBId: bowlingTeamId,
                format: "TEST",
                testDays: 1,
                status: "LIVE",
            },
        });
        additionalMatchIds.push(testMatch.id);

        const testStriker = await prisma.player.create({
            data: { name: "Realtime Test Striker", country: "Australia", role: "BATSMAN", teamId: bowlingTeamId },
        });
        const testNonStriker = await prisma.player.create({
            data: { name: "Realtime Test Non Striker", country: "Australia", role: "BATSMAN", teamId: bowlingTeamId },
        });
        additionalPlayerIds.push(testStriker.id, testNonStriker.id);

        const firstTestInnings = await createInnings({
            matchId: testMatch.id,
            battingTeamId,
            bowlingTeamId,
            strikerId,
            nonStrikerId,
            currentBowlerId: bowlerId,
        });
        await prisma.innings.update({
            where: { id: firstTestInnings.id },
            data: { totalRuns: 100, status: "COMPLETED" },
        });
        const secondTestInnings = await createInnings({
            matchId: testMatch.id,
            battingTeamId: bowlingTeamId,
            bowlingTeamId: battingTeamId,
            strikerId: testStriker.id,
            nonStrikerId: testNonStriker.id,
            currentBowlerId: strikerId,
        });
        await prisma.innings.update({
            where: { id: secondTestInnings.id },
            data: { totalRuns: 175, status: "COMPLETED" },
        });

        expect((await joinMatch(testMatch.id)).success).toBe(true);
        const followOnEvent = waitForEvent<FollowOnEvent>("innings:follow_on");
        const followOn = await applyFollowOn(testMatch.id, {
            strikerId: testStriker.id,
            nonStrikerId: testNonStriker.id,
            currentBowlerId: strikerId,
        });
        expect(await followOnEvent).toMatchObject({
            matchId: testMatch.id,
            innings: { id: followOn.id },
            leadRuns: 75,
        });

        const declaredEvent = waitForEvent<RealtimePayload>("innings:declared");
        const declared = await declareInnings(followOn.id);
        expect((await declaredEvent).innings?.id).toBe(declared.id);
        expect(declared.isDeclared).toBe(true);
    }, 20_000);
});
