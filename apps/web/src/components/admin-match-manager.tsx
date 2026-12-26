"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Edit3, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { formatDate, matchFormatLabel, matchStatusLabel } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
import { EmptyState, ErrorState, LoadingState } from "@/components/common";
import { StatusBadge } from "@/components/match-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import type { Match, MatchFormat, MatchStatus, Team } from "@/lib/types";

interface MatchListResponse {
    data: Match[];
}

interface TeamListResponse {
    data: Team[];
}

interface MatchFormState {
    title: string;
    teamAId: string;
    teamBId: string;
    venue: string;
    format: MatchFormat;
    testDays: string;
    status: MatchStatus;
    scheduledAt: string;
}

const emptyForm: MatchFormState = {
    title: "",
    teamAId: "",
    teamBId: "",
    venue: "",
    format: "T20",
    testDays: "5",
    status: "SCHEDULED",
    scheduledAt: "",
};

function toDateTimeLocal(value: string | null): string {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const pad = (part: number) => String(part).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminMatchManager() {
    const { user } = useAuth();
    const [matches, setMatches] = useState<Match[]>([]);
    const [teams, setTeams] = useState<Team[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<MatchFormState>(emptyForm);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [matchResult, teamResult] = await Promise.all([
                apiFetch<MatchListResponse>("/api/matches?page=1&limit=50"),
                apiFetch<TeamListResponse>("/api/teams?page=1&limit=100"),
            ]);
            setMatches(matchResult.data);
            setTeams(teamResult.data);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load the match manager"));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (user?.role === "ADMIN") void load();
    }, [user?.role, load]);

    function resetForm() {
        setEditingId(null);
        setForm(emptyForm);
    }

    function startEdit(match: Match) {
        setEditingId(match.id);
        setForm({
            title: match.title,
            teamAId: match.teamAId ?? "",
            teamBId: match.teamBId ?? "",
            venue: match.venue ?? "",
            format: (match.format as MatchFormat) || "T20",
            testDays: String(match.testDays ?? 5),
            status: match.status,
            scheduledAt: toDateTimeLocal(match.scheduledAt),
        });
    }

    async function saveMatch(event: React.FormEvent) {
        event.preventDefault();
        setSaving(true);
        setError("");
        try {
            const base = {
                title: form.title.trim(),
                teamAId: form.teamAId,
                teamBId: form.teamBId,
                format: form.format,
                ...(form.format === "TEST" ? { testDays: Number(form.testDays) } : {}),
            };
            if (editingId) {
                const payload = {
                    ...base,
                    venue: form.venue.trim() || null,
                    status: form.status,
                    scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
                };
                await apiFetch(`/api/matches/${editingId}`, {
                    method: "PATCH",
                    body: JSON.stringify(payload),
                });
                toast.success("Match updated");
            } else {
                const payload = {
                    ...base,
                    ...(form.venue.trim() ? { venue: form.venue.trim() } : {}),
                    ...(form.scheduledAt ? { scheduledAt: new Date(form.scheduledAt).toISOString() } : {}),
                };
                await apiFetch("/api/matches", {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                toast.success("Match created");
            }
            resetForm();
            await load();
        } catch (cause) {
            const message = getErrorMessage(cause, "Unable to save the match");
            setError(message);
            toast.error(message);
        } finally {
            setSaving(false);
        }
    }

    if (user?.role !== "ADMIN") return null;

    return (
        <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border">
                <div>
                    <CardTitle className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-primary" /> Match manager
                    </CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Create fixtures and update match details. Open a match to run live scoring, results and AI actions.
                    </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
                    <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} /> Refresh
                </Button>
            </CardHeader>
            <CardContent className="space-y-5 p-5">
                <form onSubmit={saveMatch} className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 md:grid-cols-3">
                    <div className="space-y-2 md:col-span-3">
                        <p className="text-sm font-bold">{editingId ? "Edit match" : "Create match"}</p>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="admin-match-title">Title</Label>
                        <Input
                            id="admin-match-title"
                            value={form.title}
                            onChange={(event) => setForm({ ...form, title: event.target.value })}
                            minLength={3}
                            maxLength={120}
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>Team A</Label>
                        <Select value={form.teamAId} onValueChange={(value) => setForm({ ...form, teamAId: value ?? "" })}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select team" />
                            </SelectTrigger>
                            <SelectContent>
                                {teams.map((team) => (
                                    <SelectItem key={team.id} value={team.id}>
                                        {team.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label>Team B</Label>
                        <Select value={form.teamBId} onValueChange={(value) => setForm({ ...form, teamBId: value ?? "" })}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select team" />
                            </SelectTrigger>
                            <SelectContent>
                                {teams.map((team) => (
                                    <SelectItem key={team.id} value={team.id}>
                                        {team.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="admin-match-venue">Venue</Label>
                        <Input
                            id="admin-match-venue"
                            value={form.venue}
                            onChange={(event) => setForm({ ...form, venue: event.target.value })}
                            maxLength={120}
                            placeholder="Optional"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>Format</Label>
                        <Select
                            value={form.format}
                            onValueChange={(value) => setForm({ ...form, format: (value as MatchFormat) ?? "T20" })}
                        >
                            <SelectTrigger className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="T20">T20</SelectItem>
                                <SelectItem value="ODI">ODI</SelectItem>
                                <SelectItem value="TEST">Test</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    {form.format === "TEST" && (
                        <div className="space-y-2">
                            <Label>Test days</Label>
                            <Select value={form.testDays} onValueChange={(value) => setForm({ ...form, testDays: value ?? "5" })}>
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {[1, 2, 3, 4, 5].map((days) => (
                                        <SelectItem key={days} value={String(days)}>
                                            {days} {days === 1 ? "day" : "days"}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                    <div className="space-y-2">
                        <Label htmlFor="admin-match-date">Scheduled at</Label>
                        <Input
                            id="admin-match-date"
                            type="datetime-local"
                            value={form.scheduledAt}
                            onChange={(event) => setForm({ ...form, scheduledAt: event.target.value })}
                        />
                    </div>
                    {editingId && (
                        <div className="space-y-2">
                            <Label>Status</Label>
                            <Select
                                value={form.status}
                                onValueChange={(value) => setForm({ ...form, status: (value as MatchStatus) ?? "SCHEDULED" })}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                                    <SelectItem value="LIVE">Live</SelectItem>
                                    <SelectItem value="COMPLETED">Completed</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 md:col-span-3">
                        <Button type="submit" disabled={saving || !form.teamAId || !form.teamBId}>
                            <Plus className="h-3.5 w-3.5" /> {saving ? "Saving..." : editingId ? "Save changes" : "Create match"}
                        </Button>
                        {editingId && (
                            <Button type="button" variant="outline" onClick={resetForm}>
                                Cancel
                            </Button>
                        )}
                        <p className="text-xs text-muted-foreground">
                            Result completion is handled from a match&apos;s scoring panel.
                        </p>
                    </div>
                </form>

                {error && <ErrorState message={error} onRetry={() => void load()} />}

                {loading ? (
                    <LoadingState label="Loading matches" rows={2} />
                ) : matches.length === 0 ? (
                    <EmptyState
                        title="No matches yet"
                        description="Create the first fixture once at least two teams exist."
                        icon={<CalendarDays className="h-5 w-5" />}
                    />
                ) : (
                    <div className="space-y-2">
                        {matches.map((match) => (
                            <div
                                key={match.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3"
                            >
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <StatusBadge status={match.status} />
                                        <Badge variant="secondary">{matchFormatLabel(match.format)}</Badge>
                                        <span className="text-[11px] text-muted-foreground">
                                            {formatDate(match.scheduledAt)}
                                        </span>
                                    </div>
                                    <p className="mt-1.5 truncate text-sm font-bold">
                                        {match.title}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {match.teamA} vs {match.teamB} · {match.venue || "Venue TBA"}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Badge variant="outline">{matchStatusLabel(match.status)}</Badge>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => startEdit(match)}
                                        disabled={match.status === "COMPLETED"}
                                    >
                                        <Edit3 className="h-3.5 w-3.5" /> Edit
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
