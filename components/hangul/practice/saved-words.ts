/**
 * Солонгос «Цээжлэх үгс» — сурагч ӨӨРӨӨ «＋» дарж нэмсэн үгс (хэзээ ч автоматаар нэмэгдэхгүй),
 * мөн дүрмийн давталтын явц. Төхөөрөмж дээр localStorage-д, нэвтэрсэн хүнд `user_local_state`-ээр
 * (lib/resume/local-state-sync, `bs:progress:` угтвар) бүртгэлтэй нь холбогдоно.
 *
 * Давталтын хайрцаг (Лейтнер): 0 шинэ/мартсан → 1 → 3 → 7 → 21 хоног.
 */
import { mirrorLocalState, pullLocalState } from "@/lib/resume/local-state-sync";

export type SavedWord = { ko: string; mn: string; audio?: string; box: number; due: number; at: number; removed?: boolean };
export type GrammarBox = { box: number; due: number; at: number };

const WORDS_KEY = "bs:progress:korean-course:words";
const GRAMMAR_KEY = "bs:progress:korean-course:grammar";
export const SAVED_WORDS_EVENT = "bs:ko-words-changed";

const DAYS = [0, 1, 3, 7, 21];
const DAY = 24 * 60 * 60 * 1000;

type Entry = { at: number };
function parse<T extends Entry>(raw: string | null): Record<string, T> {
  if (!raw) return {};
  try {
    const items = (JSON.parse(raw) as { items?: unknown }).items;
    return items && typeof items === "object" ? (items as Record<string, T>) : {};
  } catch {
    return {};
  }
}
/** Хоёр төхөөрөмжийн жагсаалтыг нэгтгэнэ: зүйл бүрд сүүлд өөрчилснийг авна. */
function merge<T extends Entry>(a: Record<string, T>, b: Record<string, T>): Record<string, T> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (!out[k] || (v.at ?? 0) > (out[k].at ?? 0)) out[k] = v;
  return out;
}
function read<T extends Entry>(key: string): Record<string, T> {
  try {
    return parse<T>(window.localStorage.getItem(key));
  } catch {
    return {};
  }
}
function write<T extends Entry>(key: string, items: Record<string, T>, event = true): void {
  try {
    const raw = JSON.stringify({ updatedAt: new Date().toISOString(), items });
    window.localStorage.setItem(key, raw);
    mirrorLocalState(key, raw);
    if (event) window.dispatchEvent(new Event(SAVED_WORDS_EVENT));
  } catch {
    /* хадгалж чадахгүй бол (хувийн горим) энэ удаад л */
  }
}
/** Бүртгэл дээрхийг татаж энэ төхөөрөмжийнхтэй нэгтгэнэ. */
async function sync<T extends Entry>(key: string): Promise<Record<string, T>> {
  const before = read<T>(key);
  try {
    await pullLocalState();
  } catch {
    return before;
  }
  const pulled = read<T>(key);
  const merged = merge(pulled, before);
  if (JSON.stringify(merged) !== JSON.stringify(pulled)) write(key, merged);
  return merged;
}

/* ── Үгс ── */
const alive = (all: Record<string, SavedWord>) => Object.values(all).filter((w) => !w.removed);

export function readSavedWords(): SavedWord[] {
  return alive(read<SavedWord>(WORDS_KEY));
}
export async function syncSavedWords(): Promise<SavedWord[]> {
  return alive(await sync<SavedWord>(WORDS_KEY));
}
export function isWordSaved(ko: string): boolean {
  const w = read<SavedWord>(WORDS_KEY)[ko];
  return Boolean(w && !w.removed);
}
export function addSavedWord(word: { ko: string; mn: string; audio?: string }): void {
  const all = read<SavedWord>(WORDS_KEY);
  const old = all[word.ko];
  if (old && !old.removed) return;
  all[word.ko] = { ko: word.ko, mn: word.mn, audio: word.audio, box: 0, due: Date.now(), at: Date.now() };
  write(WORDS_KEY, all);
}
export function removeSavedWord(ko: string): void {
  const all = read<SavedWord>(WORDS_KEY);
  if (!all[ko]) return;
  all[ko] = { ...all[ko], removed: true, at: Date.now() };
  write(WORDS_KEY, all);
}
/** Зөвхөн аль хэдийн нэмсэн үгийн хайрцгийг шилжүүлнэ (нэмээгүй үгийг хэзээ ч нэмэхгүй). */
export function gradeSavedWord(ko: string, knew: boolean): void {
  const all = read<SavedWord>(WORDS_KEY);
  const w = all[ko];
  if (!w || w.removed) return;
  const box = knew ? Math.min(w.box + 1, DAYS.length - 1) : 0;
  all[ko] = { ...w, box, due: Date.now() + DAYS[box] * DAY, at: Date.now() };
  write(WORDS_KEY, all);
}
export function dueSavedWords(words: SavedWord[], limit = 20): SavedWord[] {
  const now = Date.now();
  return words
    .filter((w) => w.due <= now)
    .sort((a, b) => a.due - b.due)
    .slice(0, limit);
}

/* ── Дүрэм ── */
export function readGrammarBoxes(): Record<string, GrammarBox> {
  return read<GrammarBox>(GRAMMAR_KEY);
}
export async function syncGrammarBoxes(): Promise<Record<string, GrammarBox>> {
  return sync<GrammarBox>(GRAMMAR_KEY);
}
export function gradeGrammar(key: string, right: boolean): void {
  const all = read<GrammarBox>(GRAMMAR_KEY);
  const box = right ? Math.min((all[key]?.box ?? 0) + 1, DAYS.length - 1) : 0;
  all[key] = { box, due: Date.now() + DAYS[box] * DAY, at: Date.now() };
  write(GRAMMAR_KEY, all, false);
}
