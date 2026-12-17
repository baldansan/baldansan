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

const HANGUL = "가-힣ㄱ-ㅎㅏ-ㅣ";
const LEAD = new RegExp(`^[${HANGUL}\\-–~…/()·,+?!\\s]*[${HANGUL}][${HANGUL}\\-–~…/()·,+?!\\s]*`);
const bare = (x: string) => x.replace(/[\s()]/g, "");

/**
 * Хичээл бүрийн нэрийн ард хаалтанд харуулах дүрмийн хэлбэрүүд (жнь «-는지 · -는대(요)»).
 * Самбарын гарчиг солонгос хэлбэрээр эхэлсэн бол тэр хэлбэрийг авна; «Утга: …» гэж эхэлдэг номд (5, 6-р ном)
 * самбарын жишээ мөр (glyph) нь өөрөө хэлбэр. Тайлбар, харьцуулалтын самбарыг («Яаж залгах вэ» г.м.) тооцохгүй.
 */
/** Автоматаар зөв гардаггүй цөөн хичээлийн гараар тавьсан жагсаалт («номын түлхүүр:хичээл»). */
const PATTERN_FIX: Record<string, string[]> = {
  "1:15": ["-은 후에 / -ㄴ 후에", "-으세요 / -세요", "ㅡ 탈락"],
  "4a:3": ["에 비하여 / 에 비해", "-듯이"],
  "6:a1": ["-는다고 해서"],
  "6:a5": ["…을 비롯해 … 등"],
  "6:a6": ["-는다고 해도 과언이 아니다"],
  "6:b2": ["-로 나뉠 수 있다"],
  "6:b7": ["…이란 -는 것을 말하다"],
  "6:b10": ["-을지언정"],
};

export function lessonPatterns(overview: BookOverview | undefined, lesson: string, book = "", max = 4): string[] {
  const fixed = PATTERN_FIX[`${book}:${lesson}`];
  if (fixed) return fixed;
  const out: string[] = [];
  for (const g of overview?.grammar ?? []) {
    if (g.lesson !== lesson) continue;
    let p: string | null = null;
    if (/^Утга/.test(g.title)) p = g.glyph.trim();
    else if (/^(Яаж залгах|Анхаарах|.*харьцуул)/.test(g.title)) p = null;
    else p = (LEAD.exec(g.title)?.[0] ?? "").trim().replace(/[-–(,·/+\s]+$/, "") || null;
    if (!p || p.length > 24) continue;
    if (out.some((o) => bare(o).includes(bare(p!)) || bare(p!).includes(bare(o)))) continue;
    out.push(p);
    if (out.length >= max) break;
  }
  return out;
}
