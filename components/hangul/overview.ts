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
  "1:2": ["이 / 가", "이 / 가 아니에요"],
  "1:3": ["-습니다 / -ㅂ니다", "-습니까?", "을 / 를", "도"],
  "1:4": ["와 / 과", "하고", "의", "있다 / 없다"],
  "1:5": ["-아요 / -어요", "안 · -지 않아요"],
  "1:7": ["에", "에서"],
  "1:8": ["-았 / 었-", "에"],
  "1:9": ["못 · -지 못하다", "부터"],
  "1:12": ["-지만", "보다"],
  "1:13": ["-을 수 있다 / 없다", "-고 있다"],
  "1:15": ["-은 후에 / -ㄴ 후에", "-으세요 / -세요", "ㅡ 탈락"],
  "1:17": ["-아야 / -어야 되다", "-고요"],
  "1:18": ["으로 / 로", "-으니까 / -니까"],
  "1:20": ["께서", "-으시- / -시-"],
  "2:1": ["-겠-", "-네요"],
  "2:3": ["-은 / -ㄴ", "-는"],
  "2:5": ["-을게요 / -ㄹ게요", "-기"],
  "2:10": ["-을 것 / -ㄹ 것", "-을 수밖에 없다"],
  "2:12": ["-은 / -ㄴ", "-아 / -어 주다"],
  "2:20": ["-을 / -ㄹ", "-을 / -ㄹ 것 같다"],
  "3a:8": ["-어야겠-", "-을 텐데", "-요"],
  "3a:9": ["-았/었었-", "-아/어 보이다", "-거든"],
  "3b:13": ["-는 만큼", "-고 나다", "-은 다음에"],
  "4a:3": ["에 비하여 / 에 비해", "-듯이"],
  "4a:4": ["-고 해서", "-는 김에"],
  "4a:8": ["-는 대로", "-을수록"],
  "4a:9": ["-는 바람에", "-을 뻔하다"],
  "4b:11": ["에 따라", "-는 줄 알다 / 모르다"],
  "4b:12": ["-나요? / -은가요?", "-든지", "-으므로"],
  "4b:13": ["-어 버리다", "-는다면"],
  "4b:15": ["-는 모양이다", "-는 듯(하다)"],
  "4b:16": ["-어 대다", "으로 인하여"],
  "4b:17": ["-나 싶다", "-으려야", "-는 통에"],
  "4b:18": ["-고 보니", "-기에"],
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
