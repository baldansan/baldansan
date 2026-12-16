/**
 * «세종학당 한국어 5A / 5B» (ахисан шат) хичээлийг JSON тодорхойлолтоос угсарна
 * (components/hangul/book5/a01.json … a10.json, b01.json … b10.json).
 *
 * Алхмын дараалал нь багшийн заах аргын номын (교원용 지침서) нэг хичээлийн урсгалыг дагана:
 *   생각하기 (сэдэвт орох асуулт) → 어휘 (үг + жишээ өгүүлбэр) → үгийн дасгал →
 *   이해 (уншаад ойлгох) → 문형 (утга · хэлбэр · анхаарах зүйл) → 문형 дасгал →
 *   표현 (харилцан яриа, хариулах) → 정리.
 * Дууг scripts/korean/tts_book.py мөн энэ JSON-оос үүсгэнэ (id-ийн дүрэм хоёр талд адил байх ёстой).
 */
import {
  choiceRounds,
  hearRounds,
  meaning,
  phraseGame,
  phraseMeaning,
  phraseText,
  replyRounds,
  showRounds,
  type Item,
  type Lesson,
  type Stage,
  partMarker,
} from "./lessons";

type ChoiceSet = { title: string; ask: string; options: string[]; rounds: string[][] };

export type Book5Spec = {
  n: number;
  title: string;
  mn: string;
  lead: string;
  /** 생각하기: [солонгос асуулт, монгол] */
  think: string[][];
  /** [солонгос, монгол, жишээ өгүүлбэр, жишээний монгол] */
  words: { title: string; lead?: string; items: string[][] }[];
  /** Үгийн дасгал. rounds: [харуулах (＿＿ хоосон зайтай өгүүлбэр), зөв хариу] */
  choices: ChoiceSet[];
  /** 이해: сэдвийн унших эх. items: [солонгос, монгол] */
  reading: { title: string; lead: string; items: string[][] };
  /** Уншсанаа шалгах: [асуулт, зөв хариу, буруу 1, буруу 2] */
  check: string[][];
  /** 문형: утга, хэлбэр, анхаарах зүйл */
  grammar: { glyph: string; title: string; text: string }[];
  /** 문형-ийн жишээ өгүүлбэр: [солонгос, монгол] */
  sentences: { title: string; note?: string; items: string[][] }[];
  /** 문형-ийн дасгал */
  gchoices: ChoiceSet[];
  /** ["m" | "f", солонгос, монгол] */
  dialogue: { title: string; items: string[][] };
  /** [асуулт, зөв хариу, буруу 1, буруу 2] */
  replies: string[][];
  done: { title: string; lead: string };
};

