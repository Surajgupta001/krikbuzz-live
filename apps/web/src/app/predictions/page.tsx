"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    ArrowRight,
    CheckCircle2,
    Clock,
    RefreshCw,
    Target,
    TrendingUp,
    Trophy,
    XCircle,
} from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import {
    formatDate,
    matchFormatLabel,
    normalizePagination,
    predictionStatusLabel,
    resultTypeLabel,
} from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import {
    AuthRequired,
    EmptyState,
    ErrorState,
    LoadingState,
    PageHeading,
    PaginationControls,
} from "@/components/common";
import { StatusBadge } from "@/components/match-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Pagination, Prediction, PredictionStats, PredictionStatus } from "@/lib/types";

interface HistoryResponse {
    data: Prediction[];
    predictions: Prediction[];
    pagination: Pagination;
}

function predictionBadgeClass(status: PredictionStatus) {
    if (status === "CORRECT") return "border-primary/30 bg-primary/10 text-primary";
    if (status === "INCORRECT") return "border-destructive/30 bg-destructive/10 text-destructive";
    return "border-amber-500/30 bg-amber-500/10 text-amber-400";
}

function PredictionsContent() {
    const { user, loading: authLoading } = useAuth();
    const [statistics, setStatistics] = useState<PredictionStats | null>(null);
    const [predictions, setPredictions] = useState<Prediction[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [statusFilter, setStatusFilter] = useState<"ALL" | PredictionStatus>("ALL");
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!user) return;
        let active = true;
        apiFetch<{ statistics: PredictionStats }>("/api/predictions/me")
            .then((response) => {
                if (active) setStatistics(response.statistics);
            })
            .catch(() => {
                if (active) setStatistics(null);
            });
        return () => {
            active = false;
        };
    }, [user]);

    const loadHistory = useCallback(async () => {
        if (!user) return;
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams({ page: String(page), limit: "10" });
            if (statusFilter !== "ALL") params.set("status", statusFilter);
            const response = await apiFetch<HistoryResponse>(
                `/api/predictions/me/history?${params.toString()}`,
            );
            setPredictions(response.data);
            setPagination(normalizePagination(response.pagination));
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load your predictions"));
            setPredictions([]);
            setPagination(null);
        } finally {
            setLoading(false);
        }
    }, [user, page, statusFilter]);

    useEffect(() => {
        void loadHistory();
    }, [loadHistory]);

    if (authLoading) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
                <LoadingState label="Loading predictions" rows={4} />
            </main>
        );
    }

    if (!user) {
        return (
            <main className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
                <PageHeading
                    eyebrow="Match predictions"
                    title="Your predictions"
                    description="Sign in to predict match winners, track accuracy and see how your picks perform."
                />
                <AuthRequired description="Sign in to make predictions before scheduled match start times." />
            </main>
        );
    }

    const stats = statistics;
    const summaryCards = [
        {
            label: "Total predictions",
            value: stats?.totalPredictions ?? 0,
            sub: `${stats?.pendingPredictions ?? 0} pending`,
            icon: Target,
            tone: "text-primary bg-primary/10",
        },
        {
            label: "Correct",
            value: stats?.correctPredictions ?? 0,
            sub: "Settled winners",
            icon: CheckCircle2,
            tone: "text-primary bg-primary/10",
        },
        {
            label: "Incorrect",
            value: stats?.incorrectPredictions ?? 0,
            sub: `${stats?.settledPredictions ?? 0} settled total`,
            icon: XCircle,
            tone: "text-destructive bg-destructive/10",
        },
        {
            label: "Accuracy",
            value: `${stats?.predictionAccuracy ?? 0}%`,
            sub: "Correct among settled",
            icon: TrendingUp,
            tone: "text-sky-400 bg-sky-500/10",
        },
    ];

    return (
        <main className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-6 sm:py-10">
            <PageHeading
                eyebrow="Match predictions"
                title="Your predictions"
                description="Every pick you make, its current status and the settled result. Open a match to change a pick before it locks."
            >
                <Button variant="outline" onClick={() => void loadHistory()} disabled={loading}>
                    <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
                </Button>
                <Button nativeButton={false} render={<Link href="/matches" />}>
                    <Trophy className="h-4 w-4" /> Browse matches
                </Button>
            </PageHeading>

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {summaryCards.map((item) => (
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
            </section>

            <Card>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-sm font-bold">Prediction history</p>
                        <p className="text-xs text-muted-foreground">
                            Filter by result status; pagination is applied by the API.
                        </p>
                    </div>
                    <Select
                        value={statusFilter}
                        onValueChange={(value) => {
                            setStatusFilter((value as "ALL" | PredictionStatus) ?? "ALL");
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-full sm:w-44" aria-label="Filter predictions by status">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">All statuses</SelectItem>
                            <SelectItem value="PENDING">Pending</SelectItem>
                            <SelectItem value="CORRECT">Correct</SelectItem>
                            <SelectItem value="INCORRECT">Incorrect</SelectItem>
                        </SelectContent>
                    </Select>
                </CardContent>
            </Card>

            {error ? (
                <ErrorState message={error} onRetry={() => void loadHistory()} />
            ) : loading ? (
                <LoadingState label="Loading prediction history" rows={4} />
            ) : predictions.length === 0 ? (
                <EmptyState
                    title={statusFilter === "ALL" ? "No predictions yet" : "No predictions with this status"}
                    description={
                        statusFilter === "ALL"
                            ? "Open any scheduled match and pick a winner before the match starts."
                            : "Try another status filter to see your other predictions."
                    }
                    icon={<Target className="h-5 w-5" />}
                    action={
                        statusFilter === "ALL" ? (
                            <Button nativeButton={false} render={<Link href="/matches" />}>
                                Find a match to predict <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                        ) : (
                            <Button variant="outline" onClick={() => { setStatusFilter("ALL"); setPage(1); }}>
                                Clear filter
                            </Button>
                        )
                    }
                />
            ) : (
                <section className="space-y-3">
                    {predictions.map((prediction) => (
                        <Card key={prediction.id} className="transition-colors hover:border-primary/40">
                            <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0 space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge variant="outline" className={cn("font-semibold", predictionBadgeClass(prediction.status))}>
                                            {prediction.status === "CORRECT" ? (
                                                <CheckCircle2 className="h-3 w-3" />
                                            ) : prediction.status === "INCORRECT" ? (
                                                <XCircle className="h-3 w-3" />
                                            ) : (
                                                <Clock className="h-3 w-3" />
                                            )}
                                            {predictionStatusLabel(prediction.status)}
                                        </Badge>
                                        <StatusBadge status={prediction.match.status} />
                                        <Badge variant="secondary">{matchFormatLabel(prediction.match.format)}</Badge>
                                    </div>
                                    <div>
                                        <Link
                                            href={`/matches/${prediction.matchId}`}
                                            className="font-bold hover:text-primary"
                                        >
                                            {prediction.match.title}
                                        </Link>
                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                            {prediction.match.teamA} vs {prediction.match.teamB} ·{" "}
                                            {formatDate(prediction.match.scheduledAt ?? prediction.createdAt)}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                        <span className="text-muted-foreground">Your pick:</span>
                                        <span className="font-bold text-primary">
                                            {prediction.predictedWinner.name}
                                        </span>
                                        <span className="text-muted-foreground">·</span>
                                        <span className="text-muted-foreground">
                                            Made {formatDate(prediction.createdAt)}
                                        </span>
                                    </div>
                                    {prediction.match.status === "COMPLETED" && prediction.match.resultSummary && (
                                        <p className="text-xs font-medium text-muted-foreground">
                                            {resultTypeLabel(prediction.match.resultType)} —{" "}
                                            {prediction.match.resultSummary}
                                        </p>
                                    )}
                                </div>
                                <Button variant="outline" size="sm" className="shrink-0" nativeButton={false} render={<Link href={`/matches/${prediction.matchId}`} />}>
                                    Open match <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                            </CardContent>
                        </Card>
                    ))}
                    {pagination && (
                        <PaginationControls
                            pagination={pagination}
                            onPageChange={(nextPage) => {
                                setPage(nextPage);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                        />
                    )}
                </section>
            )}
        </main>
    );
}

export default function PredictionsPage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-10"><LoadingState rows={4} /></div>}>
            <PredictionsContent />
        </Suspense>
    );
}

