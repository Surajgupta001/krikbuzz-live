"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

import { AuthProvider } from "@/components/auth-provider";
import { SocketProvider } from "@/components/socket-provider";
import { Toaster } from "@/components/ui/sonner";

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <NextThemesProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
        >
            <AuthProvider>
                <SocketProvider>
                    {children}
                    <Toaster richColors closeButton position="top-right" />
                </SocketProvider>
            </AuthProvider>
        </NextThemesProvider>
    );
}
