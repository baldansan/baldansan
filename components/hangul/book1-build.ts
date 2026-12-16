/**
 * «세종학당 한국어 1» 2–20-р хичээлийг JSON тодорхойлолтоос (components/hangul/book1/lNN.json) угсарна.
 * Нэг JSON = нэг хичээл: үг, дүрмийн тайлбар, сонгох дасгал, өгүүлбэр, харилцан яриа, уншлага.
 * Дууг scripts/korean/tts_book1.py мөн тэр JSON-оос уншиж үүсгэнэ (id-ийн дүрэм хоёр талд адил байх ёстой).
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
  shuffle,
  type Item,
  type Lesson,
  type Stage,
} from "./lessons";

export type Book1Spec = {
  n: number;
  title: string;
  mn: string;
  lead: string;
  grammar: { glyph: string; title: string; text: string }[];
  /** [солонгос, монгол, зураг?] */
  words: { title: string; lead?: string; items: string[][] }[];
  /** options: тогтмол дараалалтай сонголтууд; rounds: [харуулах, зөв хариу] */
  choices?: { title: string; ask: string; options: string[]; rounds: string[][] }[];
  /** [солонгос, монгол] */
  sentences: { title: string; note?: string; items: string[][] }[];
  /** ["m" | "f", солонгос, монгол] */
  dialogue: { title: string; items: string[][] };
  /** [асуулт, зөв хариу, буруу 1, буруу 2] */
  replies: string[][];
  reading: { lead: string; items: string[][] };
  done: { title: string; lead: string };
};

