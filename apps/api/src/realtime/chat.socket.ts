import type { Server, Socket } from "socket.io";

import { prisma } from "../lib/prisma.js";
import { ChatError } from "../modules/chat/chat.errors.js";
import {
    chatMatchParamsSchema,
    sendChatMessageSchema,
} from "../modules/chat/chat.schema.js";
import { createChatMessage } from "../modules/chat/chat.service.js";

type Ack = (response: unknown) => void;

interface SocketAuth {
    userId: string;
    role: string;
}

function getAck(callback: unknown): Ack | undefined {
    return typeof callback === "function" ? (callback as Ack) : undefined;
}

function getAuth(socket: Socket): SocketAuth | null {
    return (socket.data.auth as SocketAuth | undefined) ?? null;
}

function getMatchIdFromPayload(payload: unknown): unknown {
    if (typeof payload === "string") return payload;
    if (typeof payload === "object" && payload !== null && "matchId" in payload) {
        return (payload as { matchId?: unknown }).matchId;
    }
    return undefined;
}

function socketError(error: unknown) {
    if (error instanceof ChatError) {
        return { code: error.code, message: error.message };
    }

    if (
        typeof error === "object" &&
        error !== null &&
        "issues" in error
    ) {
        return {
            code: "VALIDATION_ERROR",
            message: "Request validation failed",
        };
    }

    return {
        code: "INTERNAL_ERROR",
        message: "Unable to process chat request",
    };
}

function emitChatError(socket: Socket, event: string, error: unknown) {
    const normalized = socketError(error);
    socket.emit("chat:error", {
        event,
        ...normalized,
    });
    return normalized;
}

export function registerChatSocket(_io: Server, socket: Socket) {
    socket.on("chat:join", async (payload: unknown, callback?: unknown) => {
        const ack = getAck(callback);

        try {
            const parsed = chatMatchParamsSchema.parse({
                matchId: getMatchIdFromPayload(payload),
            });
            const match = await prisma.match.findUnique({
                where: { id: parsed.matchId },
                select: { id: true },
            });

            if (!match) {
                throw new ChatError("Match not found", 404, "MATCH_NOT_FOUND");
            }

            await socket.join(`chat:${parsed.matchId}`);
            socket.data.currentChatMatchId = parsed.matchId;

            ack?.({
                success: true,
                message: "Joined chat room",
                matchId: parsed.matchId,
            });
        } catch (error) {
            const normalized = emitChatError(socket, "chat:join", error);
            ack?.({ success: false, error: normalized });
        }
    });

    socket.on("chat:leave", async (payload: unknown, callback?: unknown) => {
        const ack = getAck(callback);
        const requested = getMatchIdFromPayload(payload);
        const current = socket.data.currentChatMatchId as string | undefined;
        const parsed = chatMatchParamsSchema.safeParse({
            matchId: requested ?? current,
        });

        if (!parsed.success) {
            const normalized = emitChatError(socket, "chat:leave", parsed.error);
            ack?.({ success: false, error: normalized });
            return;
        }

        await socket.leave(`chat:${parsed.data.matchId}`);
        if (current === parsed.data.matchId) {
            delete socket.data.currentChatMatchId;
        }

        ack?.({
            success: true,
            message: "Left chat room",
            matchId: parsed.data.matchId,
        });
    });

    socket.on("chat:send", async (payload: unknown, callback?: unknown) => {
        const ack = getAck(callback);
        const auth = getAuth(socket);

        if (!auth) {
            const normalized = emitChatError(
                socket,
                "chat:send",
                new ChatError(
                    "Authentication required",
                    401,
                    "UNAUTHORIZED",
                ),
            );
            ack?.({ success: false, error: normalized });
            return;
        }

        let joinedBeforeSend = false;

        try {
            const currentMatchId = socket.data.currentChatMatchId as
                | string
                | undefined;
            let matchIdInput: unknown;
            let textInput: unknown;

            if (typeof payload === "string") {
                matchIdInput = currentMatchId;
                textInput = payload;
            } else if (typeof payload === "object" && payload !== null) {
                const record = payload as {
                    matchId?: unknown;
                    text?: unknown;
                };
                matchIdInput = record.matchId ?? currentMatchId;
                textInput = record.text;
            }

            const params = chatMatchParamsSchema.parse({
                matchId: matchIdInput,
            });
            const input = sendChatMessageSchema.parse({ text: textInput });
            const match = await prisma.match.findUnique({
                where: { id: params.matchId },
                select: { id: true },
            });

            if (!match) {
                throw new ChatError("Match not found", 404, "MATCH_NOT_FOUND");
            }

            await socket.join(`chat:${params.matchId}`);
            joinedBeforeSend = true;
            const message = await createChatMessage(
                auth.userId,
                params.matchId,
                input,
            );
            socket.data.currentChatMatchId = params.matchId;

            ack?.({
                success: true,
                message,
                data: message,
            });
        } catch (error) {
            if (joinedBeforeSend) {
                const current = socket.data.currentChatMatchId as
                    | string
                    | undefined;
                if (current && current === getMatchIdFromPayload(payload)) {
                    delete socket.data.currentChatMatchId;
                }
            }
            const normalized = emitChatError(socket, "chat:send", error);
            ack?.({ success: false, error: normalized });
        }
    });
}
