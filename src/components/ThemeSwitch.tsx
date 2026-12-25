"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import {
  applyTheme,
  readStoredTheme,
  THEME_EVENT,
  type AdminTheme,
} from "@/lib/theme";

export function ThemeSwitch() {
  const [theme, setTheme] = useState<AdminTheme>("light");

  useEffect(() => {
    const sync = () => setTheme(readStoredTheme());
    sync();
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  function choose(next: AdminTheme) {
    setTheme(next);
    applyTheme(next);
  }

  return (
    <div
      role="group"
      aria-label="Theme"
      className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-[var(--admin-radius-control)] border border-[var(--admin-border)] bg-[var(--admin-surface-2)] p-1"
    >
      <button
        type="button"
        onClick={() => choose("light")}
        aria-pressed={theme === "light"}
        className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 whitespace-normal break-words rounded-[calc(var(--admin-radius-control)-2px)] px-3 py-1 text-[12.5px] font-semibold transition-all active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[var(--admin-accent)] ${
          theme === "light"
            ? "bg-[var(--admin-card)] text-[var(--admin-ink)] shadow-xs"
            : "text-[var(--admin-muted)] hover:text-[var(--admin-ink)]"
        }`}
      >
        <Sun className="size-3.5" />
        <span>Light</span>
      </button>
      <button
        type="button"
        onClick={() => choose("dark")}
        aria-pressed={theme === "dark"}
        className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 whitespace-normal break-words rounded-[calc(var(--admin-radius-control)-2px)] px-3 py-1 text-[12.5px] font-semibold transition-all active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[var(--admin-accent)] ${
          theme === "dark"
            ? "bg-[var(--admin-card)] text-[var(--admin-ink)] shadow-xs"
            : "text-[var(--admin-muted)] hover:text-[var(--admin-ink)]"
        }`}
      >
        <Moon className="size-3.5" />
        <span>Dark</span>
      </button>
    </div>
  );
}
