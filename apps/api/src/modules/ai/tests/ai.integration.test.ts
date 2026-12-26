import type { Server } from "socket.io";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { app } from "../../../app.js";
import { prisma } from "../../../lib/prisma.js";
import { resetRateLimit } from "../../../lib/rate-limit.js";
import { setEmitterServer } from "../../../realtime/emitters.js";
import { Role } from "../../../generated/prisma/client.js";
import { signAccessToken } from "../../auth/token.service.js";
import { recordBall } from "../../scoring/scoring.service.js";
import { recordBallSchema } from "../../scoring/scoring.schema.js";
import { AIError } from "../ai.errors.js";
import type {
    AIProvider,
    AIProviderGenerationRequest,
    AIProviderResult,
    AIProviderStructuredRequest,
    AIProviderStructuredResult,
    AIMessageInput,
} from "../ai.types.js";
import { setAIProviderOverride } from "../providers/ai.provider.js";

interface CapturedAICall {
    operation?: string;
    schemaName?: string;
    messages: AIMessageInput[];
}

interface CapturedEvent {
    room: string;
    event: string;
    payload: unknown;
}

class MockAIProvider implements AIProvider {
    name = "groq";
    model = "mock-model";
    calls: CapturedAICall[] = [];
    delayMs = 0;
    failNext: Error | null = null;
    private counter = 0;

    reset() {
        this.calls = [];
        this.delayMs = 0;
        this.failNext = null;
        this.counter = 0;
    }

    private buildData(request: AIProviderStructuredRequest<unknown>) {
        this.counter += 1;

        switch (request.schemaName) {
            case "commentary":
                return { commentary: `Mock AI commentary ${this.counter}.` };
            case "ask_match_answer":
                return {
                    answer: `Mock grounded answer ${this.counter}.`,
                    dataAvailable: true,
                    factsUsed: ["score"],
                };
            case "innings_summary":
                return {
                    headline: `Mock summary ${this.counter}`,
                    overview: "Mock overview from verified facts.",
                    turningPoints: ["Mock turning point"],
                    strongPhases: ["Mock strong phase"],
                    weakPhases: ["Mock weak phase"],
                    topBatter: "Mock Striker",
                    topBowler: "Mock Bowler",
                    importantPartnership: "Mock partnership",
                    assessment: "Mock assessment",
                    dataAvailable: true,
                };
            case "match_insights":
                return {
                    battingMomentum: "Mock batting momentum",
                    bowlingPerformance: "Mock bowling performance",
                    runRateComparison: "Mock run rate comparison",
                    partnershipImpact: "Mock partnership impact",
                    wicketImpact: "Mock wicket impact",
                    teamComparison: "Mock team comparison",
                    pressureAssessment: "Mock pressure assessment",
                    interpretation: "Mock interpretation",
                    turningPoints: ["Mock insight turning point"],
                    playerHighlights: ["Mock player highlight"],
                    dataAvailable: true,
                };
            default:
                throw new Error(`Unexpected schemaName ${request.schemaName}`);
        }
    }

    async generateStructured<T>(
        request: AIProviderStructuredRequest<T>,
    ): Promise<AIProviderStructuredResult<T>> {
        this.calls.push({
            operation: request.operation,
            schemaName: request.schemaName,
            messages: request.messages,
        });

        if (this.delayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, this.delayMs));
        }
        if (this.failNext) {
            const error = this.failNext;
            this.failNext = null;
            throw error;
        }

        const data = this.buildData(request) as T;
        return {
            data,
            text: JSON.stringify(data),
            provider: this.name,
            model: this.model,
            usage: {
                promptTokens: 100,
                completionTokens: 50,
                totalTokens: 150,
            },
            latencyMs: 12,
        };
    }

    async generateText(
        request: AIProviderGenerationRequest,
    ): Promise<AIProviderResult> {
        this.calls.push({ operation: request.operation, messages: request.messages });
        return {
            text: "Mock text",
            provider: this.name,
            model: this.model,
            usage: {
                promptTokens: 1,
                completionTokens: 1,
                totalTokens: 2,
            },
            latencyMs: 1,
        };
    }

    async *streamText(): AsyncIterable<string> {
        yield "Mock stream";
    }
}

