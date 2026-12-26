"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { io, type Socket } from "socket.io-client";

import { SOCKET_URL } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";

export type SocketStatus = "connecting" | "connected" | "disconnected";

interface SocketContextValue {
    socket: Socket | null;
    status: SocketStatus;
    reconnect: () => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
    const { user, loading } = useAuth();
    const [socket, setSocket] = useState<Socket | null>(null);
    const [status, setStatus] = useState<SocketStatus>("connecting");
    const [reconnectKey, setReconnectKey] = useState(0);

    const userId = user?.id ?? null;

    useEffect(() => {
        if (loading) return;

        const instance = io(SOCKET_URL, {
            withCredentials: true,
            transports: ["websocket", "polling"],
            reconnection: true,
            reconnectionAttempts: Infinity,
            reconnectionDelay: 800,
            reconnectionDelayMax: 5000,
        });

        instance.on("connect", () => setStatus("connected"));
        instance.on("disconnect", () => setStatus("disconnected"));
        instance.on("connect_error", () => setStatus("disconnected"));

        setSocket(instance);
        setStatus(instance.connected ? "connected" : "connecting");

        return () => {
            instance.removeAllListeners();
            instance.disconnect();
            setSocket(null);
        };
    }, [loading, userId, reconnectKey]);

    const value = useMemo(
        () => ({
            socket,
            status,
            reconnect: () => setReconnectKey((current) => current + 1),
        }),
        [socket, status],
    );

    return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket(): SocketContextValue {
    const context = useContext(SocketContext);
    if (!context) throw new Error("useSocket must be used inside SocketProvider");
    return context;
}
