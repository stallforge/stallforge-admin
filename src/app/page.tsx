"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Anvil } from "lucide-react";
import { BackgroundBeams } from "@/components/ui/BackgroundBeams";
import { Button } from "@/components/ui/Button";
import {
  api,
  clearSession,
  loadSession,
  saveSession,
  validateSession,
  type Session,
} from "@/lib/api";

gsap.registerPlugin(useGSAP);

export default function LoginPage() {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState("owner@stallforge.dev");
  const [password, setPassword] = useState("owner-change-me");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMounted(true);
    const s = loadSession();
    if (!s) return;
    void validateSession(s).then((ok) => {
      if (ok) router.replace("/overview");
      else clearSession();
    });
  }, [router]);

  useGSAP(
    () => {
      if (!mounted) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.from("[data-enter]", {
        opacity: 0,
        y: 18,
        stagger: 0.07,
        duration: 0.55,
        ease: "power2.out",
        clearProps: "all",
      });
    },
    { scope: root, dependencies: [mounted] },
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<Session>("/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      saveSession(res);
      router.push("/overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={root} className="relative flex h-dvh w-full items-center justify-center px-6">
      {mounted ? <BackgroundBeams /> : null}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#2a241c_0%,_transparent_55%)]" />
      <form
        onSubmit={onSubmit}
        className="relative z-10 w-full max-w-lg rounded-2xl border border-[var(--sf-border)] bg-[var(--sf-panel)]/95 p-10 shadow-2xl backdrop-blur"
      >
        <div data-enter className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--sf-accent)]/15 text-[var(--sf-accent)]">
            <Anvil className="h-5 w-5" aria-hidden />
          </div>
          <div>
            <p className="text-xs tracking-[0.2em] text-[var(--sf-accent)] uppercase">
              StallForge
            </p>
            <p className="text-xs text-[var(--sf-muted)]">Decoupled admin plugin</p>
          </div>
        </div>
        <h1 data-enter className="mt-8 text-3xl font-semibold tracking-tight">
          Sign in to admin
        </h1>
        <p data-enter className="mt-2 text-sm text-[var(--sf-muted)]">
          Fullscreen commerce console — products, stock, orders, payments, audit.
        </p>
        <label data-enter className="mt-8 block text-sm text-[var(--sf-muted)]">
          Email
          <input
            className="mt-1.5 w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3.5 py-2.5 text-[var(--sf-text)] outline-none focus:border-[var(--sf-accent)]"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            autoComplete="username"
            required
          />
        </label>
        <label data-enter className="mt-4 block text-sm text-[var(--sf-muted)]">
          Password
          <input
            className="mt-1.5 w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-bg)] px-3.5 py-2.5 text-[var(--sf-text)] outline-none focus:border-[var(--sf-accent)]"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error ? (
          <p className="mt-3 text-sm text-[var(--sf-danger)]" role="alert">
            {error}
          </p>
        ) : null}
        <div data-enter className="mt-8">
          <Button type="submit" disabled={busy} className="w-full py-2.5">
            {busy ? "Signing in…" : "Continue"}
          </Button>
        </div>
      </form>
    </div>
  );
}
