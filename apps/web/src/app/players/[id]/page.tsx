"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
    Activity,
    ArrowLeft,
    ArrowRight,
    Award,
    BarChart3,
    CalendarDays,
    ShieldCheck,
    Target,
    Trophy,
    UserRound,
} from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import {
    formatNumber,
    formatShortDate,
    matchFormatLabel,
    normalizePagination,
    roleLabel,
} from "@/lib/format";
import {
    EmptyState,
    ErrorState,
    LoadingState,
    PaginationControls,
} from "@/components/common";
import { StatusBadge } from "@/components/match-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MatchFormat, MatchResultType, MatchStatus, Pagination, PlayerProfile, PlayerRole, TeamProfile } from "@/lib/types";

interface BattingStats {
    matches?: number;
    matchesPlayed?: number;
    innings: number;
    runs: number;
    notOuts: number;
    dismissals: number;
    highestScore: number;
    highestScoreNotOut: boolean;
    highestScoreDisplay: string;
    average: number | null;
    strikeRate: number | null;
    ballsFaced: number;
    fours: number;
    sixes: number;
    ducks: number;
    scores30Plus: number;
    halfCenturies: number;
    centuries: number;
    doubleCenturies: number;
    boundaryPercentage: number | null;
}

interface BowlingStats {
    matches: number;
    matchesBowled: number;
    innings: number;
    legalBalls: number;
    overs: string;
    runsConceded: number;
    wickets: number;
    maidens: number;
    average: number | null;
    economy: number | null;
    strikeRate: number | null;
    bestBowling: { wickets: number; runs: number; figures: string } | null;
    bestBowlingFigures: string | null;
    threeWicketHauls: number;
    fourWicketHauls: number;
    fiveWicketHauls: number;
}

interface FieldingStats {
    catches: number;
    runOuts: number;
    stumpings: number;
    totalDismissals: number;
}

interface PlayerProfileWithTeam extends PlayerProfile {
    team: (TeamProfile & { shortName?: string; badge?: string | null }) | null;
}

interface PlayerPerformance {
    matchId: string;
    title: string;
    format: string;
    status: MatchStatus;
    date: string;
    teamA: string;
    teamB: string;
    venue: string | null;
    resultType: MatchResultType | null;
    resultSummary: string | null;
    winnerTeamId: string | null;
    playerOfMatch: boolean;
    batting: {
        innings: number;
        runs: number;
        ballsFaced: number;
        fours: number;
        sixes: number;
        strikeRate: number | null;
        dismissed: boolean;
        notOut: boolean;
        dismissals: number;
    } | null;
    bowling: {
        legalBalls: number;
        overs: string;
        runsConceded: number;
        wickets: number;
        maidens: number;
        economy: number | null;
        average: number | null;
        strikeRate: number | null;
    } | null;
    fielding: FieldingStats;
}

interface FormatBreakdown {
    matchesPlayed: number;
    batting: BattingStats;
    bowling: BowlingStats;
    fielding: FieldingStats;
    playerOfMatchAwards: number;
}

interface CareerProfile {
    player: PlayerProfileWithTeam;
    filters: { format: string | null };
    matchesPlayed: number;
    batting: BattingStats;
    bowling: BowlingStats;
    fielding: FieldingStats;
    playerOfMatchAwards: number;
    playerOfMatchMatches: Array<{
        matchId: string;
        title: string;
        format: string;
        date: string;
        resultType: string | null;
        resultSummary: string | null;
    }>;
    careerRecords: {
        highestScore: { runs: number; notOut: boolean; display: string } | null;
        bestBowling: BowlingStats["bestBowling"];
        centuries: number;
        fiveWicketHauls: number;
    };
    recentPerformances: PlayerPerformance[];
    byFormat: {
        overall: FormatBreakdown;
        T20: FormatBreakdown;
        ODI: FormatBreakdown;
        TEST: FormatBreakdown;
    };
}

