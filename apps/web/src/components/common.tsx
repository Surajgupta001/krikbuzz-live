"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Inbox, RefreshCw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Pagination as PaginationType } from "@/lib/types";

export function PageHeading({
    eyebrow,
    title,
    description,
    children,
}: {
    eyebrow?: string;
    title: string;
    description?: string;
    children?: React.ReactNode;
}) {
    return (
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
                {eyebrow && (
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">{eyebrow}</p>
                )}
                <h1 className="mt-1.5 text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
                {description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">{description}</p>}
            </div>
            {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
        </div>
    );
}

export function LoadingState({ label = "Loading...", rows = 3 }: { label?: string; rows?: number }) {
    return (
        <div className="space-y-3" aria-busy="true" aria-label={label}>
            {Array.from({ length: rows }).map((_, index) => (
                <Card key={index}>
                    <CardContent className="space-y-3 py-5">
                        <Skeleton className="h-4 w-1/3" />
                        <Skeleton className="h-3 w-2/3" />
                        <Skeleton className="h-3 w-1/2" />
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}

export function ErrorState({
    message,
    onRetry,
}: {
    message: string;
    onRetry?: () => void;
}) {
    return (
        <Card className="border-destructive/30 bg-destructive/5">
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                    <TriangleAlert className="h-5 w-5" />
                </span>
                <div>
                    <p className="font-semibold">Unable to load this section</p>
                    <p className="mt-1 max-w-md text-sm text-muted-foreground">{message}</p>
                </div>
                {onRetry && (
                    <Button variant="outline" size="sm" onClick={onRetry}>
                        <RefreshCw className="h-3.5 w-3.5" /> Try again
                    </Button>
                )}
            </CardContent>
        </Card>
    );
}

export function EmptyState({
    title,
    description,
    icon,
    action,
}: {
    title: string;
    description: string;
    icon?: React.ReactNode;
    action?: React.ReactNode;
}) {
    return (
        <Card className="border-dashed">
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                    {icon ?? <Inbox className="h-5 w-5" />}
                </span>
                <div>
                    <h3 className="text-lg font-bold">{title}</h3>
                    <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
                </div>
                {action}
            </CardContent>
        </Card>
    );
}

export function PaginationControls({
    pagination,
    onPageChange,
    className,
}: {
    pagination: PaginationType;
    onPageChange: (page: number) => void;
    className?: string;
}) {
    if (pagination.totalPages <= 1 && pagination.total <= pagination.limit) return null;
    const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
    const to = Math.min(pagination.page * pagination.limit, pagination.total);

    return (
        <div className={cn("flex flex-col items-center justify-between gap-3 border-t border-border pt-5 sm:flex-row", className)}>
            <p className="text-xs text-muted-foreground">
                Showing <span className="font-semibold text-foreground">{from}–{to}</span> of{" "}
                <span className="font-semibold text-foreground">{pagination.total}</span>
            </p>
            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasPreviousPage}
                    onClick={() => onPageChange(pagination.page - 1)}
                >
                    <ChevronLeft className="h-3.5 w-3.5" /> Previous
                </Button>
                <span className="px-2 text-xs text-muted-foreground">
                    Page {pagination.page} / {Math.max(pagination.totalPages, 1)}
                </span>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasNextPage}
                    onClick={() => onPageChange(pagination.page + 1)}
                >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                </Button>
            </div>
        </div>
    );
}

export function AuthRequired({
    title = "Sign in to continue",
    description = "This feature is available to signed-in fans and administrators.",
}: {
    title?: string;
    description?: string;
}) {
    return (
        <EmptyState
            title={title}
            description={description}
            action={
                <div className="flex gap-2">
                    <Button nativeButton={false} render={<Link href="/login" />}>Sign in</Button>
                    <Button variant="outline" nativeButton={false} render={<Link href="/signup" />}>Create account</Button>
                </div>
            }
        />
    );
}

