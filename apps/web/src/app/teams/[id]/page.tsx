"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
    ArrowLeft,
    ArrowRight,
    BarChart3,
    CalendarDays,
    ListChecks,
    ShieldCheck,
    Users,
} from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import {
    formatDate,
    formatNumber,
    formatShortDate,
    matchFormatLabel,
    normalizePagination,
    resultTypeLabel,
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
import type { MatchFormat, MatchStatus, Pagination, Player, PlayerRole, Team, TeamProfile } from "@/lib/types";

interface TeamDetail extends Team {
    _count?: { players: number };
}

interface TeamRecentResult {
    matchId: string;
    title: string;
    format: string;
    date: string;
    opponent: { id: string | null; name: string | null };
    outcome: "WIN" | "LOSS" | "TIE" | "DRAW" | "NO_RESULT";
    resultType: string;
    resultSummary: string | null;
    teamRuns: number;
    opponentRuns: number;
    teamWickets: number;
    opponentWickets: number;
}

interface TeamBreakdown {
    matchesPlayed: number;
    wins: number;
    losses: number;
    ties: number;
    draws: number;
    noResults: number;
    winPercentage: number;
    runsScored: number;
    runsConceded: number;
    highestScore: number | null;
    lowestScore: number | null;
    averageScore: number | null;
    battingInnings: number;
    bowlingInnings: number;
    recentResults: TeamRecentResult[];
}

interface TeamStatistics extends TeamBreakdown {
    team: TeamProfile;
    filters: { format: string | null };
    byFormat: {
        overall: TeamBreakdown;
        T20: TeamBreakdown;
        ODI: TeamBreakdown;
        TEST: TeamBreakdown;
    };
}

interface TeamMatchHistoryRow {
    matchId: string;
    title: string;
    format: string;
    status: MatchStatus;
    venue: string | null;
    teamA: string;
    teamB: string;
    teamAId: string | null;
    teamBId: string | null;
    scheduledAt: string | null;
    completedAt: string | null;
    createdAt: string;
    resultType: string | null;
    resultSummary: string | null;
    winnerTeamId: string | null;
    teamOutcome: "WIN" | "LOSS" | "TIE" | "DRAW" | "NO_RESULT" | null;
    opponent: { id: string | null; name: string | null };
}

interface TeamMatchesResponse {
    data: TeamMatchHistoryRow[];
    pagination: Pagination;
}

interface TeamPlayersResponse {
    team: Team;
    players: Player[];
    pagination: Pagination;
}

type TeamTab = "overview" | "squad" | "matches";
type FormatFilter = "ALL" | MatchFormat;

function outcomeClass(outcome: TeamMatchHistoryRow["teamOutcome"]) {
    if (outcome === "WIN") return "border-primary/30 bg-primary/10 text-primary";
    if (outcome === "LOSS") return "border-destructive/30 bg-destructive/10 text-destructive";
    if (outcome === "TIE" || outcome === "DRAW" || outcome === "NO_RESULT") {
        return "border-amber-500/30 bg-amber-500/10 text-amber-400";
    }
    return "border-border text-muted-foreground";
}

function TeamDetailContent() {
    const { id } = useParams<{ id: string }>();
    const [team, setTeam] = useState<TeamDetail | null>(null);
    const [statistics, setStatistics] = useState<TeamStatistics | null>(null);
    const [players, setPlayers] = useState<Player[]>([]);
    const [playerPagination, setPlayerPagination] = useState<Pagination | null>(null);
    const [matches, setMatches] = useState<TeamMatchHistoryRow[]>([]);
    const [matchPagination, setMatchPagination] = useState<Pagination | null>(null);
    const [formatFilter, setFormatFilter] = useState<FormatFilter>("ALL");
    const [matchStatus, setMatchStatus] = useState<"ALL" | MatchStatus>("ALL");
    const [matchPage, setMatchPage] = useState(1);
    const [playerPage, setPlayerPage] = useState(1);
    const [profileAttempt, setProfileAttempt] = useState(0);
    const [tab, setTab] = useState<TeamTab>("overview");
    const [profileLoading, setProfileLoading] = useState(true);
    const [squadLoading, setSquadLoading] = useState(true);
    const [matchesLoading, setMatchesLoading] = useState(true);
    const [profileError, setProfileError] = useState("");
    const [squadError, setSquadError] = useState("");
    const [matchesError, setMatchesError] = useState("");

    useEffect(() => {
        let active = true;
        setProfileLoading(true);
        setProfileError("");
        const formatParam = formatFilter === "ALL" ? "" : `?format=${formatFilter}`;
        Promise.all([
            apiFetch<{ data: TeamDetail }>(`/api/teams/${id}`),
            apiFetch<{ data: TeamStatistics }>(`/api/statistics/teams/${id}${formatParam}`),
        ])
            .then(([teamResponse, statsResponse]) => {
                if (!active) return;
                setTeam(teamResponse.data);
                setStatistics(statsResponse.data);
            })
            .catch((cause) => {
                if (!active) return;
                setProfileError(getErrorMessage(cause, "Unable to load this team"));
            })
            .finally(() => {
                if (active) setProfileLoading(false);
            });
        return () => {
            active = false;
        };
    }, [id, formatFilter, profileAttempt]);

    const loadSquad = useCallback(async () => {
        setSquadLoading(true);
        setSquadError("");
        try {
            const response = await apiFetch<TeamPlayersResponse>(
                `/api/teams/${id}/players?page=${playerPage}&limit=12`,
            );
            setPlayers(response.players);
            setPlayerPagination(normalizePagination(response.pagination));
        } catch (cause) {
            setSquadError(getErrorMessage(cause, "Unable to load the squad"));
        } finally {
            setSquadLoading(false);
        }
    }, [id, playerPage]);

    useEffect(() => {
        void loadSquad();
    }, [loadSquad]);

    const loadMatches = useCallback(async () => {
        setMatchesLoading(true);
        setMatchesError("");
        try {
            const params = new URLSearchParams({
                page: String(matchPage),
                limit: "10",
            });
            if (formatFilter !== "ALL") params.set("format", formatFilter);
            if (matchStatus !== "ALL") params.set("status", matchStatus);
            const response = await apiFetch<TeamMatchesResponse>(
                `/api/statistics/teams/${id}/matches?${params.toString()}`,
            );
            setMatches(response.data);
            setMatchPagination(normalizePagination(response.pagination));
        } catch (cause) {
            setMatchesError(getErrorMessage(cause, "Unable to load team matches"));
        } finally {
            setMatchesLoading(false);
        }
    }, [id, matchPage, formatFilter, matchStatus]);

    useEffect(() => {
        void loadMatches();
    }, [loadMatches]);

    if (profileLoading && !team) {
        return (
            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
                <LoadingState label="Loading team profile" rows={3} />
            </main>
        );
    }

    if (!team || !statistics) {
        return (
            <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
                <ErrorState
                    message={profileError || "We could not find this team."}
                    onRetry={() => setProfileAttempt((attempt) => attempt + 1)}
                />
                <div className="mt-5 text-center">
                    <Button variant="outline" nativeButton={false} render={<Link href="/teams" />}>
                        <ArrowLeft className="h-3.5 w-3.5" /> Back to teams
                    </Button>
                </div>
            </main>
        );
    }

    const statCards = [
        { label: "Matches", value: statistics.matchesPlayed, sub: `${statistics.battingInnings} batting innings` },
        { label: "Wins", value: statistics.wins, sub: `${formatNumber(statistics.winPercentage, 1)}% win rate` },
        { label: "Losses", value: statistics.losses, sub: `${statistics.ties} ties · ${statistics.draws} draws` },
        {
            label: "Runs scored",
            value: statistics.runsScored,
            sub: `Conceded ${statistics.runsConceded}`,
        },
    ];

    return (
        <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
            <Button variant="ghost" size="sm" className="-ml-2" nativeButton={false} render={<Link href="/teams" />}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back to teams
            </Button>

            <section className="overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
                    <div className="flex items-center gap-4">
                        {team.logo ? (
                            <Image
                                src={team.logo}
                                alt=""
                                width={72}
                                height={72}
                                unoptimized
                                className="h-18 w-18 rounded-2xl border border-border object-cover"
                            />
                        ) : (
                            <div className="flex h-18 w-18 items-center justify-center rounded-2xl bg-primary/15 text-lg font-black text-primary">
                                {team.shortName.slice(0, 3)}
                            </div>
                        )}
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">
                                Team profile
                            </p>
                            <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">
                                {team.name}
                            </h1>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                                <Badge variant="secondary">{team.shortName}</Badge>
                                <span className="inline-flex items-center gap-1">
                                    <ShieldCheck className="h-3.5 w-3.5" /> {team.country}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Users className="h-3.5 w-3.5" /> {team._count?.players ?? 0} players
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-col items-start gap-2 sm:items-end">
                        <label htmlFor="team-format-filter" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Statistics format
                        </label>
                        <Select
                            value={formatFilter}
                            onValueChange={(value) => {
                                setFormatFilter((value as FormatFilter) ?? "ALL");
                                setMatchPage(1);
                            }}
                        >
                            <SelectTrigger id="team-format-filter" className="w-36">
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

            <Tabs value={tab} onValueChange={(value) => setTab(value as TeamTab)} className="gap-5">
                <TabsList className="h-auto w-full justify-start overflow-x-auto p-1">
                    <TabsTrigger value="overview" className="h-8 flex-none px-3">
                        <BarChart3 className="h-3.5 w-3.5" /> Overview
                    </TabsTrigger>
                    <TabsTrigger value="squad" className="h-8 flex-none px-3">
                        <Users className="h-3.5 w-3.5" /> Squad
                    </TabsTrigger>
                    <TabsTrigger value="matches" className="h-8 flex-none px-3">
                        <ListChecks className="h-3.5 w-3.5" /> Matches
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-5">
                    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {statCards.map((item) => (
                            <Card key={item.label}>
                                <CardContent className="p-5">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                        {item.label}
                                    </p>
                                    <p className="mt-1.5 text-3xl font-black tabular-nums">{item.value}</p>
                                    <p className="mt-1 text-xs text-muted-foreground">{item.sub}</p>
                                </CardContent>
                            </Card>
                        ))}
                    </section>

                    <div className="grid gap-5 lg:grid-cols-3">
                        <Card className="lg:col-span-2">
                            <CardHeader>
                                <CardTitle className="text-base">Format breakdown</CardTitle>
                            </CardHeader>
                            <CardContent className="overflow-x-auto p-0">
                                <table className="w-full min-w-[520px] text-left text-sm">
                                    <thead className="bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-2.5 font-semibold">Format</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">M</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">W</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">L</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">Win %</th>
                                            <th className="px-4 py-2.5 text-right font-semibold">Runs</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(["overall", "T20", "ODI", "TEST"] as const).map((key) => {
                                            const row = statistics.byFormat[key];
                                            const active = formatFilter === "ALL" ? key === "overall" : key === formatFilter;
                                            return (
                                                <tr
                                                    key={key}
                                                    className={active ? "border-t border-border bg-primary/5" : "border-t border-border"}
                                                >
                                                    <td className="px-4 py-2.5 font-semibold">
                                                        {key === "overall" ? "Overall" : matchFormatLabel(key)}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums">{row.matchesPlayed}</td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums">{row.wins}</td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums">{row.losses}</td>
                                                    <td className="px-3 py-2.5 text-right tabular-nums">
                                                        {formatNumber(row.winPercentage, 1)}%
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right tabular-nums">{row.runsScored}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Team records</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <div className="flex items-center justify-between border-b border-border pb-3">
                                    <span className="text-muted-foreground">Highest score</span>
                                    <span className="font-black tabular-nums">{statistics.highestScore ?? "—"}</span>
                                </div>
                                <div className="flex items-center justify-between border-b border-border pb-3">
                                    <span className="text-muted-foreground">Lowest score</span>
                                    <span className="font-black tabular-nums">{statistics.lowestScore ?? "—"}</span>
                                </div>
                                <div className="flex items-center justify-between border-b border-border pb-3">
                                    <span className="text-muted-foreground">Average score</span>
                                    <span className="font-black tabular-nums">{formatNumber(statistics.averageScore)}</span>
                                </div>
                                <div className="flex items-center justify-between border-b border-border pb-3">
                                    <span className="text-muted-foreground">Bowling innings</span>
                                    <span className="font-black tabular-nums">{statistics.bowlingInnings}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">Ties / Draws / No results</span>
                                    <span className="font-black tabular-nums">
                                        {statistics.ties} / {statistics.draws} / {statistics.noResults}
                                    </span>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Recent results</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {statistics.recentResults.length === 0 ? (
                                <p className="py-4 text-center text-sm text-muted-foreground">
                                    No completed matches in this format yet.
                                </p>
                            ) : (
                                statistics.recentResults.map((result) => (
                                    <Link
                                        key={result.matchId}
                                        href={`/matches/${result.matchId}`}
                                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3 transition-colors hover:border-primary/40"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant="outline" className={outcomeClass(result.outcome)}>
                                                    {result.outcome.replace("_", " ")}
                                                </Badge>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {formatShortDate(result.date)} · {matchFormatLabel(result.format)}
                                                </span>
                                            </div>
                                            <p className="mt-1.5 truncate text-sm font-bold">{result.title}</p>
                                            <p className="text-xs text-muted-foreground">
                                                vs {result.opponent.name ?? "Opponent"} · {result.teamRuns}/{result.teamWickets} vs {result.opponentRuns}
                                            </p>
                                            {result.resultSummary && (
                                                <p className="mt-1 text-xs text-primary">{result.resultSummary}</p>
                                            )}
                                        </div>
                                        <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                                    </Link>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="squad" className="space-y-4">
                    {squadError ? (
                        <ErrorState message={squadError} onRetry={() => void loadSquad()} />
                    ) : squadLoading ? (
                        <LoadingState label="Loading squad" rows={3} />
                    ) : players.length === 0 ? (
                        <EmptyState
                            title="No players in this squad"
                            description="Players assigned to this team will appear here."
                            icon={<Users className="h-5 w-5" />}
                        />
                    ) : (
                        <>
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {players.map((player) => (
                                    <Card key={player.id} className="transition-colors hover:border-primary/40">
                                        <CardContent className="flex items-center gap-3 p-4">
                                            {player.image ? (
                                                <Image
                                                    src={player.image}
                                                    alt=""
                                                    width={48}
                                                    height={48}
                                                    unoptimized
                                                    className="h-12 w-12 rounded-full border border-border object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-black text-primary">
                                                    {player.name.slice(0, 2).toUpperCase()}
                                                </div>
                                            )}
                                            <div className="min-w-0 flex-1">
                                                <Link
                                                    href={`/players/${player.id}`}
                                                    className="truncate font-bold hover:text-primary"
                                                >
                                                    {player.name}
                                                </Link>
                                                <p className="mt-0.5 text-xs text-muted-foreground">
                                                    {roleLabel(player.role as PlayerRole)} · {player.country}
                                                </p>
                                                <Badge variant="secondary" className="mt-1.5 text-[10px]">
                                                    {player.battingStyle || "Style not set"}
                                                </Badge>
                                            </div>
                                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                            {playerPagination && (
                                <PaginationControls
                                    pagination={playerPagination}
                                    onPageChange={setPlayerPage}
                                />
                            )}
                        </>
                    )}
                </TabsContent>

                <TabsContent value="matches" className="space-y-4">
                    <Card>
                        <CardContent className="grid gap-3 p-4 sm:grid-cols-3">
                            <Select
                                value={matchStatus}
                                onValueChange={(value) => {
                                    setMatchStatus((value as "ALL" | MatchStatus) ?? "ALL");
                                    setMatchPage(1);
                                }}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">All statuses</SelectItem>
                                    <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                                    <SelectItem value="LIVE">Live</SelectItem>
                                    <SelectItem value="COMPLETED">Completed</SelectItem>
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground sm:col-span-2">
                                Format filter from the team header also applies to this match list.
                            </p>
                        </CardContent>
                    </Card>

                    {matchesError ? (
                        <ErrorState message={matchesError} onRetry={() => void loadMatches()} />
                    ) : matchesLoading ? (
                        <LoadingState label="Loading team matches" rows={3} />
                    ) : matches.length === 0 ? (
                        <EmptyState
                            title="No matches found"
                            description="This team has no matches for the selected filters."
                            icon={<CalendarDays className="h-5 w-5" />}
                        />
                    ) : (
                        <>
                            <div className="space-y-3">
                                {matches.map((match) => (
                                    <Link key={match.matchId} href={`/matches/${match.matchId}`} className="block">
                                        <Card className="transition-colors hover:border-primary/40">
                                            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <StatusBadge status={match.status} />
                                                        <Badge variant="secondary">{matchFormatLabel(match.format)}</Badge>
                                                        {match.teamOutcome && (
                                                            <Badge variant="outline" className={outcomeClass(match.teamOutcome)}>
                                                                {match.teamOutcome.replace("_", " ")}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <p className="mt-1.5 truncate text-sm font-bold">{match.title}</p>
                                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                                        {match.teamA} vs {match.teamB} · {match.venue || "Venue TBA"} ·{" "}
                                                        {formatDate(match.scheduledAt ?? match.completedAt ?? match.createdAt)}
                                                    </p>
                                                    {match.status === "COMPLETED" && (
                                                        <p className="mt-1 text-xs font-medium text-primary">
                                                            {resultTypeLabel(match.resultType)}
                                                            {match.resultSummary ? ` — ${match.resultSummary}` : ""}
                                                        </p>
                                                    )}
                                                </div>
                                                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                                            </CardContent>
                                        </Card>
                                    </Link>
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

export default function TeamDetailPage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10"><LoadingState rows={3} /></div>}>
            <TeamDetailContent />
        </Suspense>
    );
}

