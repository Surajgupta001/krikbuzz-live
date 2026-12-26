import type { Server, Socket } from "socket.io";

import { EngagementError } from "../modules/engagement/engagement.errors.js";
import {
    engagementMatchParamsSchema,
    sendReactionSchema,
} from "../modules/engagement/engagement.schema.js";
import { sendReaction } from "../modules/engagement/reactions.service.js";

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

function normalizeError(error: unknown) {
    if (error instanceof EngagementError) {
        return { code: error.code, message: error.message };
    }

    if (typeof error === "object" && error !== null && "issues" in error) {
        return {
            code: "VALIDATION_ERROR",
            message: "Request validation failed",
        };
    }

    return {
        code: "INTERNAL_ERROR",
        message: "Unable to process reaction",
    };
}

export function registerEngagementSocket(_io: Server, socket: Socket) {
    const handleReaction = async (payload: unknown, callback?: unknown) => {
        const ack = getAck(callback);
        const auth = getAuth(socket);

        if (!auth) {
            const error = {
                code: "UNAUTHORIZED",
                message: "Authentication required",
            };
            socket.emit("reaction:error", { event: "reaction:send", ...error });
            ack?.({ success: false, error });
            return;
        }

        try {
            if (typeof payload !== "object" || payload === null) {
                throw {
                    issues: [{ message: "Invalid reaction payload" }],
                };
            }

            const record = payload as {
                matchId?: unknown;
                reaction?: unknown;
                reactionType?: unknown;
                type?: unknown;
            };
            const params = engagementMatchParamsSchema.parse({
                matchId: record.matchId,
            });
            const input = sendReactionSchema.parse({
                reaction:
                    record.reaction ??
                    record.reactionType ??
                    record.type,
            });
            const data = await sendReaction(
                auth.userId,
                params.matchId,
                input.reaction,
            );

            ack?.({
                success: true,
                ...data,
                data,
            });
        } catch (error) {
            const normalized = normalizeError(error);
            socket.emit("reaction:error", {
                event: "reaction:send",
                ...normalized,
            });
            ack?.({ success: false, error: normalized });
        }
    };

    socket.on("reaction:send", handleReaction);
    socket.on("reaction:add", handleReaction);
}
