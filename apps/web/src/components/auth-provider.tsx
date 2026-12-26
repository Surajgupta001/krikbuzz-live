"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { apiFetch, ApiError } from "@/lib/api";
import type { User } from "@/lib/types";

interface AuthContextValue {
    user: User | null;
    loading: boolean;
    refresh: () => Promise<User | null>;
    login: (email: string, password: string) => Promise<User>;
    signup: (input: { name: string; email: string; password: string }) => Promise<User>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    const refresh = useCallback(async () => {
        try {
            const response = await apiFetch<{ user: User }>("/api/auth/me");
            setUser(response.user);
            return response.user;
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
                setUser(null);
            }
            return null;
        }
    }, []);

    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const response = await apiFetch<{ user: User }>("/api/auth/me");
                if (active) setUser(response.user);
            } catch {
                if (active) setUser(null);
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, []);

    const login = useCallback(async (email: string, password: string) => {
        const response = await apiFetch<{ token: string; user: User }>("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password }),
        });
        setUser(response.user);
        return response.user;
    }, []);

    const signup = useCallback(async (input: { name: string; email: string; password: string }) => {
        const response = await apiFetch<{ token: string; user: User }>("/api/auth/signup", {
            method: "POST",
            body: JSON.stringify(input),
        });
        setUser(response.user);
        return response.user;
    }, []);

    const logout = useCallback(async () => {
        try {
            await apiFetch("/api/auth/logout", { method: "POST" });
        } finally {
            setUser(null);
        }
    }, []);

    const value = useMemo(
        () => ({ user, loading, refresh, login, signup, logout }),
        [user, loading, refresh, login, signup, logout],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used inside AuthProvider");
    return context;
}
