"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, ArrowRight } from "lucide-react";

import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, LoadingState, PageHeading } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import type { Match } from "@/lib/types";

export default function AIPage() {
    const router = useRouter();
    useAuth();
    const [matches, setMatches] = useState<Match[]>([]);
    const [loading, setLoading] = useState(true);
    const [error] = useState("");

    useEffect(() => {
        apiFetch<{ data: Match[] }>("/api/matches?limit=20&page=1")
            .then((response) => setMatches(response.data))
            .catch(() => setMatches([]))
            .finally(() => setLoading(false));
    }, []);
    if (loading && matches.length === 0) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 animate-in fade-in duration-300">
                <LoadingState label="Loading AI features" rows={3} />
            </main>
        );
    }

    if (error) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 animate-in fade-in duration-300">
                <ErrorState message={error} onRetry={() => window.location.reload()} />
            </main>
        );
    }

    return (
        <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10 animate-in fade-in duration-300">
            <PageHeading
                eyebrow="AI match centre"
                title="Grounded AI match intelligence"
                description="AI commentary, innings summaries, match insights and Ask the Match — all grounded in verified match data. No hallucinations, no made-up stats."
            >
                <Badge variant="outline" className="focus-ring">Data-grounded AI</Badge>
            </PageHeading>

            <section className="grid gap-6 md:grid-cols-3">
                <Card className="card-hover">
                    <CardHeader className="pb-4">
                        <CardTitle className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" /> Match insights
                        </CardTitle>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Batting momentum, bowling performance, team comparison and turning points.
                        </p>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid gap-3 md:grid-cols-2">
                            <Badge variant="outline" className="border-primary/30 text-primary focus-ring">Batting momentum</Badge>
                            <Badge variant="outline" className="border-primary/30 text-primary focus-ring">Bowling performance</Badge>
                            <Badge variant="outline" className="border-primary/30 text-primary focus-ring">Run rate comparison</Badge>
                            <Badge variant="outline" className="border-primary/30 text-primary focus-ring">Partnership impact</Badge>
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            className="w-full focus-ring"
                            disabled={matches.length === 0}
                            onClick={() => {
                                const liveMatch = matches[0];
                                if (liveMatch) {
                                    router.push(`/matches/${liveMatch.id}?tab=ai`);
                                }
                            }}
                        >
                            Open match insights <ArrowRight className="h-4 w-4" />
                        </Button>
                    </CardContent>
                </Card>
            </section>
        </main>
    );
}