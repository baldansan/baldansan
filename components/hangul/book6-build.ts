/**
 * «세종학당 한국어 6A · 6B» (ахисан шат)-ын угсрагч: багшийн номын (교원용 지침서) заах дараалал + аппын тоглоом.
 * Нэг бүлэг = нэг JSON (components/hangul/book6/a01.json … b10.json). Дуу: scripts/korean/tts_book6.py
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

export type Book6Spec = {
  n: number;
  title: string;
  mn: string;
  lead: string;
  grammar: { glyph: string; title: string; text: string }[];
  /** [солонгос, монгол] */
  words: { title: string; lead?: string; items: string[][] }[];
  choices?: { title: string; ask: string; options: string[]; rounds: string[][] }[];
  sentences: { title: string; note?: string; items: string[][] }[];
  /** ["m" | "f", солонгос, монгол] */
  dialogue: { title: string; items: string[][] };
  /** [асуулт, зөв хариу, буруу 1, буруу 2] */
  replies: string[][];
  reading: { lead: string; items: string[][] };
  done: { title: string; lead: string };
  /** Хичээлийн өмнөх бодох асуулт (생각하기). */
  think?: { panels: { glyph: string; title: string; text: string }[] };
  /** 이해 1 / 이해 2-ын үгийн бүлгийн өмнө хэлэх зөвлөгөө. */
  flow?: { listen: string; read: string };
  /** 표현: өөрөө ярих/бичих даалгавар — хэрэг болох хэв ба жишээ хариулт [солонгос, монгол]. */
  task?: { title: string; lead: string; frames: string[][]; model: string[][] };
  /** Багшийн номын 학습 목표 (монголоор). */
  goals?: string[];
  /** 듣기·읽기-ийн дараа багшийн асуудаг ярилцах асуултууд [солонгос, монгол]. */
  talk?: string[][];
};

/**
 * Багшийн заах дараалал + аппын тоглоом (6-р ном):
 * бодох асуулт → үг (어휘) → үгээр өгүүлбэр → 이해 1, 2-ын үг → дүрэм → дүрмийн дасгал → дүрэмтэй өгүүлбэр
 * → харилцан яриа → хариулах → унших → өөрөө ярих/бичих даалгавар (хэв + жишээ хариулт).
 * Дууны id: book1-тэй адил + tf<i> (хэв), tm<i> (жишээ хариулт).
 */
