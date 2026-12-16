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
  type Round,
  type Stage,
  partMarker,
} from "./lessons";

export type Book1Spec = {
  n: number;
  title: string;
  mn: string;
  lead: string;
  /**
   * Багшийн номын арга (заавал биш): сэдэв рүү оруулах асуултууд — [солонгос, монгол]. Дуу: u<i>.
   * Доорх «багшийн арга»-ын талбаруудын аль нэг нь байвал хичээл багшийн зааврын дарааллаар явна:
   * асуулт → үг → дүрэм бүр (тайлбар, жишээ яриа, шууд дасгал) → өгүүлбэр → яриа → уншлага.
   */
  warmup?: string[][];
  grammar: {
    glyph: string;
    title: string;
    text: string;
    /** Багшийн арга: жишээ яриа — ["가" | "나", солонгос, монгол]. Дуу: g<дүрэм>-<i>. */
    examples?: string[][];
    /** Багшийн арга: тайлбарын дараах шууд дасгал. rounds: [харуулах, зөв хариу, буруу…] (буруу байхгүй бол options). */
    practice?: { title: string; ask: string; options?: string[]; rounds: string[][] };
  }[];
  /** [солонгос, монгол, зураг? ("" байж болно), жишээ өгүүлбэр?, жишээний монгол?] */
  words: { title: string; lead?: string; items: string[][] }[];
  /** options: тогтмол дараалалтай сонголтууд; rounds: [харуулах, зөв хариу] */
  choices?: { title: string; ask: string; options: string[]; rounds: string[][] }[];
  /** [солонгос, монгол] */
  sentences: { title: string; note?: string; items: string[][] }[];
  /** ["m" | "f", солонгос, монгол] */
  dialogue: { title: string; items: string[][]; /** [асуулт (монгол), зөв, буруу…] */ check?: string[][] };
  /** [асуулт, зөв хариу, буруу 1, буруу 2] */
  replies: string[][];
  reading: { lead: string; items: string[][]; /** [асуулт (монгол), зөв, буруу…] */ check?: string[][] };
  done: { title: string; lead: string; /** Багшийн арга: «одоо би юу чаддаг болов» */ can?: string[] };
};

/** Ойлгосноо шалгах: монгол асуулт, монгол сонголт (дуугүй). */
function checkRounds(ask: string, pool: string[][]): Round[] {
  return pool.map(([show, right, ...wrong]) => ({
    show,
    ask,
    options: shuffle([right, ...wrong]).map((o) => ({ key: o, big: o, text: true })),
    answer: right,
  }));
}

/** Дүрмийн шууд дасгал: сонголт урт (4-өөс олон үсэг) бол жижиг бичвэрээр, үгийн дундуур таслахгүй. */
function practiceRounds(p: { ask: string; options?: string[]; rounds: string[][] }): Round[] {
  return shuffle(p.rounds).map(([show, answer, ...wrong]) => {
    const options = wrong.length ? [answer, ...wrong] : (p.options ?? [answer]);
    const text = options.some((o) => o.length > (options.length === 3 ? 2 : 4));
    return { show, ask: p.ask, options: shuffle(options).map((o) => ({ key: o, big: o, text })), answer };
  });
}

