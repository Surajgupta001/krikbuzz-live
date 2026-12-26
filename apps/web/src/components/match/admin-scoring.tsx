"use client";

import { useState } from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ExtraType, MatchDetails, WicketType } from "@/lib/types";

export interface ScoringPlayer {
    id: string;
    name: string;
    teamId: string | null;
}

interface InningsForm {
    battingTeamId: string;
    bowlingTeamId: string;
    strikerId: string;
    nonStrikerId: string;
    currentBowlerId: string;
}

interface DeliveryForm {
    extraType: ExtraType;
    extraRuns: string;
    isWicket: boolean;
    wicketType: WicketType;
    dismissedPlayerId: string;
    replacementBatterId: string;
    fielderId: string;
}

const emptyInningsForm: InningsForm = {
    battingTeamId: "",
    bowlingTeamId: "",
    strikerId: "",
    nonStrikerId: "",
    currentBowlerId: "",
};

const emptyDelivery: DeliveryForm = {
    extraType: "NONE",
    extraRuns: "0",
    isWicket: false,
    wicketType: "BOWLED",
    dismissedPlayerId: "",
    replacementBatterId: "",
    fielderId: "",
};

const wicketTypes: WicketType[] = [
    "BOWLED",
    "CAUGHT",
    "LBW",
    "RUN_OUT",
    "STUMPED",
    "HIT_WICKET",
    "RETIRED_OUT",
    "OBSTRUCTING_FIELD",
    "OTHER",
];

const extraTypes: ExtraType[] = ["NONE", "WIDE", "NO_BALL", "BYE", "LEG_BYE", "PENALTY"];

const followOnLeadThresholds: Record<number, number> = {
    1: 75,
    2: 100,
    3: 150,
    4: 150,
    5: 200,
};

const selectClass =
    "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60";

