"use client";

import { useEffect } from "react";
import {
  applyPreset,
  applyTheme,
  readStoredPreset,
  readStoredTheme,
} from "@/lib/theme";

export function ThemeBoot() {
  useEffect(() => {
    applyTheme(readStoredTheme());
    applyPreset(readStoredPreset());
  }, []);
  return null;
}
