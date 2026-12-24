import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js";

let io: Server | null = null;

export function initializeSocket(server: HttpServer) {
    io = new Server(server, {
        cors: {
            origin: env.WEB_ORIGIN,
            credentials: true,
        },
        transports: ["websocket", "polling"],
    });

    io.on("connection", (socket) => {
        logger.info({ socketId: socket.id }, "Socket client connected");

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

    return io;
}

export function getIO(): Server {
    if (!io) {
        throw new Error("Socket.IO has not been initialized");
    }

    return io;
}

export function emitToMatch(
    matchId: string,
    event: string,
    payload: unknown,
) {
    if (!io) {
        logger.warn(
            { matchId, event },
            "Socket.IO not initialized; event not broadcast",
        );
        return;
    }

    io.to(`match:${matchId}`).emit(event, payload);
}

export async function closeSocket() {
    if (!io) return;

    const currentIO = io;
    io = null;

    await new Promise<void>((resolve) => {
        currentIO.close(() => resolve());
    });
}