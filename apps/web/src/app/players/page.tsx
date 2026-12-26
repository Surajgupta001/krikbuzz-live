"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Edit3, MapPin, Plus, RefreshCw, Search, ShieldCheck, Trash2, UserRound, Users } from "lucide-react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { normalizePagination, roleLabel } from "@/lib/format";
import { useAuth } from "@/components/auth-provider";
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
import type { Pagination, Player, PlayerRole, Team } from "@/lib/types";

interface PlayerListResponse {
    data: Player[];
    pagination: Pagination;
}

interface TeamListResponse {
    data: Team[];
}

interface PlayerFormState {
    name: string;
    fullName: string;
    country: string;
    dateOfBirth: string;
    role: PlayerRole;
    battingStyle: string;
    bowlingStyle: string;
    image: string;
    teamId: string;
}

const emptyPlayer: PlayerFormState = {
    name: "",
    fullName: "",
    country: "",
    dateOfBirth: "",
    role: "BATSMAN",
    battingStyle: "",
    bowlingStyle: "",
    image: "",
    teamId: "",
};

const playerRoles: Array<{ value: PlayerRole; label: string }> = [
    { value: "BATSMAN", label: "Batter" },
    { value: "BOWLER", label: "Bowler" },
    { value: "ALL_ROUNDER", label: "All-rounder" },
    { value: "WICKET_KEEPER", label: "Wicket keeper" },
];

