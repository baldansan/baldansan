"use client";

/**
 * Солонгос үгийн «цээжилсэн эсэх» бүртгэл (тоглоомд).
 * Дүрэм (эзний шийдвэр, 2026-12-17):
 *  - Үгийг ӨӨР ӨӨР 3 өдөр зөв хариулбал «цээжилсэн» → тоглоомд дахин гарахгүй. Буруу хариулбал тоолол тэглэгдэнэ.
 *  - Цээжилсэн үг 14 хоногийн дараа, тэнцвэл 60 хоногийн дараа «Шалгалт»-аар нэг нэг удаа эргэж ирнэ.
 *    Хоёр шалгалтад тэнцсэн үг бүр мөсөн дуусна; унасан үг буцаад тоглоомд орно.
 * Түлхүүр нь bs:progress:* тул бүртгэлтэй автоматаар синк хийгдэнэ.
 */
import { mirrorLocalState, pullLocalState } from "@/lib/resume/local-state-sync";

const KEY = "bs:progress:korean-course:word-mastery";
export const MASTERY_EVENT = "bs:ko-mastery-changed";
export const MASTERY_DAYS = 3;
export const EXAM_AFTER = [14, 60];

/** d: зөв хариулсан өдрийн тоо · l: сүүлд зөв хариулсан өдөр · st: 0 сурч байгаа, 1 цээжилсэн (1-р шалгалт хүлээж буй), 2 (2-р шалгалт хүлээж буй), 3 бүрэн · due: шалгалтын өдөр · m/a: утга, дуу (шалгалтад) */
export type Mastery = { d: number; l: number; st: number; due?: number; m?: string; a?: string; at: number };
export type MasteryMap = Record<string, Mastery>;

export function dayNow(): number {
  const now = new Date();
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
}

function parse(raw: string | null): MasteryMap {
  if (!raw) return {};
  try {
    const items = (JSON.parse(raw) as { items?: unknown }).items;
    return items && typeof items === "object" ? (items as MasteryMap) : {};
  } catch {
    return {};
  }
}
export function readMastery(): MasteryMap {
  try {
    return parse(window.localStorage.getItem(KEY));
  } catch {
    return {};
  }
}
function write(items: MasteryMap, event = true): void {
  try {
    const raw = JSON.stringify({ updatedAt: new Date().toISOString(), items });
    window.localStorage.setItem(KEY, raw);
    mirrorLocalState(KEY, raw);
    if (event) window.dispatchEvent(new Event(MASTERY_EVENT));
  } catch {
    /* хадгалж чадахгүй бол (хувийн горим) энэ удаад л */
  }
}
/** Бүртгэл дээрхийг татаж энэ төхөөрөмжийнхтэй нэгтгэнэ (үг бүрд сүүлд өөрчилснийг авна). */
export async function syncMastery(): Promise<MasteryMap> {
  const before = readMastery();
  try {
    await pullLocalState();
  } catch {
    return before;
  }
  const pulled = readMastery();
  const merged = { ...pulled };
  for (const [k, v] of Object.entries(before)) if (!merged[k] || (v.at ?? 0) > (merged[k].at ?? 0)) merged[k] = v;
  if (JSON.stringify(merged) !== JSON.stringify(pulled)) write(merged);
  return merged;
}

export const isRetired = (m?: Mastery) => !!m && m.st >= 1;

export type GradeResult = "none" | "progress" | "mastered" | "reset" | "exam-pass" | "exam-done" | "exam-fail";

/** Тоглоомын нэг хариуг бүртгэнэ. Цээжилсэн үгийг энгийн тоглоом өөрчлөхгүй — зөвхөн шалгалт. */
export function gradeWord(word: { ko: string; mn: string; audio?: string }, ok: boolean, exam = false): GradeResult {
  const all = readMastery();
  const today = dayNow();
  const cur = all[word.ko] ?? { d: 0, l: 0, st: 0, at: 0 };
  let result: GradeResult = "none";
  if (exam) {
    if (cur.st !== 1 && cur.st !== 2) return "none";
    if (!ok) {
      all[word.ko] = { d: 0, l: 0, st: 0, at: Date.now() };
      result = "exam-fail";
    } else if (cur.st === 1) {
      all[word.ko] = { ...cur, st: 2, due: today + EXAM_AFTER[1], at: Date.now() };
      result = "exam-pass";
    } else {
      all[word.ko] = { d: MASTERY_DAYS, l: cur.l, st: 3, at: Date.now() };
      result = "exam-done";
    }
  } else {
    if (cur.st >= 1) return "none";
    if (!ok) {
      if (cur.d === 0 && cur.at) return "none";
      all[word.ko] = { d: 0, l: 0, st: 0, at: Date.now() };
      result = "reset";
    } else {
      if (cur.l === today) return "none";
      const d = cur.d + 1;
      if (d >= MASTERY_DAYS) {
        all[word.ko] = { d, l: today, st: 1, due: today + EXAM_AFTER[0], m: word.mn, a: word.audio, at: Date.now() };
        result = "mastered";
      } else {
        all[word.ko] = { d, l: today, st: 0, at: Date.now() };
        result = "progress";
      }
    }
  }
  write(all);
  return result;
}

/** Шалгалтын хугацаа болсон цээжилсэн үгс. */
export function dueExamWords(all: MasteryMap, limit = 20): { ko: string; mn: string; audio?: string }[] {
  const today = dayNow();
  return Object.entries(all)
    .filter(([, m]) => (m.st === 1 || m.st === 2) && (m.due ?? 0) <= today && m.m)
    .sort((a, b) => (a[1].due ?? 0) - (b[1].due ?? 0))
    .slice(0, limit)
    .map(([ko, m]) => ({ ko, mn: m.m as string, audio: m.a }));
}

/** Жагсаалтын ахиц: цээжилсэн / сурч байгаа (ядаж нэг өдөр зөв) / нийт. */
export function masteryStats(all: MasteryMap, words: { ko: string }[]): { done: number; learning: number; total: number } {
  let done = 0;
  let learning = 0;
  for (const w of words) {
    const m = all[w.ko];
    if (!m) continue;
    if (m.st >= 1) done++;
    else if (m.d >= 1) learning++;
  }
  return { done, learning, total: words.length };
}