export function AdminScoringPanel({
    match,
    players,
    onChanged,
}: {
    match: MatchDetails;
    players: ScoringPlayer[];
    onChanged: () => Promise<void>;
}) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [inningsForm, setInningsForm] = useState<InningsForm>(emptyInningsForm);
    const [delivery, setDelivery] = useState<DeliveryForm>(emptyDelivery);
    const [selectedBowlerId, setSelectedBowlerId] = useState("");
    const [followOnMode, setFollowOnMode] = useState(false);
    const [finalizeSummary, setFinalizeSummary] = useState("");

    const activeInnings = match.innings.find((innings) => innings.status === "IN_PROGRESS") ?? null;
    const battingPlayers = players.filter((player) => player.teamId === inningsForm.battingTeamId);
    const bowlingPlayers = players.filter((player) => player.teamId === inningsForm.bowlingTeamId);
    const activeBatters = activeInnings
        ? players.filter((player) => player.teamId === activeInnings.battingTeamId)
        : [];
    const activeBowlers = activeInnings
        ? players.filter((player) => player.teamId === activeInnings.bowlingTeamId)
        : [];

    const maxInnings = match.format === "TEST" ? 4 : 2;
    const followOnLead =
        match.innings.length === 2
            ? match.innings[1]!.totalRuns - match.innings[0]!.totalRuns
            : null;
    const requiredFollowOnLead = followOnLeadThresholds[match.testDays] ?? 200;
    const followOnAvailable = Boolean(
        match.format === "TEST" &&
            match.innings.length === 2 &&
            match.innings.every((innings) => innings.status === "COMPLETED") &&
            followOnLead !== null &&
            followOnLead >= requiredFollowOnLead,
    );
    const inningsCanStart = Boolean(
        !activeInnings &&
            match.status !== "COMPLETED" &&
            match.innings.length < maxInnings &&
            match.teamAId &&
            match.teamBId,
    );

    async function run(action: () => Promise<void>, fallback: string) {
        setSaving(true);
        setError("");
        try {
            await action();
        } catch (cause) {
            const message = getErrorMessage(cause, fallback);
            setError(message);
            toast.error(message);
        } finally {
            setSaving(false);
        }
    }

    async function startInnings(event: React.FormEvent) {
        event.preventDefault();
        await run(async () => {
            await apiFetch(
                followOnMode ? `/api/matches/${match.id}/follow-on` : "/api/innings",
                {
                    method: "POST",
                    body: JSON.stringify(
                        followOnMode
                            ? {
                                  strikerId: inningsForm.strikerId,
                                  nonStrikerId: inningsForm.nonStrikerId,
                                  currentBowlerId: inningsForm.currentBowlerId,
                              }
                            : { matchId: match.id, ...inningsForm },
                    ),
                },
            );
            setSelectedBowlerId("");
            setFollowOnMode(false);
            setInningsForm(emptyInningsForm);
            toast.success("Innings started");
            await onChanged();
        }, "Unable to start innings");
    }

    function toggleFollowOnMode() {
        if (match.innings.length !== 2) return;
        const firstInnings = match.innings[0]!;
        const secondInnings = match.innings[1]!;
        const enableFollowOn = !followOnMode;
        setFollowOnMode(enableFollowOn);
        setInningsForm((current) => ({
            ...current,
            battingTeamId: enableFollowOn ? secondInnings.battingTeamId : "",
            bowlingTeamId: enableFollowOn ? firstInnings.battingTeamId : "",
            strikerId: "",
            nonStrikerId: "",
            currentBowlerId: "",
        }));
    }

    async function declareActiveInnings() {
        if (!activeInnings) return;
        await run(async () => {
            await apiFetch(`/api/innings/${activeInnings.id}/declare`, { method: "POST" });
            toast.success("Innings declared");
            await onChanged();
        }, "Unable to declare innings");
    }

    async function finalizeMatch(resultType: "draw" | "no-result") {
        await run(async () => {
            await apiFetch(`/api/matches/${match.id}/finalize/${resultType}`, {
                method: "POST",
                body: JSON.stringify(
                    finalizeSummary.trim() ? { summary: finalizeSummary.trim() } : {},
                ),
            });
            setFinalizeSummary("");
            toast.success(resultType === "draw" ? "Match finalized as draw" : "Match finalized as no result");
            await onChanged();
        }, "Unable to finalize match");
    }

    async function recordDelivery(batterRuns: number) {
        if (!activeInnings) return;
        await run(async () => {
            const input = {
                batterRuns,
                extraType: delivery.extraType,
                extraRuns: delivery.extraType === "NONE" ? 0 : Number(delivery.extraRuns),
                isWicket: delivery.isWicket,
                ...(delivery.isWicket
                    ? {
                          wicketType: delivery.wicketType,
                          dismissedPlayerId:
                              delivery.dismissedPlayerId || activeInnings.strikerId || undefined,
                          replacementBatterId: delivery.replacementBatterId,
                          ...(delivery.fielderId ? { fielderId: delivery.fielderId } : {}),
                      }
                    : {}),
                bowlerId: selectedBowlerId || activeInnings.currentBowlerId || undefined,
            };
            await apiFetch(`/api/scoring/${activeInnings.id}/balls`, {
                method: "POST",
                body: JSON.stringify(input),
            });
            setDelivery(emptyDelivery);
            await onChanged();
        }, "Unable to record delivery");
    }

    async function undoDelivery() {
        if (!activeInnings) return;
        await run(async () => {
            await apiFetch(`/api/scoring/${activeInnings.id}/balls/latest`, {
                method: "DELETE",
            });
            toast.success("Last delivery undone");
            await onChanged();
        }, "Unable to undo delivery");
    }

    return (
        <div className="space-y-5">
            {error && (
                <p
                    role="alert"
                    className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                    {error}
                </p>
            )}

            {activeInnings && (
                <Card>
                    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                        <div>
                            <CardTitle className="flex items-center gap-2">
                                <span className="h-2 w-2 animate-pulse rounded-full bg-destructive" />
                                Live scoring · Innings {activeInnings.inningsNumber}
                            </CardTitle>
                            <p className="mt-1.5 text-sm text-muted-foreground">
                                {activeInnings.striker?.name ?? "Striker"}* ·{" "}
                                {activeInnings.nonStriker?.name ?? "Non-striker"} ·{" "}
                                {activeInnings.currentBowler?.name ?? "Bowler"}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-3xl font-black text-primary">
                                {activeInnings.totalRuns}/{activeInnings.wickets}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {Math.floor(activeInnings.legalBalls / 6)}.{activeInnings.legalBalls % 6} overs
                                {activeInnings.target !== null ? ` · Target ${activeInnings.target}` : ""}
                            </p>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        {match.format === "TEST" && (
                            <Button
                                disabled={saving}
                                variant="outline"
                                onClick={() => void declareActiveInnings()}
                            >
                                Declare innings
                            </Button>
                        )}

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="next-bowler">Bowler for next delivery</Label>
                                <select
                                    id="next-bowler"
                                    value={selectedBowlerId || activeInnings.currentBowlerId || ""}
                                    onChange={(event) => setSelectedBowlerId(event.target.value)}
                                    className={selectClass}
                                >
                                    {activeBowlers.map((player) => (
                                        <option key={player.id} value={player.id}>
                                            {player.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="extra-type">Extras</Label>
                                <div className="flex gap-2">
                                    <select
                                        id="extra-type"
                                        value={delivery.extraType}
                                        onChange={(event) =>
                                            setDelivery({
                                                ...delivery,
                                                extraType: event.target.value as ExtraType,
                                            })
                                        }
                                        className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
                                    >
                                        {extraTypes.map((value) => (
                                            <option key={value} value={value}>
                                                {value.replace("_", " ")}
                                            </option>
                                        ))}
                                    </select>
                                    <Input
                                        type="number"
                                        min={0}
                                        max={6}
                                        value={delivery.extraRuns}
                                        disabled={delivery.extraType === "NONE"}
                                        onChange={(event) =>
                                            setDelivery({ ...delivery, extraRuns: event.target.value })
                                        }
                                        aria-label="Additional extras"
                                        className="h-10 w-24"
                                    />
                                </div>
                            </div>
                        </div>

                        {delivery.isWicket && (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                <div className="space-y-2">
                                    <Label htmlFor="wicket-type">Dismissal</Label>
                                    <select
                                        id="wicket-type"
                                        value={delivery.wicketType}
                                        onChange={(event) =>
                                            setDelivery({
                                                ...delivery,
                                                wicketType: event.target.value as WicketType,
                                            })
                                        }
                                        className={selectClass}
                                    >
                                        {wicketTypes.map((value) => (
                                            <option key={value} value={value}>
                                                {value.replaceAll("_", " ")}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="dismissed-batter">Dismissed batter</Label>
                                    <select
                                        id="dismissed-batter"
                                        value={delivery.dismissedPlayerId || activeInnings.strikerId || ""}
                                        onChange={(event) =>
                                            setDelivery({
                                                ...delivery,
                                                dismissedPlayerId: event.target.value,
                                            })
                                        }
                                        className={selectClass}
                                    >
                                        {[activeInnings.striker, activeInnings.nonStriker]
                                            .filter((player): player is NonNullable<typeof player> => Boolean(player))
                                            .map((player) => (
                                                <option key={player.id} value={player.id}>
                                                    {player.name}
                                                </option>
                                            ))}
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="replacement-batter">Replacement batter</Label>
                                    <select
                                        id="replacement-batter"
                                        required
                                        value={delivery.replacementBatterId}
                                        onChange={(event) =>
                                            setDelivery({
                                                ...delivery,
                                                replacementBatterId: event.target.value,
                                            })
                                        }
                                        className={selectClass}
                                    >
                                        <option value="">Choose batter</option>
                                        {activeBatters
                                            .filter(
                                                (player) =>
                                                    player.id !== activeInnings.strikerId &&
                                                    player.id !== activeInnings.nonStrikerId,
                                            )
                                            .map((player) => (
                                                <option key={player.id} value={player.id}>
                                                    {player.name}
                                                </option>
                                            ))}
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="fielder">Fielder (optional)</Label>
                                    <select
                                        id="fielder"
                                        value={delivery.fielderId}
                                        onChange={(event) =>
                                            setDelivery({ ...delivery, fielderId: event.target.value })
                                        }
                                        className={selectClass}
                                    >
                                        <option value="">Not selected</option>
                                        {activeBowlers.map((player) => (
                                            <option key={player.id} value={player.id}>
                                                {player.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                            {[0, 1, 2, 3, 4, 6].map((runs) => (
                                <Button
                                    key={runs}
                                    disabled={saving}
                                    variant={runs === 4 || runs === 6 ? "default" : "outline"}
                                    className="min-w-12"
                                    onClick={() => void recordDelivery(runs)}
                                >
                                    {runs}
                                </Button>
                            ))}
                            <Button
                                variant={delivery.isWicket ? "destructive" : "outline"}
                                disabled={saving}
                                onClick={() =>
                                    setDelivery({
                                        ...delivery,
                                        isWicket: !delivery.isWicket,
                                        dismissedPlayerId: "",
                                    })
                                }
                            >
                                {delivery.isWicket ? "Cancel wicket" : "Wicket"}
                            </Button>
                            <Button
                                variant="ghost"
                                disabled={saving}
                                onClick={() => void undoDelivery()}
                            >
                                <RotateCcw className="h-4 w-4" /> Undo last
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {inningsCanStart && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-primary" /> Start innings{" "}
                            {match.innings.length + 1}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        {followOnAvailable && (
                            <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 sm:flex-row sm:items-center">
                                <p className="text-sm text-amber-200">
                                    {followOnLead} run lead meets the {requiredFollowOnLead}-run follow-on
                                    requirement for this {match.testDays}-day Test.
                                </p>
                                <Button
                                    type="button"
                                    variant={followOnMode ? "default" : "outline"}
                                    onClick={toggleFollowOnMode}
                                >
                                    {followOnMode ? "Cancel follow-on" : "Apply follow-on"}
                                </Button>
                            </div>
                        )}
                        <form onSubmit={startInnings} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <div className="space-y-2">
                                <Label htmlFor="batting-team">Batting team</Label>
                                <select
                                    id="batting-team"
                                    required
                                    disabled={followOnMode}
                                    value={inningsForm.battingTeamId}
                                    onChange={(event) =>
                                        setInningsForm({
                                            ...inningsForm,
                                            battingTeamId: event.target.value,
                                            strikerId: "",
                                            nonStrikerId: "",
                                        })
                                    }
                                    className={selectClass}
                                >
                                    <option value="">Choose team</option>
                                    {[match.teamAId, match.teamBId]
                                        .filter((teamId): teamId is string => Boolean(teamId))
                                        .map((teamId) => (
                                            <option key={teamId} value={teamId}>
                                                {teamId === match.teamAId ? match.teamA : match.teamB}
                                            </option>
                                        ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="bowling-team">Bowling team</Label>
                                <select
                                    id="bowling-team"
                                    required
                                    disabled={followOnMode}
                                    value={inningsForm.bowlingTeamId}
                                    onChange={(event) =>
                                        setInningsForm({
                                            ...inningsForm,
                                            bowlingTeamId: event.target.value,
                                            currentBowlerId: "",
                                        })
                                    }
                                    className={selectClass}
                                >
                                    <option value="">Choose team</option>
                                    {[match.teamAId, match.teamBId]
                                        .filter((teamId): teamId is string => Boolean(teamId))
                                        .map((teamId) => (
                                            <option key={teamId} value={teamId}>
                                                {teamId === match.teamAId ? match.teamA : match.teamB}
                                            </option>
                                        ))}
                                </select>
                            </div>
                            {(
                                [
                                    { label: "Striker", key: "strikerId", list: battingPlayers },
                                    { label: "Non-striker", key: "nonStrikerId", list: battingPlayers },
                                    { label: "Opening bowler", key: "currentBowlerId", list: bowlingPlayers },
                                ] as const
                            ).map((field) => (
                                <div key={field.key} className="space-y-2">
                                    <Label htmlFor={field.key}>{field.label}</Label>
                                    <select
                                        id={field.key}
                                        required
                                        value={inningsForm[field.key]}
                                        onChange={(event) =>
                                            setInningsForm({
                                                ...inningsForm,
                                                [field.key]: event.target.value,
                                            })
                                        }
                                        className={selectClass}
                                    >
                                        <option value="">Choose player</option>
                                        {field.list.map((player) => (
                                            <option key={player.id} value={player.id}>
                                                {player.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ))}
                            <div className="flex items-end">
                                <Button disabled={saving} type="submit" className="w-full font-bold">
                                    {saving ? "Starting..." : "Start innings"}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            {match.status !== "COMPLETED" && (
                <Card>
                    <CardHeader>
                        <CardTitle>Match administration</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                            <Input
                                value={finalizeSummary}
                                onChange={(event) => setFinalizeSummary(event.target.value)}
                                maxLength={250}
                                placeholder="Optional result summary"
                                aria-label="Optional result summary"
                                className="h-9"
                            />
                            {match.format === "TEST" && match.status === "LIVE" && (
                                <Button
                                    disabled={saving}
                                    variant="outline"
                                    onClick={() => void finalizeMatch("draw")}
                                >
                                    Finalize as draw
                                </Button>
                            )}
                            <Button
                                disabled={saving}
                                variant="outline"
                                onClick={() => void finalizeMatch("no-result")}
                            >
                                Finalize no result
                            </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Finalization ends the match and any active innings.
                        </p>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
