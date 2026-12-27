"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
    Activity,
    ArrowLeft,
    BarChart3,
    Info,
    ListOrdered,
    MessageCircle,
    Mic2,
    RefreshCw,
    Sparkles,
    Target,
    Trophy,
} from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatDate, formatNumber, formatOvers, resultTypeLabel } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { useSocket } from "@/components/socket-provider";
import { EmptyState, ErrorState, LoadingState } from "@/components/common";
import { StatusBadge } from "@/components/match-card";
import { ReactionBar } from "@/components/match/reaction-bar";
import { PredictionsPanel } from "@/components/match/predictions-panel";
import { ChatPanel } from "@/components/match/chat-panel";
import { CommentaryPanel } from "@/components/match/commentary-panel";
import { StatisticsPanel } from "@/components/match/statistics-panel";
import { AiPanel } from "@/components/match/ai-panel";
import { AdminScoringPanel, type ScoringPlayer } from "@/components/match/admin-scoring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { Innings, MatchDetails, Team } from "@/lib/types";

interface PlayerLite {
    id: string;
    name: string;
    teamId: string | null;
}

interface ScorecardBattingRow {
    player: PlayerLite | null;
    playerId: string;
    runs: number;
    balls: number;
    ballsFaced: number;
    fours: number;
    sixes: number;
    strikeRate: number | null;
    isNotOut?: boolean;
    dismissed?: boolean;
}

interface ScorecardBowlingRow {
    player: PlayerLite | null;
    playerId: string;
    runs: number;
    runsConceded?: number;
    wickets: number;
    balls: number;
    legalBalls?: number;
    overs?: string;
    maidens?: number;
    economy: number | null;
}

interface ScorecardCommentaryEntry {
    id: string;
    over: string;
    text: string | null;
    totalRuns: number;
    isWicket: boolean;
}

interface Scorecard {
    innings: {
        id: string;
        inningsNumber: number;
        battingTeam: Team;
        bowlingTeam: Team;
        totalRuns: number;
        wickets: number;
        legalBalls: number;
        overs: string;
        runRate: number | null;
        status: string;
        target: number | null;
    };
    batting: ScorecardBattingRow[];
    bowling: ScorecardBowlingRow[];
    commentary: ScorecardCommentaryEntry[];
}

interface MatchJoinResponse {
    success: boolean;
    message: string;
    match?: MatchDetails;
}

interface InningsRealtimeEvent {
    inningsId: string;
    innings: Innings;
}

type MatchTab =
    | "overview"
    | "scorecard"
    | "commentary"
    | "statistics"
    | "predictions"
    | "chat"
    | "ai";

