"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatNumber, formatOvers, oversFromBalls } from "@/lib/format";
import { EmptyState, ErrorState, LoadingState } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface PlayerMini {
    id: string;
    name: string;
    fullName: string | null;
    country: string;
    role: string;
}

interface TeamMini {
    id: string;
    name: string;
    shortName: string;
}

interface BattingRow {
    playerId: string;
    player: PlayerMini | null;
    runs: number;
    ballsFaced: number;
    fours: number;
    sixes: number;
    strikeRate: number | null;
    isNotOut: boolean;
    dismissal: {
        wicketType: string | null;
        bowler: PlayerMini | null;
        fielder: PlayerMini | null;
    } | null;
}

interface BowlingRow {
    playerId: string;
    player: PlayerMini | null;
    overs: string;
    maidens: number;
    runsConceded: number;
    wickets: number;
    economy: number | null;
    average: number | null;
    strikeRate: number | null;
}

interface OverSummary {
    over: number;
    overNumber: number;
    runs: number;
    wickets: number;
    legalBalls: number;
    cumulativeScore: string;
    runRate: number | null;
}

interface InningsAnalytics {
    innings: {
        id: string;
        inningsNumber: number;
        status: string;
        battingTeam: TeamMini | null;
        bowlingTeam: TeamMini | null;
        totalRuns: number;
        wickets: number;
        legalBalls: number;
        overs: string;
        target: number | null;
        isDeclared: boolean;
        score: string;
    };
    batting: BattingRow[];
    bowling: BowlingRow[];
    fallOfWickets: Array<{
        wicketNumber: number;
        scoreDisplay: string;
        overDisplay: string;
        wicketType: string | null;
        player: PlayerMini | null;
        bowler: PlayerMini | null;
        fielder: PlayerMini | null;
    }>;
    partnerships: Array<{
        partnershipNumber: number;
        batters: [PlayerMini | null, PlayerMini | null];
        runs: number;
        balls: number;
        startScore: number;
        endScore: number;
        startOver: string | null;
        endOver: string | null;
        isUnbroken: boolean;
        dismissal: {
            wicketType: string | null;
            dismissedPlayer: PlayerMini | null;
            bowler: PlayerMini | null;
        } | null;
    }>;
    overByOver: OverSummary[];
    runSummary: {
        currentRunRate: number | null;
        requiredRunRate: number | null;
        remainingRuns: number | null;
        remainingLegalBalls: number | null;
        target: number | null;
    };
    powerplay: {
        overs: number;
        runs: number;
        wickets: number;
        runRate: number | null;
    } | null;
}

interface MatchAnalyticsResponse {
    data: {
        match: {
            id: string;
            title: string;
            format: string;
            status: string;
        };
        innings: InningsAnalytics[];
    };
}

