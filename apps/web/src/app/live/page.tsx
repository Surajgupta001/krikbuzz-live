"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, RefreshCw, Trophy, Users } from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { MatchCard, LivePill } from "@/components/match-card";
import { EmptyState, ErrorState, LoadingState, PageHeading } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Match } from "@/lib/types";

export default function LivePage() {
    const { user } = useAuth();
    const [matches, setMatches] = useState<Match[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadMatches = async () => {
        setLoading(true);
        setError("");
        try {
            const response = await apiFetch<{ data: Match[] }>("/api/matches?status=LIVE&limit=50&page=1");
            setMatches(response.data);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load live matches"));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadMatches();
    }, []);

    const liveMatches = matches.filter((m) => m.status === "LIVE");

    if (loading && matches.length === 0) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 animate-in fade-in duration-300">
                <LoadingState label="Loading live matches" rows={3} />
            </main>
        );
    }

    if (error) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 animate-in fade-in duration-300">
                <ErrorState message={error} onRetry={() => void loadMatches()} />
            </main>
        );
    }

    return (
        <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 sm:py-10 animate-in fade-in duration-300">
            <PageHeading
                eyebrow="Live cricket"
                title="Live matches"
                description="Follow all matches currently in progress with real-time scores, commentary, and fan engagement."
            >
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="outline"
                        onClick={() => void loadMatches()}
                        disabled={loading}
                        className="focus-ring"
                    >
                        <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
                        Refresh
                    </Button>
                    {user && (
                        <Button nativeButton={false} render={<Link href="/predictions" />} className="focus-ring">
                            <Users className="h-4 w-4" /> Make predictions
                        </Button>
                    )}
                </div>
            </PageHeading>

            <div className="flex items-center justify-between mb-4">
                <div>
                    <LivePill />
                    <p className="text-sm text-muted-foreground">
                        {liveMatches.length} match{liveMatches.length !== 1 ? "es" : ""} live now
                    </p>
                </div>
                <Badge variant="outline" className="focus-ring">Real-time updates</Badge>
            </div>

            {liveMatches.length === 0 ? (
                <EmptyState
                    title="No live matches right now"
                    description="There are no matches currently in progress. Check the upcoming fixtures or explore completed results."
                    icon={<Activity className="h-5 w-5" />}
                    action={
                        <Button nativeButton={false} render={<Link href="/matches" />} className="focus-ring">
                            <ArrowRight className="h-3.5 w-3.5" /> Browse all matches
                        </Button>
                    }
                />
            ) : (
                <section className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {liveMatches.map((match) => (
                            <MatchCard key={match.id} match={match} className="card-hover" />
                        ))}
                    </div>
                    <Trophy className="mx-auto h-12 w-12 text-primary/20 mt-8" />
                </section>
            )}
        </main>
    );
}
