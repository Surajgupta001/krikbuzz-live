"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Edit3, MapPin, Plus, RefreshCw, Search, ShieldCheck, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { apiFetch, getErrorMessage } from "@/lib/api";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Pagination, Team } from "@/lib/types";

interface TeamListResponse {
    data: Team[];
    pagination: Pagination;
}

interface TeamFormState {
    name: string;
    shortName: string;
    country: string;
    logo: string;
}

const emptyTeam: TeamFormState = { name: "", shortName: "", country: "", logo: "" };

function TeamsContent() {
    const { user } = useAuth();
    const [teams, setTeams] = useState<Team[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [searchInput, setSearchInput] = useState("");
    const [countryInput, setCountryInput] = useState("");
    const [search, setSearch] = useState("");
    const [country, setCountry] = useState("");
    const [page, setPage] = useState(1);
    const [limit] = useState("12");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<TeamFormState>(emptyTeam);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setSearch(searchInput.trim());
            setCountry(countryInput.trim());
            setPage(1);
        }, 300);
        return () => window.clearTimeout(timer);
    }, [searchInput, countryInput]);

    const loadTeams = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams({ page: String(page), limit });
            if (search) params.set("search", search);
            if (country) params.set("country", country);
            const response = await apiFetch<TeamListResponse>(`/api/teams?${params.toString()}`);
            setTeams(response.data);
            setPagination(response.pagination);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load teams"));
            setTeams([]);
            setPagination(null);
        } finally {
            setLoading(false);
        }
    }, [page, limit, search, country]);

    useEffect(() => {
        void loadTeams();
    }, [loadTeams]);

    function resetForm() {
        setEditingId(null);
        setForm(emptyTeam);
        setFormError("");
    }

    function editTeam(team: Team) {
        setEditingId(team.id);
        setFormError("");
        setForm({
            name: team.name,
            shortName: team.shortName,
            country: team.country,
            logo: team.logo ?? "",
        });
    }

    async function saveTeam(event: React.FormEvent) {
        event.preventDefault();
        setSaving(true);
        setFormError("");
        try {
            const payload = {
                name: form.name.trim(),
                shortName: form.shortName.trim().toUpperCase(),
                country: form.country.trim(),
                logo: form.logo.trim() || null,
            };
            if (editingId) {
                await apiFetch(`/api/teams/${editingId}`, {
                    method: "PATCH",
                    body: JSON.stringify(payload),
                });
                toast.success("Team updated");
            } else {
                await apiFetch("/api/teams", {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                toast.success("Team created");
            }
            resetForm();
            await loadTeams();
        } catch (cause) {
            const message = getErrorMessage(cause, "Unable to save the team");
            setFormError(message);
            toast.error(message);
        } finally {
            setSaving(false);
        }
    }

    async function deleteTeam(team: Team) {
        if (!window.confirm(`Delete ${team.name}? Players will become free agents.`)) return;
        try {
            await apiFetch(`/api/teams/${team.id}`, { method: "DELETE" });
            toast.success("Team deleted");
            if (editingId === team.id) resetForm();
            await loadTeams();
        } catch (cause) {
            const message = getErrorMessage(cause, "Unable to delete the team");
            setError(message);
            toast.error(message);
        }
    }

    return (
        <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 sm:py-10">
            <PageHeading
                eyebrow="Squads"
                title="Teams"
                description="Browse international and domestic squads, open team profiles, and explore their squads, results and statistics."
            >
                <Button variant="outline" onClick={() => void loadTeams()} disabled={loading}>
                    <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Refresh
                </Button>
            </PageHeading>

            <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={searchInput}
                            onChange={(event) => setSearchInput(event.target.value)}
                            placeholder="Search team or short name"
                            className="pl-9"
                            aria-label="Search teams"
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
                    <p className="text-xs text-muted-foreground sm:col-span-2">
                        Search and country filters are applied by the API. Results are paginated.
                    </p>
                </CardContent>
            </Card>

            {user?.role === "ADMIN" && (
                <Card>
                    <CardHeader className="border-b border-border">
                        <CardTitle className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-primary" />
                            {editingId ? "Edit team" : "Create team"}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-5">
                        <form onSubmit={saveTeam} className="grid gap-4 md:grid-cols-4">
                            <div className="space-y-2">
                                <Label htmlFor="team-name">Name</Label>
                                <Input
                                    id="team-name"
                                    value={form.name}
                                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                                    required
                                    minLength={2}
                                    maxLength={100}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="team-short-name">Short name</Label>
                                <Input
                                    id="team-short-name"
                                    value={form.shortName}
                                    onChange={(event) => setForm({ ...form, shortName: event.target.value })}
                                    required
                                    minLength={2}
                                    maxLength={10}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="team-country">Country</Label>
                                <Input
                                    id="team-country"
                                    value={form.country}
                                    onChange={(event) => setForm({ ...form, country: event.target.value })}
                                    required
                                    minLength={2}
                                    maxLength={100}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="team-logo">Logo URL</Label>
                                <Input
                                    id="team-logo"
                                    type="url"
                                    value={form.logo}
                                    onChange={(event) => setForm({ ...form, logo: event.target.value })}
                                    placeholder="Optional"
                                />
                            </div>
                            {formError && (
                                <p role="alert" className="text-sm text-destructive md:col-span-4">
                                    {formError}
                                </p>
                            )}
                            <div className="flex flex-wrap gap-2 md:col-span-4">
                                <Button type="submit" disabled={saving}>
                                    <Plus className="h-3.5 w-3.5" /> {saving ? "Saving..." : editingId ? "Save changes" : "Add team"}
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
                <ErrorState message={error} onRetry={() => void loadTeams()} />
            ) : loading ? (
                <LoadingState label="Loading teams" rows={3} />
            ) : teams.length === 0 ? (
                <EmptyState
                    title="No teams found"
                    description="Try a different search or country filter."
                    icon={<ShieldCheck className="h-5 w-5" />}
                />
            ) : (
                <section className="space-y-5">
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {teams.map((team) => (
                            <Card key={team.id} className="flex h-full flex-col transition-colors hover:border-primary/40">
                                <CardHeader className="flex flex-row items-start justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        {team.logo ? (
                                            <Image
                                                src={team.logo}
                                                alt=""
                                                width={48}
                                                height={48}
                                                unoptimized
                                                className="h-12 w-12 rounded-xl border border-border object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-black text-primary">
                                                {team.shortName.slice(0, 3)}
                                            </div>
                                        )}
                                        <div className="min-w-0">
                                            <CardTitle className="truncate text-base">
                                                <Link href={`/teams/${team.id}`} className="hover:text-primary">
                                                    {team.name}
                                                </Link>
                                            </CardTitle>
                                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                                {team.country}
                                            </p>
                                        </div>
                                    </div>
                                    <Badge variant="secondary">{team.shortName}</Badge>
                                </CardHeader>
                                <CardContent className="mt-auto space-y-4 p-5 pt-0">
                                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                        <Users className="h-4 w-4 text-primary" />
                                        {team._count?.players ?? 0}{" "}
                                        {(team._count?.players ?? 0) === 1 ? "player" : "players"}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                                        <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/teams/${team.id}`} />}>
                                            View team
                                        </Button>
                                        {user?.role === "ADMIN" && (
                                            <>
                                                <Button size="sm" variant="ghost" onClick={() => editTeam(team)}>
                                                    <Edit3 className="h-3.5 w-3.5" /> Edit
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="text-destructive hover:text-destructive"
                                                    onClick={() => void deleteTeam(team)}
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

export default function TeamsPage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10"><LoadingState rows={3} /></div>}>
            <TeamsContent />
        </Suspense>
    );
}

