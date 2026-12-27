"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Lock, Target, TrendingUp, XCircle } from "lucide-react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatDate, formatPercent, predictionStatusLabel } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { ErrorState, LoadingState } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MatchDetails, Prediction, PredictionSummary } from "@/lib/types";

interface MatchPredictionPayload {
    match: {
        id: string;
        title: string;
        teamA: string;
        teamB: string;
        teamAId: string | null;
        teamBId: string | null;
        teamARecord: { id: string; name: string; shortName: string; country: string } | null;
        teamBRecord: { id: string; name: string; shortName: string; country: string } | null;
        format: string;
        status: string;
        scheduledAt: string | null;
        resultType: string | null;
        resultSummary: string | null;
        winnerTeamId: string | null;
        completedAt: string | null;
    };
    locked: boolean;
    predictionDeadline: string | null;
    summary: PredictionSummary;
    userPrediction: Prediction | null;
}

export function PredictionsPanel({ match }: { match: MatchDetails }) {
    const { user } = useAuth();
    const [payload, setPayload] = useState<MatchPredictionPayload | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setError("");
        try {
            const response = await apiFetch<MatchPredictionPayload & { data: MatchPredictionPayload }>(
                `/api/predictions/${match.id}`,
            );
            const source = response.data ?? response;
            setPayload({
                match: source.match,
                locked: source.locked,
                predictionDeadline: source.predictionDeadline,
                summary: source.summary,
                userPrediction: source.userPrediction ?? null,
            });
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load predictions"));
        } finally {
            setLoading(false);
        }
    }, [match.id]);

    useEffect(() => {
        setLoading(true);
        void load();
    }, [load]);

    async function pickWinner(teamId: string, teamName: string) {
        if (!user) {
            toast.error("Sign in to make a prediction.");
            return;
        }
        setSaving(true);
        try {
            if (payload?.userPrediction) {
                await apiFetch(`/api/predictions/${payload.userPrediction.id}`, {
                    method: "PATCH",
                    body: JSON.stringify({ predictedWinnerTeamId: teamId }),
                });
                toast.success(`Prediction updated to ${teamName}`);
            } else {
                await apiFetch(`/api/predictions/${match.id}`, {
                    method: "POST",
                    body: JSON.stringify({ predictedWinnerTeamId: teamId }),
                });
                toast.success(`Prediction locked in: ${teamName}`);
            }
            await load();
        } catch (cause) {
            toast.error(getErrorMessage(cause, "Unable to save prediction"));
        } finally {
            setSaving(false);
        }
    }

    if (loading) return <LoadingState label="Loading predictions" rows={2} />;
    if (error) return <ErrorState message={error} onRetry={() => void load()} />;
    if (!payload) return null;

    const { summary, locked, userPrediction, predictionDeadline } = payload;
    const teamAOption = {
        id: match.teamAId,
        name: match.teamARecord?.name ?? match.teamA,
    };
    const teamBOption = {
        id: match.teamBId,
        name: match.teamBRecord?.name ?? match.teamB,
    };
    const canPredict = Boolean(teamAOption.id && teamBOption.id && !locked);

    return (
        <div className="space-y-5">
            {!user && (
                <Card className="border-primary/25 bg-primary/5">
                    <CardContent className="flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center">
                        <div>
                            <p className="font-semibold">Sign in to lock in your prediction</p>
                            <p className="text-sm text-muted-foreground">
                                Predictions are tied to your account and settle automatically when the match completes.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Button size="sm" nativeButton={false} render={<Link href="/login" />}>Sign in</Button>
                            <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/signup" />}>Join free</Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <Target className="h-4 w-4 text-primary" /> Who wins?
                        </CardTitle>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {predictionDeadline
                                ? `Predictions lock at ${formatDate(predictionDeadline)} (match start).`
                                : "Predictions close when the match starts."}
                        </p>
                    </div>
                    <Badge
                        variant="outline"
                        className={
                            locked
                                ? "border-muted-foreground/30 text-muted-foreground"
                                : "border-primary/30 bg-primary/10 text-primary"
                        }
                    >
                        {locked ? <Lock className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {locked ? "Locked" : "Open"}
                    </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                    {!teamAOption.id || !teamBOption.id ? (
                        <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                            Both teams must be linked to this match before predictions can be made.
                        </p>
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {[teamAOption, teamBOption].map((team) => {
                                const selected = userPrediction?.predictedWinnerTeamId === team.id;
                                const percent = team.id === teamAOption.id ? summary.teamAPercent : summary.teamBPercent;
                                const disabled = !canPredict || saving;
                                return (
                                    <button
                                        key={team.id}
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => team.id && void pickWinner(team.id, team.name)}
                                        className={`rounded-xl border p-4 text-left transition-all ${
                                            selected
                                                ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                                                : "border-border bg-background/40 hover:border-primary/40"
                                        } disabled:cursor-not-allowed disabled:opacity-70`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold">{team.name}</span>
                                            {selected && (
                                                <Badge className="bg-primary text-primary-foreground">
                                                    <CheckCircle2 className="h-3 w-3" /> Your pick
                                                </Badge>
                                            )}
                                        </div>
                                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                                            <div
                                                className={`h-full rounded-full transition-all ${
                                                    selected ? "bg-primary" : "bg-primary/40"
                                                }`}
                                                style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                                            />
                                        </div>
                                        <p className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                                            <span>{formatPercent(percent)} of fans</span>
                                            <span>{locked ? "Locked" : selected ? "Click to keep" : "Click to pick"}</span>
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {locked && !userPrediction && (
                        <p className="text-sm text-muted-foreground">
                            Predictions are closed for this match because it has started or finished.
                        </p>
                    )}

                    {userPrediction && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3">
                            <div className="flex items-center gap-2 text-sm">
                                {userPrediction.status === "CORRECT" ? (
                                    <CheckCircle2 className="h-4 w-4 text-primary" />
                                ) : userPrediction.status === "INCORRECT" ? (
                                    <XCircle className="h-4 w-4 text-destructive" />
                                ) : (
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                )}
                                <span>
                                    Your pick: <strong>{userPrediction.predictedWinner.name}</strong> ·{" "}
                                    {predictionStatusLabel(userPrediction.status)}
                                </span>
                            </div>
                            <Link
                                href={`/matches/${match.id}`}
                                className="text-xs font-semibold text-primary hover:underline"
                            >
                                View match
                            </Link>
                        </div>
                    )}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-primary" /> Fan prediction split
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-3 gap-3 text-center">
                        <div className="rounded-lg bg-muted/50 p-3">
                            <p className="text-2xl font-black">{summary.totalPredictions}</p>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Predictions</p>
                        </div>
                        <div className="rounded-lg bg-muted/50 p-3">
                            <p className="text-2xl font-black">{summary.participants}</p>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Participants</p>
                        </div>
                        <div className="rounded-lg bg-muted/50 p-3">
                            <p className="text-2xl font-black">
                                {summary.totalPredictions === 0 ? "—" : `${summary.teamAPercent}/${summary.teamBPercent}`}
                            </p>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Split %</p>
                        </div>
                    </div>

                    {summary.distribution.length > 0 ? (
                        <div className="space-y-3">
                            {summary.distribution.map((row) => (
                                <div key={row.teamId}>
                                    <div className="mb-1 flex items-center justify-between text-sm">
                                        <span className="font-medium">{row.teamName}</span>
                                        <span className="text-xs text-muted-foreground">
                                            {row.predictions} · {formatPercent(row.percentage)}
                                        </span>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="h-full rounded-full bg-primary"
                                            style={{ width: `${Math.min(100, Math.max(0, row.percentage))}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            No predictions yet. Be the first to back a team.
                        </p>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

