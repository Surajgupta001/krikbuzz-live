"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    Activity,
    ArrowRight,
    Award,
    CalendarDays,
    CheckCircle2,
    Clock,
    Mail,
    MessageCircle,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    Target,
    TrendingUp,
    UserRound,
    XCircle,
} from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import {
    formatDate,
    formatRelativeTime,
    predictionStatusLabel,
    reactionIcons,
    reactionLabels,
} from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import {
    AuthRequired,
    ErrorState,
    LoadingState,
    PageHeading,
} from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { EngagementOverview, PredictionStats, ReactionType } from "@/lib/types";

function ProfileContent() {
    const { user, loading: authLoading } = useAuth();
    const [engagement, setEngagement] = useState<EngagementOverview | null>(null);
    const [predictionStats, setPredictionStats] = useState<PredictionStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        if (!user) return;
        setLoading(true);
        setError("");
        try {
            const [engagementResponse, predictionResponse] = await Promise.all([
                apiFetch<{ data: EngagementOverview }>("/api/engagement/me"),
                apiFetch<{ statistics: PredictionStats }>("/api/predictions/me").catch(() => null),
            ]);
            setEngagement(engagementResponse.data);
            setPredictionStats(predictionResponse?.statistics ?? null);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load your profile activity"));
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        void load();
    }, [load]);

    if (authLoading) {
        return (
            <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
                <LoadingState label="Loading profile" rows={4} />
            </main>
        );
    }

    if (!user) {
        return (
            <main className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
                <PageHeading
                    eyebrow="Account"
                    title="Your profile"
                    description="View your account details, prediction record and engagement activity."
                />
                <AuthRequired description="Sign in to see your profile and activity." />
            </main>
        );
    }

    const reactions = (Object.keys(reactionLabels) as ReactionType[]).map((type) => ({
        type,
        count: engagement?.reactionBreakdown[type] ?? 0,
    }));
    const maxReaction = Math.max(1, ...reactions.map((item) => item.count));
    const activityItems = engagement?.recentEngagementActivity ?? [];

    return (
        <main className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-6 sm:py-10">
            <PageHeading
                eyebrow="Account"
                title="Your profile"
                description="Your account details, prediction accuracy and engagement across matches, chat and reactions."
            >
                <Button variant="outline" onClick={() => void load()} disabled={loading}>
                    <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
                </Button>
            </PageHeading>

            {error ? (
                <ErrorState message={error} onRetry={() => void load()} />
            ) : loading ? (
                <LoadingState label="Loading profile activity" rows={4} />
            ) : (
                <>
                    <section className="grid gap-5 lg:grid-cols-3">
                        <Card className="lg:col-span-1">
                            <CardContent className="flex flex-col items-center p-6 text-center">
                                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/15 text-2xl font-black text-primary">
                                    {user.name.slice(0, 2).toUpperCase()}
                                </span>
                                <h2 className="mt-3 text-xl font-black">{user.name}</h2>
                                <Badge variant={user.role === "ADMIN" ? "default" : "secondary"} className="mt-2">
                                    {user.role}
                                </Badge>
                                <div className="mt-5 w-full space-y-2 border-t border-border pt-4 text-left text-sm">
                                    <p className="flex items-center gap-2 text-muted-foreground">
                                        <Mail className="h-4 w-4 text-primary" />
                                        <span className="truncate">{user.email}</span>
                                    </p>
                                    <p className="flex items-center gap-2 text-muted-foreground">
                                        <CalendarDays className="h-4 w-4 text-primary" />
                                        Joined {formatDate(user.createdAt)}
                                    </p>
                                    <p className="flex items-center gap-2 text-muted-foreground">
                                        <ShieldCheck className="h-4 w-4 text-primary" />
                                        {user.role === "ADMIN"
                                            ? "Administrator access"
                                            : "Fan account"}
                                    </p>
                                </div>
                                <p className="mt-4 text-xs text-muted-foreground">
                                    Profile editing is not available in this version. Account details come from your sign-in profile.
                                </p>
                            </CardContent>
                        </Card>

                        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
                            {[
                                {
                                    label: "Engagement actions",
                                    value: engagement?.totalEngagementActions ?? 0,
                                    sub: `${engagement?.totalPredictions ?? 0} predictions · ${engagement?.totalChatMessages ?? 0} messages`,
                                    icon: Activity,
                                    tone: "text-primary bg-primary/10",
                                },
                                {
                                    label: "Prediction accuracy",
                                    value: `${predictionStats?.predictionAccuracy ?? engagement?.predictionAccuracy ?? 0}%`,
                                    sub: `${engagement?.correctPredictions ?? 0} correct of ${engagement?.settledPredictions ?? 0} settled`,
                                    icon: Target,
                                    tone: "text-sky-400 bg-sky-500/10",
                                },
                                {
                                    label: "Chat messages",
                                    value: engagement?.totalChatMessages ?? 0,
                                    sub: `${engagement?.deletedChatMessages ?? 0} deleted`,
                                    icon: MessageCircle,
                                    tone: "text-violet-400 bg-violet-500/10",
                                },
                                {
                                    label: "Reactions sent",
                                    value: engagement?.reactionsSent ?? 0,
                                    sub: `${engagement?.totalPredictions ?? 0} picks submitted`,
                                    icon: Sparkles,
                                    tone: "text-amber-400 bg-amber-500/10",
                                },
                            ].map((item) => (
                                <Card key={item.label}>
                                    <CardContent className="p-5">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                    {item.label}
                                                </p>
                                                <p className="mt-1.5 text-3xl font-black tabular-nums">{item.value}</p>
                                                <p className="mt-1 text-xs text-muted-foreground">{item.sub}</p>
                                            </div>
                                            <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", item.tone)}>
                                                <item.icon className="h-4 w-4" />
                                            </span>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </section>

                    <section className="grid gap-5 lg:grid-cols-3">
                        <Card className="lg:col-span-1">
                            <CardHeader>
                                <CardTitle className="text-base">Prediction breakdown</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <div className="flex items-center justify-between gap-2 rounded-lg bg-primary/10 p-3">
                                    <span className="flex items-center gap-2 font-semibold text-primary">
                                        <CheckCircle2 className="h-4 w-4" /> Correct
                                    </span>
                                    <span className="font-black tabular-nums">
                                        {predictionStats?.correctPredictions ?? engagement?.correctPredictions ?? 0}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 rounded-lg bg-destructive/10 p-3">
                                    <span className="flex items-center gap-2 font-semibold text-destructive">
                                        <XCircle className="h-4 w-4" /> Incorrect
                                    </span>
                                    <span className="font-black tabular-nums">
                                        {predictionStats?.incorrectPredictions ?? engagement?.incorrectPredictions ?? 0}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-500/10 p-3">
                                    <span className="flex items-center gap-2 font-semibold text-amber-400">
                                        <Clock className="h-4 w-4" /> Pending
                                    </span>
                                    <span className="font-black tabular-nums">
                                        {predictionStats?.pendingPredictions ?? engagement?.pendingPredictions ?? 0}
                                    </span>
                                </div>
                                <Button variant="outline" size="sm" className="w-full" nativeButton={false} render={<Link href="/predictions" />}>
                                    View prediction history <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                            </CardContent>
                        </Card>

                        <Card className="lg:col-span-2">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <TrendingUp className="h-4 w-4 text-primary" /> Reaction breakdown
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {reactions.map((item) => (
                                    <div key={item.type} className="space-y-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-semibold">
                                                {reactionIcons[item.type]} · {reactionLabels[item.type]}
                                            </span>
                                            <span className="tabular-nums text-muted-foreground">{item.count}</span>
                                        </div>
                                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-primary transition-all"
                                                style={{ width: `${(item.count / maxReaction) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                                <p className="pt-1 text-xs text-muted-foreground">
                                    Reaction totals are aggregated across matches.
                                </p>
                            </CardContent>
                        </Card>
                    </section>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Award className="h-4 w-4 text-primary" /> Recent engagement activity
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            {activityItems.length === 0 ? (
                                <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
                                    <UserRound className="h-7 w-7 text-primary" />
                                    <p className="font-semibold">No engagement activity yet</p>
                                    <p className="text-sm text-muted-foreground">
                                        Make a prediction, join match chat or react to a match to get started.
                                    </p>
                                    <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/matches" />}>
                                        Explore matches <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            ) : (
                                <div className="divide-y divide-border">
                                    {activityItems.map((item) => (
                                        <Link
                                            key={`${item.type}-${item.id}`}
                                            href={`/matches/${item.matchId}`}
                                            className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                                    {item.type === "PREDICTION" ? (
                                                        <Target className="h-4 w-4" />
                                                    ) : item.type === "CHAT_MESSAGE" ? (
                                                        <MessageCircle className="h-4 w-4" />
                                                    ) : (
                                                        <Sparkles className="h-4 w-4" />
                                                    )}
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-semibold">
                                                        {item.type === "PREDICTION"
                                                            ? `Predicted ${item.matchTitle}`
                                                            : item.type === "CHAT_MESSAGE"
                                                              ? `Chatted on ${item.matchTitle}`
                                                              : `Reacted to ${item.matchTitle}`}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {item.type === "PREDICTION"
                                                            ? `Status: ${predictionStatusLabel(item.status ?? "PENDING")}`
                                                            : item.type === "CHAT_MESSAGE"
                                                              ? item.text
                                                              : `${item.reaction ? reactionLabels[item.reaction] : "Reaction"}${item.count ? ` × ${item.count}` : ""}`}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground">
                                                <span>{formatRelativeTime(item.timestamp)}</span>
                                                <ArrowRight className="h-3.5 w-3.5" />
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </>
            )}
        </main>
    );
}

export default function ProfilePage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-10"><LoadingState rows={4} /></div>}>
            <ProfileContent />
        </Suspense>
    );
}