export function StatisticsPanel({ matchId }: { matchId: string }) {
    const [data, setData] = useState<MatchAnalyticsResponse["data"] | null>(null);
    const [selectedId, setSelectedId] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const response = await apiFetch<MatchAnalyticsResponse>(
                `/api/statistics/matches/${matchId}`,
            );
            setData(response.data);
            const innings = response.data.innings;
            const preferred =
                innings.find((item) => item.innings.status === "IN_PROGRESS") ??
                innings[innings.length - 1];
            setSelectedId((current) =>
                innings.some((item) => item.innings.id === current)
                    ? current
                    : preferred?.innings.id ?? "",
            );
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load match statistics"));
        } finally {
            setLoading(false);
        }
    }, [matchId]);

    useEffect(() => {
        void load();
    }, [load]);

    const selected = useMemo(
        () => data?.innings.find((item) => item.innings.id === selectedId) ?? null,
        [data, selectedId],
    );

    if (loading) return <LoadingState label="Loading match analytics" rows={2} />;
    if (error) return <ErrorState message={error} onRetry={() => void load()} />;
    if (!data || data.innings.length === 0) {
        return (
            <EmptyState
                title="No analytics yet"
                description="Batting, bowling, partnership and over-by-over analytics appear once scoring starts."
                icon={<BarChart3 className="h-5 w-5" />}
            />
        );
    }

    const totals = data.innings.reduce(
        (accumulator, item) => ({
            runs: accumulator.runs + item.innings.totalRuns,
            wickets: accumulator.wickets + item.innings.wickets,
            legalBalls: accumulator.legalBalls + item.innings.legalBalls,
        }),
        { runs: 0, wickets: 0, legalBalls: 0 },
    );
    const overallRunRate =
        totals.legalBalls > 0 ? (totals.runs * 6) / totals.legalBalls : null;

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
                {data.innings.map((item) => (
                    <Button
                        key={item.innings.id}
                        size="sm"
                        variant={item.innings.id === selectedId ? "default" : "outline"}
                        onClick={() => setSelectedId(item.innings.id)}
                    >
                        Innings {item.innings.inningsNumber} ·{" "}
                        {item.innings.battingTeam?.shortName || item.innings.battingTeam?.name}
                    </Button>
                ))}
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <StatTile label="Total runs" value={String(totals.runs)} />
                <StatTile label="Wickets" value={String(totals.wickets)} />
                <StatTile label="Overs bowled" value={oversFromBalls(totals.legalBalls)} />
                <StatTile label="Overall run rate" value={formatNumber(overallRunRate)} />
            </div>

            {selected && (
                <>
                    <Card>
                        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                            <div>
                                <CardTitle className="flex items-center gap-2">
                                    <TrendingUp className="h-4 w-4 text-primary" />
                                    {selected.innings.battingTeam?.name} · Innings{" "}
                                    {selected.innings.inningsNumber}
                                </CardTitle>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    {selected.innings.status === "IN_PROGRESS" ? "Live" : "Completed"}
                                    {selected.innings.isDeclared ? " · Declared" : ""}
                                    {selected.innings.target !== null
                                        ? ` · Target ${selected.innings.target}`
                                        : ""}
                                </p>
                            </div>
                            <div className="text-right">
                                <p className="text-3xl font-black text-primary">
                                    {selected.innings.totalRuns}/{selected.innings.wickets}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {formatOvers(selected.innings.overs)} overs · RR{" "}
                                    {formatNumber(selected.runSummary.currentRunRate)}
                                </p>
                            </div>
                        </CardHeader>
                        <CardContent className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
                            {selected.runSummary.target !== null && (
                                <>
                                    <StatTile
                                        label="Runs needed"
                                        value={formatNumber(selected.runSummary.remainingRuns)}
                                    />
                                    <StatTile
                                        label="Balls remaining"
                                        value={formatNumber(selected.runSummary.remainingLegalBalls)}
                                    />
                                    <StatTile
                                        label="Required rate"
                                        value={formatNumber(selected.runSummary.requiredRunRate)}
                                    />
                                </>
                            )}
                            {selected.powerplay && (
                                <StatTile
                                    label={`Powerplay (${selected.powerplay.overs} ov)`}
                                    value={`${selected.powerplay.runs}/${selected.powerplay.wickets} · RR ${formatNumber(selected.powerplay.runRate)}`}
                                />
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Batting</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full min-w-[620px] text-left text-sm">
                                <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                                    <tr>
                                        <th className="pb-3 font-semibold">Batter</th>
                                        <th className="pb-3 text-right font-semibold">R</th>
                                        <th className="pb-3 text-right font-semibold">B</th>
                                        <th className="pb-3 text-right font-semibold">4s</th>
                                        <th className="pb-3 text-right font-semibold">6s</th>
                                        <th className="pb-3 text-right font-semibold">SR</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {selected.batting.map((row, index) => (
                                        <tr
                                            key={`${row.playerId}-${index}`}
                                            className="border-t border-border"
                                        >
                                            <td className="py-3">
                                                <p className="font-semibold">
                                                    {row.player?.name ?? "Unknown batter"}
                                                    {row.isNotOut && (
                                                        <span className="ml-1 text-primary">*</span>
                                                    )}
                                                </p>
                                                <p className="text-[11px] text-muted-foreground">
                                                    {row.dismissal
                                                        ? `${row.dismissal.wicketType?.replaceAll("_", " ") ?? "Out"}${
                                                              row.dismissal.bowler
                                                                  ? ` b ${row.dismissal.bowler.name}`
                                                                  : ""
                                                          }${
                                                              row.dismissal.fielder
                                                                  ? ` (${row.dismissal.fielder.name})`
                                                                  : ""
                                                          }`
                                                        : "not out"}
                                                </p>
                                            </td>
                                            <td className="py-3 text-right font-black tabular-nums">
                                                {row.runs}
                                            </td>
                                            <td className="py-3 text-right tabular-nums text-muted-foreground">
                                                {row.ballsFaced}
                                            </td>
                                            <td className="py-3 text-right tabular-nums">
                                                {row.fours}
                                            </td>
                                            <td className="py-3 text-right tabular-nums">
                                                {row.sixes}
                                            </td>
                                            <td className="py-3 text-right tabular-nums text-muted-foreground">
                                                {formatNumber(row.strikeRate)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Bowling</CardTitle>
                        </CardHeader>
                        <CardContent className="overflow-x-auto">
                            <table className="w-full min-w-[620px] text-left text-sm">
                                <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                                    <tr>
                                        <th className="pb-3 font-semibold">Bowler</th>
                                        <th className="pb-3 text-right font-semibold">O</th>
                                        <th className="pb-3 text-right font-semibold">M</th>
                                        <th className="pb-3 text-right font-semibold">R</th>
                                        <th className="pb-3 text-right font-semibold">W</th>
                                        <th className="pb-3 text-right font-semibold">Econ</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {selected.bowling.map((row, index) => (
                                        <tr
                                            key={`${row.playerId}-${index}`}
                                            className="border-t border-border"
                                        >
                                            <td className="py-3 font-semibold">
                                                {row.player?.name ?? "Unknown bowler"}
                                            </td>
                                            <td className="py-3 text-right tabular-nums">
                                                {row.overs}
                                            </td>
                                            <td className="py-3 text-right tabular-nums">
                                                {row.maidens}
                                            </td>
                                            <td className="py-3 text-right tabular-nums">
                                                {row.runsConceded}
                                            </td>
                                            <td className="py-3 text-right font-black tabular-nums">
                                                {row.wickets}
                                            </td>
                                            <td className="py-3 text-right tabular-nums text-muted-foreground">
                                                {formatNumber(row.economy)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>

                    <div className="grid gap-5 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle>Over-by-over</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {selected.overByOver.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        No completed overs yet.
                                    </p>
                                ) : (
                                    <div className="flex max-h-80 flex-wrap gap-2 overflow-y-auto pr-1">
                                        {selected.overByOver.map((over) => (
                                            <div
                                                key={over.overNumber}
                                                className={cn(
                                                    "w-16 rounded-lg border p-2 text-center",
                                                    over.wickets > 0
                                                        ? "border-destructive/30 bg-destructive/5"
                                                        : over.runs >= 12
                                                          ? "border-primary/30 bg-primary/10"
                                                          : "border-border bg-muted/30",
                                                )}
                                            >
                                                <p className="text-[10px] text-muted-foreground">
                                                    Ov {over.overNumber}
                                                </p>
                                                <p className="text-sm font-black tabular-nums">
                                                    {over.runs}
                                                    {over.wickets > 0 ? `/${over.wickets}` : ""}
                                                </p>
                                                <p className="text-[9px] text-muted-foreground">
                                                    {over.cumulativeScore}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Fall of wickets</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {selected.fallOfWickets.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        No wickets have fallen.
                                    </p>
                                ) : (
                                    <ol className="space-y-3">
                                        {selected.fallOfWickets.map((wicket) => (
                                            <li
                                                key={wicket.wicketNumber}
                                                className="flex items-start justify-between gap-3 text-sm"
                                            >
                                                <div>
                                                    <p className="font-semibold">
                                                        {wicket.player?.name ?? "Batter"}{" "}
                                                        <span className="font-normal text-muted-foreground">
                                                            ({wicket.wicketType?.replaceAll("_", " ") ?? "out"})
                                                        </span>
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {wicket.bowler?.name
                                                            ? `Bowler: ${wicket.bowler.name}`
                                                            : ""}
                                                        {wicket.fielder?.name
                                                            ? ` · Fielder: ${wicket.fielder.name}`
                                                            : ""}
                                                    </p>
                                                </div>
                                                <Badge variant="outline" className="shrink-0">
                                                    {wicket.scoreDisplay} · {wicket.overDisplay}
                                                </Badge>
                                            </li>
                                        ))}
                                    </ol>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Partnerships</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {selected.partnerships.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    No partnerships recorded.
                                </p>
                            ) : (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {selected.partnerships.map((partnership) => (
                                        <div
                                            key={partnership.partnershipNumber}
                                            className="rounded-xl border border-border bg-muted/20 p-4"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <p className="text-sm font-bold">
                                                    {partnership.batters
                                                        .map((batter) => batter?.name ?? "Unknown")
                                                        .join(" & ")}
                                                </p>
                                                <Badge variant="outline">
                                                    {partnership.runs} runs
                                                </Badge>
                                            </div>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {partnership.balls} balls · {partnership.startScore} →{" "}
                                                {partnership.endScore}
                                                {partnership.startOver
                                                    ? ` · ${partnership.startOver}${
                                                          partnership.endOver
                                                              ? `–${partnership.endOver}`
                                                              : ""
                                                      } ov`
                                                    : ""}
                                            </p>
                                            <p className="mt-2 text-xs text-muted-foreground">
                                                {partnership.isUnbroken
                                                    ? "Unbroken partnership"
                                                    : partnership.dismissal
                                                      ? `${partnership.dismissal.dismissedPlayer?.name ?? "Batter"} out${
                                                            partnership.dismissal.wicketType
                                                                ? ` (${partnership.dismissal.wicketType.replaceAll("_", " ")})`
                                                                : ""
                                                        }`
                                                      : "Partnership ended"}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </>
            )}
        </div>
    );
}

function StatTile({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-xl border border-border bg-muted/20 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {label}
            </p>
            <p className="mt-1 text-lg font-black tabular-nums">{value}</p>
        </div>
    );
}
