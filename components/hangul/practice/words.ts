import { readProgress } from "../progress";
import { REVIEW_BOOKS } from "../review/extract";

/**
 * Давтах, тоглоомын үгийн сан: сурагчийн ҮЗСЭН хичээлүүдийн үгс (үг, утга, дуу).
 * Хичээл үзээгүй хүнд 1-р номын эхний 3 хичээлийн үгсээр эхлүүлнэ.
 */
export type PracticeWord = { key: string; ko: string; mn: string; audio?: string; book: string; lesson: string };

/** Номын түлхүүр → явцын түлхүүрийн угтвар (components/hangul/progress.ts). */
const PREFIX: Record<string, string> = { hangul: "h", "1": "b" };
const prefixOf = (book: string) => PREFIX[book] ?? `k${book}-`;

const isWord = (ko: string) => /^[가-힣]{2,7}$/.test(ko);

async function wordsOf(book: string, keep: (lesson: string) => boolean): Promise<PracticeWord[]> {
  const loader = REVIEW_BOOKS.find((b) => b.key === book);
  if (!loader) return [];
  const data = await loader.load();
  const out: PracticeWord[] = [];
  const seen = new Set<string>();
  for (const item of data.items) {
    if (item.kind !== "Үг, өгүүлбэр" || !item.ko || !item.mn || !keep(item.lesson)) continue;
    const ko = item.ko.split("  (")[0].trim();
    const mn = item.mn.split("\n")[0].trim();
    if (!isWord(ko) || !mn || mn.length > 40 || seen.has(ko)) continue;
    seen.add(ko);
    out.push({ key: `${book}:${ko}`, ko, mn, audio: item.audio, book, lesson: item.lesson });
  }
  return out;
}

export async function loadPracticeWords(): Promise<{ words: PracticeWord[]; starter: boolean }> {
  const progress = readProgress();
  const keys = Object.keys(progress);
  const words: PracticeWord[] = [];
  for (const b of REVIEW_BOOKS) {
    if (b.key === "strokes") continue;
    const prefix = prefixOf(b.key);
    // Хичээл дуусгасан, эсвэл алхамтай хичээлийн аль нэг алхмыг (жнь шинэ үгс) дуусгасан.
    const lessons = new Set<string>();
    for (const k of keys) {
      if (!k.startsWith(prefix)) continue;
      const rest = k.slice(prefix.length).split("#")[0];
      // «b» нь «br1» (давтлага) зэрэгтэй, «k5a-» нь «k5-»-тай холилдохгүй байх ёстой.
      if (b.key === "1" && !/^\d+$/.test(rest)) continue;
      if (b.key === "hangul" && !/^\d+$/.test(rest)) continue;
      lessons.add(rest);
    }
    if (!lessons.size) continue;
    words.push(...(await wordsOf(b.key, (lesson) => lessons.has(lesson))));
  }
  if (words.length >= 8) return { words, starter: false };
  const starter = await wordsOf("1", (lesson) => ["1", "2", "3"].includes(lesson));
  return { words: starter, starter: true };
}

/* ── Давталтын хайрцаг (Лейтнер): 0 шинэ → 1 өдөр → 3 → 7 → 21 хоног ── */
export type Box = { box: number; due: number };
const SRS_KEY = "bs:ko:words";
const DAYS = [0, 1, 3, 7, 21];
const DAY = 24 * 60 * 60 * 1000;

export function readBoxes(): Record<string, Box> {
  try {
    const v = JSON.parse(window.localStorage.getItem(SRS_KEY) ?? "{}") as Record<string, Box>;
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function gradeWord(key: string, knew: boolean): void {
  try {
    const all = readBoxes();
    const box = knew ? Math.min((all[key]?.box ?? 0) + 1, DAYS.length - 1) : 0;
    all[key] = { box, due: Date.now() + DAYS[box] * DAY };
    window.localStorage.setItem(SRS_KEY, JSON.stringify(all));
  } catch {
    /* хадгалж чадахгүй бол энэ удаад л */
  }
}

/** Өнөөдөр давтах үгс: хугацаа нь болсон + хараахан давтаагүй шинэ үгс. */
export function dueWords(words: PracticeWord[], limit = 20): PracticeWord[] {
  const boxes = readBoxes();
  const now = Date.now();
  const due = words.filter((w) => boxes[w.key] && boxes[w.key].due <= now);
  const fresh = words.filter((w) => !boxes[w.key]);
  return [...due, ...fresh].slice(0, limit);
}

export function knownCount(words: PracticeWord[]): number {
  const boxes = readBoxes();
  return words.filter((w) => (boxes[w.key]?.box ?? 0) >= 2).length;
}

export function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
