"use client";

/**
 * Солонгос үсгийн донж (хэвлэмэл / сурах бичиг / гар бичлэг) — ханзны фонтын сонголттой адил зарчим.
 * Зөвхөн харагдац: <html data-korean-font> → --bs-ko хувьсагч (app/buunduu-theme.css).
 * Нэмэлт фонтыг зөвхөн сонгосон үед татна (korean-font-loader.tsx).
 */
export const KOREAN_FONT_KEY = "buunduu-korean-font-v1";
export const KOREAN_FONT_EVENT = "bs:korean-font";

export type KoreanFontId = "sans" | "serif" | "hand";

export const KOREAN_FONT_OPTIONS: { id: KoreanFontId; label: string; desc: string; cssVar: string }[] = [
  { id: "sans", label: "Энгийн", desc: "Утас, компьютерт гардаг хэвлэмэл үсэг", cssVar: "" },
  { id: "serif", label: "Сурах бичиг", desc: "Ном, сурах бичигт хэвлэдэг үсэг", cssVar: "--font-ko-serif" },
  { id: "hand", label: "Гар бичлэг", desc: "Хүн гараар бичсэнтэй төстэй үсэг", cssVar: "--font-ko-hand" },
];

export function isKoreanFontId(v: unknown): v is KoreanFontId {
  return v === "sans" || v === "serif" || v === "hand";
}

export function getKoreanFont(): KoreanFontId {
  if (typeof window === "undefined") return "sans";
  try {
    const v = localStorage.getItem(KOREAN_FONT_KEY);
    return isKoreanFontId(v) ? v : "sans";
  } catch {
    return "sans";
  }
}

export function applyKoreanFont(font: KoreanFontId): void {
  if (typeof document === "undefined") return;
  if (font === "sans") document.documentElement.removeAttribute("data-korean-font");
  else document.documentElement.setAttribute("data-korean-font", font);
}

export function setKoreanFont(font: KoreanFontId): void {
  try {
    localStorage.setItem(KOREAN_FONT_KEY, font);
  } catch {
    // хадгалж чадахгүй бол энэ удаад л хэрэгжинэ
  }
  applyKoreanFont(font);
  window.dispatchEvent(new Event(KOREAN_FONT_EVENT));
}

const SYSTEM_KO = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';

/** Canvas дээр зурахад хэрэглэх font-family (сонгосон донж ачаалагдсан бол түүгээр). */
export function koreanCanvasFamily(): string {
  if (typeof document === "undefined") return SYSTEM_KO;
  const opt = KOREAN_FONT_OPTIONS.find((o) => o.id === getKoreanFont());
  if (!opt?.cssVar) return SYSTEM_KO;
  const family = getComputedStyle(document.documentElement).getPropertyValue(opt.cssVar).trim();
  return family ? `${family}, ${SYSTEM_KO}` : SYSTEM_KO;
}
