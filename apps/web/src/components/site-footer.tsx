import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function SiteFooter() {
    return (
        <footer className="mt-16 border-t border-border bg-background/60">
            <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
                <div>
                    <p className="flex items-center gap-2 font-black">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        <span>
                            <span className="text-primary">KRIK</span>BUZZ LIVE
                        </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Live cricket scores, statistics, fan engagement and grounded match intelligence.
                    </p>
                </div>
                <nav className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="Footer">
                    <Link href="/matches" className="hover:text-foreground">Matches</Link>
                    <Link href="/teams" className="hover:text-foreground">Teams</Link>
                    <Link href="/players" className="hover:text-foreground">Players</Link>
                    <Link href="/statistics" className="hover:text-foreground">Statistics</Link>
                    <Link href="/predictions" className="hover:text-foreground">Predictions</Link>
                </nav>
            </div>
        </footer>
    );
}