function PlayersContent() {
    const { user } = useAuth();
    const [players, setPlayers] = useState<Player[]>([]);
    const [teams, setTeams] = useState<Team[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [searchInput, setSearchInput] = useState("");
    const [countryInput, setCountryInput] = useState("");
    const [search, setSearch] = useState("");
    const [country, setCountry] = useState("");
    const [roleFilter, setRoleFilter] = useState<"ALL" | PlayerRole>("ALL");
    const [teamFilter, setTeamFilter] = useState("ALL");
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState("12");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<PlayerFormState>(emptyPlayer);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setSearch(searchInput.trim());
            setCountry(countryInput.trim());
            setPage(1);
        }, 300);
        return () => window.clearTimeout(timer);
    }, [searchInput, countryInput]);

    useEffect(() => {
        let active = true;
        apiFetch<TeamListResponse>("/api/teams?page=1&limit=100")
            .then((response) => {
                if (active) setTeams(response.data);
            })
            .catch(() => {
                if (active) setTeams([]);
            });
        return () => {
            active = false;
        };
    }, []);

    const loadPlayers = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams({ page: String(page), limit });
            if (search) params.set("search", search);
            if (country) params.set("country", country);
            if (roleFilter !== "ALL") params.set("role", roleFilter);
            if (teamFilter !== "ALL") params.set("teamId", teamFilter);
            const response = await apiFetch<PlayerListResponse>(`/api/players?${params.toString()}`);
            setPlayers(response.data);
            setPagination(normalizePagination(response.pagination));
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load players"));
            setPlayers([]);
            setPagination(null);
        } finally {
            setLoading(false);
        }
    }, [page, limit, search, country, roleFilter, teamFilter]);

    useEffect(() => {
        void loadPlayers();
    }, [loadPlayers]);

    function resetForm() {
        setEditingId(null);
        setForm(emptyPlayer);
        setFormError("");
    }

    function editPlayer(player: Player) {
        setEditingId(player.id);
        setFormError("");
        setForm({
            name: player.name,
            fullName: player.fullName ?? "",
            country: player.country,
            dateOfBirth: player.dateOfBirth ? player.dateOfBirth.slice(0, 10) : "",
            role: player.role,
            battingStyle: player.battingStyle ?? "",
            bowlingStyle: player.bowlingStyle ?? "",
            image: player.image ?? "",
            teamId: player.teamId ?? "",
        });
    }

    async function savePlayer(event: React.FormEvent) {
        event.preventDefault();
        setSaving(true);
        setFormError("");
        try {
            const payload = {
                name: form.name.trim(),
                fullName: form.fullName.trim() || null,
                country: form.country.trim(),
                dateOfBirth: form.dateOfBirth ? new Date(form.dateOfBirth).toISOString() : null,
                role: form.role,
                battingStyle: form.battingStyle.trim() || null,
                bowlingStyle: form.bowlingStyle.trim() || null,
                image: form.image.trim() || null,
                teamId: form.teamId || null,
            };
            if (editingId) {
                await apiFetch(`/api/players/${editingId}`, {
                    method: "PATCH",
                    body: JSON.stringify(payload),
                });
                toast.success("Player updated");
            } else {
                await apiFetch("/api/players", {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                toast.success("Player created");
            }
            resetForm();
            await loadPlayers();
        } catch (cause) {
            const message = getErrorMessage(cause, "Unable to save the player");
            setFormError(message);
            toast.error(message);
        } finally {
            setSaving(false);
        }
    }

    async function deletePlayer(player: Player) {
        if (!window.confirm(`Delete ${player.name}?`)) return;
        try {
            await apiFetch(`/api/players/${player.id}`, { method: "DELETE" });
            toast.success("Player deleted");
            if (editingId === player.id) resetForm();
            await loadPlayers();
        } catch (cause) {
            const message = getErrorMessage(cause, "Unable to delete the player");
            setError(message);
            toast.error(message);
        }
    }

    async function assignTeam(player: Player, teamId: string) {
        try {
            await apiFetch(`/api/players/${player.id}/team`, {
                method: "PATCH",
                body: JSON.stringify({ teamId: teamId === "NONE" ? null : teamId }),
            });
            toast.success("Team assignment updated");
            await loadPlayers();
        } catch (cause) {
            const message = getErrorMessage(cause, "Unable to update the team assignment");
            toast.error(message);
        }
    }

    const hasFilters = Boolean(search || country) || roleFilter !== "ALL" || teamFilter !== "ALL";

    return (
        <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 sm:py-10">
            <PageHeading
                eyebrow="Roster"
                title="Players"
                description="Discover cricketers, filter by role, team or country, and open full career profiles with statistics and match history."
            >
                <Button variant="outline" onClick={() => void loadPlayers()} disabled={loading}>
                    <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
                </Button>
            </PageHeading>

            <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
                    <div className="relative lg:col-span-2">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={searchInput}
                            onChange={(event) => setSearchInput(event.target.value)}
                            placeholder="Search player"
                            className="pl-9"
                            aria-label="Search players"
                        />
                    </div>
                    <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={countryInput}
                            onChange={(event) => setCountryInput(event.target.value)}
                            placeholder="Country"
                            className="pl-9"
                            aria-label="Filter by country"
                        />
                    </div>
                    <Select
                        value={roleFilter}
                        onValueChange={(value) => {
                            setRoleFilter((value as "ALL" | PlayerRole) ?? "ALL");
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label="Filter by role">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">All roles</SelectItem>
                            {playerRoles.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                    {item.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select
                        value={teamFilter}
                        onValueChange={(value) => {
                            setTeamFilter(value ?? "ALL");
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label="Filter by team">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">All teams</SelectItem>
                            {teams.map((team) => (
                                <SelectItem key={team.id} value={team.id}>
                                    {team.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select
                        value={limit}
                        onValueChange={(value) => {
                            setLimit(value ?? "12");
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label="Players per page">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="12">12 per page</SelectItem>
                            <SelectItem value="24">24 per page</SelectItem>
                            <SelectItem value="48">48 per page</SelectItem>
                        </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-6">
                        Search, country, role, team and pagination are applied by the API.
                    </p>
                </CardContent>
            </Card>

            {user?.role === "ADMIN" && (
                <Card>
                    <div className="flex items-center justify-between border-b border-border px-5 py-4">
                        <div>
                            <h2 className="flex items-center gap-2 font-bold">
                                <ShieldCheck className="h-4 w-4 text-primary" />
                                {editingId ? "Edit player" : "Create player"}
                            </h2>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                                Add players to the pool or update their profile, role and team.
                            </p>
                        </div>
                    </div>
                    <CardContent className="p-5">
                        <form onSubmit={savePlayer} className="grid gap-4 md:grid-cols-3">
                            <div className="space-y-2">
                                <Label htmlFor="player-name">Name</Label>
                                <Input
                                    id="player-name"
                                    value={form.name}
                                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                                    required
                                    minLength={2}
                                    maxLength={100}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="player-full-name">Full name</Label>
                                <Input
                                    id="player-full-name"
                                    value={form.fullName}
                                    onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                                    maxLength={150}
                                    placeholder="Optional"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="player-country">Country</Label>
                                <Input
                                    id="player-country"
                                    value={form.country}
                                    onChange={(event) => setForm({ ...form, country: event.target.value })}
                                    required
                                    minLength={2}
                                    maxLength={100}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Role</Label>
                                <Select
                                    value={form.role}
                                    onValueChange={(value) => setForm({ ...form, role: (value as PlayerRole) ?? "BATSMAN" })}
                                >
                                    <SelectTrigger className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {playerRoles.map((item) => (
                                            <SelectItem key={item.value} value={item.value}>
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="player-dob">Date of birth</Label>
                                <Input
                                    id="player-dob"
                                    type="date"
                                    value={form.dateOfBirth}
                                    onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Team</Label>
                                <Select
                                    value={form.teamId || "NONE"}
                                    onValueChange={(value) => setForm({ ...form, teamId: value === "NONE" ? "" : (value ?? "") })}
                                >
                                    <SelectTrigger className="w-full">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">Free agent</SelectItem>
                                        {teams.map((team) => (
                                            <SelectItem key={team.id} value={team.id}>
                                                {team.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="player-batting-style">Batting style</Label>
                                <Input
                                    id="player-batting-style"
                                    value={form.battingStyle}
                                    onChange={(event) => setForm({ ...form, battingStyle: event.target.value })}
                                    placeholder="Right-handed"
                                    maxLength={50}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="player-bowling-style">Bowling style</Label>
                                <Input
                                    id="player-bowling-style"
                                    value={form.bowlingStyle}
                                    onChange={(event) => setForm({ ...form, bowlingStyle: event.target.value })}
                                    placeholder="Right-arm fast"
                                    maxLength={100}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="player-image">Image URL</Label>
                                <Input
                                    id="player-image"
                                    type="url"
                                    value={form.image}
                                    onChange={(event) => setForm({ ...form, image: event.target.value })}
                                    placeholder="Optional"
                                />
                            </div>
                            {formError && (
                                <p role="alert" className="text-sm text-destructive md:col-span-3">
                                    {formError}
                                </p>
                            )}
                            <div className="flex flex-wrap gap-2 md:col-span-3">
                                <Button type="submit" disabled={saving}>
                                    <Plus className="h-3.5 w-3.5" /> {saving ? "Saving..." : editingId ? "Save changes" : "Add player"}
                                </Button>
                                {editingId && (
                                    <Button type="button" variant="outline" onClick={resetForm}>
                                        Cancel
                                    </Button>
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            {error ? (
                <ErrorState message={error} onRetry={() => void loadPlayers()} />
            ) : loading ? (
                <LoadingState label="Loading players" rows={4} />
            ) : players.length === 0 ? (
                <EmptyState
                    title="No players found"
                    description={hasFilters ? "Try clearing some filters." : "No players are available yet."}
                    icon={<Users className="h-5 w-5" />}
                    action={
                        hasFilters ? (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setSearchInput("");
                                    setCountryInput("");
                                    setRoleFilter("ALL");
                                    setTeamFilter("ALL");
                                }}
                            >
                                Clear filters
                            </Button>
                        ) : undefined
                    }
                />
            ) : (
                <section className="space-y-5">
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {players.map((player) => (
                            <Card key={player.id} className="flex h-full flex-col transition-colors hover:border-primary/40">
                                <CardContent className="flex flex-1 flex-col gap-4 p-5">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            {player.image ? (
                                                <Image
                                                    src={player.image}
                                                    alt=""
                                                    width={52}
                                                    height={52}
                                                    unoptimized
                                                    className="h-13 w-13 rounded-full border border-border object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                                    <UserRound className="h-6 w-6" />
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <Link
                                                    href={`/players/${player.id}`}
                                                    className="block truncate font-bold hover:text-primary"
                                                >
                                                    {player.name}
                                                </Link>
                                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                    {player.country}
                                                </p>
                                            </div>
                                        </div>
                                        <Badge variant="secondary" className="shrink-0 text-[10px]">
                                            {roleLabel(player.role)}
                                        </Badge>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/40 p-3 text-xs">
                                        <div>
                                            <p className="text-muted-foreground">Team</p>
                                            <p className="mt-0.5 truncate font-semibold">
                                                {player.team ? (
                                                    <Link href={`/teams/${player.team.id}`} className="hover:text-primary">
                                                        {player.team.name}
                                                    </Link>
                                                ) : (
                                                    "Free agent"
                                                )}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-muted-foreground">Batting</p>
                                            <p className="mt-0.5 truncate font-semibold">
                                                {player.battingStyle || "Not set"}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-4">
                                        <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/players/${player.id}`} />}>
                                            View profile
                                        </Button>
                                        {user?.role === "ADMIN" && (
                                            <>
                                                <Button size="sm" variant="ghost" onClick={() => editPlayer(player)}>
                                                    <Edit3 className="h-3.5 w-3.5" /> Edit
                                                </Button>
                                                <Select
                                                    value={player.teamId || "NONE"}
                                                    onValueChange={(value) => void assignTeam(player, value ?? "NONE")}
                                                >
                                                    <SelectTrigger className="h-8 w-36" aria-label={`Assign team for ${player.name}`}>
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="NONE">No team</SelectItem>
                                                        {teams.map((team) => (
                                                            <SelectItem key={team.id} value={team.id}>
                                                                {team.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="text-destructive hover:text-destructive"
                                                    onClick={() => void deletePlayer(player)}
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" /> Delete
                                                </Button>
                                            </>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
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
                </section>
            )}
        </main>
    );
}

export default function PlayersPage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10"><LoadingState rows={4} /></div>}>
            <PlayersContent />
        </Suspense>
    );
}

