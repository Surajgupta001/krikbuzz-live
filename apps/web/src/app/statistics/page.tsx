"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Medal, RefreshCw, Target, Trophy } from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatNumber, matchFormatLabel, normalizePagination } from "@/lib/format";
import {
    EmptyState,
    ErrorState,
    LoadingState,
    PageHeading,
    PaginationControls,
} from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MatchFormat, Pagination, TeamMini } from "@/lib/types";

type Discipline = "batting" | "bowling" | "fielding";

interface PlayerMini {
    id: string;
    name: string;
    fullName?: string | null;
    country?: string | null;
    role?: string;
}

interface LeaderboardEntry {
    rank: number;
    playerId: string;
    playerName: string;
    player: PlayerMini | null;
    team: TeamMini | null;
    country: string | null;
    matches: number;
    innings?: number;
    runs?: number;
    average?: number | null;
    strikeRate?: number | null;
    highestScore?: number;
    highestScoreNotOut?: boolean;
    highestScoreDisplay?: string;
    ballsFaced?: number;
    fours?: number;
    sixes?: number;
    notOuts?: number;
    ducks?: number;
    halfCenturies?: number;
    centuries?: number;
    doubleCenturies?: number;
    boundaryPercentage?: number | null;
    legalBalls?: number;
    overs?: string;
    runsConceded?: number;
    wickets?: number;
    maidens?: number;
    economy?: number | null;
    bestBowling?: { wickets: number; runs: number; figures: string } | null;
    bestBowlingFigures?: string | null;
    threeWicketHauls?: number;
    fiveWicketHauls?: number;
    catches?: number;
    runOuts?: number;
    stumpings?: number;
    totalDismissals?: number;
}

interface LeaderboardResponse {
    discipline: Discipline;
    filters: {
        format: string | null;
        sortBy: string;
        order: string;
        minimumQualification: number;
    };
    data: LeaderboardEntry[];
    pagination: Pagination;
}

const disciplines: Array<{
    value: Discipline;
    label: string;
    icon: typeof BarChart3;
    defaultSort: string;
}> = [
    { value: "batting", label: "Batting", icon: Trophy, defaultSort: "runs" },
    { value: "bowling", label: "Bowling", icon: Target, defaultSort: "wickets" },
    { value: "fielding", label: "Fielding", icon: Medal, defaultSort: "totalDismissals" },
];

const sortOptions: Record<Discipline, Array<{ value: string; label: string }>> = {
    batting: [
        { value: "runs", label: "Runs" },
        { value: "average", label: "Average" },
        { value: "strikeRate", label: "Strike rate" },
        { value: "highestScore", label: "Highest score" },
        { value: "centuries", label: "Centuries" },
        { value: "halfCenturies", label: "Fifties" },
        { value: "sixes", label: "Sixes" },
        { value: "fours", label: "Fours" },
        { value: "matches", label: "Matches" },
        { value: "innings", label: "Innings" },
        { value: "notOuts", label: "Not outs" },
        { value: "ducks", label: "Ducks" },
        { value: "boundaryPercentage", label: "Boundary %" },
    ],
    bowling: [
        { value: "wickets", label: "Wickets" },
        { value: "economy", label: "Economy" },
        { value: "average", label: "Average" },
        { value: "strikeRate", label: "Strike rate" },
        { value: "maidens", label: "Maidens" },
        { value: "bestBowling", label: "Best bowling" },
        { value: "fiveWicketHauls", label: "Five-wicket hauls" },
        { value: "matches", label: "Matches" },
        { value: "innings", label: "Innings" },
    ],
    fielding: [
        { value: "totalDismissals", label: "Total dismissals" },
        { value: "catches", label: "Catches" },
        { value: "runOuts", label: "Run outs" },
        { value: "stumpings", label: "Stumpings" },
        { value: "matches", label: "Matches" },
    ],
};

function isAscendingDefault(discipline: Discipline, sortBy: string) {
    return (
        discipline === "bowling" &&
        ["average", "economy", "strikeRate"].includes(sortBy)
    );
}

