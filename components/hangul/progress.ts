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

/**
 * Хичээлийн давталтын хуваарь: хичээл дуусгаснаас хойш 1, 3, 7, 14, 30 хоногийн дараа «давтах хугацаа боллоо»
 * гэж «Давтах» дээр гарна (үгийг жагсаалтад автоматаар нэмэхгүй — хичээлийн үгээр богино давталт хийнэ).
 * `{updatedAt, items:{хичээлийн түлхүүр:{last:"YYYY-MM-DD", n:хэд дэх давталт}}}` — бүртгэлд хадгалагдана.
 */
const REVIEW_KEY = "bs:progress:korean-course:lesson-review";
export const LESSON_REVIEW_DAYS = [1, 3, 7, 14, 30];
export type LessonReview = { last: string; n: number };

export function readLessonReviews(): Record<string, LessonReview> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(REVIEW_KEY) ?? "null") as { items?: Record<string, LessonReview> } | null;
    return parsed?.items && typeof parsed.items === "object" ? parsed.items : {};
  } catch {
    return {};
  }
}

function writeLessonReviews(items: Record<string, LessonReview>) {
  try {
    const raw = JSON.stringify({ updatedAt: new Date().toISOString(), items });
    window.localStorage.setItem(REVIEW_KEY, raw);
    mirrorLocalState(REVIEW_KEY, raw);
  } catch {
    /* өнгөрнө */
  }
}

const dayDiff = (from: string, to: string) => Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86400000);

function isDue(entry: LessonReview, today: string): boolean {
  if (entry.n >= LESSON_REVIEW_DAYS.length) return false;
  return dayDiff(entry.last, today) >= LESSON_REVIEW_DAYS[entry.n];
}

/** Хичээлээ анх дуусгах, эсвэл давтах хугацаа болсон хичээлээ давтахад дуудна. */
export function touchLessonReview(lessonKey: string) {
  const all = readLessonReviews();
  const today = todayKey();
  const cur = all[lessonKey];
  if (!cur) all[lessonKey] = { last: today, n: 0 };
  else if (isDue(cur, today)) all[lessonKey] = { last: today, n: cur.n + 1 };
  else return;
  writeLessonReviews(all);
}

/** Давтах хугацаа болсон хичээлүүд (хамгийн удсан нь эхэнд). Хуваарьгүй хуучин хичээлийг өнөөдрөөс тоолж эхэлнэ. */
export function dueLessonReviews(): string[] {
  const all = readLessonReviews();
  const today = todayKey();
  let changed = false;
  for (const key of Object.keys(readProgress())) {
    if (key.includes("#") || all[key]) continue;
    all[key] = { last: today, n: 0 };
    changed = true;
  }
  if (changed) writeLessonReviews(all);
  return Object.entries(all)
    .filter(([, entry]) => isDue(entry, today))
    .sort((a, b) => a[1].last.localeCompare(b[1].last))
    .map(([key]) => key);
}
