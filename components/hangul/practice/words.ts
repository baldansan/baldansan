import { readProgress } from "../progress";
import { REVIEW_BOOKS } from "../review/extract";

/**
 * Давтах, тоглоомын үгийн сан: сурагчийн ҮЗСЭН хичээлүүдийн үгс (үг, утга, дуу).
 * Хичээл үзээгүй хүнд 1-р номын эхний 3 хичээлийн үгсээр эхлүүлнэ.
 */
export type PracticeWord = { key: string; ko: string; mn: string; audio?: string; book: string; lesson: string };
/** Үзсэн хичээлийн гараар бичсэн дүрмийн асуулт (яриа/уншлага ойлгох, сонсох асуулт биш). */
export type GrammarQ = { key: string; ko: string; title: string; ask: string; options: string[]; answer: number; book: string; lesson: string };
const NOT_GRAMMAR = /ойлгосон уу|Ойлгосноо шалга|^Хариул|Сонсоод|сонс/i;

/** Номын түлхүүр → явцын түлхүүрийн угтвар (components/hangul/progress.ts). */
const PREFIX: Record<string, string> = { hangul: "h", "1": "b" };
const prefixOf = (book: string) => PREFIX[book] ?? `k${book}-`;

const isWord = (ko: string) => /^[가-힣]{2,7}$/.test(ko);

async function practiceOf(book: string, keep: (lesson: string) => boolean): Promise<{ words: PracticeWord[]; grammar: GrammarQ[] }> {
  const loader = REVIEW_BOOKS.find((b) => b.key === book);
  if (!loader) return { words: [], grammar: [] };
  const data = await loader.load();
  const words: PracticeWord[] = [];
  const grammar: GrammarQ[] = [];
  const seen = new Set<string>();
  for (const item of data.items) {
    if (!keep(item.lesson)) continue;
    if (item.kind === "Үг, өгүүлбэр" && item.ko && item.mn) {
      const ko = item.ko.split("  (")[0].trim();
      const mn = item.mn.split("\n")[0].trim();
      if (!isWord(ko) || !mn || mn.length > 40 || seen.has(ko)) continue;
      seen.add(ko);
      words.push({ key: `${book}:${ko}`, ko, mn, audio: item.audio, book, lesson: item.lesson });
    } else if (item.kind === "Асуулт" && item.ko && !item.audio && item.options) {
      const [title, ask = ""] = (item.mn ?? "").split(" — ");
      if (NOT_GRAMMAR.test(title) || item.options.length < 2 || item.options.length > 5 || item.ko.length > 80) continue;
      if (item.options.filter((o) => o.right).length !== 1) continue;
      grammar.push({
        key: `${book}:${item.key}`,
        ko: item.ko,
        title,
        ask,
        options: item.options.map((o) => o.text),
        answer: item.options.findIndex((o) => o.right),
        book,
        lesson: item.lesson,
      });
    }
  }
  return { words, grammar };
}

export type Practice = { words: PracticeWord[]; grammar: GrammarQ[]; starter: boolean };

/** Үзсэн хичээлүүдийн үг ба дүрмийн асуулт. Хичээл үзээгүй бол 1-р номын эхний 3 хичээлийн ҮГС (тоглоомд). */
export async function loadPractice(): Promise<Practice> {
  const progress = readProgress();
  const keys = Object.keys(progress);
  const words: PracticeWord[] = [];
  const grammar: GrammarQ[] = [];
  for (const b of REVIEW_BOOKS) {
    if (b.key === "strokes") continue;
    const prefix = prefixOf(b.key);
    // Хичээл дуусгасан, эсвэл алхамтай хичээлийн аль нэг алхмыг (жнь шинэ үгс) дуусгасан.
    const lessons = new Set<string>();
    for (const k of keys) {
      if (!k.startsWith(prefix)) continue;
      const rest = k.slice(prefix.length).split("#")[0];
      // «b» нь «br1» (давтлага)-тай холилдохгүй байх ёстой.
      if ((b.key === "1" || b.key === "hangul") && !/^\d+$/.test(rest)) continue;
      lessons.add(rest);
    }
    if (!lessons.size) continue;
    const got = await practiceOf(b.key, (lesson) => lessons.has(lesson));
    words.push(...got.words);
    grammar.push(...got.grammar);
  }
  if (words.length >= 8) return { words, grammar, starter: false };
  const starter = await practiceOf("1", (lesson) => ["1", "2", "3"].includes(lesson));
  return { words: starter.words, grammar, starter: true };
}

/** Номын түлхүүр → харуулах нэр. */
export const BOOK_LABEL: Record<string, string> = {
  hangul: "Хангыл",
  "1": "1-р ном",
  "2": "2-р ном",
  "3a": "3A ном",
  "3b": "3B ном",
  "4a": "4A ном",
  "4b": "4B ном",
  "5a": "5A ном",
  "5b": "5B ном",
  "6": "6-р ном",
};

export function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
