"use client";

/**
 * TOPIK 1–6 түвшний үгийн сан (public/korean-dict/levels, scripts/korean/build_level_words.mts-ээр үүсгэнэ).
 * Том файлыг client-д import хийхгүй — хэрэгтэй түвшнээ л fetch хийнэ.
 */
const V = "1";
export type LevelWord = { key: string; ko: string; mn: string; audio?: string };
export type LevelSentence = { ko: string; mn: string; audio?: string };
export type LevelData = { words: LevelWord[]; sentences: LevelSentence[] };
export type SoundPair = [LevelWord, LevelWord];

const cache = new Map<number, Promise<LevelData>>();
type Row = [string, string, string?];

export function loadLevel(level: number): Promise<LevelData> {
  let hit = cache.get(level);
  if (!hit) {
    hit = fetch(`/korean-dict/levels/t${level}.json?v=${V}`)
      .then((r) => r.json() as Promise<{ w: Row[]; s: Row[] }>)
      .then((d) => ({
        words: d.w.map(([ko, mn, audio]) => ({ key: ko, ko, mn, audio })),
        sentences: d.s.map(([ko, mn, audio]) => ({ ko, mn, audio })),
      }));
    hit.catch(() => cache.delete(level));
    cache.set(level, hit);
  }
  return hit;
}

let countsP: Promise<Record<string, number>> | null = null;
export function loadLevelCounts(): Promise<Record<string, number>> {
  countsP ??= fetch(`/korean-dict/levels/counts.json?v=${V}`).then((r) => r.json() as Promise<Record<string, number>>);
  return countsP;
}

let pairsP: Promise<SoundPair[]> | null = null;
export function loadSoundPairs(): Promise<SoundPair[]> {
  pairsP ??= fetch(`/korean-dict/levels/pairs.json?v=${V}`)
    .then((r) => r.json() as Promise<[Row, Row][]>)
    .then((rows) => rows.map(([a, b]) => [{ key: a[0], ko: a[0], mn: a[1], audio: a[2] }, { key: b[0], ko: b[0], mn: b[1], audio: b[2] }] as SoundPair));
  return pairsP;
}
