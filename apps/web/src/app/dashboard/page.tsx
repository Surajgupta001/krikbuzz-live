"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    Activity,
    ArrowRight,
    BarChart3,
    Bell,
    Bot,
    CalendarDays,
    CheckCircle2,
    MessageCircle,
    ShieldCheck,
    Target,
    TrendingUp,
    Trophy,
    Users,
    XCircle,
} from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatRelativeTime, predictionStatusLabel } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { MatchCard, StatusBadge } from "@/components/match-card";
import { ErrorState, LoadingState, PageHeading } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { EngagementOverview, Match, NotificationItem, Prediction, PredictionStats } from "@/lib/types";

export default function DashboardPage() {
    const router = useRouter();
    const { user, loading: authLoading } = useAuth();
    const [matches, setMatches] = useState<Match[]>([]);
    const [predictions, setPredictions] = useState<Prediction[]>([]);
    const [predictionStats, setPredictionStats] = useState<PredictionStats | null>(null);
    const [engagement, setEngagement] = useState<EngagementOverview | null>(null);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [matchResponse, predictionResponse, engagementResponse, notificationResponse] = await Promise.all([
                apiFetch<{ data: Match[] }>("/api/matches?limit=8&page=1"),
                apiFetch<{ predictions: Prediction[]; statistics: PredictionStats }>("/api/predictions/me").catch(() => null),
                apiFetch<{ data: EngagementOverview }>("/api/engagement/me").catch(() => null),
                apiFetch<{ data: NotificationItem[] }>("/api/notifications?limit=5&page=1").catch(() => null),
            ]);
            setMatches(matchResponse.data);
            setPredictions(predictionResponse?.predictions ?? []);
            setPredictionStats(predictionResponse?.statistics ?? null);
            setEngagement(engagementResponse?.data ?? null);
            setNotifications(notificationResponse?.data ?? []);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load your dashboard"));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!authLoading && !user) {
            router.replace("/login");
            return;
        }
        if (user) void load();
    }, [authLoading, user, router, load]);

    if (authLoading || !user) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
                <LoadingState label="Loading your dashboard" rows={4} />
            </main>
        );
    }

    const liveMatches = matches.filter((match) => match.status === "LIVE");
    const upcomingMatches = matches.filter((match) => match.status === "SCHEDULED").slice(0, 4);
    const stats = predictionStats;

    return (
        <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
            <PageHeading
                eyebrow="Your cricket centre"
                title={`Welcome back, ${user.name.split(" ")[0]}`}
                description="Your matches, predictions, engagement and quick actions — all in one place."
            >
                <Button variant="outline" nativeButton={false} render={<Link href="/matches" />}>
                    <Activity className="h-4 w-4" /> All matches
                </Button>
                <Button nativeButton={false} render={<Link href="/predictions" />}>
                    <Target className="h-4 w-4" /> Predictions
                </Button>
            </PageHeading>

            {error && <ErrorState message={error} onRetry={() => void load()} />}

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                    {
                        label: "Prediction accuracy",
                        value: stats ? `${stats.predictionAccuracy}%` : "—",
                        sub: stats ? `${stats.correctPredictions} correct of ${stats.settledPredictions} settled` : "Make your first pick",
                        icon: Target,
                        accent: "text-primary bg-primary/10",
                    },
                    {
                        label: "Predictions made",
                        value: stats?.totalPredictions ?? predictions.length,
                        sub: stats ? `${stats.pendingPredictions} pending` : "Across all matches",
                        icon: TrendingUp,
                        accent: "text-sky-400 bg-sky-500/10",
                    },
                    {
                        label: "Engagement actions",
                        value: engagement?.totalEngagementActions ?? 0,
                        sub: `${engagement?.totalChatMessages ?? 0} chat · ${engagement?.reactionsSent ?? 0} reactions`,
                        icon: MessageCircle,
                        accent: "text-violet-400 bg-violet-500/10",
                    },
                    {
                        label: "Role",
                        value: user.role,
                        sub: user.role === "ADMIN" ? "Scoring & moderation access" : "Fan account",
                        icon: ShieldCheck,
                        accent: "text-amber-400 bg-amber-500/10",
                    },
                ].map((item) => (
                    <Card key={item.label}>
                        <CardContent className="p-5">
                            <div className="flex items-start justify-between">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        {item.label}
                                    </p>
                                    <p className="mt-2 text-3xl font-black">{item.value}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{item.sub}</p>
                                </div>
                                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.accent}`}>
                                    <item.icon className="h-5 w-5" />
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </section>

            <div className="grid gap-6 lg:grid-cols-3">
                <section className="space-y-4 lg:col-span-2">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-xl font-black">Live now</h2>
                            <p className="text-sm text-muted-foreground">Jump straight into the action.</p>
                        </div>
                        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/matches" />}>
                            View all <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                    </div>
                    {loading ? (
                        <LoadingState rows={2} />
                    ) : liveMatches.length === 0 ? (
                        <Card className="border-dashed">
                            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
                                <Activity className="h-7 w-7 text-primary" />
                                <p className="font-semibold">No live matches right now</p>
                                <p className="text-sm text-muted-foreground">
                                    Check the upcoming fixtures or explore completed results.
                                </p>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid gap-4 sm:grid-cols-2">
                            {liveMatches.slice(0, 4).map((match) => (
                                <MatchCard key={match.id} match={match} />
                            ))}
                        </div>
                    )}

                    <div className="flex items-center justify-between pt-2">
                        <div>
                            <h2 className="text-xl font-black">Upcoming fixtures</h2>
                            <p className="text-sm text-muted-foreground">Plan your predictions before the toss.</p>
                        </div>
                        <CalendarDays className="h-5 w-5 text-primary" />
                    </div>
                    {loading ? (
                        <LoadingState rows={2} />
                    ) : upcomingMatches.length === 0 ? (
                        <Card className="border-dashed">
                            <CardContent className="py-8 text-center text-sm text-muted-foreground">
                                No upcoming matches scheduled.
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="space-y-3">
                            {upcomingMatches.map((match) => (
                                <Link key={match.id} href={`/matches/${match.id}`}>
                                    <Card className="transition-colors hover:border-primary/40">
                                        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <StatusBadge status={match.status} />
                                                    <Badge variant="secondary">{match.format}</Badge>
                                                </div>
                                                <p className="mt-2 truncate font-bold">{match.title}</p>
                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                    {match.teamA} vs {match.teamB} · {match.venue || "Venue TBA"}
                                                </p>
                                            </div>
                                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                                        </CardContent>
                                    </Card>
                                </Link>
                            ))}
                        </div>
                    )}
                </section>

                <aside className="space-y-5">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Target className="h-4 w-4 text-primary" /> Prediction form
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {stats && (
                                <>
                                    <div className="grid grid-cols-3 gap-2 text-center">
                                        <div className="rounded-lg bg-primary/10 p-2">
                                            <p className="text-lg font-black text-primary">{stats.correctPredictions}</p>
                                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Correct</p>
                                        </div>
                                        <div className="rounded-lg bg-destructive/10 p-2">
                                            <p className="text-lg font-black text-destructive">{stats.incorrectPredictions}</p>
                                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Wrong</p>
                                        </div>
                                        <div className="rounded-lg bg-muted p-2">
                                            <p className="text-lg font-black">{stats.pendingPredictions}</p>
                                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Pending</p>
                                        </div>
                                    </div>
                                </>
                            )}
                            {predictions.slice(0, 3).map((prediction) => (
                                <Link
                                    key={prediction.id}
                                    href={`/matches/${prediction.matchId}`}
                                    className="block rounded-lg border border-border p-3 transition-colors hover:border-primary/40"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="truncate text-xs font-semibold">{prediction.match.title}</p>
                                        <Badge
                                            variant="outline"
                                            className={
                                                prediction.status === "CORRECT"
                                                    ? "border-primary/30 text-primary"
                                                    : prediction.status === "INCORRECT"
                                                      ? "border-destructive/30 text-destructive"
                                                      : ""
                                            }
                                        >
                                            {prediction.status === "CORRECT" ? (
                                                <CheckCircle2 className="h-3 w-3" />
                                            ) : prediction.status === "INCORRECT" ? (
                                                <XCircle className="h-3 w-3" />
                                            ) : null}
                                            {predictionStatusLabel(prediction.status)}
                                        </Badge>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Picked {prediction.predictedWinner.name}
                                    </p>
                                </Link>
                            ))}
                            {predictions.length === 0 && (
                                <p className="text-sm text-muted-foreground">
                                    You haven&apos;t made a prediction yet. Open any scheduled match to pick a winner.
                                </p>
                            )}
                            <Button variant="outline" size="sm" className="w-full" nativeButton={false} render={<Link href="/predictions" />}>
                                View prediction history
                            </Button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Bell className="h-4 w-4 text-primary" /> Latest notifications
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2">
                            {notifications.length === 0 ? (
                                <p className="text-sm text-muted-foreground">You&apos;re all caught up.</p>
                            ) : (
                                notifications.map((notification) => (
                                    <div
                                        key={notification.id}
                                        className={`rounded-lg border px-3 py-2.5 ${
                                            notification.isRead ? "border-border" : "border-primary/25 bg-primary/5"
                                        }`}
                                    >
                                        <p className="text-xs font-semibold">{notification.title}</p>
                                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                                            {notification.message}
                                        </p>
                                        <p className="mt-1 text-[10px] text-muted-foreground">
                                            {formatRelativeTime(notification.createdAt)}
                                        </p>
                                    </div>
                                ))
                            )}
                            <Button variant="ghost" size="sm" className="w-full" nativeButton={false} render={<Link href="/notifications" />}>
                                All notifications <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Trophy className="h-4 w-4 text-primary" /> Quick actions
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="grid grid-cols-2 gap-2">
                            {[
                                { href: "/statistics", label: "Statistics", icon: BarChart3 },
                                { href: "/teams", label: "Teams", icon: Users },
                                { href: "/players", label: "Players", icon: Users },
                                { href: "/profile", label: "Profile", icon: Bot },
                                ...(user.role === "ADMIN"
                                    ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }]
                                    : []),
                            ].map((item) => (
                                <Button
                                    key={item.href}
                                    variant="outline"
                                    className="justify-start"
                                    nativeButton={false} render={<Link href={item.href} />}
                                >
                                    <item.icon className="h-3.5 w-3.5" /> {item.label}
                                </Button>
                            ))}
                        </CardContent>
                    </Card>
                </aside>
            </div>

            {!loading && engagement && engagement.recentEngagementActivity.length > 0 && (
                <section>
                    <h2 className="mb-4 text-xl font-black">Recent engagement</h2>
                    <Card>
                        <CardContent className="divide-y divide-border p-0">
                            {engagement.recentEngagementActivity.slice(0, 8).map((activity) => (
                                <div key={`${activity.type}-${activity.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                            {activity.type === "PREDICTION" ? (
                                                <Target className="h-4 w-4" />
                                            ) : activity.type === "CHAT_MESSAGE" ? (
                                                <MessageCircle className="h-4 w-4" />
                                            ) : (
                                                <TrendingUp className="h-4 w-4" />
                                            )}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium">
                                                {activity.type === "PREDICTION"
                                                    ? `Prediction on ${activity.matchTitle}`
                                                    : activity.type === "CHAT_MESSAGE"
                                                      ? `Commented on ${activity.matchTitle}`
                                                      : `Reacted to ${activity.matchTitle}`}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {activity.type === "PREDICTION"
                                                    ? activity.status
                                                    : activity.type === "CHAT_MESSAGE"
                                                      ? activity.text
                                                      : activity.reaction}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="shrink-0 text-xs text-muted-foreground">
                                        {formatRelativeTime(activity.timestamp)}
                                    </span>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </section>
            )}
        </main>
    );
}

