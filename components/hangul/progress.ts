/**
 * Солонгос хичээлийн явц (дуусгасан хичээлийн од). Түлхүүр: h<N> хангыл, b<N> / br<N> 1-р ном.
 *
 * Төхөөрөмж дээр localStorage-д хадгалж, нэвтэрсэн хэрэглэгчид `user_local_state` хүснэгтээр
 * (migration 133, lib/resume/local-state-sync) бүртгэлтэй нь холбоно — өөр төхөөрөмжөөс нэвтрэхэд татагдана.
 * Нэвтрээгүй, эсвэл 133 ажиллаагүй бол зөвхөн төхөөрөмж дээрээ үлдэнэ.
 */
import { mirrorLocalState, pullLocalState } from "@/lib/resume/local-state-sync";

const KEY = "bs:progress:korean-course:stars";
/** 2026-12-16-ны эхний хувилбар (зөвхөн төхөөрөмж дээр байсан) — нэг удаа нэгтгэнэ. */
const LEGACY_KEY = "buunduu-korean-progress-v1";

export type KoreanStars = Record<string, number>;

function parseStars(raw: string | null, wrapped: boolean): KoreanStars {
  if (!raw) return {};
  try {
    const data: unknown = JSON.parse(raw);
    const stars = wrapped ? (data as { stars?: unknown })?.stars : data;
    if (!stars || typeof stars !== "object") return {};
    const out: KoreanStars = {};
    for (const [id, n] of Object.entries(stars as Record<string, unknown>)) {
      if (typeof n === "number" && n >= 1 && n <= 3) out[id] = n;
    }
    return out;
  } catch {
    return {};
  }
}

function mergeStars(a: KoreanStars, b: KoreanStars): KoreanStars {
  const out = { ...a };
  for (const [id, n] of Object.entries(b)) out[id] = Math.max(out[id] ?? 0, n);
  return out;
}

function sameStars(a: KoreanStars, b: KoreanStars): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if (a[k] !== b[k]) return false;
  return true;
}

export function readProgress(): KoreanStars {
  try {
    return mergeStars(
      parseStars(window.localStorage.getItem(KEY), true),
      parseStars(window.localStorage.getItem(LEGACY_KEY), false)
    );
  } catch {
    return {};
  }
}

function write(stars: KoreanStars) {
  const raw = JSON.stringify({ updatedAt: new Date().toISOString(), stars });
  window.localStorage.setItem(KEY, raw);
  window.localStorage.removeItem(LEGACY_KEY);
  mirrorLocalState(KEY, raw);
}

export function saveStars(id: string, stars: number) {
  try {
    const all = readProgress();
    if ((all[id] ?? 0) >= stars) return;
    write({ ...all, [id]: stars });
  } catch {
    // хадгалж чадахгүй бол (хувийн горим г.м.) зүгээр өнгөрнө
  }
}

/**
 * Бүртгэл дээрх явцыг татаж, энэ төхөөрөмжийнхтэй нэгтгэнэ (хичээл бүрд их одыг нь авна).
 * Нэгтгэсэн нь бүртгэл дээрхээс илүү бол буцааж илгээнэ. Буцаах: нэгтгэсэн явц.
 */
export async function syncProgress(): Promise<KoreanStars> {
  const before = readProgress();
  try {
    await pullLocalState();
  } catch {
    return before;
  }
  try {
    const pulled = parseStars(window.localStorage.getItem(KEY), true);
    const merged = mergeStars(pulled, before);
    if (Object.keys(merged).length > 0 && !sameStars(merged, pulled)) write(merged);
    else if (Object.keys(merged).length > 0) mirrorLocalState(KEY, window.localStorage.getItem(KEY));
    return merged;
  } catch {
    return before;
  }
}

/** Өдрийн зорилго: «өнөөдөр хэдэн дүрэм үзэх вэ». Өдөр бүр шинээр асууна. */
const DAILY_KEY = "bs:progress:korean-course:daily";
export type KoreanDaily = { date: string; goal: number; done: string[] };

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function readDaily(): KoreanDaily | null {
  try {
    const raw = window.localStorage.getItem(DAILY_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as KoreanDaily;
    if (data?.date !== todayKey() || typeof data.goal !== "number") return null;
    return { date: data.date, goal: data.goal, done: Array.isArray(data.done) ? data.done : [] };
  } catch {
    return null;
  }
}

export function saveDailyGoal(goal: number) {
  try {
    const prev = readDaily();
    const raw = JSON.stringify({ date: todayKey(), goal, done: prev?.done ?? [] });
    window.localStorage.setItem(DAILY_KEY, raw);
    mirrorLocalState(DAILY_KEY, raw);
  } catch {
    /* хадгалж чадахгүй бол өнгөрнө */
  }
}

/** Өнөөдөр нэг дүрмийн алхам дуусгаснаа тэмдэглэнэ (зорилго тавиагүй байсан ч тоолно). */
export function markGrammarDone(id: string) {
  try {
    const prev = readDaily() ?? { date: todayKey(), goal: 0, done: [] };
    if (prev.done.includes(id)) return;
    const raw = JSON.stringify({ ...prev, done: [...prev.done, id] });
    window.localStorage.setItem(DAILY_KEY, raw);
    mirrorLocalState(DAILY_KEY, raw);
  } catch {
    /* өнгөрнө */
  }
}