interface PlayerMatchesResponse {
    data: PlayerPerformance[];
    pagination: Pagination;
}

type PlayerTab = "overview" | "career" | "matches";
type FormatFilter = "ALL" | MatchFormat;

function PerformanceSummary({ performance }: { performance: PlayerPerformance }) {
    const parts: string[] = [];
    if (performance.batting) {
        parts.push(
            `${performance.batting.runs}${performance.batting.notOut ? "*" : ""} (${performance.batting.ballsFaced} balls)`,
        );
    }
    if (performance.bowling) {
        parts.push(
            `${performance.bowling.wickets}/${performance.bowling.runsConceded} (${performance.bowling.overs} ov)`,
        );
    }
    if (performance.fielding.totalDismissals > 0) {
        parts.push(`${performance.fielding.totalDismissals} dismissals`);
    }

    return (
        <Link
            href={`/matches/${performance.matchId}`}
            className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 transition-colors hover:border-primary/40"
        >
            <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={performance.status} />
                    <Badge variant="secondary" className="text-[10px]">
                        {matchFormatLabel(performance.format)}
                    </Badge>
                    {performance.playerOfMatch && (
                        <Badge variant="outline" className="border-amber-500/30 text-amber-400">
                            <Trophy className="h-3 w-3" /> Player of the match
                        </Badge>
                    )}
                    <span className="text-[11px] text-muted-foreground">
                        {formatShortDate(performance.date)}
                    </span>
                </div>
                <p className="mt-1.5 truncate text-sm font-bold">{performance.title}</p>
                <p className="text-xs text-muted-foreground">
                    {performance.teamA} vs {performance.teamB}
                    {performance.venue ? ` · ${performance.venue}` : ""}
                </p>
                <p className="mt-1 text-xs font-semibold text-primary">
                    {parts.length > 0 ? parts.join(" · ") : "Did not bat or bowl"}
                </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Link>
    );
}

