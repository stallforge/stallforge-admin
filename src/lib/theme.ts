export const THEME_KEY = "stallforge-admin-theme";
export const PRESET_KEY = "stallforge-admin-preset";
export const THEME_EVENT = "stallforge-theme-change";

export type AdminTheme = "light" | "dark";
export type AdminPreset = "precision" | "linear" | "airy" | "ops";

export type ThemePresetMeta = {
  id: AdminPreset;
  name: string;
  tagline: string;
  lightSwatches: { bg: string; surface: string; accent: string; ink: string };
  darkSwatches: { bg: string; surface: string; accent: string; ink: string };
};

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: "precision",
    name: "Precision Ledger",
    tagline: "Warm chalk stone, carbon ink, crisp hairlines, forged-rust accent.",
    lightSwatches: { bg: "#F6F5F1", surface: "#FFFFFF", accent: "#C85A32", ink: "#181715" },
    darkSwatches: { bg: "#121110", surface: "#1A1816", accent: "#E06B3E", ink: "#F5F3EE" },
  },
  {
    id: "linear",
    name: "Linear Monochrome",
    tagline: "Pure neutral zinc, razor-thin borders, obsidian primary actions.",
    lightSwatches: { bg: "#FAFAFA", surface: "#FFFFFF", accent: "#09090B", ink: "#09090B" },
    darkSwatches: { bg: "#09090B", surface: "#121215", accent: "#FAFAFA", ink: "#FAFAFA" },
  },
  {
    id: "airy",
    name: "Airy Commerce Studio",
    tagline: "Cool alabaster canvas, soft layered shadows, cobalt primary accent.",
    lightSwatches: { bg: "#F4F6FA", surface: "#FFFFFF", accent: "#2563EB", ink: "#0F172A" },
    darkSwatches: { bg: "#0B1120", surface: "#111A2E", accent: "#60A5FA", ink: "#F1F5F9" },
  },
  {
    id: "ops",
    name: "Ops Control Room",
    tagline: "High-density iron cockpit, monospace data tables, luminous copper.",
    lightSwatches: { bg: "#F3F4F6", surface: "#FFFFFF", accent: "#D95A2B", ink: "#111827" },
    darkSwatches: { bg: "#0C0D10", surface: "#14161B", accent: "#E06B3E", ink: "#F4F4F6" },
  },
] as const;

export function isAdminPreset(value: string | null): value is AdminPreset {
  return value === "precision" || value === "linear" || value === "airy" || value === "ops";
}

export function readStoredTheme(): AdminTheme {
  try {
    const value = localStorage.getItem(THEME_KEY);
    if (value === "light" || value === "dark") return value;
  } catch {
    return "light";
  }
  return "light";
}

export function readStoredPreset(): AdminPreset {
  try {
    const value = localStorage.getItem(PRESET_KEY);
    if (isAdminPreset(value)) return value;
  } catch {
    return "precision";
  }
  return "precision";
}

export function applyTheme(theme: AdminTheme): void {
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Keep in-memory state if storage is blocked.
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { theme } }));
}

export function applyPreset(preset: AdminPreset): void {
  document.documentElement.setAttribute("data-preset", preset);
  try {
    localStorage.setItem(PRESET_KEY, preset);
  } catch {
    // Keep in-memory state if storage is blocked.
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { preset } }));
}

export const THEME_BOOTSTRAP = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t="light";}var p=localStorage.getItem("${PRESET_KEY}");if(p!=="precision"&&p!=="linear"&&p!=="airy"&&p!=="ops"){p="precision";}document.documentElement.setAttribute("data-theme",t);document.documentElement.setAttribute("data-preset",p);document.documentElement.classList.toggle("dark",t==="dark");}catch(e){document.documentElement.setAttribute("data-theme","light");document.documentElement.setAttribute("data-preset","precision");}})();`;
