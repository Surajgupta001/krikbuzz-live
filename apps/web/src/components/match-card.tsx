import Link from "next/link";
import { Activity, ArrowUpRight, CalendarDays, MapPin, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatDate, matchFormatLabel, matchStatusLabel, resultTypeLabel } from "@/lib/format";
import type { Match, MatchStatus } from "@/lib/types";

export function statusBadgeClass(status: MatchStatus | string): string {
    if (status === "LIVE") return "border-red-500/35 bg-red-500/10 text-red-400";
    if (status === "COMPLETED") return "border-sky-500/30 bg-sky-500/10 text-sky-400";
    return "border-primary/30 bg-primary/10 text-primary";
}

export function StatusBadge({ status }: { status: MatchStatus | string }) {
    return (
        <Badge variant="outline" className={cn("gap-1.5 font-semibold", statusBadgeClass(status))}>
            {status === "LIVE" && <span className="live-dot h-1.5 w-1.5 rounded-full bg-red-400" />}
            {matchStatusLabel(status)}
        </Badge>
    );
}

export function MatchCard({ match, className }: { match: Match; className?: string }) {
    return (
        <Link href={`/matches/${match.id}`} className="group block h-full">
            <Card
                className={cn(
                    "h-full border-border/80 bg-card transition-all group-hover:-translate-y-0.5 group-hover:border-primary/40 group-hover:shadow-lg group-hover:shadow-primary/5",
                    className,
                )}
            >
                <CardContent className="flex h-full flex-col gap-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="secondary" className="text-[10px] font-bold uppercase tracking-wider">
                                    {matchFormatLabel(match.format)}
                                </Badge>
                                <StatusBadge status={match.status} />
                            </div>
                            <h3 className="mt-2 truncate font-bold leading-snug">{match.title}</h3>
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-xl border border-border/70 bg-muted/40 px-4 py-4">
                        <div className="min-w-0 text-right">
                            <p className="truncate text-sm font-bold sm:text-base">{match.teamA}</p>
                            {match.teamBId && (
                                <p className="mt-0.5 truncate text-[10px] uppercase tracking-wider text-muted-foreground">Home</p>
                            )}
                        </div>
                        <span className="rounded-full border border-border bg-background px-2.5 py-1 text-[10px] font-black tracking-widest text-primary">
                            VS
                        </span>
                        <div className="min-w-0">
                            <p className="truncate text-sm font-bold sm:text-base">{match.teamB}</p>
                            {match.teamBId && (
                                <p className="mt-0.5 truncate text-[10px] uppercase tracking-wider text-muted-foreground">Away</p>
                            )}
                        </div>
                    </div>

                    {match.status === "COMPLETED" && (match.resultSummary || match.resultType) && (
                        <p className="flex items-start gap-2 rounded-lg bg-primary/8 px-3 py-2 text-xs font-medium text-primary">
                            <Trophy className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>
                                <span className="font-bold">{resultTypeLabel(match.resultType)}</span>
                                {match.resultSummary ? ` — ${match.resultSummary}` : ""}
                            </span>
                        </p>
                    )}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5" />
                            {formatDate(match.scheduledAt)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 truncate">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{match.venue || "Venue TBA"}</span>
                        </span>
                    </div>
                </CardContent>
            </Card>
        </Link>
    );
}

export function LivePill() {
    return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-red-400">
            <Activity className="h-3 w-3" /> Live now
        </span>
    );
}
