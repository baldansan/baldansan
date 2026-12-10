/**
 * Өнгөний загвар (accent) — гэрэлтэй/харанхуй горимоос тусдаа сонголт.
 * <html data-accent="orange|pink|teal|blue"> (нил бол attribute байхгүй) — app/globals.css.
 */
export type AccentPref = "purple" | "orange" | "pink" | "teal" | "blue";

export const ACCENT_STORAGE_KEY = "buunduu-accent-v1";
export const ACCENT_CHANGED_EVENT = "buunduu:accent-changed";
export const DEFAULT_ACCENT: AccentPref = "purple";

export const ACCENT_OPTIONS: { id: AccentPref; labelMn: string; swatch: string; soft: string }[] = [
  { id: "purple", labelMn: "Нил", swatch: "#7C4DDB", soft: "#F3ECFF" },
  { id: "orange", labelMn: "Улбар шар", swatch: "#D96A10", soft: "#FFF1E0" },
  { id: "pink", labelMn: "Ягаан", swatch: "#D9488B", soft: "#FFEAF3" },
  { id: "teal", labelMn: "Ногоон", swatch: "#12927E", soft: "#E4F6F2" },
  { id: "blue", labelMn: "Цэнхэр", swatch: "#3572DB", soft: "#E8F0FF" },
];

function isAccent(v: unknown): v is AccentPref {
  return typeof v === "string" && ACCENT_OPTIONS.some((o) => o.id === v);
}

export function getAccentPref(): AccentPref {
  if (typeof window === "undefined") return DEFAULT_ACCENT;
  try {
    const v = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    return isAccent(v) ? v : DEFAULT_ACCENT;
  } catch {
    return DEFAULT_ACCENT;
  }
}

export function applyAccent(accent: AccentPref) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (accent === "purple") root.removeAttribute("data-accent");
  else root.setAttribute("data-accent", accent);
}

export function setAccentPref(accent: AccentPref) {
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, accent);
  } catch {
    /* ignore */
  }
  applyAccent(accent);
  window.dispatchEvent(new Event(ACCENT_CHANGED_EVENT));
}