const tabItems: Array<{ value: MatchTab; label: string; icon: React.ReactNode }> = [
    { value: "overview", label: "Overview", icon: <Info className="h-3.5 w-3.5" /> },
    { value: "scorecard", label: "Scorecard", icon: <ListOrdered className="h-3.5 w-3.5" /> },
    { value: "commentary", label: "Commentary", icon: <Mic2 className="h-3.5 w-3.5" /> },
    { value: "statistics", label: "Statistics", icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { value: "predictions", label: "Predictions", icon: <Target className="h-3.5 w-3.5" /> },
    { value: "chat", label: "Fan chat", icon: <MessageCircle className="h-3.5 w-3.5" /> },
    { value: "ai", label: "AI insights", icon: <Sparkles className="h-3.5 w-3.5" /> },
];

function teamInnings(match: MatchDetails, teamId: string | null) {
    if (!teamId) return [];
    return match.innings.filter((innings) => innings.battingTeamId === teamId);
}

function MatchHero({
    match,
    socketLabel,
    realtimeActive,
}: {
    match: MatchDetails;
    socketLabel: string;
    realtimeActive: boolean;
}) {
    const teamAInnings = teamInnings(match, match.teamAId);
    const teamBInnings = teamInnings(match, match.teamBId);

    const renderScore = (innings: Innings[]) => {
        if (innings.length === 0) {
            return <p className="mt-2 text-xs text-muted-foreground">Yet to bat</p>;
        }
        return innings.map((item) => (
            <p key={item.id} className="mt-1.5 text-lg font-black tabular-nums text-primary sm:text-2xl">
                {item.totalRuns}/{item.wickets}
                <span className="ml-2 text-[11px] font-medium text-muted-foreground sm:text-xs">
                    ({formatOvers(item.legalBalls)} ov)
                </span>
            </p>
        ));
    };

    return (
        <section className="overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-7">
                <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="text-[10px] font-bold uppercase tracking-wider">
                        {match.format}
                    </Badge>
                    <StatusBadge status={match.status} />
                    {match.testDays > 1 && match.format === "TEST" && (
                        <Badge variant="outline" className="text-[10px]">
                            {match.testDays} days
                        </Badge>
                    )}
                    <span className="text-xs text-muted-foreground">
                        {match.venue || "Venue TBA"}
                    </span>
                </div>
                <span
                    className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider",
                        realtimeActive
                            ? "border-primary/30 bg-primary/10 text-primary"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-400",
                    )}
                >
                    <span
                        className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            realtimeActive ? "bg-primary" : "bg-amber-400",
                        )}
                    />
                    {socketLabel}
                </span>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-8 sm:gap-8 sm:px-10 sm:py-11">
                <div className="min-w-0 text-right">
                    <p className="text-lg font-black leading-tight sm:text-3xl">{match.teamA}</p>
                    {renderScore(teamAInnings)}
                </div>
                <span className="rounded-full border border-border bg-background/70 px-3 py-1.5 text-[10px] font-black tracking-widest text-primary sm:text-xs">
                    VS
                </span>
                <div className="min-w-0">
                    <p className="text-lg font-black leading-tight sm:text-3xl">{match.teamB}</p>
                    {renderScore(teamBInnings)}
                </div>
            </div>

            <div className="border-t border-border px-4 py-3 text-center text-xs text-muted-foreground sm:px-7">
                {match.scheduledAt ? formatDate(match.scheduledAt) : "Date and time TBA"}
                {match.status === "COMPLETED" && match.completedAt
                    ? ` · Completed ${formatDate(match.completedAt)}`
                    : ""}
            </div>
        </section>
    );
}