function LeaderboardContent() {
    const [discipline, setDiscipline] = useState<Discipline>("batting");
    const [format, setFormat] = useState<"ALL" | MatchFormat>("ALL");
    const [sortBy, setSortBy] = useState("runs");
    const [order, setOrder] = useState<"asc" | "desc">("desc");
    const [minimumQualification, setMinimumQualification] = useState("");
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState("10");
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams({
                page: String(page),
                limit,
                sortBy,
                order,
            });
            if (format !== "ALL") params.set("format", format);
            if (minimumQualification.trim() !== "") {
                params.set("minimumQualification", minimumQualification.trim());
            }
            const response = await apiFetch<LeaderboardResponse>(
                `/api/statistics/leaderboards/${discipline}?${params.toString()}`,
            );
            setEntries(response.data);
            setPagination(normalizePagination(response.pagination));
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load this leaderboard"));
            setEntries([]);
            setPagination(null);
        } finally {
            setLoading(false);
        }
    }, [discipline, format, sortBy, order, minimumQualification, page, limit]);

    useEffect(() => {
        void load();
    }, [load]);

    function changeDiscipline(next: Discipline) {
        const config = disciplines.find((item) => item.value === next);
        const nextSort = config?.defaultSort ?? "runs";
        setDiscipline(next);
        setSortBy(nextSort);
        setOrder(isAscendingDefault(next, nextSort) ? "asc" : "desc");
        setMinimumQualification("");
        setPage(1);
    }

    return (
        <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 sm:py-10">
            <PageHeading
                eyebrow="Numbers"
                title="Statistics"
                description="Explore batting, bowling and fielding leaderboards across formats, with sortable metrics and qualification filters. Open any player for their full career profile."
            >
                <Button variant="outline" onClick={() => void load()} disabled={loading}>
                    <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
                </Button>
            </PageHeading>

            <Tabs
                value={discipline}
                onValueChange={(value) => changeDiscipline((value as Discipline) ?? "batting")}
                className="gap-5"
            >
                <TabsList className="h-auto w-full justify-start p-1 sm:w-fit">
                    {disciplines.map((item) => (
                        <TabsTrigger key={item.value} value={item.value} className="h-8 gap-1.5 px-4">
                            <item.icon className="h-3.5 w-3.5" /> {item.label}
                        </TabsTrigger>
                    ))}
                </TabsList>

                <Card>
                    <CardContent className="grid gap-4 p-4 md:grid-cols-2 lg:grid-cols-6">
                        <div className="space-y-2">
                            <Label htmlFor="leaderboard-format">Format</Label>
                            <Select
                                value={format}
                                onValueChange={(value) => {
                                    setFormat((value as "ALL" | MatchFormat) ?? "ALL");
                                    setPage(1);
                                }}
                            >
                                <SelectTrigger id="leaderboard-format" className="w-full">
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
                        <div className="space-y-2">
                            <Label htmlFor="leaderboard-sort">Sort by</Label>
                            <Select
                                value={sortBy}
                                onValueChange={(value) => {
                                    const nextSort = value ?? sortOptions[discipline][0].value;
                                    setSortBy(nextSort);
                                    setOrder(isAscendingDefault(discipline, nextSort) ? "asc" : "desc");
                                    setPage(1);
                                }}
                            >
                                <SelectTrigger id="leaderboard-sort" className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {sortOptions[discipline].map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="leaderboard-order">Order</Label>
                            <Select
                                value={order}
                                onValueChange={(value) => {
                                    setOrder((value as "asc" | "desc") ?? "desc");
                                    setPage(1);
                                }}
                            >
                                <SelectTrigger id="leaderboard-order" className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="desc">Highest first</SelectItem>
                                    <SelectItem value="asc">Lowest first</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="leaderboard-minimum">Minimum balls</Label>
                            <Input
                                id="leaderboard-minimum"
                                type="number"
                                min={0}
                                step={1}
                                value={minimumQualification}
                                onChange={(event) => {
                                    setMinimumQualification(event.target.value);
                                    setPage(1);
                                }}
                                placeholder="Any"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="leaderboard-limit">Rows</Label>
                            <Select
                                value={limit}
                                onValueChange={(value) => {
                                    setLimit(value ?? "10");
                                    setPage(1);
                                }}
                            >
                                <SelectTrigger id="leaderboard-limit" className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="10">10 per page</SelectItem>
                                    <SelectItem value="25">25 per page</SelectItem>
                                    <SelectItem value="50">50 per page</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-end">
                            <p className="text-xs text-muted-foreground">
                                Rates need balls faced or bowled; qualification defaults to at least 1 ball for rate sorts.
                            </p>
                        </div>
                    </CardContent>
                </Card>

                {disciplines.map((item) => (
                    <TabsContent key={item.value} value={item.value} className="space-y-4">
                        {error ? (
                            <ErrorState message={error} onRetry={() => void load()} />
                        ) : loading ? (
                            <LoadingState label={`Loading ${item.label.toLowerCase()} leaderboard`} rows={4} />
                        ) : entries.length === 0 ? (
                            <EmptyState
                                title="No qualifying players"
                                description="Try lowering the minimum balls, changing the format or sorting by another metric."
                                icon={<BarChart3 className="h-5 w-5" />}
                            />
                        ) : (
                            <>
                                <Card>
                                    <CardContent className="overflow-x-auto p-0">
                                        <table className="w-full min-w-[760px] text-left text-sm">
                                            <thead className="bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                                                <tr>
                                                    <th className="px-4 py-3 font-semibold">#</th>
                                                    <th className="px-3 py-3 font-semibold">Player</th>
                                                    <th className="px-3 py-3 text-right font-semibold">M</th>
                                                    {discipline === "batting" && (
                                                        <>
                                                            <th className="px-3 py-3 text-right font-semibold">Runs</th>
                                                            <th className="px-3 py-3 text-right font-semibold">HS</th>
                                                            <th className="px-3 py-3 text-right font-semibold">Avg</th>
                                                            <th className="px-3 py-3 text-right font-semibold">SR</th>
                                                            <th className="px-3 py-3 text-right font-semibold">100s</th>
                                                            <th className="px-4 py-3 text-right font-semibold">50s</th>
                                                        </>
                                                    )}
                                                    {discipline === "bowling" && (
                                                        <>
                                                            <th className="px-3 py-3 text-right font-semibold">Wkts</th>
                                                            <th className="px-3 py-3 text-right font-semibold">Best</th>
                                                            <th className="px-3 py-3 text-right font-semibold">Econ</th>
                                                            <th className="px-3 py-3 text-right font-semibold">Avg</th>
                                                            <th className="px-3 py-3 text-right font-semibold">SR</th>
                                                            <th className="px-4 py-3 text-right font-semibold">5W</th>
                                                        </>
                                                    )}
                                                    {discipline === "fielding" && (
                                                        <>
                                                            <th className="px-3 py-3 text-right font-semibold">Catches</th>
                                                            <th className="px-3 py-3 text-right font-semibold">Run outs</th>
                                                            <th className="px-3 py-3 text-right font-semibold">Stumpings</th>
                                                            <th className="px-4 py-3 text-right font-semibold">Total</th>
                                                        </>
                                                    )}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {entries.map((entry) => (
                                                    <tr
                                                        key={entry.playerId}
                                                        className="border-t border-border/70 transition-colors hover:bg-muted/25"
                                                    >
                                                        <td className="px-4 py-3">
                                                            <span
                                                                className={
                                                                    entry.rank <= 3
                                                                        ? "inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-black text-primary"
                                                                        : "inline-flex h-7 w-7 items-center justify-center text-xs font-semibold text-muted-foreground"
                                                                }
                                                            >
                                                                {entry.rank}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-3">
                                                            <Link
                                                                href={`/players/${entry.playerId}`}
                                                                className="font-bold hover:text-primary"
                                                            >
                                                                {entry.playerName}
                                                            </Link>
                                                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                                                {entry.country && <span>{entry.country}</span>}
                                                                {entry.team && (
                                                                    <Link
                                                                        href={`/teams/${entry.team.id}`}
                                                                        className="hover:text-primary"
                                                                    >
                                                                        {entry.team.shortName || entry.team.name}
                                                                    </Link>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-3 text-right tabular-nums">{entry.matches}</td>
                                                        {discipline === "batting" && (
                                                            <>
                                                                <td className="px-3 py-3 text-right font-black tabular-nums">
                                                                    {entry.runs ?? 0}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {entry.highestScoreDisplay ??
                                                                        `${entry.highestScore ?? 0}${entry.highestScoreNotOut ? "*" : ""}`}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {formatNumber(entry.average)}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {formatNumber(entry.strikeRate)}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {entry.centuries ?? 0}
                                                                </td>
                                                                <td className="px-4 py-3 text-right tabular-nums">
                                                                    {entry.halfCenturies ?? 0}
                                                                </td>
                                                            </>
                                                        )}
                                                        {discipline === "bowling" && (
                                                            <>
                                                                <td className="px-3 py-3 text-right font-black tabular-nums">
                                                                    {entry.wickets ?? 0}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {entry.bestBowling?.figures ??
                                                                        entry.bestBowlingFigures ??
                                                                        "—"}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {formatNumber(entry.economy)}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {formatNumber(entry.average)}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {formatNumber(entry.strikeRate)}
                                                                </td>
                                                                <td className="px-4 py-3 text-right tabular-nums">
                                                                    {entry.fiveWicketHauls ?? 0}
                                                                </td>
                                                            </>
                                                        )}
                                                        {discipline === "fielding" && (
                                                            <>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {entry.catches ?? 0}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {entry.runOuts ?? 0}
                                                                </td>
                                                                <td className="px-3 py-3 text-right tabular-nums">
                                                                    {entry.stumpings ?? 0}
                                                                </td>
                                                                <td className="px-4 py-3 text-right font-black tabular-nums">
                                                                    {entry.totalDismissals ?? 0}
                                                                </td>
                                                            </>
                                                        )}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </CardContent>
                                </Card>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                    <Badge variant="outline">
                                        {format === "ALL" ? "All formats" : matchFormatLabel(format)}
                                    </Badge>
                                    <span>
                                        Sorted by {sortOptions[discipline].find((option) => option.value === sortBy)?.label ?? sortBy} ·{" "}
                                        {order === "asc" ? "lowest first" : "highest first"}
                                    </span>
                                </div>
                                {pagination && (
                                    <PaginationControls
                                        pagination={pagination}
                                        onPageChange={(nextPage) => {
                                            setPage(nextPage);
                                            window.scrollTo({ top: 0, behavior: "smooth" });
                                        }}
                                    />
                                )}
                            </>
                        )}
                    </TabsContent>
                ))}
            </Tabs>
        </main>
    );
}

export default function StatisticsPage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10"><LoadingState rows={5} /></div>}>
            <LeaderboardContent />
        </Suspense>
    );
}
