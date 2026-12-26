import type { Socket } from "socket.io";

type Ack = (response: unknown) => void;

function getAck(callback: unknown): Ack | undefined {
    return typeof callback === "function" ? (callback as Ack) : undefined;
}

export function registerNotificationSocket(socket: Socket) {
    const auth = socket.data.auth as
        | { userId: string; role: string }
        | null
        | undefined;

    socket.on(
        "notification:join",
        async (_payload: unknown, callback?: unknown) => {
            const ack = getAck(callback);

            if (!auth?.userId) {
                const response = {
                    success: false,
                    error: {
                        code: "UNAUTHORIZED",
                        message: "Authentication required",
                    },
                };
                socket.emit("notification:error", response.error);
                ack?.(response);
                return;
            }

            await socket.join(`user:${auth.userId}`);
            ack?.({
                success: true,
                message: "Subscribed to notifications",
            });
        },
    );

    socket.on(
        "notification:leave",
        async (_payload: unknown, callback?: unknown) => {
            const ack = getAck(callback);

            if (!auth?.userId) {
                const response = {
                    success: false,
                    error: {
                        code: "UNAUTHORIZED",
                        message: "Authentication required",
                    },
                };
                socket.emit("notification:error", response.error);
                ack?.(response);
                return;
            }

            await socket.leave(`user:${auth.userId}`);
            ack?.({
                success: true,
                message: "Unsubscribed from notifications",
            });
        },
    );
}
