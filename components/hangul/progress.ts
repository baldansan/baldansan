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
