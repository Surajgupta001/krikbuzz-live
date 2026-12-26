import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";

import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { LoadingState } from "@/components/common";
import "./globals.css";

const geist = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

export const metadata: Metadata = {
    title: {
        default: "Krikbuzz Live | Live Cricket, Statistics, Predictions & AI",
        template: "%s | Krikbuzz Live",
    },
    description:
        "Follow live cricket scores, ball-by-ball commentary, statistics, fan predictions, community chat and grounded AI match insights.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body
                className={`${geist.variable} ${geistMono.variable} min-h-screen bg-background font-sans antialiased`}
            >
                <Providers>
                    <div className="flex min-h-screen flex-col">
                        <Suspense fallback={<LoadingState label="Loading navigation" rows={1} />}>
                            <SiteHeader />
                        </Suspense>
                        <div className="flex-1">{children}</div>
                        <SiteFooter />
                    </div>
                </Providers>
            </body>
        </html>
    );
}