function PlayerDetailContent() {
    const { id } = useParams<{ id: string }>();
    const [career, setCareer] = useState<CareerProfile | null>(null);
    const [performanceMatches, setPerformanceMatches] = useState<PlayerPerformance[]>([]);
    const [matchPagination, setMatchPagination] = useState<Pagination | null>(null);
    const [formatFilter, setFormatFilter] = useState<FormatFilter>("ALL");
    const [matchPage, setMatchPage] = useState(1);
    const [tab, setTab] = useState<PlayerTab>("overview");
    const [profileAttempt, setProfileAttempt] = useState(0);
    const [profileLoading, setProfileLoading] = useState(true);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [profileError, setProfileError] = useState("");
    const [historyError, setHistoryError] = useState("");

    useEffect(() => {
        let active = true;
        setProfileLoading(true);
        setProfileError("");
        const formatParam = formatFilter === "ALL" ? "" : `?format=${formatFilter}`;
        apiFetch<{ data: CareerProfile }>(`/api/statistics/players/${id}${formatParam}`)
            .then((response) => {
                if (!active) return;
                setCareer(response.data);
            })
            .catch((cause) => {
                if (!active) return;
                setProfileError(getErrorMessage(cause, "Unable to load this player"));
            })
            .finally(() => {
                if (active) setProfileLoading(false);
            });
        return () => {
            active = false;
        };
    }, [id, formatFilter, profileAttempt]);

    const loadHistory = useCallback(async () => {
        setHistoryLoading(true);
        setHistoryError("");
        try {
            const params = new URLSearchParams({ page: String(matchPage), limit: "10" });
            if (formatFilter !== "ALL") params.set("format", formatFilter);
            const response = await apiFetch<PlayerMatchesResponse>(
                `/api/statistics/players/${id}/matches?${params.toString()}`,
            );
            setPerformanceMatches(response.data);
            setMatchPagination(normalizePagination(response.pagination));
        } catch (cause) {
            setHistoryError(getErrorMessage(cause, "Unable to load player match history"));
        } finally {
            setHistoryLoading(false);
        }
    }, [id, matchPage, formatFilter]);

    useEffect(() => {
        void loadHistory();
    }, [loadHistory]);

    if (profileLoading && !career) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
                <LoadingState label="Loading player profile" rows={3} />
            </main>
        );
    }

    if (!career) {
        return (
            <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
                <ErrorState
                    message={profileError || "We could not find this player."}
                    onRetry={() => setProfileAttempt((attempt) => attempt + 1)}
                />
                <div className="mt-5 text-center">
                    <Button variant="outline" nativeButton={false} render={<Link href="/players" />}>
                        <ArrowLeft className="h-3.5 w-3.5" /> Back to players
                    </Button>
                </div>
            </main>
        );
    }

    const player = career.player;
    const { batting, bowling, fielding } = career;
    const formatKeys: Array<{ key: "overall" | MatchFormat; label: string }> = [
        { key: "overall", label: "Overall" },
        { key: "T20", label: "T20" },
        { key: "ODI", label: "ODI" },
        { key: "TEST", label: "Test" },
    ];

    return (
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
            <Button variant="ghost" size="sm" className="-ml-2" nativeButton={false} render={<Link href="/players" />}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back to players
            </Button>

            <section className="overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
                    <div className="flex items-center gap-4">
                        {player.image ? (
                            <Image
                                src={player.image}
                                alt=""
                                width={80}
                                height={80}
                                unoptimized
                                className="h-20 w-20 rounded-full border border-border object-cover"
                            />
                        ) : (
                            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                                <UserRound className="h-9 w-9" />
                            </div>
                        )}
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
                                Player profile
                            </p>
                            <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">
                                {player.name}
                            </h1>
                            {player.fullName && player.fullName !== player.name && (
                                <p className="mt-0.5 text-sm text-muted-foreground">{player.fullName}</p>
                            )}
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                                <Badge variant="secondary">{roleLabel((player.role as PlayerRole) ?? player.role)}</Badge>
                                <span>{player.country}</span>
                                {player.team && (
                                    <Link
                                        href={`/teams/${player.team.id}`}
                                        className="inline-flex items-center gap-1 text-primary hover:underline"
                                    >
                                        <ShieldCheck className="h-3.5 w-3.5" /> {player.team.name}
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-col items-start gap-2 sm:items-end">
                        <label htmlFor="player-format-filter" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Statistics format
                        </label>
                        <Select
                            value={formatFilter}
                            onValueChange={(value) => {
                                setFormatFilter((value as FormatFilter) ?? "ALL");
                                setMatchPage(1);
                            }}
                        >
                            <SelectTrigger id="player-format-filter" className="w-36">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="ALL">All formats</SelectItem>
                                <SelectItem value="T20">T20</SelectItem>
                                <SelectItem value="ODI">ODI</SelectItem>
                                <SelectItem value="TEST">Test</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </section>

            {profileError && (
                <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                    {profileError}
                </p>
            )}

            <Tabs value={tab} onValueChange={(value) => setTab(value as PlayerTab)} className="gap-5">
                <TabsList className="h-auto w-full justify-start overflow-x-auto p-1">
                    <TabsTrigger value="overview" className="h-8 flex-none px-3">
                        <UserRound className="h-3.5 w-3.5" /> Overview
                    </TabsTrigger>
                    <TabsTrigger value="career" className="h-8 flex-none px-3">
                        <BarChart3 className="h-3.5 w-3.5" /> Career stats
                    </TabsTrigger>
                    <TabsTrigger value="matches" className="h-8 flex-none px-3">
                        <CalendarDays className="h-3.5 w-3.5" /> Matches
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-5">
                    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {[
                            {
                                label: "Matches",
                                value: career.matchesPlayed,
                                sub: `${career.batting.innings} batting innings`,
                                icon: Activity,
                            },
                            {
                                label: "Runs",
                                value: batting.runs,
                                sub: `Average ${formatNumber(batting.average)} · SR ${formatNumber(batting.strikeRate)}`,
                                icon: Target,
                            },
                            {
                                label: "Wickets",
                                value: bowling.wickets,
                                sub: `Best ${bowling.bestBowlingFigures ?? "—"} · Econ ${formatNumber(bowling.economy)}`,
                                icon: Trophy,
                            },
                            {
                                label: "Dismissals",
                                value: fielding.totalDismissals,
                                sub: `${fielding.catches} catches · ${fielding.stumpings} stumpings`,
                                icon: ShieldCheck,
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
                                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                            <item.icon className="h-4 w-4" />
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </section>

                    <div className="grid gap-5 lg:grid-cols-3">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Profile details</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Role</span>
                                    <span className="font-semibold">{roleLabel((player.role as PlayerRole) ?? player.role)}</span>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Country</span>
                                    <span className="font-semibold">{player.country}</span>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Batting style</span>
                                    <span className="text-right font-semibold">{player.battingStyle || "Not set"}</span>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Bowling style</span>
                                    <span className="text-right font-semibold">{player.bowlingStyle || "Not set"}</span>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Date of birth</span>
                                    <span className="font-semibold">{formatShortDate(player.dateOfBirth)}</span>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Career records</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Highest score</span>
                                    <span className="font-black tabular-nums">
                                        {career.careerRecords.highestScore?.display ?? "—"}
                                    </span>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Best bowling</span>
                                    <span className="font-black tabular-nums">
                                        {career.careerRecords.bestBowling?.figures ?? "—"}
                                    </span>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Centuries</span>
                                    <span className="font-black tabular-nums">{career.careerRecords.centuries}</span>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Five-wicket hauls</span>
                                    <span className="font-black tabular-nums">{career.careerRecords.fiveWicketHauls}</span>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <span className="text-muted-foreground">Player of the match</span>
                                    <span className="font-black tabular-nums">{career.playerOfMatchAwards}</span>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Award className="h-4 w-4 text-primary" /> Awards
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2">
                                {career.playerOfMatchMatches.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        No player-of-the-match awards in this format yet.
                                    </p>
                                ) : (
                                    career.playerOfMatchMatches.slice(0, 6).map((award) => (
                                        <Link
                                            key={award.matchId}
                                            href={`/matches/${award.matchId}`}
                                            className="block rounded-lg border border-border p-2.5 transition-colors hover:border-primary/40"
                                        >
                                            <p className="truncate text-xs font-semibold">{award.title}</p>
                                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                                                {matchFormatLabel(award.format)} · {formatShortDate(award.date)}
                                            </p>
                                        </Link>
                                    ))
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Recent performances</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2">
                            {career.recentPerformances.length === 0 ? (
                                <p className="py-4 text-center text-sm text-muted-foreground">
                                    No recent performances in this format.
                                </p>
                            ) : (
                                career.recentPerformances.map((performance) => (
                                    <PerformanceSummary key={performance.matchId} performance={performance} />
                                ))
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="career" className="space-y-5">
                    <div className="grid gap-5 lg:grid-cols-3">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Batting</CardTitle>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                                {[
                                    ["Runs", batting.runs],
                                    ["Innings", batting.innings],
                                    ["Average", formatNumber(batting.average)],
                                    ["Strike rate", formatNumber(batting.strikeRate)],
                                    ["Highest", batting.highestScoreDisplay],
                                    ["Balls faced", batting.ballsFaced],
                                    ["Fours", batting.fours],
                                    ["Sixes", batting.sixes],
                                    ["Fifties", batting.halfCenturies],
                                    ["Centuries", batting.centuries],
                                    ["Not outs", batting.notOuts],
                                    ["Ducks", batting.ducks],
                                ].map(([label, value]) => (
                                    <div key={String(label)}>
                                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                            {label}
                                        </p>
                                        <p className="mt-0.5 font-black tabular-nums">{value}</p>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Bowling</CardTitle>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                                {[
                                    ["Wickets", bowling.wickets],
                                    ["Innings", bowling.innings],
                                    ["Overs", bowling.overs],
                                    ["Maidens", bowling.maidens],
                                    ["Average", formatNumber(bowling.average)],
                                    ["Economy", formatNumber(bowling.economy)],
                                    ["Strike rate", formatNumber(bowling.strikeRate)],
                                    ["Best", bowling.bestBowlingFigures ?? "—"],
                                    ["3W hauls", bowling.threeWicketHauls],
                                    ["4W hauls", bowling.fourWicketHauls],
                                    ["5W hauls", bowling.fiveWicketHauls],
                                    ["Runs conceded", bowling.runsConceded],
                                ].map(([label, value]) => (
                                    <div key={String(label)}>
                                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                            {label}
                                        </p>
                                        <p className="mt-0.5 font-black tabular-nums">{value}</p>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Fielding</CardTitle>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                                {[
                                    ["Catches", fielding.catches],
                                    ["Run outs", fielding.runOuts],
                                    ["Stumpings", fielding.stumpings],
                                    ["Total dismissals", fielding.totalDismissals],
                                ].map(([label, value]) => (
                                    <div key={String(label)}>
                                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                                            {label}
                                        </p>
                                        <p className="mt-0.5 text-xl font-black tabular-nums">{value}</p>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Format breakdown</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto p-0">
                            <table className="w-full min-w-[720px] text-left text-sm">
                                <thead className="bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-2.5 font-semibold">Format</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">M</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">Runs</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">Avg</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">SR</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">Wkts</th>
                                        <th className="px-3 py-2.5 text-right font-semibold">Econ</th>
                                        <th className="px-4 py-2.5 text-right font-semibold">Awards</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {formatKeys.map(({ key, label }) => {
                                        const row = career.byFormat[key];
                                        const active = formatFilter === "ALL" ? key === "overall" : key === formatFilter;
                                        return (
                                            <tr
                                                key={key}
                                                className={active ? "border-t border-border bg-primary/5" : "border-t border-border"}
                                            >
                                                <td className="px-4 py-2.5 font-semibold">{label}</td>
                                                <td className="px-3 py-2.5 text-right tabular-nums">{row.matchesPlayed}</td>
                                                <td className="px-3 py-2.5 text-right tabular-nums">{row.batting.runs}</td>
                                                <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(row.batting.average)}</td>
                                                <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(row.batting.strikeRate)}</td>
                                                <td className="px-3 py-2.5 text-right tabular-nums">{row.bowling.wickets}</td>
                                                <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(row.bowling.economy)}</td>
                                                <td className="px-4 py-2.5 text-right tabular-nums">{row.playerOfMatchAwards}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="matches" className="space-y-4">
                    {historyError ? (
                        <ErrorState message={historyError} onRetry={() => void loadHistory()} />
                    ) : historyLoading ? (
                        <LoadingState label="Loading player matches" rows={3} />
                    ) : performanceMatches.length === 0 ? (
                        <EmptyState
                            title="No matches found"
                            description="This player has no recorded matches for the selected format."
                            icon={<CalendarDays className="h-5 w-5" />}
                        />
                    ) : (
                        <>
                            <div className="space-y-2">
                                {performanceMatches.map((performance) => (
                                    <PerformanceSummary key={performance.matchId} performance={performance} />
                                ))}
                            </div>
                            {matchPagination && (
                                <PaginationControls
                                    pagination={matchPagination}
                                    onPageChange={setMatchPage}
                                />
                            )}
                        </>
                    )}
                </TabsContent>
            </Tabs>
        </main>
    );
}

export default function PlayerDetailPage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10"><LoadingState rows={3} /></div>}>
            <PlayerDetailContent />
        </Suspense>
    );
}

