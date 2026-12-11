"use client";

import { useEffect, useState } from "react";
import { loadSession, type Session } from "@/lib/api";

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    setSession(loadSession());
  }, []);
  return session;
}
