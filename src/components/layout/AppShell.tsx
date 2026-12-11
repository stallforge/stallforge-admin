"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { clearSession, loadSession, type Session } from "@/lib/api";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

/** Full-viewport admin chrome — no max-width trim. */
export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const s = loadSession();
    if (!s) {
      router.replace("/");
      return;
    }
    setSession(s);
  }, [router]);

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  if (!session) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-[var(--sf-bg)] text-[var(--sf-muted)]">
        Loading admin…
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[var(--sf-bg)]">
      <Sidebar
        email={session.email}
        principal={session.principal}
        open={navOpen}
        onClose={() => setNavOpen(false)}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <TopBar
          title={title}
          subtitle={subtitle}
          actions={actions}
          onMenu={() => setNavOpen(true)}
          onSignOut={() => {
            clearSession();
            router.replace("/");
          }}
        />
        <main className="sf-scroll min-h-0 w-full flex-1">{children}</main>
      </div>
    </div>
  );
}