const runId = crypto.randomUUID().slice(0, 8);
const mockProvider = new MockAIProvider();
const capturedEvents: CapturedEvent[] = [];

let adminId = "";
let fan1Id = "";
let fan2Id = "";
let adminToken = "";
let fan1Token = "";
let fan2Token = "";
let teamAId = "";
let teamBId = "";
let matchId = "";
let inningsId = "";
let strikerId = "";
let nonStrikerId = "";
let bowlerId = "";
let fielderId = "";
let ball1Id = "";
let ball2Id = "";
let ball3Id = "";
let autoBallId = "";

async function createUser(label: string, role: Role) {
    const user = await prisma.user.create({
        data: {
            name: `${label} ${runId}`,
            email: `ai-${label}-${runId}@example.test`,
            passwordHash: "test-password-hash",
            role,
        },
    });
    const token = await signAccessToken(user.id, user.role);
    return { user, token };
}

async function waitFor<T>(
    check: () => Promise<T | null | undefined>,
    timeoutMs = 3000,
): Promise<T> {
    const startedAt = Date.now();
    while (Date.now() - startedAt < timeoutMs) {
        const value = await check();
        if (value) return value;
        await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error("Timed out waiting for condition");
}

beforeAll(async () => {
    await prisma.$connect();

    const admin = await createUser("admin", Role.ADMIN);
    const fan1 = await createUser("fan1", Role.FAN);
    const fan2 = await createUser("fan2", Role.FAN);
    adminId = admin.user.id;
    fan1Id = fan1.user.id;
    fan2Id = fan2.user.id;
    adminToken = admin.token;
    fan1Token = fan1.token;
    fan2Token = fan2.token;

    const teamA = await prisma.team.create({
        data: {
            name: `AI Team A ${runId}`,
            shortName: `AA${runId.slice(0, 4)}`,
            country: "India",
        },
    });
    const teamB = await prisma.team.create({
        data: {
            name: `AI Team B ${runId}`,
            shortName: `AB${runId.slice(0, 4)}`,
            country: "Australia",
        },
    });
    teamAId = teamA.id;
    teamBId = teamB.id;

    const [striker, nonStriker, bowler, fielder] = await Promise.all([
        prisma.player.create({
            data: {
                name: "AI Striker",
                country: "India",
                role: "BATSMAN",
                teamId: teamAId,
            },
        }),
        prisma.player.create({
            data: {
                name: "AI Non Striker",
                country: "India",
                role: "BATSMAN",
                teamId: teamAId,
            },
        }),
        prisma.player.create({
            data: {
                name: "AI Bowler",
                country: "Australia",
                role: "BOWLER",
                teamId: teamBId,
            },
        }),
        prisma.player.create({
            data: {
                name: "AI Fielder",
                country: "Australia",
                role: "WICKET_KEEPER",
                teamId: teamBId,
            },
        }),
    ]);
    strikerId = striker.id;
    nonStrikerId = nonStriker.id;
    bowlerId = bowler.id;
    fielderId = fielder.id;

    const match = await prisma.match.create({
        data: {
            title: `AI Integration Match ${runId}`,
            teamA: teamA.name,
            teamB: teamB.name,
            teamAId,
            teamBId,
            format: "T20",
            status: "LIVE",
            venue: "AI Test Stadium",
        },
    });
    matchId = match.id;

    const innings = await prisma.innings.create({
        data: {
            matchId,
            inningsNumber: 1,
            battingTeamId: teamAId,
            bowlingTeamId: teamBId,
            strikerId,
            nonStrikerId,
            currentBowlerId: bowlerId,
            totalRuns: 5,
            wickets: 0,
            legalBalls: 3,
            status: "IN_PROGRESS",
        },
    });
    inningsId = innings.id;

    const ball1 = await prisma.ball.create({
        data: {
            matchId,
            inningsId,
            seq: 1,
            innings: 1,
            over: 0,
            ballInOver: 1,
            strikerId,
            nonStrikerId,
            bowlerId,
            batterRuns: 4,
            totalRuns: 4,
            isLegal: true,
            commentary: "FOUR! Brilliant boundary!",
        },
    });
    const ball2 = await prisma.ball.create({
        data: {
            matchId,
            inningsId,
            seq: 2,
            innings: 1,
            over: 0,
            ballInOver: 2,
            strikerId,
            nonStrikerId,
            bowlerId,
            batterRuns: 1,
            totalRuns: 1,
            isLegal: true,
            commentary: "1 run(s) scored.",
        },
    });
    const ball3 = await prisma.ball.create({
        data: {
            matchId,
            inningsId,
            seq: 3,
            innings: 1,
            over: 0,
            ballInOver: 3,
            strikerId,
            nonStrikerId,
            bowlerId,
            batterRuns: 0,
            totalRuns: 0,
            isLegal: true,
            commentary: "Dot ball.",
        },
    });
    ball1Id = ball1.id;
    ball2Id = ball2.id;
    ball3Id = ball3.id;

    setAIProviderOverride(mockProvider);
    setEmitterServer({
        to: (room: string) => ({
            emit: (event: string, payload: unknown) => {
                capturedEvents.push({ room, event, payload });
            },
        }),
    } as unknown as Server);
});

beforeEach(() => {
    resetRateLimit();
    capturedEvents.length = 0;
    mockProvider.reset();
});

afterAll(async () => {
    setAIProviderOverride(null);
    setEmitterServer(null);

    await prisma.aIUsage.deleteMany({
        where: {
            OR: [
                { userId: { in: [adminId, fan1Id, fan2Id].filter(Boolean) } },
                { matchId },
            ],
        },
    });
    if (matchId) {
        await prisma.match.deleteMany({ where: { id: matchId } });
    }
    await prisma.player.deleteMany({
        where: {
            id: {
                in: [
                    strikerId,
                    nonStrikerId,
                    bowlerId,
                    fielderId,
                ].filter(Boolean),
            },
        },
    });
    await prisma.team.deleteMany({
        where: { id: { in: [teamAId, teamBId].filter(Boolean) } },
    });
    await prisma.user.deleteMany({
        where: {
            id: { in: [adminId, fan1Id, fan2Id].filter(Boolean) },
        },
    });
    await prisma.$disconnect();
});

describe("AI API integration", () => {
    it("validates route auth, permissions, IDs and missing resources", async () => {
        expect(
            (
                await request(app).get(
                    "/api/ai/matches/not-a-uuid/commentary",
                )
            ).status,
        ).toBe(422);

        const missingMatch = await request(app).get(
            "/api/ai/matches/00000000-0000-4000-8000-000000000000/commentary",
        );
        expect(missingMatch.status).toBe(404);
        expect(missingMatch.body.error.code).toBe("MATCH_NOT_FOUND");

        const commentaryBody = { force: false };
        expect(
            (
                await request(app)
                    .post(`/api/ai/matches/${matchId}/commentary/${ball1Id}/generate`)
                    .send(commentaryBody)
            ).status,
        ).toBe(401);
        expect(
            (
                await request(app)
                    .post(`/api/ai/matches/${matchId}/commentary/${ball1Id}/generate`)
                    .set("Authorization", `Bearer ${fan1Token}`)
                    .send(commentaryBody)
            ).status,
        ).toBe(403);

        expect(
            (
                await request(app)
                    .post(`/api/ai/matches/${matchId}/innings/${inningsId}/summary/generate`)
                    .set("Authorization", `Bearer ${fan1Token}`)
                    .send({})
            ).status,
        ).toBe(403);
        expect(
            (
                await request(app)
                    .post(`/api/ai/matches/${matchId}/insights/generate`)
                    .send({})
            ).status,
        ).toBe(401);

        expect(
            (
                await request(app)
                    .post(`/api/ai/matches/${matchId}/ask`)
                    .send({ question: "Score?" })
            ).status,
        ).toBe(401);
        expect(
            (
                await request(app).get(
                    `/api/ai/matches/${matchId}/conversations`,
                )
            ).status,
        ).toBe(401);

        const missingInnings = await request(app).get(
            `/api/ai/matches/${matchId}/innings/00000000-0000-4000-8000-000000000000/summary`,
        );
        expect(missingInnings.status).toBe(404);
        expect(missingInnings.body.error.code).toBe("INNINGS_NOT_FOUND");

        const missingInsights = await request(app).get(
            "/api/ai/matches/00000000-0000-4000-8000-000000000000/insights",
        );
        expect(missingInsights.status).toBe(404);

        expect(
            (
                await request(app)
                    .post(`/api/ai/matches/${matchId}/ask`)
                    .set("Authorization", `Bearer ${fan1Token}`)
                    .send({ question: "   " })
            ).status,
        ).toBe(422);

        expect(mockProvider.calls).toHaveLength(0);
    });

    it("lists deliveries, generates cached commentary, supports force regeneration and deduplicates concurrent requests", async () => {
        const initial = await request(app).get(
            `/api/ai/matches/${matchId}/commentary?limit=10`,
        );
        expect(initial.status).toBe(200);
        expect(initial.body.commentary).toHaveLength(3);
        const initialBall1 = initial.body.commentary.find(
            (item: { ballId: string }) => item.ballId === ball1Id,
        );
        expect(initialBall1.source).toBe("SCORING");
        expect(initialBall1.commentary).toBe("FOUR! Brilliant boundary!");
        expect(initialBall1.originalCommentary).toBe(
            "FOUR! Brilliant boundary!",
        );

        const generated = await request(app)
            .post(`/api/ai/matches/${matchId}/commentary/${ball1Id}/generate`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ force: false });
        expect(generated.status).toBe(200);
        expect(generated.body.generated).toBe(true);
        expect(generated.body.commentary.content).toContain(
            "Mock AI commentary",
        );
        expect(mockProvider.calls).toHaveLength(1);
        expect(mockProvider.calls[0]?.operation).toBe("ball_commentary");
        expect(mockProvider.calls[0]?.messages[0]?.content).toContain(
            "Never invent",
        );
        expect(mockProvider.calls[0]?.messages[1]?.content).toContain(
            "DELIVERY_CONTEXT",
        );
        expect(mockProvider.calls[0]?.messages[1]?.content).toContain(
            '"batterRuns":4',
        );

        const saved = await prisma.aICommentary.findUnique({
            where: { ballId: ball1Id },
        });
        expect(saved?.content).toBe(generated.body.commentary.content);
        expect(saved?.provider).toBe("groq");

        expect(
            capturedEvents.some(
                (event) =>
                    event.room === `match:${matchId}` &&
                    event.event === "ai:commentary:requested",
            ),
        ).toBe(true);
        expect(
            capturedEvents.some(
                (event) =>
                    event.room === `match:${matchId}` &&
                    event.event === "ai:commentary:generated",
            ),
        ).toBe(true);

        const duplicate = await request(app)
            .post(`/api/ai/matches/${matchId}/commentary/${ball1Id}/generate`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({});
        expect(duplicate.status).toBe(200);
        expect(duplicate.body.generated).toBe(false);
        expect(duplicate.body.commentary.content).toBe(
            generated.body.commentary.content,
        );
        expect(mockProvider.calls).toHaveLength(1);

        const listed = await request(app).get(
            `/api/ai/matches/${matchId}/commentary?inningsId=${inningsId}`,
        );
        expect(listed.status).toBe(200);
        const listedBall1 = listed.body.commentary.find(
            (item: { ballId: string }) => item.ballId === ball1Id,
        );
        expect(listedBall1.source).toBe("AI");
        expect(listedBall1.commentary).toBe(generated.body.commentary.content);
        const listedBall2 = listed.body.commentary.find(
            (item: { ballId: string }) => item.ballId === ball2Id,
        );
        expect(listedBall2.source).toBe("SCORING");

        const forced = await request(app)
            .post(`/api/ai/matches/${matchId}/commentary/${ball1Id}/generate`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ force: true });
        expect(forced.status).toBe(200);
        expect(forced.body.generated).toBe(true);
        expect(forced.body.commentary.content).not.toBe(
            generated.body.commentary.content,
        );
        expect(mockProvider.calls).toHaveLength(2);

        mockProvider.delayMs = 30;
        const beforeConcurrent = mockProvider.calls.length;
        const [first, second] = await Promise.all([
            request(app)
                .post(`/api/ai/matches/${matchId}/commentary/${ball2Id}/generate`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({}),
            request(app)
                .post(`/api/ai/matches/${matchId}/commentary/${ball2Id}/generate`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({}),
        ]);
        expect(first.status).toBe(200);
        expect(second.status).toBe(200);
        expect(first.body.commentary.content).toBe(second.body.commentary.content);
        expect(mockProvider.calls).toHaveLength(beforeConcurrent + 1);
        mockProvider.delayMs = 0;

        const invalidBall = await request(app)
            .post(
                `/api/ai/matches/${matchId}/commentary/00000000-0000-4000-8000-000000000000/generate`,
            )
            .set("Authorization", `Bearer ${adminToken}`)
            .send({});
        expect(invalidBall.status).toBe(404);
        expect(invalidBall.body.error.code).toBe("BALL_NOT_FOUND");
    });

    it("handles Ask the Match, conversation persistence, ownership and history", async () => {
        const firstAsk = await request(app)
            .post(`/api/ai/matches/${matchId}/ask`)
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({ question: "What is the current score?" });
        expect(firstAsk.status).toBe(200);
        expect(firstAsk.body.answer).toContain("Mock grounded answer");
        expect(firstAsk.body.dataAvailable).toBe(true);
        expect(firstAsk.body.conversation.matchId).toBe(matchId);
        const conversationId = firstAsk.body.conversationId as string;
        expect(conversationId).toBeTruthy();
        expect(firstAsk.body.userMessage.role).toBe("USER");
        expect(firstAsk.body.assistantMessage.role).toBe("ASSISTANT");
        expect(firstAsk.body.userMessage.content).toBe(
            "What is the current score?",
        );

        expect(mockProvider.calls).toHaveLength(1);
        expect(mockProvider.calls[0]?.operation).toBe("ask_match");
        const askPrompt =
            mockProvider.calls[0]?.messages[0]?.content ?? "";
        expect(askPrompt).toContain("Never invent");
        expect(askPrompt).toContain("MATCH_CONTEXT");
        expect(askPrompt).toContain(matchId);
        expect(askPrompt).toContain("AI Integration Match");

        const persisted = await prisma.aIConversation.findUnique({
            where: { id: conversationId },
            include: { messages: { orderBy: { createdAt: "asc" } } },
        });
        expect(persisted?.messages).toHaveLength(2);
        expect(persisted?.userId).toBe(fan1Id);

        const followUp = await request(app)
            .post(`/api/ai/matches/${matchId}/ask`)
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({
                conversationId,
                question: "Who is batting now?",
            });
        expect(followUp.status).toBe(200);
        expect(followUp.body.conversationId).toBe(conversationId);
        expect(mockProvider.calls).toHaveLength(2);
        const followUpMessages = mockProvider.calls[1]?.messages ?? [];
        expect(followUpMessages.some((message) => message.role === "assistant")).toBe(
            true,
        );
        expect(
            followUpMessages.some(
                (message) => message.content === "What is the current score?",
            ),
        ).toBe(true);
        expect(followUpMessages[followUpMessages.length - 1]?.content).toBe(
            "Who is batting now?",
        );

        const conversationMessages = await request(app)
            .get(`/api/ai/conversations/${conversationId}?page=1&limit=2`)
            .set("Authorization", `Bearer ${fan1Token}`);
        expect(conversationMessages.status).toBe(200);
        expect(conversationMessages.body.messages).toHaveLength(2);
        expect(conversationMessages.body.pagination.total).toBe(4);
        expect(conversationMessages.body.conversation.id).toBe(conversationId);

        const list = await request(app)
            .get(`/api/ai/matches/${matchId}/conversations`)
            .set("Authorization", `Bearer ${fan1Token}`);
        expect(list.status).toBe(200);
        const listedConversation = list.body.conversations.find(
            (conversation: { id: string }) => conversation.id === conversationId,
        );
        expect(listedConversation.messageCount).toBe(4);

        const privateGet = await request(app)
            .get(`/api/ai/conversations/${conversationId}`)
            .set("Authorization", `Bearer ${fan2Token}`);
        expect(privateGet.status).toBe(404);
        expect(privateGet.body.error.code).toBe("CONVERSATION_NOT_FOUND");

        const privateDelete = await request(app)
            .delete(`/api/ai/conversations/${conversationId}`)
            .set("Authorization", `Bearer ${fan2Token}`);
        expect(privateDelete.status).toBe(404);

        const privateAsk = await request(app)
            .post(`/api/ai/matches/${matchId}/ask`)
            .set("Authorization", `Bearer ${fan2Token}`)
            .send({ conversationId, question: "Private?" });
        expect(privateAsk.status).toBe(404);

        expect(capturedEvents).toHaveLength(0);

        const created = await request(app)
            .post(`/api/ai/matches/${matchId}/conversations`)
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({ title: "My Match Chat" });
        expect(created.status).toBe(201);
        expect(created.body.conversation.title).toBe("My Match Chat");
        const extraConversationId = created.body.conversation.id as string;

        const deleted = await request(app)
            .delete(`/api/ai/conversations/${extraConversationId}`)
            .set("Authorization", `Bearer ${fan1Token}`);
        expect(deleted.status).toBe(200);
        expect(deleted.body.deleted).toBe(true);
        expect(
            (
                await request(app)
                    .get(`/api/ai/conversations/${extraConversationId}`)
                    .set("Authorization", `Bearer ${fan1Token}`)
            ).status,
        ).toBe(404);

        const beforeFailure = persisted?.messages.length ?? 0;
        mockProvider.failNext = new AIError(
            "AI provider is unavailable",
            503,
            "AI_PROVIDER_UNAVAILABLE",
        );
        const failed = await request(app)
            .post(`/api/ai/matches/${matchId}/ask`)
            .set("Authorization", `Bearer ${fan1Token}`)
            .send({ conversationId, question: "Will this fail?" });
        expect(failed.status).toBe(503);
        expect(failed.body.error.code).toBe("AI_PROVIDER_UNAVAILABLE");
        const afterFailureCount = await prisma.aIMessage.count({
            where: { conversationId },
        });
        expect(afterFailureCount).toBeGreaterThanOrEqual(beforeFailure + 3);
    });

    it("generates cached innings summaries, regenerates on correction and handles failures", async () => {
        const generated = await request(app).get(
            `/api/ai/matches/${matchId}/innings/${inningsId}/summary`,
        );
        expect(generated.status).toBe(200);
        expect(generated.body.generated).toBe(true);
        expect(generated.body.cached).toBe(false);
        expect(generated.body.summary.headline).toContain("Mock summary");
        expect(generated.body.verifiedFacts.score).toBe("5/0");
        expect(generated.body.verifiedFacts.topBatters[0].runs).toBe(5);
        expect(generated.body.aiInterpretation).toEqual(generated.body.summary);
        expect(generated.body.metadata.provider).toBe("groq");
        expect(mockProvider.calls).toHaveLength(1);
        expect(mockProvider.calls[0]?.operation).toBe("innings_summary");
        expect(mockProvider.calls[0]?.messages[0]?.content).toContain(
            "INNINGS_CONTEXT",
        );
        expect(mockProvider.calls[0]?.messages[0]?.content).toContain(
            '"score":"5/0"',
        );

        const persisted = await prisma.aIInningsSummary.findUnique({
            where: { inningsId },
        });
        expect(persisted).not.toBeNull();
        expect(persisted?.sourceVersion).toBe(
            generated.body.metadata.sourceVersion,
        );

        expect(
            capturedEvents.some(
                (event) =>
                    event.room === `match:${matchId}` &&
                    event.event === "ai:summary:requested",
            ),
        ).toBe(true);
        expect(
            capturedEvents.some(
                (event) =>
                    event.room === `match:${matchId}` &&
                    event.event === "ai:summary:generated",
            ),
        ).toBe(true);

        const cached = await request(app).get(
            `/api/ai/matches/${matchId}/innings/${inningsId}/summary`,
        );
        expect(cached.status).toBe(200);
        expect(cached.body.generated).toBe(false);
        expect(cached.body.cached).toBe(true);
        expect(cached.body.metadata.recordId).toBe(
            generated.body.metadata.recordId,
        );
        expect(mockProvider.calls).toHaveLength(1);

        const cachedPost = await request(app)
            .post(`/api/ai/matches/${matchId}/innings/${inningsId}/summary/generate`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({});
        expect(cachedPost.status).toBe(200);
        expect(cachedPost.body.generated).toBe(false);
        expect(mockProvider.calls).toHaveLength(1);

        const forced = await request(app)
            .post(`/api/ai/matches/${matchId}/innings/${inningsId}/summary/generate`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ force: true });
        expect(forced.status).toBe(200);
        expect(forced.body.generated).toBe(true);
        expect(forced.body.summary.headline).not.toBe(
            generated.body.summary.headline,
        );
        expect(forced.body.metadata.recordId).toBe(
            generated.body.metadata.recordId,
        );
        expect(mockProvider.calls).toHaveLength(2);

        const fourthBall = await prisma.ball.create({
            data: {
                matchId,
                inningsId,
                seq: 4,
                innings: 1,
                over: 0,
                ballInOver: 4,
                strikerId,
                nonStrikerId,
                bowlerId,
                batterRuns: 4,
                totalRuns: 4,
                isLegal: true,
                commentary: "Another FOUR!",
            },
        });
        expect(fourthBall.id).toBeTruthy();
        await prisma.innings.update({
            where: { id: inningsId },
            data: {
                totalRuns: 9,
                legalBalls: 4,
            },
        });

        const corrected = await request(app).get(
            `/api/ai/matches/${matchId}/innings/${inningsId}/summary`,
        );
        expect(corrected.status).toBe(200);
        expect(corrected.body.generated).toBe(true);
        expect(corrected.body.verifiedFacts.score).toBe("9/0");
        expect(corrected.body.metadata.sourceVersion).not.toBe(
            forced.body.metadata.sourceVersion,
        );
        expect(mockProvider.calls).toHaveLength(3);
        expect(mockProvider.calls[2]?.messages[0]?.content).toContain(
            '"score":"9/0"',
        );

        mockProvider.failNext = new AIError(
            "AI provider is unavailable",
            503,
            "AI_PROVIDER_UNAVAILABLE",
        );
        const failed = await request(app)
            .post(`/api/ai/matches/${matchId}/innings/${inningsId}/summary/generate`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ force: true });
        expect(failed.status).toBe(503);
        expect(failed.body.error.code).toBe("AI_PROVIDER_UNAVAILABLE");
        expect(
            capturedEvents.some(
                (event) =>
                    event.room === `match:${matchId}` &&
                    event.event === "ai:summary:failed",
            ),
        ).toBe(true);

        expect(
            (
                await request(app).get(
                    `/api/ai/matches/${matchId}/innings/not-a-uuid/summary`,
                )
            ).status,
        ).toBe(422);
        expect(
            (
                await request(app).get(
                    `/api/ai/matches/${matchId}/innings/${inningsId}/summary?force=maybe`,
                )
            ).status,
        ).toBe(422);
    });

    it("generates match insights with verified facts, interpreted sections, caching and regeneration", async () => {
        const generated = await request(app)
            .post(`/api/ai/matches/${matchId}/insights/generate`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({});
        expect(generated.status).toBe(200);
        expect(generated.body.generated).toBe(true);
        expect(generated.body.cached).toBe(false);
        expect(generated.body.match.id).toBe(matchId);
        expect(generated.body.verifiedFacts.innings[0].score).toBe("9/0");
        expect(
            generated.body.calculatedStatistics.teamAggregates[0].runs,
        ).toBe(9);
        expect(generated.body.insights.battingMomentum).toBe(
            "Mock batting momentum",
        );
        expect(generated.body.sections).toHaveLength(8);
        expect(
            generated.body.sections.every(
                (section: { type: string }) =>
                    section.type === "AI_INTERPRETATION",
            ),
        ).toBe(true);
        expect(mockProvider.calls).toHaveLength(1);
        expect(mockProvider.calls[0]?.operation).toBe("match_insights");
        expect(mockProvider.calls[0]?.messages[0]?.content).toContain(
            "MATCH_INSIGHTS_CONTEXT",
        );
        expect(mockProvider.calls[0]?.messages[0]?.content).toContain(matchId);

        const persisted = await prisma.aIInsights.findUnique({
            where: { matchId },
        });
        expect(persisted).not.toBeNull();

        expect(
            capturedEvents.some(
                (event) =>
                    event.room === `match:${matchId}` &&
                    event.event === "ai:insights:requested",
            ),
        ).toBe(true);
        expect(
            capturedEvents.some(
                (event) =>
                    event.room === `match:${matchId}` &&
                    event.event === "ai:insights:generated",
            ),
        ).toBe(true);

        const cached = await request(app).get(
            `/api/ai/matches/${matchId}/insights`,
        );
        expect(cached.status).toBe(200);
        expect(cached.body.generated).toBe(false);
        expect(cached.body.cached).toBe(true);
        expect(cached.body.metadata.recordId).toBe(
            generated.body.metadata.recordId,
        );
        expect(mockProvider.calls).toHaveLength(1);

        await prisma.innings.update({
            where: { id: inningsId },
            data: { totalRuns: 10 },
        });
        const updated = await request(app).get(
            `/api/ai/matches/${matchId}/insights`,
        );
        expect(updated.status).toBe(200);
        expect(updated.body.generated).toBe(true);
        expect(updated.body.verifiedFacts.innings[0].score).toBe("10/0");
        expect(updated.body.metadata.sourceVersion).not.toBe(
            generated.body.metadata.sourceVersion,
        );
        expect(mockProvider.calls).toHaveLength(2);

        const forced = await request(app)
            .post(`/api/ai/matches/${matchId}/insights/generate`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ regenerate: true });
        expect(forced.status).toBe(200);
        expect(forced.body.generated).toBe(true);
        expect(mockProvider.calls).toHaveLength(3);

        mockProvider.failNext = new AIError(
            "AI provider is unavailable",
            503,
            "AI_PROVIDER_UNAVAILABLE",
        );
        const failed = await request(app)
            .post(`/api/ai/matches/${matchId}/insights/generate`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ force: true });
        expect(failed.status).toBe(503);
        expect(failed.body.error.code).toBe("AI_PROVIDER_UNAVAILABLE");
        expect(
            capturedEvents.some(
                (event) =>
                    event.room === `match:${matchId}` &&
                    event.event === "ai:insights:failed",
            ),
        ).toBe(true);
    });

    it("schedules asynchronous AI commentary after scoring without failing scoring", async () => {
        mockProvider.delayMs = 120;

        const result = await recordBall(
            inningsId,
            recordBallSchema.parse({ batterRuns: 2 }),
        );
        autoBallId = result.ball.id;
        expect(result.innings.totalRuns).toBe(12);

        const commentary = await waitFor(async () => {
            const record = await prisma.aICommentary.findUnique({
                where: { ballId: autoBallId },
            });
            return record;
        });
        expect(commentary.content).toContain("Mock AI commentary");
        expect(mockProvider.calls).toHaveLength(1);
        expect(mockProvider.calls[0]?.operation).toBe("ball_commentary");
        expect(capturedEvents.some((event) => event.event === "ai:commentary:generated")).toBe(
            true,
        );
        mockProvider.delayMs = 0;
    });
});
