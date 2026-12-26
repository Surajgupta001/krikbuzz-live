import type { Server } from "socket.io";

import { logger } from "../lib/logger.js";

let socketServer: Server | null = null;

export function setEmitterServer(server: Server | null) {
    socketServer = server;
}

function emitToRoom(room: string, event: string, payload: unknown) {
    if (!socketServer) {
        logger.warn({ room, event }, "Socket.IO not initialized; event not broadcast");
        return;
    }

    socketServer.to(room).emit(event, payload);
}

export function emitToMatch(
    matchId: string,
    event: string,
    payload: unknown,
) {
    emitToRoom(`match:${matchId}`, event, payload);
}

export function emitToChat(
    matchId: string,
    event: string,
    payload: unknown,
) {
    emitToRoom(`chat:${matchId}`, event, payload);
}

export function emitToUser(userId: string, event: string, payload: unknown) {
    emitToRoom(`user:${userId}`, event, payload);
}
