/**
 * «Өдрийн 5 асуулт»-ын тасралтгүй өдрийн тоо. Төхөөрөмж дээр (localStorage) хадгална.
 * Зөвхөн клиент талд дуудна.
 */
const KEY = "bs-hsk-daily-streak";

type Streak = { last: string; count: number };

function isoDay(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** Солонгос (TOPIK) өдрийн 5 асуултын дараалал тусдаа тоологдоно. */
const KEY_KO = "bs-topik-daily-streak";
export type DailyLang = "zh" | "ko";
const keyOf = (lang: DailyLang) => (lang === "ko" ? KEY_KO : KEY);

function read(lang: DailyLang = "zh"): Streak | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(keyOf(lang)) ?? "null") as Streak | null;
    return raw && typeof raw.last === "string" && typeof raw.count === "number" ? raw : null;
  } catch {
    return null;
  }
}

/** Өнөөдрийн 5 асуултыг дуусгасныг тэмдэглэнэ. */
export function markDailyDone(lang: DailyLang = "zh"): void {
  try {
    const today = isoDay();
    const prev = read(lang);
    if (prev?.last === today) return;
    const count = prev?.last === isoDay(-1) ? prev.count + 1 : 1;
    window.localStorage.setItem(keyOf(lang), JSON.stringify({ last: today, count }));
  } catch {
    /* ignore */
  }
}

/** Одоогийн дараалал: өнөөдөр эсвэл өчигдөр хийсэн бол тоо, үгүй бол 0. */
export function readDailyStreak(lang: DailyLang = "zh"): { count: number; doneToday: boolean } {
  const prev = read(lang);
  if (!prev) return { count: 0, doneToday: false };
  if (prev.last === isoDay()) return { count: prev.count, doneToday: true };
  if (prev.last === isoDay(-1)) return { count: prev.count, doneToday: false };
  return { count: 0, doneToday: false };
}
