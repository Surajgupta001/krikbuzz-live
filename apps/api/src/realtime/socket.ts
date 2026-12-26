import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { Redis } from "ioredis";

import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";
import { Role } from "../generated/prisma/client.js";
import { verifyAccessToken } from "../modules/auth/token.service.js";
import { registerChatSocket } from "./chat.socket.js";
import { registerEngagementSocket } from "./engagement.socket.js";
import { registerNotificationSocket } from "./notification.socket.js";
import { setEmitterServer } from "./emitters.js";

let io: Server | null = null;
let pubClient: Redis | null = null;
let subClient: Redis | null = null;

function extractAuthToken(socket: {
    handshake: {
        auth?: Record<string, unknown>;
        headers: Record<string, string | string[] | undefined>;
    };
}): string | null {
    const authToken = socket.handshake.auth?.token;
    if (typeof authToken === "string" && authToken.trim()) {
        return authToken.trim();
    }

    const authorization = socket.handshake.headers.authorization;
    if (typeof authorization === "string") {
        const match = authorization.match(/^Bearer\s+(.+)$/i);
        if (match?.[1]?.trim()) {
            return match[1].trim();
        }
    }

    const cookieHeader = socket.handshake.headers.cookie;
    if (typeof cookieHeader === "string" && cookieHeader.trim()) {
        for (const part of cookieHeader.split(";")) {
            const [rawName, ...rawValue] = part.trim().split("=");
            if (rawName === "krikbuzz_access") {
                const value = rawValue.join("=");
                if (value) {
                    try {
                        return decodeURIComponent(value);
                    } catch {
                        return value;
                    }
                }
            }
        }
    }

    return null;
}

export function initializeSocket(server: HttpServer) {
    pubClient = new Redis(env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
    });
    subClient = pubClient.duplicate();

    const socketServer = new Server(server, {
        adapter: createAdapter(pubClient, subClient),
        cors: {
            origin: env.WEB_ORIGIN,
            credentials: true,
        },
        transports: ["websocket", "polling"],
    });
    io = socketServer;
    setEmitterServer(socketServer);

    socketServer.use(async (socket, next) => {
        const token = extractAuthToken(socket);
        if (!token) {
            socket.data.auth = null;
            next();
            return;
        }

        try {
            const payload = await verifyAccessToken(token);
            if (
                typeof payload.sub !== "string" ||
                payload.sub.length === 0 ||
                (payload.role !== Role.FAN && payload.role !== Role.ADMIN)
            ) {
                throw new Error("Invalid token payload");
            }

            const user = await prisma.user.findUnique({
                where: { id: payload.sub },
                select: { id: true, role: true },
            });

            if (!user || user.role !== payload.role) {
                throw new Error("User not found");
            }

            const auth = { userId: user.id, role: user.role };
            socket.data.auth = auth;
            await socket.join(`user:${user.id}`);
            next();
        } catch {
            next(new Error("Authentication failed"));
        }
    });

    socketServer.on("connection", (socket) => {
        logger.info(
            { socketId: socket.id, userId: socket.data.auth?.userId ?? null },
            "Socket client connected",
        );

        registerChatSocket(socketServer, socket);
        registerEngagementSocket(socketServer, socket);
        registerNotificationSocket(socket);

        socket.on("match:join", async (matchId: unknown, callback?: unknown) => {
            try {
                if (
                    typeof matchId !== "string" ||
                    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(matchId)
                ) {
                    if (typeof callback === "function") {
                        callback({
                            success: false,
                            message: "Invalid match ID",
                        });
                    }
                    return;
                }

                const match = await prisma.match.findUnique({
                    where: { id: matchId },
                    include: {
                        teamARecord: true,
                        teamBRecord: true,
                        innings: {
                            orderBy: { inningsNumber: "asc" },
                            include: {
                                battingTeam: true,
                                bowlingTeam: true,
                                striker: true,
                                nonStriker: true,
                                currentBowler: true,
                            },
                        },
                    },
                });

                if (!match) {
                    if (typeof callback === "function") {
                        callback({
                            success: false,
                            message: "Match not found",
                        });
                    }
                    return;
                }

                const room = `match:${matchId}`;

                await socket.join(room);

                if (typeof callback === "function") {
                    callback({
                        success: true,
                        message: "Joined match room",
                        match,
                    });
                }

                logger.info(
                    { socketId: socket.id, matchId },
                    "Client joined match room",
                );
            } catch (error) {
                logger.error({ error, matchId }, "Socket match join failed");

                if (typeof callback === "function") {
                    callback({
                        success: false,
                        message: "Unable to join match room",
                    });
                }
            }
        });

        socket.on("match:leave", async (matchId: unknown) => {
            if (typeof matchId !== "string") return;

            await socket.leave(`match:${matchId}`);

            logger.info(
                { socketId: socket.id, matchId },
                "Client left match room",
            );
        });

        socket.on("disconnect", (reason) => {
            logger.info(
                { socketId: socket.id, reason },
                "Socket client disconnected",
            );
        });
    });

    logger.info("Socket.IO initialized");

    return socketServer;
}

export function getIO(): Server {
    if (!io) {
        throw new Error("Socket.IO has not been initialized");
    }

    return io;
}

export { emitToChat, emitToMatch, emitToUser } from "./emitters.js";

export async function closeSocket() {
    if (!io) return;

    const currentIO = io;
    io = null;
    setEmitterServer(null);

    await Promise.all([
        new Promise<void>((resolve) => {
            currentIO.close(() => resolve());
        }),
        pubClient ? pubClient.quit() : Promise.resolve(),
        subClient ? subClient.quit() : Promise.resolve(),
    ]);

    pubClient = null;
    subClient = null;
}
