"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Activity, Filter, RefreshCw, Search, Trophy } from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/components/auth-provider";
import {
    EmptyState,
    ErrorState,
    LoadingState,
    PageHeading,
    PaginationControls,
} from "@/components/common";
import { MatchCard } from "@/components/match-card";
import { AdminMatchManager } from "@/components/admin-match-manager";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import type { Match, MatchFormat, MatchStatus, Pagination } from "@/lib/types";

interface MatchListResponse {
    data: Match[];
    pagination: Pagination;
}

function MatchesContent() {
    const { user } = useAuth();
    const [matches, setMatches] = useState<Match[]>([]);
    const [pagination, setPagination] = useState<Pagination | null>(null);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState("10");
    const [status, setStatus] = useState<"ALL" | MatchStatus>("ALL");
    const [formatFilter, setFormatFilter] = useState<"ALL" | MatchFormat>("ALL");
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadMatches = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams({ page: String(page), limit });
            if (status !== "ALL") params.set("status", status);
            const response = await apiFetch<MatchListResponse>(`/api/matches?${params.toString()}`);
            setMatches(response.data);
            setPagination(response.pagination);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to load matches"));
            setMatches([]);
            setPagination(null);
        } finally {
            setLoading(false);
        }
    }, [page, limit, status]);

    useEffect(() => {
        void loadMatches();
    }, [loadMatches]);

    const visibleMatches = useMemo(() => {
        const query = search.trim().toLowerCase();
        return matches.filter((match) => {
            if (formatFilter !== "ALL" && match.format !== formatFilter) return false;
            if (!query) return true;
            return [match.title, match.teamA, match.teamB, match.venue ?? ""].some((value) =>
                value.toLowerCase().includes(query),
            );
        });
    }, [matches, search, formatFilter]);

    const hasClientFilters = Boolean(search.trim()) || formatFilter !== "ALL";

    return (
        <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 sm:py-10">
            <PageHeading
                eyebrow="Match centre"
                title="Cricket matches"
                description="Follow scheduled fixtures, live action and completed results. Every match opens into scores, scorecards, statistics, predictions, chat and AI insights."
            >
                <Button
                    variant="outline"
                    onClick={() => void loadMatches()}
                    disabled={loading}
                >
                    <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
                    Refresh
                </Button>
            </PageHeading>

            <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
                    <div className="relative lg:col-span-2">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search loaded matches, teams or venue"
                            className="pl-9"
                            aria-label="Search loaded matches"
                        />
                    </div>
                    <Select
                        value={status}
                        onValueChange={(value) => {
                            setStatus((value as "ALL" | MatchStatus) ?? "ALL");
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label="Filter by status">
                            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">All statuses</SelectItem>
                            <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                            <SelectItem value="LIVE">Live</SelectItem>
                            <SelectItem value="COMPLETED">Completed</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select
                        value={formatFilter}
                        onValueChange={(value) => setFormatFilter((value as "ALL" | MatchFormat) ?? "ALL")}
                    >
                        <SelectTrigger className="w-full" aria-label="Filter by format">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">All formats</SelectItem>
                            <SelectItem value="T20">T20</SelectItem>
                            <SelectItem value="ODI">ODI</SelectItem>
                            <SelectItem value="TEST">Test</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select
                        value={limit}
                        onValueChange={(value) => {
                            setLimit(value ?? "10");
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-full" aria-label="Matches per page">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="10">10 per page</SelectItem>
                            <SelectItem value="20">20 per page</SelectItem>
                            <SelectItem value="50">50 per page</SelectItem>
                        </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-5">
                        Status, page and page size are applied by the API. Search and format filters apply to the currently loaded page.
                    </p>
                </CardContent>
            </Card>

            {error ? (
                <ErrorState message={error} onRetry={() => void loadMatches()} />
            ) : loading ? (
                <LoadingState label="Loading matches" rows={4} />
            ) : matches.length === 0 ? (
                <EmptyState
                    title="No matches found"
                    description="Try changing the status filter or check back later for new fixtures."
                    icon={<Trophy className="h-5 w-5" />}
                />
            ) : visibleMatches.length === 0 ? (
                <EmptyState
                    title="No matches match those filters"
                    description="Clear the search or format filter to see the loaded page again."
                    icon={<Activity className="h-5 w-5" />}
                    action={
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setSearch("");
                                setFormatFilter("ALL");
                            }}
                        >
                            Clear filters
                        </Button>
                    }
                />
            ) : (
                <section className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                        <span>
                            Showing <strong className="text-foreground">{visibleMatches.length}</strong>{" "}
                            {visibleMatches.length === 1 ? "match" : "matches"}
                            {hasClientFilters ? " after local filtering" : ""}
                        </span>
                        {hasClientFilters && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setSearch("");
                                    setFormatFilter("ALL");
                                }}
                            >
                                Clear local filters
                            </Button>
                        )}
                    </div>
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {visibleMatches.map((match) => (
                            <MatchCard key={match.id} match={match} />
                        ))}
                    </div>
                    {pagination && !hasClientFilters && (
                        <PaginationControls
                            pagination={pagination}
                            onPageChange={(nextPage) => {
                                setPage(nextPage);
                                window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                        />
                    )}
                    {pagination && hasClientFilters && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
                            <span>
                                Page {pagination.page} of {Math.max(pagination.totalPages, 1)} · {pagination.total} total matches
                            </span>
                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={!pagination.hasPreviousPage}
                                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                                >
                                    Previous page
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={!pagination.hasNextPage}
                                    onClick={() => setPage((current) => current + 1)}
                                >
                                    Next page
                                </Button>
                            </div>
                        </div>
                    )}
                </section>
            )}

            {user?.role === "ADMIN" && <AdminMatchManager />}
        </main>
    );
}

export default function MatchesPage() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10"><LoadingState rows={4} /></div>}>
            <MatchesContent />
        </Suspense>
    );
}