export function buildBook6Lesson(
  spec: Book6Spec,
  next: { href: string; label: string } | undefined,
  opts: { dir?: string; id?: string }
): Lesson {
  const dir = opts.dir ?? `/korean1/l${spec.n}`;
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
  const frames: Item[] = (spec.task?.frames ?? []).map(([big, hint], i) => ({ id: `tf${i + 1}`, big, hint }));
  const model: Item[] = (spec.task?.model ?? []).map(([big, hint], i) => ({ id: `tm${i + 1}`, big, hint }));
  const allSentences = sentGroups.flatMap((g) => g.list);

  const stages: Stage[] = [
    {
      kind: "intro",
      title: spec.title,
      lead: `«${spec.mn}». ${spec.lead}`,
      preview: [...spec.title.replace(/[^가-힣]/g, "")].slice(0, 5),
    },
  ];
  if (spec.goals?.length) {
    stages.push({
      kind: "story",
      title: "Энэ хичээлийн зорилго",
      lead: "Хичээлийн төгсгөлд эдгээрийг хийж чаддаг болсон эсэхээ өөрөө шалгаарай.",
      panels: spec.goals.map((text, i) => ({ glyph: `목표 ${i + 1}`, title: text, text: "" })),
    });
  }
  if (spec.think?.panels.length) {
    stages.push({
      kind: "story",
      title: "Эхлээд бод",
      lead: "Хичээлээ эхлэхээс өмнө өөрөөсөө асуу. Хариултаа чангаар хэлээд үз.",
      panels: spec.think.panels,
    });
  }
  const talk: Item[] = (spec.talk ?? []).map(([big, hint], i) => ({ id: `k${i + 1}`, big, hint }));
  const wordLead = (gi: number, fallback?: string) =>
    gi === 1 && spec.flow?.listen
      ? spec.flow.listen
      : gi === 2 && spec.flow?.read
        ? spec.flow.read
        : (fallback ?? "Эхлээд өөрөө уншаад, дараа нь дарж сонс.");
  const pushWords = (gi: number) => {
    const g = wordGroups[gi];
    if (!g) return;
    stages.push({ kind: "cards", title: g.title, lead: wordLead(gi, g.lead), items: g.list });
    stages.push({
      kind: "game",
      title: `${g.title}: үгээ тань`,
      make: () => [
        ...hearRounds({ dir, ask: "Сонсоод утгыг нь ол", pool: g.list, count: Math.min(4, g.list.length), option: meaning }),
        ...showRounds({ dir, ask: "Уншаад утгаа ол", pool: g.list, count: Math.min(6, g.list.length), option: meaning, show: (w) => w.big }),
      ],
    });
  };
  const pushSentences = (gi: number) => {
    const g = sentGroups[gi];
    if (!g) return;
    stages.push({ kind: "phrases", title: g.title, lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: g.list, note: g.note });
  };
  const pm = partMarker(stages);
  pm.mark({ key: "w", label: "Шинэ үгс", icon: "🔤", kind: "words", sub: `${wordGroups.reduce((n, g) => n + g.list.length, 0)} үг` });
  pushWords(0);
  pushSentences(0);
  pushWords(1);
  pushWords(2);
  if (talk.length) {
    stages.push({
      kind: "phrases",
      title: "Ярилцъя",
      lead: "Багш ангид ингэж асуудаг. Асуулт бүрийг сонсоод, хариултаа солонгосоор чангаар хэлээд үз.",
      items: talk,
    });
  }
  pm.mark({ key: "g", label: spec.grammar.length > 1 ? `Дүрэм (${spec.grammar.length})` : "Дүрэм", icon: "🧩", kind: "grammar", sub: spec.grammar.map((g) => g.glyph).join(" · ") });
  stages.push({ kind: "story", title: "Энэ хичээлийн дүрэм", panels: spec.grammar });
  (spec.choices ?? []).forEach((c) => {
    const pool = c.rounds.map(([show, answer]) => ({ show, answer, options: c.options }));
    stages.push({ kind: "game", title: c.title, make: () => choiceRounds(dir, c.ask, pool, pool.length) });
  });
  sentGroups.slice(1).forEach((_, i) => pushSentences(i + 1));
  stages.push({ kind: "game", title: "Юу гэж хэлэв", make: phraseGame(dir, allSentences, Math.min(6, allSentences.length)) });
  pm.mark({ key: "d", label: "Харилцан яриа", icon: "🗣️", kind: "talk" });
  stages.push({ kind: "phrases", title: spec.dialogue.title, lead: "Харилцан яриа. Мөр бүрийг дарж сонс.", items: dialogue });
  stages.push({
    kind: "game",
    title: "Хариул",
    make: () => replyRounds(dir, spec.replies.map(([say, right, ...wrong], i) => ({ id: `q${i + 1}`, say, right, wrong }))),
  });
  pm.mark({ key: "r", label: "Уншлага", icon: "📖", kind: "read" });
  stages.push({ kind: "phrases", title: "Одоо өөрөө унш", lead: spec.reading.lead, items: reading });
  stages.push({
    kind: "game",
    title: "Орчуул",
    make: () => [
      ...showRounds({ dir, ask: "Утгыг нь ол", pool: reading, count: Math.min(4, reading.length), choices: 3, option: phraseMeaning, show: (x) => x.big }),
      ...showRounds({ dir, ask: "Солонгосоор яаж хэлэх вэ?", pool: [...allSentences, ...reading], count: 5, choices: 3, option: phraseText, show: (x) => x.hint }),
    ],
  });
  pm.mark({ key: "t", label: "Өөрөө хий", icon: "✍️", kind: "task" });
  if (spec.task && frames.length) {
    stages.push({
      kind: "phrases",
      title: `Өөрөө хий: ${spec.task.title}`,
      lead: `${spec.task.lead} Доорх хэвүүдийг ашиглаарай.`,
      items: frames,
    });
    if (model.length) {
      stages.push({
        kind: "phrases",
        title: "Жишээ хариулт",
        lead: "Эхлээд өөрөө чангаар хэлээд (эсвэл дэвтэртээ бичээд) дараа нь энэ жишээтэй тулгаарай.",
        items: model,
      });
      stages.push({
        kind: "game",
        title: "Жишээгээ ойлгосон уу",
        make: () =>
          showRounds({ dir, ask: "Утгыг нь ол", pool: model, count: Math.min(4, model.length), choices: 3, option: phraseMeaning, show: (x) => x.big }),
      });
    }
  }
  stages.push({ kind: "done", title: spec.done.title, lead: spec.done.lead, preview: ["잘", "했", "어", "요"], next });
  return { id: opts.id ?? String(spec.n), audioDir: dir, stages, parts: pm.finish() };
}

