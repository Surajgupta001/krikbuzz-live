"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
    Activity,
    ArrowRight,
    BarChart3,
    Bot,
    MessageCircle,
    Radio,
    Sparkles,
    Target,
    Trophy,
    Users,
} from "lucide-react";

import { apiFetch } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import { MatchCard } from "@/components/match-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { Match } from "@/lib/types";

const features = [
    {
        title: "Live scoring, ball by ball",
        description: "Follow runs, wickets, extras, partnerships and over-by-over momentum as it happens.",
        icon: Radio,
        href: "/matches",
        accent: "text-emerald-400 bg-emerald-500/10",
    },
    {
        title: "Deep cricket statistics",
        description: "Player careers, team records and sortable leaderboards across T20, ODI and Test cricket.",
        icon: BarChart3,
        href: "/statistics",
        accent: "text-sky-400 bg-sky-500/10",
    },
    {
        title: "Predictions & fan chat",
        description: "Back your winner, see the crowd split, join live match chat and send reactions.",
        icon: Target,
        href: "/predictions",
        accent: "text-amber-400 bg-amber-500/10",
    },
    {
        title: "Grounded AI match centre",
        description: "AI commentary, innings summaries, match insights and Ask the Match — grounded in real data.",
        icon: Bot,
        href: "/matches",
        accent: "text-violet-400 bg-violet-500/10",
    },
];

export default function HomePage() {
    const { user } = useAuth();
    const [matches, setMatches] = useState<Match[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const response = await apiFetch<{ data: Match[] }>("/api/matches?limit=6&page=1");
                if (active) setMatches(response.data);
            } catch {
                if (active) setMatches([]);
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, []);

    const liveMatches = matches.filter((match) => match.status === "LIVE");
    const upcomingMatches = matches.filter((match) => match.status === "SCHEDULED");
    const featured = [...liveMatches, ...upcomingMatches, ...matches.filter((m) => m.status === "COMPLETED")].slice(0, 3);

    return (
        <main>
            <section className="pitch-glow border-b border-border">
                <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
                    <div className="mx-auto max-w-3xl text-center">
                        <Badge variant="outline" className="border-primary/30 bg-primary/10 px-3 py-1 text-primary">
                            <Sparkles className="mr-1 h-3 w-3" /> The complete cricket companion
                        </Badge>
                        <h1 className="mt-6 text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
                            Every ball. Every moment.
                            <span className="block text-primary">Live.</span>
                        </h1>
                        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                            Krikbuzz Live brings you real-time scores, ball-by-ball commentary, deep statistics, fan
                            predictions, live chat and AI match intelligence — all in one place.
                        </p>
                        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                            <Button size="lg" className="h-11 px-5 font-bold" nativeButton={false} render={<Link href="/matches" />}>
                                Explore matches <ArrowRight className="h-4 w-4" />
                            </Button>
                            {user ? (
                                <Button size="lg" variant="outline" className="h-11 px-5" nativeButton={false} render={<Link href="/dashboard" />}>
                                    Open dashboard
                                </Button>
                            ) : (
                                <Button size="lg" variant="outline" className="h-11 px-5" nativeButton={false} render={<Link href="/signup" />}>
                                    Join the community
                                </Button>
                            )}
                        </div>

                        <div className="mt-10 grid grid-cols-3 gap-3 sm:gap-5">
                            {[
                                { label: "Live scoring", value: "Ball-by-ball" },
                                { label: "Formats", value: "T20 · ODI · Test" },
                                { label: "Match AI", value: "Data-grounded" },
                            ].map((item) => (
                                <div key={item.label} className="rounded-xl border border-border bg-card/60 px-2 py-4 backdrop-blur sm:px-4">
                                    <p className="text-sm font-black text-primary sm:text-base">{item.value}</p>
                                    <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground sm:text-xs">
                                        {item.label}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
                <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">Match centre</p>
                        <h2 className="mt-1.5 text-2xl font-black sm:text-3xl">Live & featured matches</h2>
                        <p className="mt-1.5 text-sm text-muted-foreground">
                            Catch what&apos;s happening now or pick an upcoming game to follow.
                        </p>
                    </div>
                    <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/matches" />}>
                        View all matches <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                </div>

                {loading ? (
                    <div className="grid gap-4 md:grid-cols-3">
                        {Array.from({ length: 3 }).map((_, index) => (
                            <Skeleton key={index} className="h-56 w-full rounded-2xl" />
                        ))}
                    </div>
                ) : featured.length > 0 ? (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {featured.map((match) => (
                            <MatchCard key={match.id} match={match} />
                        ))}
                    </div>
                ) : (
                    <Card className="border-dashed">
                        <CardContent className="py-12 text-center">
                            <Trophy className="mx-auto h-9 w-9 text-primary" />
                            <h3 className="mt-3 font-bold">No matches scheduled yet</h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Check back soon, or sign in as an administrator to set up the first fixture.
                            </p>
                        </CardContent>
                    </Card>
                )}
            </section>

            <section className="border-y border-border bg-muted/25">
                <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
                    <div className="mx-auto max-w-2xl text-center">
                        <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">Built for every fan</p>
                        <h2 className="mt-2 text-3xl font-black tracking-tight">Everything from toss to result</h2>
                        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                            One connected experience for live action, numbers, community and AI question answering.
                        </p>
                    </div>
                    <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {features.map((feature) => (
                            <Link key={feature.title} href={feature.href}>
                                <Card className="h-full transition-colors hover:border-primary/40">
                                    <CardContent className="p-5">
                                        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${feature.accent}`}>
                                            <feature.icon className="h-5 w-5" />
                                        </span>
                                        <h3 className="mt-4 font-bold">{feature.title}</h3>
                                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                            {feature.description}
                                        </p>
                                    </CardContent>
                                </Card>
                            </Link>
                        ))}
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
                <div className="grid items-center gap-8 rounded-3xl border border-border bg-card p-7 sm:p-10 lg:grid-cols-2">
                    <div>
                        <Badge variant="secondary">For the community</Badge>
                        <h2 className="mt-4 text-3xl font-black tracking-tight">
                            More than a scoreboard.
                        </h2>
                        <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
                            Predict the winner before the first ball, react to every boundary, talk cricket with
                            fellow fans and see how your engagement stacks up over time.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-2">
                            <Button nativeButton={false} render={<Link href="/predictions" />}>
                                <Target className="h-4 w-4" /> Make a prediction
                            </Button>
                            <Button variant="outline" nativeButton={false} render={<Link href="/statistics" />}>
                                <BarChart3 className="h-4 w-4" /> Explore leaderboards
                            </Button>
                        </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {[
                            { icon: Activity, title: "Realtime sync", text: "Scores and chat update live over one managed socket connection." },
                            { icon: MessageCircle, title: "Match chat", text: "Join the conversation, mention the moment, report abuse." },
                            { icon: Users, title: "Teams & squads", text: "Browse every team and player profile with verified career stats." },
                            { icon: BarChart3, title: "Sortable records", text: "Batting, bowling and fielding leaderboards by format." },
                        ].map((item) => (
                            <div key={item.title} className="rounded-2xl border border-border bg-background/60 p-4">
                                <item.icon className="h-5 w-5 text-primary" />
                                <h3 className="mt-3 text-sm font-bold">{item.title}</h3>
                                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.text}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </main>
    );
}

