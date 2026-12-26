"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert } from "lucide-react";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import {
  api,
  API_BASE,
  clearSession,
  loadSession,
  saveSession,
  validateSession,
  type Session,
} from "@/lib/api";
import { gsap, MOTION, prefersReducedMotion, useGSAP } from "@/lib/motion";

export default function LoginPage() {
  const router = useRouter();
  const scopeRef = useRef<HTMLDivElement>(null);
  const [email, setEmail] = useState("owner@stallforge.dev");
  const [password, setPassword] = useState("owner-change-me");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState("checking");

  useEffect(() => {
    const s = loadSession();
    if (!s) return;
    void validateSession(s).then((ok) => {
      if (ok) router.replace("/overview");
      else clearSession();
    });
  }, [router]);

  useEffect(() => {
    void fetch(`${API_BASE}/health`)
      .then((r) => r.json())
      .then((body: { status?: string }) => setHealth(body.status === "ok" ? "ok" : "offline"))
      .catch(() => setHealth("offline"));
  }, []);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const tl = gsap.timeline({ defaults: { ease: MOTION.easeOut } });
      tl.fromTo(
        "[data-login-left]",
        { x: -18, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.42 },
      )
        .fromTo(
          "[data-login-right]",
          { x: 18, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.42 },
          0.06,
        )
        .fromTo(
          "[data-login-stagger]",
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.3, stagger: 0.05 },
          0.16,
        );
    },
    { scope: scopeRef },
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
      saveSession({
        token: res.token,
        email: res.email,
        principal: res.principal,
        permissions: Array.isArray(res.permissions) ? res.permissions : [],
        ...(res.role ? { role: res.role } : {}),
        ...(res.user_id ? { user_id: res.user_id } : {}),
      });
      router.push("/overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--admin-shell)] px-4 py-8 text-[var(--admin-ink)]">
      <div className="mx-auto mb-6 flex w-full max-w-[1040px] items-center justify-end">
        <ThemeSwitch />
      </div>
      <div
        ref={scopeRef}
        className="mx-auto grid w-full max-w-[1040px] grid-cols-1 items-stretch gap-5 lg:grid-cols-[0.92fr_1.08fr]"
      >
        <div
          data-login-left
          className="flex flex-col justify-between gap-8 rounded-[var(--admin-radius-card)] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-7 lg:min-h-[540px] lg:p-9"
        >
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-[var(--admin-radius-control)] bg-[var(--admin-accent)] font-mono text-[15px] font-bold text-[var(--admin-accent-ink)]">
                  S
                </span>
                <span className="text-[15px] font-semibold">StallForge</span>
              </span>
              <span className="inline-flex items-center rounded-full border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--admin-ink-2)]">
                Operator console
              </span>
            </div>
            <div className="flex flex-col gap-3 pt-2">
              <h2 className="text-[32px] font-bold leading-[1.08] tracking-[-0.03em] lg:text-[40px]">
                StallForge Admin
              </h2>
              <p className="max-w-[38ch] text-[14.5px] leading-[1.55] text-[var(--admin-ink-2)]">
                Precision operations console for catalog, stock, tickets, capture, fulfillment, and audit.
              </p>
            </div>
          </div>
          <div className="rounded-[var(--admin-radius-card)] border border-[var(--admin-border)] bg-[var(--admin-card)] px-4 py-3 text-[12.5px] text-[var(--admin-ink-2)]">
            <p className="font-semibold text-[var(--admin-ink)]">Kernel connection</p>
            <p className="mt-1 font-mono text-[12px] text-[var(--admin-muted)]">{API_BASE}</p>
            <p className="mt-1">
              {health === "ok" ? "Kernel is answering." : health === "offline" ? "Kernel is unreachable." : "Checking kernel…"}
            </p>
          </div>
        </div>

        <div data-login-right className="admin-panel flex flex-col justify-center gap-7 p-7 lg:min-h-[540px] lg:p-10">
          <div data-login-stagger className="flex flex-col gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--admin-accent)]">
              Operator Access
            </span>
            <h1 className="text-[28px] font-bold leading-[1.15] tracking-[-0.03em] lg:text-[32px]">
              Operator sign in
            </h1>
            <p className="text-[14px] leading-[1.5] text-[var(--admin-muted)]">
              Sign in with an operator email and password. Daily work uses a delegated
              account; owner login is recovery. Sessions stay local to this browser.
            </p>
          </div>
          <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
            {error ? (
              <div
                id="login-error"
                aria-live="polite"
                className="flex items-center gap-2 rounded-[var(--admin-radius-control)] border border-[var(--admin-error)]/25 bg-[var(--admin-error-bg)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--admin-error-fg)]"
              >
                <CircleAlert size={16} />
                <span>{error}</span>
              </div>
            ) : null}
            <div data-login-stagger className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-[12.5px] font-medium" htmlFor="email">
                Email
                <input
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  autoComplete="username"
                  required
                  className="min-h-[42px] rounded-[var(--admin-radius-control)] border border-[var(--admin-border)] bg-[var(--admin-input)] px-3 text-[14px] text-[var(--admin-ink)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--admin-accent)]"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-[12.5px] font-medium" htmlFor="password">
                Password
                <input
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type="password"
                  autoComplete="current-password"
                  required
                  className="min-h-[42px] rounded-[var(--admin-radius-control)] border border-[var(--admin-border)] bg-[var(--admin-input)] px-3 text-[14px] text-[var(--admin-ink)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--admin-accent)]"
                />
              </label>
            </div>
            <div data-login-stagger>
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[48px] w-full items-center justify-between rounded-[var(--admin-radius-control)] bg-[var(--admin-accent)] px-5 py-2.5 text-[14.5px] font-semibold text-[var(--admin-accent-ink)] transition-all hover:opacity-92 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-75"
              >
                <span>{busy ? "Signing in…" : "Sign in"}</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