export function buildBook1Lesson(spec: Book1Spec, next?: { href: string; label: string }, book = "1"): Lesson {
  const dir = `/korean${book}/l${spec.n}`;
  const wordGroups = spec.words.map((g, gi) => ({
    ...g,
    list: g.items.map(
      ([big, hint, pic, ex, exMn], i): Item => ({
        id: `w${gi + 1}-${i + 1}`,
        big,
        hint,
        pic: pic || undefined,
        trick: ex ? `${ex} · ${exMn ?? ""}` : undefined,
      })
    ),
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
  const warmup: Item[] = (spec.warmup ?? []).map(([big, hint], i) => ({ id: `u${i + 1}`, big, hint }));
  // Багшийн номын арга: дүрмийг эхэнд нь бөөнөөр биш, үгийн дараа нэг нэгээр нь (тайлбар → жишээ яриа → дасгал).
  const teacher =
    warmup.length > 0 || spec.grammar.some((g) => g.examples?.length || g.practice) || Boolean(spec.dialogue.check || spec.reading.check);
  const grammarStages = (g: Book1Spec["grammar"][number], gi: number): Stage[] => {
    const out: Stage[] = [
      { kind: "story", title: `Дүрэм ${gi + 1}`, panels: [{ glyph: g.glyph, title: g.title, text: g.text }] },
    ];
    const examples = (g.examples ?? []).map(
      ([who, big, hint], i): Item => ({ id: `g${gi + 1}-${i + 1}`, pic: who === "가" ? "🅰️" : "🅱️", big, hint })
    );
    if (examples.length) {
      out.push({
        kind: "phrases",
        title: "Жишээ яриа",
        lead: "Хоёр хүний яриа. Дүрэм хаана орсныг анзаараад, мөр бүрийг дарж сонсоод дагаж хэл.",
        items: examples,
      });
    }
    const practice = g.practice;
    if (practice) out.push({ kind: "game", title: practice.title, make: () => practiceRounds(practice) });
    // Нухах: жишээ өгүүлбэрүүдийг сонсоод утгыг нь, дараа нь монголоос солонгосыг нь олно.
    if (examples.length >= 3) {
      out.push({ kind: "game", title: "Сонсоод ойлго", make: phraseGame(dir, examples, Math.min(4, examples.length)) });
      out.push({
        kind: "game",
        title: "Солонгосоор хэл",
        make: () =>
          showRounds({ dir, ask: "Солонгосоор яаж хэлэх вэ?", pool: examples, count: Math.min(4, examples.length), choices: 3, option: phraseText, show: (x) => x.hint }),
      });
    }
    return out;
  };

  const stages: Stage[] = [
    {
      kind: "intro",
      title: spec.title,
      lead: `«${spec.mn}». ${spec.lead}`,
      preview: [...spec.title.replace(/[^가-힣]/g, "")].slice(0, 5),
    },
  ];
  const pm = partMarker(stages);
  pm.mark({ key: "w", label: "Шинэ үгс", icon: "🔤", kind: "words", sub: `${wordGroups.reduce((n, g) => n + g.list.length, 0)} үг` });
  if (teacher) {
    if (warmup.length) {
      stages.push({
        kind: "phrases",
        title: "Эхлээд бодоод үз",
        lead: "Энэ хичээлийн сэдэв. Асуултыг сонсоод монголоор ч болов хариулаад үз. Хичээлийн төгсгөлд солонгосоор хариулж чаддаг болно.",
        items: warmup,
      });
    }
  }
  wordGroups.forEach((g) => {
    stages.push({
      kind: "cards",
      title: g.title,
      lead:
        g.lead ??
        (g.list.some((w) => w.trick)
          ? "Үг бүрийг дарж сонсоод, доорх өгүүлбэрт яаж орсныг нь хар."
          : "Эхлээд өөрөө уншаад, дараа нь дарж сонс."),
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
  if (teacher) {
    spec.grammar.forEach((g, gi) => {
      pm.mark({ key: `g${gi + 1}`, label: `Дүрэм ${gi + 1}`, icon: "🧩", kind: "grammar", sub: g.glyph });
      stages.push(...grammarStages(g, gi));
    });
    pm.mark({ key: "s", label: "Өгүүлбэр, дадлага", icon: "💬", kind: "practice" });
  } else {
    pm.mark({ key: "g", label: spec.grammar.length > 1 ? `Дүрэм (${spec.grammar.length})` : "Дүрэм", icon: "🧩", kind: "grammar", sub: spec.grammar.map((g) => g.glyph).join(" · ") });
    stages.push({ kind: "story", title: "Энэ хичээлийн дүрэм", panels: spec.grammar });
  }
  (spec.choices ?? []).forEach((c) => {
    const pool = c.rounds.map(([show, answer]) => ({ show, answer, options: c.options }));
    stages.push({ kind: "game", title: c.title, make: () => choiceRounds(dir, c.ask, pool, pool.length) });
  });
  if (!teacher) pm.mark({ key: "s", label: "Өгүүлбэр, дадлага", icon: "💬", kind: "practice" });
  sentGroups.forEach((g) => {
    stages.push({ kind: "phrases", title: g.title, lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: g.list, note: g.note });
  });
  stages.push({ kind: "game", title: "Юу гэж хэлэв", make: phraseGame(dir, allSentences, Math.min(6, allSentences.length)) });
  pm.mark({ key: "d", label: "Харилцан яриа", icon: "🗣️", kind: "talk" });
  stages.push({
    kind: "phrases",
    title: spec.dialogue.title,
    lead: teacher
      ? "Сонсож ярих. Эхлээд мөр бүрийг сонсоод дагаж хэл, дараа нь хоёр дүрийг ээлжлэн өөрөө унш."
      : "Харилцан яриа. Мөр бүрийг дарж сонс.",
    items: dialogue,
  });
  const dialogueCheck = spec.dialogue.check;
  if (dialogueCheck?.length) {
    stages.push({ kind: "game", title: "Яриаг ойлгосон уу", make: () => checkRounds("Ярианаас хариултыг ол", dialogueCheck) });
  }
  stages.push({
    kind: "game",
    title: "Хариул",
    make: () => replyRounds(dir, spec.replies.map(([say, right, ...wrong], i) => ({ id: `q${i + 1}`, say, right, wrong }))),
  });
  pm.mark({ key: "r", label: "Уншлага", icon: "📖", kind: "read" });
  stages.push({ kind: "phrases", title: "Одоо өөрөө унш", lead: spec.reading.lead, items: reading });
  const readingCheck = spec.reading.check;
  if (readingCheck?.length) {
    stages.push({ kind: "game", title: "Уншсанаа ойлгосон уу", make: () => checkRounds("Уншлагаас хариултыг ол", readingCheck) });
  }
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
    lead: spec.done.can?.length ? `${spec.done.lead} Одоо чи: ${spec.done.can.join("; ")}.` : spec.done.lead,
    preview: ["잘", "했", "어", "요"],
    next,
  });
  return { id: String(spec.n), audioDir: dir, stages, parts: pm.finish() };
}

/**
 * Нэгдсэн давтлага: хэдэн хичээлийн үг, өгүүлбэр, дүрмийн дасгал, хариултыг хольж асууна.
 * Шинэ дуу хэрэггүй — хичээлүүдийн өөрийнх нь клипийг `l<N>/<id>` замаар дуудна.
 */
export function buildBook1Review(
  id: string,
  title: string,
  specs: Book1Spec[],
  next?: { href: string; label: string },
  book = "1"
): Lesson {
  const dir = `/korean${book}`;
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

export type BookIndexRow = { id: string; title: string; mn: string };

/**
 * 2-р номоос хойшхи номыг JSON жагсаалтаас бүтнээр нь угсарна: хичээлүүд + `reviewEvery` хичээл тутмын давтлага.
 * key = замын нэр (/korean/<key>/<n>), дууны хавтас (/korean<key>/l<n>).
 */
export function makeBook(key: string, specs: Book1Spec[], reviewEvery: number) {
  // Давтлага зөвхөн бүтэн бүлэг (reviewEvery хичээл) бэлэн болсон үед гарна — ном хэсэгчлэн нэмэгдэж болно.
  const reviews = specs
    .filter((spec) => spec.n % reviewEvery === 0)
    .map((spec) => ({ id: `r${spec.n / reviewEvery}`, after: spec.n, title: `Давтлага ${spec.n / reviewEvery}` }));
  const link = (n: number) => ({ href: `/korean/${key}/${n}`, label: `${n}-р хичээл` });
  const home = { href: "/korean", label: "Хичээлийн жагсаалт" };
  const lessons: Record<string, Lesson> = {};
  const index: BookIndexRow[] = [];
  specs.forEach((spec, i) => {
    const review = reviews.find((r) => r.after === spec.n);
    const following = specs[i + 1] ? link(specs[i + 1].n) : home;
    lessons[String(spec.n)] = buildBook1Lesson(
      spec,
      review ? { href: `/korean/${key}/${review.id}`, label: review.title } : following,
      key
    );
    index.push({ id: String(spec.n), title: spec.title, mn: spec.mn });
    if (review) {
      const group = specs.filter((x) => x.n > spec.n - reviewEvery && x.n <= spec.n);
      lessons[review.id] = buildBook1Review(review.id, review.title, group, following, key);
      index.push({ id: review.id, title: review.title, mn: `${group[0].n}–${spec.n}-р хичээлийн давтлага` });
    }
  });
  return { key, lessons, index, ids: Object.keys(lessons) };
}
