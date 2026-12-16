import type { Lesson } from "./lessons";

/** Номын тойм: энэ номоор хэдэн дүрэм, хэдэн шинэ үг сурахыг хичээлийн шатнаас тоолно. */
export type GrammarRow = { lesson: string; part: string; glyph: string; title: string };
export type BookOverview = { grammar: GrammarRow[]; words: number };

export function bookOverview(lessons: Record<string, Lesson>, order: { id: string }[]): BookOverview {
  const grammar: GrammarRow[] = [];
  const words = new Set<string>();
  for (const row of order) {
    if (/^r\d/.test(row.id)) continue;
    const lesson = lessons[row.id];
    if (!lesson) continue;
    const kindOf = (key?: string) => lesson.parts?.find((p) => p.key === key)?.kind;
    for (const st of lesson.stages) {
      if (st.kind === "story" && (lesson.parts ? kindOf(st.part) === "grammar" : /дүрэм/i.test(st.title))) {
        for (const p of st.panels) grammar.push({ lesson: row.id, part: lesson.parts ? (st.part ?? "") : "", glyph: p.glyph, title: p.title });
      }
      if (st.kind === "cards" && (lesson.parts ? kindOf(st.part) === "words" : true)) {
        for (const item of st.items) words.add(item.big);
      }
    }
  }
  return { grammar, words: words.size };
}