function LiveInningsSummary({ match }: { match: MatchDetails }) {
    const activeInnings = match.innings.find((innings) => innings.status === "IN_PROGRESS");
    if (!activeInnings) return null;

    const runRate =
        activeInnings.legalBalls > 0
            ? (activeInnings.totalRuns * 6) / activeInnings.legalBalls
            : null;

    return (
        <Card className="border-primary/25 bg-primary/5">
            <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                        <span className="live-dot h-2 w-2 rounded-full bg-primary" />
                        Live · Innings {activeInnings.inningsNumber} ·{" "}
                        {activeInnings.battingTeam.name}
                    </p>
                    <p className="mt-2 text-sm">
                        <span className="font-bold">{activeInnings.striker?.name ?? "Striker"}</span>
                        <span className="text-primary">*</span> and{" "}
                        <span className="font-bold">
                            {activeInnings.nonStriker?.name ?? "Non-striker"}
                        </span>{" "}
                        at the crease
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Bowling: {activeInnings.currentBowler?.name ?? "Bowler"} · Run rate{" "}
                        {formatNumber(runRate)}
                        {activeInnings.target !== null ? ` · Target ${activeInnings.target}` : ""}
                    </p>
                </div>
                <div className="text-left sm:text-right">
                    <p className="text-3xl font-black tabular-nums text-primary">
                        {activeInnings.totalRuns}/{activeInnings.wickets}
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {formatOvers(activeInnings.legalBalls)} overs
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}

function MatchScorecard({
    match,
    scorecards,
    loading,
    onRefresh,
}: {
    match: MatchDetails;
    scorecards: Record<string, Scorecard>;
    loading: boolean;
    onRefresh: () => void;
}) {
    if (match.innings.length === 0) {
        return (
            <EmptyState
                title="No innings to show"
                description="The scorecard will appear as soon as an administrator starts an innings and scoring begins."
                icon={<ListOrdered className="h-5 w-5" />}
            />
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">Full scorecard</p>
                <Button variant="outline" size="sm" disabled={loading} onClick={onRefresh}>
                    <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
                </Button>
            </div>

            {match.innings.map((innings) => {
                const scorecard = scorecards[innings.id];
                if (!scorecard) {
                    return (
                        <Card key={innings.id}>
                            <CardContent className="py-10 text-center text-sm text-muted-foreground">
                                Loading scorecard for innings {innings.inningsNumber}...
                            </CardContent>
                        </Card>
                    );
                }

                const { batting, bowling } = scorecard;
                const bowlingRuns = (row: ScorecardBowlingRow) =>
                    row.runsConceded ?? row.runs;

                return (
                    <div key={innings.id} className="space-y-4">
                        <Card>
                            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border">
                                <div>
                                    <CardTitle>{scorecard.innings.battingTeam.name}</CardTitle>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Innings {scorecard.innings.inningsNumber} ·{" "}
                                        {scorecard.innings.status === "IN_PROGRESS" ? "In progress" : "Completed"}
                                        {innings.isDeclared ? " · Declared" : ""}
                                        {innings.target !== null ? ` · Target ${innings.target}` : ""}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-2xl font-black tabular-nums text-primary">
                                        {scorecard.innings.totalRuns}/{scorecard.innings.wickets}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {scorecard.innings.overs} overs · RR{" "}
                                        {formatNumber(scorecard.innings.runRate)}
                                    </p>
                                </div>
                            </CardHeader>
                            <CardContent className="overflow-x-auto p-0">
                                <table className="w-full min-w-[560px] text-left text-sm">
                                    <thead className="bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-2.5 font-semibold">Batter</th>
                                            <th className="px-2 py-2.5 text-right font-semibold">R</th>
                                            <th className="px-2 py-2.5 text-right font-semibold">B</th>
                                            <th className="px-2 py-2.5 text-right font-semibold">4s</th>
                                            <th className="px-2 py-2.5 text-right font-semibold">6s</th>
                                            <th className="px-4 py-2.5 text-right font-semibold">SR</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {batting.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-6 text-center text-xs text-muted-foreground">
                                                    No batting data yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            batting.map((row, index) => (
                                                <tr key={`${row.playerId}-${index}`} className="border-t border-border/70">
                                                    <td className="px-4 py-2.5">
                                                        <span className="font-semibold">
                                                            {row.player?.name ?? "Unknown batter"}
                                                        </span>
                                                        {row.isNotOut && (
                                                            <span className="ml-1 text-primary">*</span>
                                                        )}
                                                        {row.dismissed && (
                                                            <p className="text-[10px] text-muted-foreground">out</p>
                                                        )}
                                                    </td>
                                                    <td className="px-2 py-2.5 text-right font-black tabular-nums">
                                                        {row.runs}
                                                    </td>
                                                    <td className="px-2 py-2.5 text-right tabular-nums text-muted-foreground">
                                                        {row.ballsFaced ?? row.balls}
                                                    </td>
                                                    <td className="px-2 py-2.5 text-right tabular-nums">{row.fours}</td>
                                                    <td className="px-2 py-2.5 text-right tabular-nums">{row.sixes}</td>
                                                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                                                        {formatNumber(row.strikeRate)}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">
                                    Bowling · {scorecard.innings.bowlingTeam.name}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="overflow-x-auto p-0">
                                <table className="w-full min-w-[520px] text-left text-sm">
                                    <thead className="bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-2.5 font-semibold">Bowler</th>
                                            <th className="px-2 py-2.5 text-right font-semibold">O</th>
                                            <th className="px-2 py-2.5 text-right font-semibold">M</th>
                                            <th className="px-2 py-2.5 text-right font-semibold">R</th>
                                            <th className="px-2 py-2.5 text-right font-semibold">W</th>
                                            <th className="px-4 py-2.5 text-right font-semibold">Econ</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {bowling.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-6 text-center text-xs text-muted-foreground">
                                                    No bowling data yet.
                                                </td>
                                            </tr>
                                        ) : (
                                            bowling.map((row, index) => (
                                                <tr key={`${row.playerId}-${index}`} className="border-t border-border/70">
                                                    <td className="px-4 py-2.5 font-semibold">
                                                        {row.player?.name ?? "Unknown bowler"}
                                                    </td>
                                                    <td className="px-2 py-2.5 text-right tabular-nums">
                                                        {row.overs ??
                                                            `${Math.floor((row.legalBalls ?? row.balls) / 6)}.${
                                                                (row.legalBalls ?? row.balls) % 6
                                                            }`}
                                                    </td>
                                                    <td className="px-2 py-2.5 text-right tabular-nums">
                                                        {row.maidens ?? 0}
                                                    </td>
                                                    <td className="px-2 py-2.5 text-right tabular-nums">
                                                        {bowlingRuns(row)}
                                                    </td>
                                                    <td className="px-2 py-2.5 text-right font-black tabular-nums">
                                                        {row.wickets}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                                                        {formatNumber(row.economy)}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>
                    </div>
                );
            })}
        </div>
    );
}

function MatchDetailsContent() {
    const { id } = useParams<{ id: string }>();
    const { user } = useAuth();
    const { socket, status: socketStatus } = useSocket();
    const role = user?.role ?? null;

    const [match, setMatch] = useState<MatchDetails | null>(null);
    const [scorecards, setScorecards] = useState<Record<string, Scorecard>>({});
    const [players, setPlayers] = useState<ScoringPlayer[]>([]);
    const [tab, setTab] = useState<MatchTab>("overview");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [joined, setJoined] = useState(false);
    const [socketNotice, setSocketNotice] = useState("");
    const loadGeneration = useRef(0);

    const loadMatch = useCallback(
        async (showLoading = false) => {
            const generation = ++loadGeneration.current;
            if (showLoading) setLoading(true);
            try {
                const matchResponse = await apiFetch<{ match: MatchDetails }>(`/api/matches/${id}`);
                if (generation !== loadGeneration.current) return;
                const loadedMatch = matchResponse.match;

                const [scorecardEntries, playerResults] = await Promise.all([
                    Promise.all(
                        loadedMatch.innings.map(async (innings) => {
                            try {
                                const response = await apiFetch<{ scorecard: Scorecard }>(
                                    `/api/scoring/${innings.id}/scorecard`,
                                );
                                return [innings.id, response.scorecard] as const;
                            } catch {
                                return null;
                            }
                        }),
                    ),
                    Promise.all(
                        [loadedMatch.teamAId, loadedMatch.teamBId]
                            .filter((teamId): teamId is string => Boolean(teamId))
                            .map(async (teamId) => {
                                try {
                                    const response = await apiFetch<{ data: PlayerLite[] }>(
                                        `/api/players?teamId=${teamId}&limit=100`,
                                    );
                                    return response.data;
                                } catch {
                                    return [];
                                }
                            }),
                    ),
                ]);

                if (generation !== loadGeneration.current) return;
                const validScorecards = scorecardEntries.filter(
                    (entry): entry is readonly [string, Scorecard] => entry !== null,
                );
                setMatch(loadedMatch);
                setScorecards(Object.fromEntries(validScorecards));
                setPlayers(
                    playerResults
                        .flat()
                        .map((player) => ({
                            id: player.id,
                            name: player.name,
                            teamId: player.teamId,
                        })),
                );
                setError("");
            } catch (cause) {
                if (generation === loadGeneration.current) {
                    setError(getErrorMessage(cause, "Unable to load this match"));
                }
            } finally {
                if (generation === loadGeneration.current) setLoading(false);
            }
        },
        [id],
    );

    const syncInnings = useCallback(async (innings: Innings) => {
        setMatch((current) => {
            if (!current) return current;
            const hasInnings = current.innings.some((item) => item.id === innings.id);
            const updatedInnings = hasInnings
                ? current.innings.map((item) => (item.id === innings.id ? innings : item))
                : [...current.innings, innings];
            return {
                ...current,
                innings: updatedInnings.sort((a, b) => a.inningsNumber - b.inningsNumber),
            };
        });
        try {
            const response = await apiFetch<{ scorecard: Scorecard }>(
                `/api/scoring/${innings.id}/scorecard`,
            );
            setScorecards((current) => ({
                ...current,
                [innings.id]: response.scorecard,
            }));
        } catch {
            // The next refresh or match event will reconcile the scorecard.
        }
    }, []);

    useEffect(() => {
        setMatch(null);
        setScorecards({});
        setPlayers([]);
        setError("");
        setSocketNotice("");
        setTab("overview");
        setLoading(true);
        void loadMatch(false);
    }, [loadMatch]);

    useEffect(() => {
        if (!socket) {
            setJoined(false);
            return;
        }

        let active = true;
        const joinMatch = () => {
            setJoined(false);
            socket.emit("match:join", id, (response: MatchJoinResponse) => {
                if (!active) return;
                if (!response.success || !response.match) {
                    setJoined(false);
                    setSocketNotice(
                        response.message || "Unable to join realtime updates for this match.",
                    );
                    return;
                }
                setJoined(true);
                setSocketNotice("");
                void loadMatch(false);
            });
        };

        const markDisconnected = () => {
            if (!active) return;
            setJoined(false);
        };
        const updateInnings = (event: InningsRealtimeEvent) => {
            if (active) void syncInnings(event.innings);
        };
        const reload = () => {
            if (active) void loadMatch(false);
        };

        socket.on("connect", joinMatch);
        socket.on("disconnect", markDisconnected);
        socket.on("connect_error", markDisconnected);
        socket.on("innings:started", updateInnings);
        socket.on("score:updated", updateInnings);
        socket.on("score:corrected", updateInnings);
        socket.on("innings:declared", reload);
        socket.on("innings:follow_on", reload);
        socket.on("match:result_updated", reload);
        socket.on("match:completed", reload);

        if (socket.connected) joinMatch();

        return () => {
            active = false;
            socket.off("connect", joinMatch);
            socket.off("disconnect", markDisconnected);
            socket.off("connect_error", markDisconnected);
            socket.off("innings:started", updateInnings);
            socket.off("score:updated", updateInnings);
            socket.off("score:corrected", updateInnings);
            socket.off("innings:declared", reload);
            socket.off("innings:follow_on", reload);
            socket.off("match:result_updated", reload);
            socket.off("match:completed", reload);
            if (socket.connected) socket.emit("match:leave", id);
            setJoined(false);
        };
    }, [socket, id, loadMatch, syncInnings]);

    const realtimeActive = socketStatus === "connected" && joined;

    useEffect(() => {
        if (realtimeActive) return;
        const interval = window.setInterval(() => void loadMatch(false), 15000);
        return () => window.clearInterval(interval);
    }, [realtimeActive, loadMatch]);

    const socketLabel =
        realtimeActive
            ? "Live sync"
            : socketStatus === "connected"
              ? "Joining match"
              : socketStatus === "connecting"
                ? "Connecting"
                : "Polling fallback";

    if (loading && !match) {
        return (
            <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
                <div className="mb-5 flex items-center gap-2">
                    <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/matches" />}>
                        <ArrowLeft className="h-3.5 w-3.5" /> Matches
                    </Button>
                </div>
                <LoadingState label="Loading match center" rows={3} />
            </main>
        );
    }

    if (!match) {
        return (
            <main className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
                <ErrorState
                    message={error || "We could not find this match."}
                    onRetry={() => void loadMatch(true)}
                />
                <div className="mt-5 text-center">
                    <Button variant="outline" nativeButton={false} render={<Link href="/matches" />}>
                        <ArrowLeft className="h-3.5 w-3.5" /> Back to matches
                    </Button>
                </div>
            </main>
        );
    }

    const resultCard =
        match.status === "COMPLETED" || match.resultSummary ? (
            <Card className="border-primary/25 bg-primary/5">
                <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                            {resultTypeLabel(match.resultType)}
                        </p>
                        <p className="mt-1 font-bold">
                            {match.resultSummary || "Result pending"}
                        </p>
                    </div>
                    {match.playerOfMatch && (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Trophy className="h-3.5 w-3.5 text-primary" /> Player of the match:{" "}
                            <span className="font-semibold text-foreground">
                                {match.playerOfMatch.name}
                            </span>
                        </p>
                    )}
                </CardContent>
            </Card>
        ) : null;

    return (
        <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-7 sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/matches" />} className="-ml-2">
                        <ArrowLeft className="h-3.5 w-3.5" /> Matches
                    </Button>
                    <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
                        Match center
                    </p>
                    <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-4xl">
                        {match.title}
                    </h1>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground sm:text-sm">
                        <span>{match.format}</span>
                        <span>·</span>
                        <span>{match.venue || "Venue TBA"}</span>
                        <span>·</span>
                        <span>{match.scheduledAt ? formatDate(match.scheduledAt) : "Date TBA"}</span>
                    </p>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={loading}
                    onClick={() => void loadMatch(true)}
                    aria-label="Refresh match"
                >
                    <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                    Refresh
                </Button>
            </div>

            {error && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                    <span>{error}</span>
                    <Button variant="outline" size="sm" onClick={() => void loadMatch(false)}>
                        Try again
                    </Button>
                </div>
            )}
            {socketNotice && !error && (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
                    {socketNotice} Live updates may be delayed while the page refreshes automatically.
                </p>
            )}

            <MatchHero match={match} socketLabel={socketLabel} realtimeActive={realtimeActive} />

            <Tabs value={tab} onValueChange={(value) => setTab(value as MatchTab)} className="gap-5">
                <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto bg-muted/60 p-1">
                    {tabItems.map((item) => (
                        <TabsTrigger
                            key={item.value}
                            value={item.value}
                            className="h-8 flex-none gap-1.5 px-3 py-1.5"
                        >
                            {item.icon}
                            {item.label}
                        </TabsTrigger>
                    ))}
                </TabsList>

                <TabsContent value="overview" className="space-y-5">
                    {resultCard}
                    {role === "ADMIN" && match.status !== "COMPLETED" ? (
                        <AdminScoringPanel
                            match={match}
                            players={players}
                            onChanged={async () => {
                                await loadMatch(false);
                            }}
                        />
                    ) : (
                        <LiveInningsSummary match={match} />
                    )}
                    {match.status === "SCHEDULED" && match.innings.length === 0 && (
                        <EmptyState
                            title="The match has not started yet"
                            description="Make your prediction, react to the fixture and join the match chat. Live scores and AI insights will appear once play begins."
                            icon={<Activity className="h-5 w-5" />}
                            action={
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setTab("predictions")}
                                >
                                    <Target className="h-3.5 w-3.5" /> Make a prediction
                                </Button>
                            }
                        />
                    )}
                    <ReactionBar matchId={match.id} />
                </TabsContent>

                <TabsContent value="scorecard">
                    <MatchScorecard
                        match={match}
                        scorecards={scorecards}
                        loading={loading}
                        onRefresh={() => void loadMatch(false)}
                    />
                </TabsContent>

                <TabsContent value="commentary">
                    <CommentaryPanel matchId={match.id} role={role} />
                </TabsContent>

                <TabsContent value="statistics">
                    <StatisticsPanel matchId={match.id} />
                </TabsContent>

                <TabsContent value="predictions">
                    <PredictionsPanel match={match} />
                </TabsContent>

                <TabsContent value="chat">
                    <ChatPanel matchId={match.id} user={user ? { id: user.id, role: user.role } : null} />
                </TabsContent>

                <TabsContent value="ai">
                    <AiPanel match={match} role={role} />
                </TabsContent>
            </Tabs>
        </main>
    );
}

export default function MatchDetailsPage() {
    return (
        <Suspense
            fallback={
                <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
                    <LoadingState label="Loading match center" rows={3} />
                </main>
            }
        >
            <MatchDetailsContent />
        </Suspense>
    );
}

