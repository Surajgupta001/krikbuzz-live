"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Mail } from "lucide-react";

import { apiFetch, getErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState("");

    async function handleReset(event: React.FormEvent) {
        event.preventDefault();
        setLoading(true);
        setError("");
        try {
            await apiFetch("/api/auth/forgot-password", {
                method: "POST",
                body: JSON.stringify({ email: email.trim() }),
            });
            setSent(true);
        } catch (cause) {
            setError(getErrorMessage(cause, "Unable to send reset link"));
        } finally {
            setLoading(false);
        }
    }

    if (sent) {
        return (
            <main className="pitch-glow flex min-h-screen items-center justify-center px-4 py-10 animate-in fade-in zoom-in duration-500">
                <Card className="mx-auto w-full max-w-md auth-glass">
                    <CardHeader className="space-y-2 text-center">
                        <Link href="/" className="inline-flex items-center gap-2 text-2xl font-black tracking-tight">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                                K
                            </span>
                            <span>
                                <span className="text-primary">KRIK</span>BUZZ
                            </span>
                        </Link>
                        <CardTitle className="text-2xl font-black">Reset link sent</CardTitle>
                        <CardDescription className="text-muted-foreground">Check your inbox for instructions to reset your password.</CardDescription>
                    </CardHeader>
                    <CardContent className="text-center py-8">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-500/10 mx-auto mb-6 text-green-400">
                            <ArrowRight className="h-8 w-8" />
                        </div>
                        <p className="text-sm text-muted-foreground mb-6">
                            If an account exists for {email}, you will receive a password reset email shortly.
                        </p>
                        <Button variant="outline" className="w-full focus-ring" onClick={() => router.push("/login")}>
                            <ArrowRight className="h-4 w-4" /> Sign in
                        </Button>
                    </CardContent>
                </Card>
            </main>
        );
    }

    return (
        <main className="pitch-glow flex min-h-screen items-center justify-center px-4 py-10 animate-in fade-in zoom-in duration-500">
            <Card className="mx-auto w-full max-w-md auth-glass">
                <CardHeader className="space-y-2">
                    <Link href="/" className="inline-flex items-center gap-2 text-2xl font-black tracking-tight">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                            K
                        </span>
                        <span>
                            <span className="text-primary">KRIK</span>BUZZ
                        </span>
                    </Link>
                    <CardTitle className="text-2xl font-black">Forgot password?</CardTitle>
                    <CardDescription className="text-muted-foreground">Enter your email to receive a reset link.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleReset} className="space-y-5" noValidate>
                        <div className="space-y-2">
                            <Label htmlFor="email">Email address</Label>
                            <div className="relative">
                                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    id="email"
                                    type="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    required
                                    autoComplete="email"
                                    className="h-11 pl-10 glass-input focus-ring"
                                />
                            </div>
                        </div>

                        {error && (
                            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                                {error}
                            </p>
                        )}

                        <Button type="submit" disabled={loading} className="h-11 w-full font-bold focus-ring">
                            {loading ? "Sending..." : "Send reset link"}
                            {!loading && <ArrowRight className="h-4 w-4" />}
                        </Button>
                    </form>

                    <p className="mt-8 text-center text-sm text-muted-foreground">
                        Remember your password?{" "}
                        <Link href="/login" className="font-semibold text-primary hover:underline transition-colors">
                            Sign in
                        </Link>
                    </p>
                </CardContent>
            </Card>
        </main>
    );
}