export function buildBook1Lesson(spec: Book1Spec, next?: { href: string; label: string }): Lesson {
  const dir = `/korean1/l${spec.n}`;
  const wordGroups = spec.words.map((g, gi) => ({
    ...g,
    list: g.items.map(([big, hint, pic], i): Item => ({ id: `w${gi + 1}-${i + 1}`, big, hint, pic })),
  }));
  const sentGroups = spec.sentences.map((g, gi) => ({
    ...g,
    list: g.items.map(([big, hint], i): Item => ({ id: `s${gi + 1}-${i + 1}`, big, hint })),
  }));
  const dialogue: Item[] = spec.dialogue.items.map(([who, big, hint], i) => ({
    id: `d${i + 1}`,
    pic: who === "m" ? "🧑" : "👩",
    big,
    hint,
  }));
  const reading: Item[] = spec.reading.items.map(([big, hint], i) => ({ id: `r${i + 1}`, big, hint }));
  const allSentences = sentGroups.flatMap((g) => g.list);

  const stages: Stage[] = [
    {
      kind: "intro",
      title: spec.title,
      lead: `«${spec.mn}». ${spec.lead}`,
      preview: [...spec.title.replace(/[^가-힣]/g, "")].slice(0, 5),
    },
    { kind: "story", title: "Энэ хичээлийн дүрэм", panels: spec.grammar },
  ];
  wordGroups.forEach((g) => {
    stages.push({
      kind: "cards",
      title: g.title,
      lead: g.lead ?? "Эхлээд өөрөө уншаад, дараа нь дарж сонс.",
      items: g.list,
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
  (spec.choices ?? []).forEach((c) => {
    const pool = c.rounds.map(([show, answer]) => ({ show, answer, options: c.options }));
    stages.push({ kind: "game", title: c.title, make: () => choiceRounds(dir, c.ask, pool, pool.length) });
  });
  sentGroups.forEach((g) => {
    stages.push({ kind: "phrases", title: g.title, lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: g.list, note: g.note });
  });
  stages.push({ kind: "game", title: "Юу гэж хэлэв", make: phraseGame(dir, allSentences, Math.min(6, allSentences.length)) });
  stages.push({ kind: "phrases", title: spec.dialogue.title, lead: "Харилцан яриа. Мөр бүрийг дарж сонс.", items: dialogue });
  stages.push({
    kind: "game",
    title: "Хариул",
    make: () => replyRounds(dir, spec.replies.map(([say, right, ...wrong], i) => ({ id: `q${i + 1}`, say, right, wrong }))),
  });
  stages.push({ kind: "phrases", title: "Одоо өөрөө унш", lead: spec.reading.lead, items: reading });
  stages.push({
    kind: "game",
    title: "Орчуул",
    make: () => [
      ...showRounds({ dir, ask: "Утгыг нь ол", pool: reading, count: Math.min(4, reading.length), choices: 3, option: phraseMeaning, show: (x) => x.big }),
      ...showRounds({ dir, ask: "Солонгосоор яаж хэлэх вэ?", pool: [...allSentences, ...reading], count: 5, choices: 3, option: phraseText, show: (x) => x.hint }),
    ],
  });
  stages.push({
    kind: "done",
    title: spec.done.title,
    lead: spec.done.lead,
    preview: ["잘", "했", "어", "요"],
    next,
  });
  return { id: String(spec.n), audioDir: dir, stages };
}

/**
 * Нэгдсэн давтлага: хэдэн хичээлийн үг, өгүүлбэр, дүрмийн дасгал, хариултыг хольж асууна.
 * Шинэ дуу хэрэггүй — хичээлүүдийн өөрийнх нь клипийг `l<N>/<id>` замаар дуудна.
 */
export function buildBook1Review(
  id: string,
  title: string,
  specs: Book1Spec[],
  next?: { href: string; label: string }
): Lesson {
  const dir = "/korean1";
  const words: Item[] = specs.flatMap((spec) =>
    spec.words.flatMap((g, gi) =>
      g.items.map(([big, hint, pic], i): Item => ({ id: `l${spec.n}/w${gi + 1}-${i + 1}`, big, hint, pic }))
    )
  );
  const sentences: Item[] = specs.flatMap((spec) =>
    spec.sentences.flatMap((g, gi) =>
      g.items.map(([big, hint], i): Item => ({ id: `l${spec.n}/s${gi + 1}-${i + 1}`, big, hint }))
    )
  );
  const replies = specs.flatMap((spec) =>
    spec.replies.map(([say, right, ...wrong], i) => ({ id: `l${spec.n}/q${i + 1}`, say, right, wrong }))
  );
  const range = `${specs[0].n}–${specs[specs.length - 1].n}`;
  const stages: Stage[] = [
    {
      kind: "intro",
      title,
      lead: `${range}-р хичээлд үзсэн үг, дүрэм, өгүүлбэрийг хольж асууна. Шинэ зүйл байхгүй, зөвхөн давтлага.`,
      preview: ["복", "습"],
    },
    {
      kind: "game",
      title: "Үгээ сана",
      make: () => [
        ...hearRounds({ dir, ask: "Сонсоод утгыг нь ол", pool: words, count: 6, option: meaning }),
        ...showRounds({ dir, ask: "Уншаад утгаа ол", pool: words, count: 8, option: meaning, show: (w) => w.big }),
      ],
    },
  ];
  specs.forEach((spec) => {
    const c = spec.choices?.[0];
    if (!c) return;
    const pool = c.rounds.map(([show, answer]) => ({ show, answer, options: c.options }));
    stages.push({
      kind: "game",
      title: `${spec.n}-р хичээлийн дүрэм: ${c.title}`,
      make: () => choiceRounds(dir, c.ask, pool, Math.min(4, pool.length)),
    });
  });
  stages.push({ kind: "game", title: "Юу гэж хэлэв", make: phraseGame(dir, sentences, 8) });
  stages.push({ kind: "game", title: "Хариул", make: () => replyRounds(dir, shuffle(replies).slice(0, 6)) });
  stages.push({
    kind: "game",
    title: "Солонгосоор яаж хэлэх вэ",
    make: () =>
      showRounds({ dir, ask: "Солонгосоор яаж хэлэх вэ?", pool: sentences, count: 6, choices: 3, option: phraseText, show: (x) => x.hint }),
  });
  stages.push({
    kind: "done",
    title: `${range}-р хичээлийг давтлаа`,
    lead: "Алдсан зүйл байвал тэр хичээл рүүгээ буцаж нэг үзээрэй.",
    preview: ["잘", "했", "어", "요"],
    next,
  });
  return { id, audioDir: dir, stages };
}
