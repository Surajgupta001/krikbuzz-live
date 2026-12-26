import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowUpRight, CalendarDays, MapPin, Trophy } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatDate, matchFormatLabel, matchStatusLabel, resultTypeLabel } from "@/lib/format";
import type { Match, MatchDetails, MatchStatus } from "@/lib/types";

type MatchCardMatch = Match & { innings?: MatchDetails["innings"] };

interface TeamBadgeProps {
    name: string;
    shortName?: string | null;
    logo?: string | null;
    size?: "sm" | "md" | "lg";
}

function TeamBadge({ name, shortName, logo, size = "md" }: TeamBadgeProps) {
    const sizes = { sm: "h-8 w-8", md: "h-10 w-10", lg: "h-12 w-12" };
    return (
        <div className={cn("relative flex shrink-0 items-center justify-center rounded-xl border border-border bg-card object-cover overflow-hidden", sizes[size])}>
            {logo ? (
                <Image src={logo} alt={name} fill className="object-cover" sizes="(max-width: 640px) 100vw, 120px" />
            ) : (
                <div className="flex items-center justify-center w-full h-full bg-primary/10 text-primary font-black text-[10px] leading-none">
                    {(shortName ?? name).slice(0, 3).toUpperCase()}
                </div>
            )}
        </div>
    );
}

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

export function MatchCard({ match, className }: { match: MatchCardMatch; className?: string }) {
    const isLive = match.status === "LIVE";
    const isCompleted = match.status === "COMPLETED";

    return (
        <Link href={`/matches/${match.id}`} className="group block h-full">
            <Card className={cn("h-full border-border/80 bg-card transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-2xl group-hover:shadow-primary/10 group-hover:border-primary/40", className)}>
                <CardContent className="flex h-full flex-col gap-0 p-0">
                    {isLive && (
                        <div className="absolute top-4 left-4 z-10 flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/90 px-2.5 py-1 text-xs font-black text-white shadow-lg shadow-red-500/25 animate-in fade-in slide-in-from-top-2 duration-300">
                            <span className="live-dot h-2 w-2 rounded-full bg-white" />
                            Live
                        </div>
                    )}
                    <div className="flex h-full flex-col gap-6 p-5 sm:p-6">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex flex-wrap items-center gap-2">
                                <Badge variant="secondary" className="text-[10px] font-bold uppercase tracking-wider">{matchFormatLabel(match.format)}</Badge>
                                <StatusBadge status={match.status} />
                            </div>
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-all duration-200 group-hover:text-primary group-hover:translate-x-1" />
                        </div>
                        <h3 className="mt-1 truncate font-black leading-snug text-foreground sm:text-lg">{match.title}</h3>
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border border-border/70 bg-muted/40 px-4 py-4 sm:px-5 sm:py-5">
                            <div className="min-w-0 text-right">
                                <TeamBadge name={match.teamA} shortName={match.teamARecord?.shortName ?? null} logo={match.teamARecord?.logo ?? null} size="sm" />
                                <p className="mt-1.5 truncate text-sm font-bold sm:text-base">{match.teamA}</p>
                                {match.teamBId && (<p className="mt-0.5 truncate text-[10px] uppercase tracking-wider text-muted-foreground">Home</p>)}
                            </div>
                            <span className="rounded-full border border-border bg-background px-2.5 py-1 text-[10px] font-black tracking-widest text-primary">VS</span>
                            <div className="min-w-0">
                                <TeamBadge name={match.teamB} shortName={match.teamBRecord?.shortName ?? null} logo={match.teamBRecord?.logo ?? null} size="sm" />
                                <p className="mt-1.5 truncate text-sm font-bold sm:text-base">{match.teamB}</p>
                                {match.teamBId && (<p className="mt-0.5 truncate text-[10px] uppercase tracking-wider text-muted-foreground">Away</p>)}
                            </div>
                        </div>
                        {(isCompleted || isLive) && (
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-4 py-4 sm:px-5 sm:py-4">
                                <div className="flex items-center gap-3">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{isLive ? "Live Score" : "Result"}</span>
                                    {match.resultSummary && (<span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary"><Trophy className="h-3 w-3 shrink-0" /> {resultTypeLabel(match.resultType)}</span>)}
                                </div>
                                <div className="text-right">
                                    {isLive && match.innings && match.innings.length > 0 ? (
                                        <div className="flex flex-col items-end gap-0.5">
                                            <p className="text-4xl font-black tabular-nums text-primary animate-in fade-in zoom-in duration-500">
                                                {match.innings[match.innings.length - 1]?.totalRuns ?? "0"}/{match.innings[match.innings.length - 1]?.wickets ?? 0}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {match.innings[match.innings.length - 1]?.legalBalls
                                                    ? `${Math.floor(match.innings[match.innings.length - 1].legalBalls / 6)}.${match.innings[match.innings.length - 1].legalBalls % 6}`
                                                    : "0.0"} ov
                                            </p>
                                        </div>
                                    ) : (
                                        <p className="text-sm font-medium text-muted-foreground">
                                            {match.resultSummary || resultTypeLabel(match.resultType || "")}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}
                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> {formatDate(match.scheduledAt)}</span>
                            <span className="inline-flex items-center gap-1.5 truncate"><MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{match.venue || "Venue TBA"}</span></span>
                        </div>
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