export function buildBook5Lesson(
  spec: Book5Spec,
  dir: string,
  id: string,
  next?: { href: string; label: string }
): Lesson {
  const think: Item[] = spec.think.map(([big, hint], i) => ({ id: `t${i + 1}`, big, hint }));
  const wordGroups = spec.words.map((g, gi) => ({
    ...g,
    list: g.items.map(([big, hint], i): Item => ({ id: `w${gi + 1}-${i + 1}`, big, hint })),
    examples: g.items.map(([, , big, hint], i): Item => ({ id: `e${gi + 1}-${i + 1}`, big, hint })),
  }));
  const reading: Item[] = spec.reading.items.map(([big, hint], i) => ({ id: `r${i + 1}`, big, hint }));
  const sentGroups = spec.sentences.map((g, gi) => ({
    ...g,
    list: g.items.map(([big, hint], i): Item => ({ id: `s${gi + 1}-${i + 1}`, big, hint })),
  }));
  const allSentences = sentGroups.flatMap((g) => g.list);
  const allExamples = wordGroups.flatMap((g) => g.examples);
  const dialogue: Item[] = spec.dialogue.items.map(([who, big, hint], i) => ({
    id: `d${i + 1}`,
    pic: who === "m" ? "🧑" : "👩",
    big,
    hint,
  }));
  const choiceStages = (sets: ChoiceSet[]): Stage[] =>
    sets.map((c) => {
      const pool = c.rounds.map(([show, answer]) => ({ show, answer, options: c.options }));
      return { kind: "game", title: c.title, make: () => choiceRounds(dir, c.ask, pool, pool.length) };
    });

  const stages: Stage[] = [
    {
      kind: "intro",
      title: spec.title,
      lead: `«${spec.mn}». ${spec.lead}`,
      preview: [...spec.title.replace(/[^가-힣]/g, "")].slice(0, 5),
    },
    {
      kind: "phrases",
      title: "Эхлээд бодоод үз",
      lead: "Хичээлийн сэдэвт орох асуулт. Сонсоод, хариугаа солонгосоор амандаа хэлээд үз. Зөв буруу гэж байхгүй.",
      items: think,
    },
  ];
  const pm = partMarker(stages);
  pm.mark({ key: "w", label: "Шинэ үгс", icon: "🔤", kind: "words", sub: `${wordGroups.reduce((n, g) => n + g.list.length, 0)} үг` });
  wordGroups.forEach((g) => {
    stages.push({
      kind: "cards",
      title: g.title,
      lead: g.lead ?? "Эхлээд өөрөө уншаад, дараа нь дарж сонс.",
      items: g.list,
    });
    stages.push({
      kind: "phrases",
      title: `${g.title}: өгүүлбэр дотор`,
      lead: "Үг бүрийг жинхэнэ өгүүлбэр дотор нь сонс. Ахисан шатны үгийг ганцаар нь биш, хамт явдаг үгтэй нь тогтооно.",
      items: g.examples,
    });
    stages.push({
      kind: "game",
      title: `${g.title}: үгээ тань`,
      make: () => [
        ...hearRounds({ dir, ask: "Сонсоод утгыг нь ол", pool: g.list, count: Math.min(4, g.list.length), option: meaning }),
        ...showRounds({ dir, ask: "Уншаад утгаа ол", pool: g.list, count: Math.min(6, g.list.length), option: meaning, show: (w) => w.big }),
      ],
    });
  });
  stages.push(...choiceStages(spec.choices));
  pm.mark({ key: "r", label: "Уншлага", icon: "📖", kind: "read" });
  stages.push({ kind: "phrases", title: spec.reading.title, lead: spec.reading.lead, items: reading });
  stages.push({
    kind: "game",
    title: "Ойлгосноо шалга",
    make: () => [
      ...replyRounds(dir, spec.check.map(([say, right, ...wrong], i) => ({ id: `c${i + 1}`, say, right, wrong }))),
      ...showRounds({ dir, ask: "Утгыг нь ол", pool: reading, count: Math.min(3, reading.length), choices: 3, option: phraseMeaning, show: (x) => x.big }),
    ],
  });
  pm.mark({ key: "g", label: spec.grammar.length > 1 ? `Дүрэм (${spec.grammar.length})` : "Дүрэм", icon: "🧩", kind: "grammar", sub: spec.grammar.map((g) => g.glyph).join(" · ") });
  stages.push({ kind: "story", title: "Энэ хичээлийн хэлбэр", panels: spec.grammar });
  sentGroups.forEach((g) => {
    stages.push({ kind: "phrases", title: g.title, lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: g.list, note: g.note });
  });
  stages.push(...choiceStages(spec.gchoices));
  stages.push({ kind: "game", title: "Юу гэж хэлэв", make: phraseGame(dir, allSentences, Math.min(5, allSentences.length)) });
  pm.mark({ key: "d", label: "Харилцан яриа", icon: "🗣️", kind: "talk" });
  stages.push({ kind: "phrases", title: spec.dialogue.title, lead: "Харилцан яриа. Мөр бүрийг дарж сонс.", items: dialogue });
  stages.push({
    kind: "game",
    title: "Хариул",
    make: () => replyRounds(dir, spec.replies.map(([say, right, ...wrong], i) => ({ id: `q${i + 1}`, say, right, wrong }))),
  });
  stages.push({
    kind: "game",
    title: "Солонгосоор яаж хэлэх вэ",
    make: () =>
      showRounds({ dir, ask: "Солонгосоор яаж хэлэх вэ?", pool: [...allSentences, ...allExamples], count: 6, choices: 3, option: phraseText, show: (x) => x.hint }),
  });
  stages.push({ kind: "done", title: spec.done.title, lead: spec.done.lead, preview: ["잘", "했", "어", "요"], next });
  return { id, audioDir: dir, stages, parts: pm.finish() };
}
