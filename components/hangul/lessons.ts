/**
 * Хангыл — тоглож сурах хичээлүүдийн агуулга.
 * Эх: «세종학당 한국어 입문» (үсэг, үг, дуу). Заах арга нь номоор яг биш:
 * үсэг бүрийг анх яаж үүссэн язгуураар нь тайлбарлаж, тоглоомоор бататгана.
 * Дуу: бүгд scripts/korean/tts.py-аар (Supertonic) үүсгэсэн — эзний шийдвэр 2026-12-16 (public/hangul/l<N>).
 */

import type { MouthArtKind } from "./mouth-art";

export type Item = {
  /** Дууны файлын нэр (өргөтгөлгүй). */
  id: string;
  /** Том харагдах үсэг / үг. */
  big: string;
  /** Картын дээрх жижиг тэмдэг. */
  top?: string;
  /** Монгол дөхөлт эсвэл утга. */
  hint: string;
  /** Язгуур, санах арга. */
  trick?: string;
  /** Зураг (emoji / тоо). */
  pic?: string;
  /** Дарахад юу гэж хэлэхийг харуулна (жнь ㄴ → 나). */
  say?: string;
  /** Үсэг ямар эрхтний хэлбэрээс гарсныг харуулах бүдүүвч. */
  art?: MouthArtKind;
  /** Номын бичлэгт дуу нь байхгүй: төхөөрөмжийн солонгос уншигчаар (speechSynthesis) уншуулна; сонсох тоглоомд орохгүй. */
  mute?: boolean;
};

export type Option = { key: string; big: string; small?: string; text?: boolean };
export type Round = {
  audio?: string;
  show?: string;
  /** show-тэй асуултад ч дууг нь эхэлж сонсгоно (үе угсрах тоглоом). */
  hear?: boolean;
  /** Зөв хариулсны дараа show-ийн оронд харуулах бичвэр (угсарсан үе). */
  reveal?: string;
  /** Бичлэггүй зүйл: зөв хариулахад уншигчаар уншуулах солонгос бичвэр. */
  speak?: string;
  ask: string;
  options: Option[];
  answer: string;
  /** Буруу хариулсан тул дахин асууж буй асуулт (дүрмийг нухах). */
  again?: boolean;
};

export type Stage = (
  | { kind: "intro"; title: string; lead: string; preview: string[] }
  | {
      kind: "story";
      title: string;
      lead?: string;
      panels: { glyph: string; title: string; text: string; arts?: { kind: MouthArtKind; label: string }[] }[];
    }
  /** Дарааллаар нь цээжлэх: эхлээд дараалуулж сонсоно, дараа нь холилдсоноос өөрөө дараалуулж дарна. */
  | { kind: "chant"; title: string; lead: string; tip?: string; items: Item[] }
  | { kind: "cards"; title: string; lead: string; items: Item[]; note?: string }
  /** Үсгийг хуруугаараа дагаж бичих дасгал. */
  | { kind: "write"; title: string; lead: string; glyphs: string[] }
  /** Хэллэгийн жагсаалт: мөр бүр нэг хэллэг (big = солонгос, hint = монгол утга, trick = хэзээ хэлэх). */
  | { kind: "phrases"; title: string; lead: string; items: Item[]; note?: string }
  | { kind: "game"; title: string; make: () => Round[] }
  | {
      kind: "rules";
      title: string;
      lead: string;
      rules: { row: string[]; result: string; text: string; items: Item[] }[];
    }
  | { kind: "twins"; title: string; lead: string; pairs: { id: string; pair: string; tip: string }[] }
  | { kind: "done"; title: string; lead: string; preview: string[]; next?: { href: string; label: string } }
) & {
  /** Хичээлийн аль алхамд (Part.key) хамаарахыг заана. Байхгүй бол (оршил, төгсгөл) алхамд орохгүй. */
  part?: string;
};

/** Хичээлийн нэг алхам: сурагч алхмыг тус тусад нь нээж, дуусгаад дараагийнх руу өөрөө орно. */
export type Part = {
  key: string;
  label: string;
  icon: string;
  /** Жижиг тайлбар (дүрмийн хэлбэр г.м.). */
  sub?: string;
  kind: "words" | "grammar" | "practice" | "talk" | "read" | "task";
};

export type Lesson = { id: string; audioDir: string; stages: Stage[]; parts?: Part[] };

/** Угсрагчид: `mark(part)` дуудсанаас хойш нэмэгдсэн шатууд тэр алхамд орно; `mark(null)` — алхамгүй. */
export function partMarker(stages: Stage[]) {
  const marks: { at: number; part: Part | null }[] = [];
  return {
    mark(part: Part | null) {
      marks.push({ at: stages.length, part });
    },
    finish(): Part[] {
      const parts: Part[] = [];
      marks.forEach((m, i) => {
        const end = marks[i + 1]?.at ?? stages.length;
        if (!m.part || end <= m.at) return;
        if (!parts.some((x) => x.key === m.part!.key)) parts.push(m.part);
        for (let k = m.at; k < end; k++) if (stages[k].kind !== "done") stages[k].part = m.part.key;
      });
      // Аль ч тэмдэглэгээнд ороогүй шат (зорилго, оршил асуулт) эхний алхамд орно.
      if (parts[0]) for (const st of stages) if (!st.part && st.kind !== "intro" && st.kind !== "done") st.part = parts[0].key;
      return parts;
    },
  };
}

/** Дууны файлыг сольсон бол энэ тоог ахиулна — утасны хуучин хадгалсан хувилбарыг алгасуулна. */
export const AUDIO_V = "?v=3";

export function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type PickSpec = {
  dir: string;
  ask: string;
  pool: Item[];
  count: number;
  /** Сонголтын тоо (хариултыг оролцуулаад). */
  choices?: number;
  /** Сонголтод юу харуулах. */
  option: (item: Item) => { big: string; small?: string; text?: boolean };
  /** Хамт тавьж болохгүй (бараг адил сонсогддог) хосууд. */
  apart?: string[][];
  /** Дуугүй (mute) зүйлийг асуултад оруулахгүй. */
  needAudio?: boolean;
};

function pickRounds(spec: PickSpec, prompt: (item: Item) => Pick<Round, "audio" | "show">): Round[] {
  const order = shuffle(spec.needAudio ? spec.pool.filter((x) => !x.mute) : spec.pool);
  if (order.length === 0) return [];
  const picks = Array.from({ length: spec.count }, (_, i) => order[i % order.length]);
  const choices = spec.choices ?? 4;
  return picks.map((item) => {
    const clash = (other: Item) =>
      (spec.apart ?? []).some((group) => group.includes(item.id) && group.includes(other.id));
    const others = shuffle(spec.pool.filter((x) => x.id !== item.id && !clash(x))).slice(0, choices - 1);
    return {
      ...prompt(item),
      ask: spec.ask,
      options: shuffle([item, ...others]).map((x) => ({ key: x.id, ...spec.option(x) })),
      answer: item.id,
    };
  });
}

/** Сонсоод сонго. */
export function hearRounds(spec: PickSpec): Round[] {
  return pickRounds({ ...spec, needAudio: true }, (item) => ({ audio: `${spec.dir}/${item.id}.mp3${AUDIO_V}` }));
}

/** Хараад сонго (зөв хариулахад дууг нь сонсгоно). */
export function showRounds(spec: PickSpec & { show: (item: Item) => string }): Round[] {
  return pickRounds(spec, (item) => ({
    show: spec.show(item),
    audio: item.mute ? undefined : `${spec.dir}/${item.id}.mp3${AUDIO_V}`,
    speak: item.mute ? item.big : undefined,
  }));
}

/* ───────────── 1-р хичээл: найман эгшиг ───────────── */

const D1 = "/hangul/l1";

const V_A: Item[] = [
  { id: "a", big: "ㅏ", say: "아", top: "→", hint: "«а» шиг", trick: "Хүний баруун талд нар" },
  { id: "eo", big: "ㅓ", say: "어", top: "←", hint: "«о» шиг", trick: "Хүний зүүн талд нар" },
  { id: "o", big: "ㅗ", say: "오", top: "↑", hint: "«у» шиг", trick: "Газрын дээр нар" },
  { id: "u", big: "ㅜ", say: "우", top: "↓", hint: "«ү» шиг", trick: "Газрын доор нар" },
];
const V_B: Item[] = [
  { id: "eu", big: "ㅡ", say: "으", top: "газар", hint: "«ө» шиг", trick: "Тэгш газар. «ө» хэлэх гэж байгаа юм шиг, амны хэлбэрээ «и» болго" },
  { id: "i", big: "ㅣ", say: "이", top: "хүн", hint: "«и» шиг", trick: "Зогсож буй хүн. Инээмсэглээд хэл" },
  { id: "e", big: "ㅔ", say: "에", top: "ㅓ+ㅣ", hint: "«э» шиг", trick: "ㅓ дээр ㅣ нэмсэн" },
  { id: "ae", big: "ㅐ", say: "애", top: "ㅏ+ㅣ", hint: "«э» шиг", trick: "ㅏ дээр ㅣ нэмсэн" },
];
const V_ALL = [...V_A, ...V_B];
const E_AE = [["e", "ae"]];

const W1: Item[] = [
  { id: "w-i", big: "이", hint: "хоёр", pic: "2" },
  { id: "w-o", big: "오", hint: "тав", pic: "5" },
  { id: "w-oi", big: "오이", hint: "өргөст хэмх", pic: "🥒" },
  { id: "w-ai", big: "아이", hint: "хүүхэд", pic: "🧒" },
];

const jamo = (x: Item) => ({ big: x.big });
const syllable = (x: Item) => ({ big: x.say ?? x.big });
const picture = (x: Item) => ({ big: x.pic ?? x.hint, small: x.pic ? x.hint : undefined, text: !x.pic });
export const meaning = (x: Item) => ({ big: x.hint, text: true });
export const word = (x: Item) => ({ big: x.big });

const LESSON_1: Lesson = {
  id: "1",
  audioDir: D1,
  stages: [
    {
      kind: "intro",
      title: "Солонгос үсэг амархан",
      lead: "Солонгос үсгийг хангыл гэдэг. Зурааснуудаас бүтдэг болохоор хурдан сурдаг. Өнөөдөр найман эгшгийг тоглож сурна.",
      preview: V_ALL.map((v) => v.big),
    },
    {
      kind: "story",
      title: "Хангыл яаж үүссэн бэ",
      panels: [
        {
          glyph: "한글",
          title: "Сэжун хаан зохиосон",
          text: "1443 онд Солонгосын Сэжун хаан ард түмэндээ зориулж энэ үсгийг зохиожээ. Өмнө нь хятад ханзаар бичдэг байсан тул энгийн хүн бичиг сурахад хэцүү байв.",
        },
        {
          glyph: "•  ㅡ  ㅣ",
          title: "Эгшиг гурван дүрсээс гарсан",
          text: "Дугуй цэг бол тэнгэр. Тэнгэрийн нар гэж төсөөл. Хэвтээ зураас бол газар. Босоо зураас бол зогсож буй хүн.",
        },
        {
          glyph: "ㅣ + •  →  ㅏ",
          title: "Нарыг хаана тавихаар нь",
          text: "Нарыг хүний хажууд, эсвэл газрын дээр, доор тавихад шинэ эгшиг гарна. Сүүлд нь цэгийг богино зураас болгож бичдэг болжээ.",
        },
      ],
    },
    {
      kind: "cards",
      title: "Нар хаана байна",
      lead: "Богино зураас бол нар. Хаана байгаагаар нь дуу нь өөрчлөгдөнө. Үсэг дээр дарж сонс.",
      items: V_A,
    },
    {
      kind: "game",
      title: "Сонсоод ол",
      make: () => hearRounds({ dir: D1, ask: "Сонсоод үсгээ ол", pool: V_A, count: 6, option: jamo }),
    },
    {
      kind: "cards",
      title: "Газар, хүн ба хоёр хослол",
      lead: "Газар, хүн хоёр өөрөө эгшиг болдог. Нөгөө хоёр нь өмнөх үсэг дээр босоо зураас нэмсэн. Дарж сонс.",
      items: V_B,
      note: "ㅔ ㅐ хоёр одоо бараг адилхан дуудагддаг. Бичихдээ л ялгана.",
    },
    {
      kind: "game",
      title: "Наймуулаа",
      make: () => [
        ...hearRounds({ dir: D1, ask: "Сонсоод үсгээ ол", pool: V_B, count: 4, option: jamo, apart: E_AE }),
        ...hearRounds({ dir: D1, ask: "Сонсоод үсгээ ол", pool: V_ALL, count: 6, option: jamo, apart: E_AE }),
      ],
    },
    {
      kind: "rules",
      title: "Чимээгүй бөмбөг ㅇ",
      lead: "ㅇ бол хоолойн дугуй хэлбэр. Эгшиг ганцаараа бичигддэггүй, урд нь заавал ㅇ наана. Энд ㅇ өөрөө дуугардаггүй.",
      rules: [
        {
          row: ["ㅇ", "ㅏ"],
          result: "아",
          text: "Босоо эгшигт бөмбөг зүүн талд нь.",
          items: V_ALL.filter((v) => ["a", "eo", "i", "e", "ae"].includes(v.id)),
        },
        {
          row: ["ㅇ", "ㅗ"],
          result: "오",
          text: "Хэвтээ эгшигт бөмбөг дээр нь.",
          items: V_ALL.filter((v) => ["o", "u", "eu"].includes(v.id)),
        },
      ],
    },
    {
      kind: "game",
      title: "Бөмбөгөө наа",
      make: () =>
        showRounds({
          dir: D1,
          ask: "Нийлүүлбэл аль нь вэ?",
          pool: V_ALL,
          count: 6,
          choices: 3,
          option: syllable,
          show: (v) => `ㅇ + ${v.big}`,
        }),
    },
    {
      kind: "cards",
      title: "Чи одоо үг уншиж чадна",
      lead: "Сурсан үсгээрээ дөрвөн жинхэнэ үг уншина. Дарж сонс.",
      items: W1,
    },
    {
      kind: "game",
      title: "Үгээ тань",
      make: () => [
        ...hearRounds({ dir: D1, ask: "Сонсоод зургаа ол", pool: W1, count: 4, option: picture }),
        ...showRounds({ dir: D1, ask: "Уншаад утгаа ол", pool: W1, count: 4, option: picture, show: (w) => w.big }),
      ],
    },
    {
      kind: "twins",
      title: "Андуурдаг хосууд",
      lead: "Эдгээр хос ойролцоо сонсогддог. Уруулаа ажиглаж сонс. Дарахад хоёуланг нь дараалж хэлнэ.",
      pairs: [
        { id: "p-o-eo", pair: "오 · 어", tip: "오 — уруулаа дугуйл. 어 — амаа ангай." },
        { id: "p-o-u", pair: "오 · 우", tip: "우 — уруулаа урагш цорвойлго." },
        { id: "p-eu-u", pair: "으 · 우", tip: "으 — «ө» хэлэх гэж байгаа юм шиг, амны хэлбэрээ «и» болго." },
      ],
    },
    {
      kind: "done",
      title: "Найман эгшгийг сурлаа",
      lead: "Чи одоо 이, 오, 오이, 아이 гэсэн үгсийг уншиж чадна. Дараагийн хичээлд гийгүүлэгч сурна.",
      preview: V_ALL.map((v) => v.say ?? v.big),
      next: { href: "/hangul/2", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 2-р хичээл: найман гийгүүлэгч ───────────── */

const D2 = "/hangul/l2";

const C_1: Item[] = [
  { id: "na", art: "n", big: "ㄴ", say: "나", top: "хэл", hint: "«н»", trick: "Хэлний үзүүр дээд буйланд хүрсэн хэлбэр" },
  { id: "ma", art: "m", big: "ㅁ", say: "마", top: "ам", hint: "«м»", trick: "Амны хэлбэр. Уруулаа нийлүүлж хэлнэ" },
  { id: "ra", art: "r", big: "ㄹ", say: "라", top: "хэл", hint: "«р»", trick: "Хэл хөнгөн цохиод өнгөрнө" },
];
const C_2: Item[] = [
  { id: "ga", art: "g", big: "ㄱ", say: "가", top: "хэлний уг", hint: "«г»", trick: "Хэлний уг хоолойг таглах хэлбэр" },
  { id: "da", art: "d", big: "ㄷ", say: "다", top: "ㄴ + зураас", hint: "«д»", trick: "ㄴ дээр зураас нэмсэн" },
  { id: "ba", art: "b", big: "ㅂ", say: "바", top: "ㅁ + зураас", hint: "«б»", trick: "ㅁ-ээс гарсан. Уруулаа нийлүүлээд нээнэ" },
];
const C_3: Item[] = [
  { id: "sa", art: "s", big: "ㅅ", say: "사", top: "шүд", hint: "«с»", trick: "Шүдний хэлбэр" },
  { id: "ja", art: "j", big: "ㅈ", say: "자", top: "ㅅ + зураас", hint: "«ж»", trick: "ㅅ дээр зураас нэмсэн" },
];
const C_ALL = [...C_1, ...C_2, ...C_3];
/** Цагаан толгойн дараалал: ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅅ ㅇ ㅈ (ㅇ-г 1-р хичээлд үзсэн). */
const CHANT_2: Item[] = [
  ...["ga", "na", "da", "ra", "ma", "ba", "sa"].map((id) => C_ALL.find((c) => c.id === id)!),
  { id: "a", big: "ㅇ", say: "아", hint: "чимээгүй" },
  C_ALL.find((c) => c.id === "ja")!,
];

const W2_1: Item[] = [
  { id: "w-namu", big: "나무", hint: "мод", pic: "🌳" },
  { id: "w-norae", big: "노래", hint: "дуу", pic: "🎤" },
  { id: "w-ima", big: "이마", hint: "дух" },
  { id: "w-imo", big: "이모", hint: "нагац эгч", pic: "👩" },
  { id: "w-nara", big: "나라", hint: "улс орон", pic: "🌏" },
  { id: "w-miro", big: "미로", hint: "төөрдөг байшин" },
];
const W2_2: Item[] = [
  { id: "w-garo", big: "가로", hint: "хөндлөн", pic: "↔️" },
  { id: "w-goguma", big: "고구마", hint: "амтат төмс", pic: "🍠" },
  { id: "w-dari", big: "다리", hint: "хөл", pic: "🦵" },
  { id: "w-doro", big: "도로", hint: "авто зам", pic: "🛣️" },
  { id: "w-bada", big: "바다", hint: "далай", pic: "🌊" },
  { id: "w-bora", big: "보라", hint: "нил ягаан", pic: "🟣" },
];
const W2_3: Item[] = [
  { id: "w-saja", big: "사자", hint: "арслан", pic: "🦁" },
  { id: "w-siso", big: "시소", hint: "дэнжин савлуур" },
  { id: "w-jadu", big: "자두", hint: "чавга" },
  { id: "w-jogae", big: "조개", hint: "хясаа", pic: "🐚" },
];
const W2_ALL = [...W2_1, ...W2_2, ...W2_3];

const letterGame = (pool: Item[], count: number, choices: number) => () =>
  hearRounds({ dir: D2, ask: "Сонсоод эхний үсгийг ол", pool, count, choices, option: jamo });

const wordGame = (pool: Item[]) => () => [
  ...hearRounds({ dir: D2, ask: "Сонсоод үгээ ол", pool, count: Math.min(pool.length, 4), option: word }),
  ...showRounds({
    dir: D2,
    ask: "Уншаад утгаа ол",
    pool,
    count: Math.min(pool.length, 4),
    option: meaning,
    show: (w) => w.big,
  }),
];

const LESSON_2: Lesson = {
  id: "2",
  audioDir: D2,
  stages: [
    {
      kind: "intro",
      title: "Найман гийгүүлэгч",
      lead: "Эгшгээ мэддэг болсон. Одоо урд нь гийгүүлэгч нааж жинхэнэ үг уншина. Өнөөдөр найман гийгүүлэгч, арван зургаан үг.",
      preview: C_ALL.map((c) => c.big),
    },
    {
      kind: "story",
      title: "Гийгүүлэгч амнаас гарсан",
      panels: [
        {
          glyph: "ㄱ ㄴ ㅁ ㅅ ㅇ",
          title: "Таван эх үсэг",
          text: "Авиаг хэлэх үед хэл, ам, шүд, хоолой ямар хэлбэртэй болдгийг зурж таван эх үсэг гаргасан. Үсгээ хараад амаа яаж хөдөлгөхөө мэднэ.",
          arts: [
            { kind: "g", label: "ㄱ хэлний уг" },
            { kind: "n", label: "ㄴ хэлний үзүүр" },
            { kind: "m", label: "ㅁ ам" },
            { kind: "s", label: "ㅅ шүд" },
            { kind: "ng", label: "ㅇ хоолой" },
          ],
        },
        {
          glyph: "ㄴ → ㄷ",
          title: "Зураас нэмбэл төрөл авиа",
          text: "Эх үсэг дээр зураас нэмж ойролцоо авиаг нь гаргасан. ㄴ-ээс ㄷ, ㅁ-ээс ㅂ, ㅅ-ээс ㅈ. Тиймээс төстэй харагддаг үсэг төстэй газраас дуугарна.",
          arts: [
            { kind: "d", label: "ㄴ → ㄷ" },
            { kind: "b", label: "ㅁ → ㅂ" },
            { kind: "j", label: "ㅅ → ㅈ" },
          ],
        },
      ],
    },
    {
      kind: "cards",
      title: "Хэл ба ам",
      lead: "Зураг дээрх өнгөтэй зураас бол хэлний хэлбэр, тэр нь үсэг болсон. Бүгдийг нь нэг ижил ㅏ эгшигтэй сонсоно, зөвхөн гийгүүлэгч нь л солигдоно. Дарж сонс.",
      items: C_1,
      note: "ㄹ үгийн эхэнд, эгшгийн дунд «р» шиг, үгийн төгсгөлд «л» шиг дуугарна.",
    },
    { kind: "game", title: "Сонсоод ол", make: letterGame(C_1, 5, 3) },
    {
      kind: "cards",
      title: "Эхний зургаан үг",
      lead: "ㄴ ㅁ ㄹ гурваар зургаан үг уншина. Эхлээд өөрөө уншаад, дараа нь дарж шалга.",
      items: W2_1,
    },
    { kind: "game", title: "Үгээ тань", make: wordGame(W2_1) },
    {
      kind: "cards",
      title: "Хэлний уг ба зураас нэмсэн хоёр",
      lead: "ㄱ бол эх үсэг. ㄷ ㅂ хоёр нь өмнө сурсан ㄴ ㅁ дээр зураас нэмсэн. Дарж сонс.",
      items: C_2,
      note: "ㄱ ㄷ ㅂ үгийн эхэнд «к, т, п»-д ойр, зөөлөн сонсогдож болно.",
    },
    { kind: "game", title: "Сонсоод ол", make: letterGame([...C_1, ...C_2], 6, 4) },
    {
      kind: "cards",
      title: "Дахиад зургаан үг",
      lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.",
      items: W2_2,
    },
    { kind: "game", title: "Үгээ тань", make: wordGame(W2_2) },
    {
      kind: "cards",
      title: "Шүд",
      lead: "ㅅ бол шүдний хэлбэр. ㅈ бол түүн дээр зураас нэмсэн. Дарж сонс.",
      items: C_3,
    },
    { kind: "game", title: "Наймуулаа", make: letterGame(C_ALL, 8, 4) },
    {
      kind: "cards",
      title: "Сүүлийн дөрвөн үг",
      lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.",
      items: W2_3,
    },
    {
      kind: "game",
      title: "Бүх үг",
      make: () => [
        ...hearRounds({ dir: D2, ask: "Сонсоод үгээ ол", pool: W2_ALL, count: 6, option: word }),
        ...showRounds({ dir: D2, ask: "Уншаад утгаа ол", pool: W2_ALL, count: 6, option: meaning, show: (w) => w.big }),
      ],
    },
    {
      kind: "chant",
      title: "가나다라마바사",
      lead: "Солонгосчууд үсгээ яг энэ дарааллаар цээжилдэг. Манай «а, б, в» шиг. Эхлээд дараалуулж сонсоод хамт хэл, дараа нь өөрөө дараалуулж дар.",
      tip: "Аялгуулж хэлбэл амархан тогтоно. Солонгос дуунуудад ч энэ дараалал гардаг.",
      items: CHANT_2,
    },
    {
      kind: "done",
      title: "Найман гийгүүлэгчийг сурлаа",
      lead: "Чи одоо арван зургаан солонгос үг уншиж, 가나다라마바사 гэж дараалуулж хэлж чадна. Дараагийн хичээлд хийн түрэлттэй гийгүүлэгч сурна.",
      preview: C_ALL.map((c) => c.big),
      next: { href: "/hangul/3", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 3-р хичээл: хийтэй таван гийгүүлэгч ───────────── */

const D3 = "/hangul/l3";

const A_1: Item[] = [
  { id: "ka", art: "k", big: "ㅋ", say: "카", top: "ㄱ + зураас", hint: "«к»", trick: "ㄱ дээр зураас нэмсэн. Хий гаргаж хэл" },
  { id: "ta", art: "t", big: "ㅌ", say: "타", top: "ㄷ + зураас", hint: "«т»", trick: "ㄷ дээр зураас нэмсэн. Хий гаргаж хэл" },
  { id: "pa", art: "p", big: "ㅍ", say: "파", top: "ㅂ-ээс", hint: "«п»", trick: "ㅂ-ээс гарсан. Уруулаа хүчтэй нээж хий гарга" },
];
const A_2: Item[] = [
  { id: "cha", art: "ch", big: "ㅊ", say: "차", top: "ㅈ + зураас", hint: "«ч»", trick: "ㅈ дээр зураас нэмсэн. Хий гаргаж хэл" },
  { id: "ha", art: "h", big: "ㅎ", say: "하", top: "хоолой", hint: "«х»", trick: "ㅇ хоолойн дээр зураас нэмсэн. Хоолойноос хий гарна" },
];
const A_ALL = [...A_1, ...A_2];
/** Цагаан толгойн дараалал: ㅊ ㅋ ㅌ ㅍ ㅎ. */
const A_CHANT: Item[] = ["cha", "ka", "ta", "pa", "ha"].map((id) => A_ALL.find((c) => c.id === id)!);

/** Хийгүй хосууд (2-р хичээлд сурсан) — ялгах тоглоомд хамт орно. */
const PLAIN: Item[] = [
  { id: "ga", big: "ㄱ", say: "가", hint: "«г»" },
  { id: "da", big: "ㄷ", say: "다", hint: "«д»" },
  { id: "ba", big: "ㅂ", say: "바", hint: "«б»" },
  { id: "ja", big: "ㅈ", say: "자", hint: "«ж»" },
];

const W3_1: Item[] = [
  { id: "w-seuki", big: "스키", hint: "цана", pic: "🎿" },
  { id: "w-ko", big: "코", hint: "хамар", pic: "👃" },
  { id: "w-gita", big: "기타", hint: "гитар", pic: "🎸" },
  { id: "w-tomato", big: "토마토", hint: "улаан лооль", pic: "🍅" },
  { id: "w-piano", big: "피아노", hint: "төгөлдөр хуур", pic: "🎹" },
  { id: "w-podo", big: "포도", hint: "усан үзэм", pic: "🍇" },
];
const W3_2: Item[] = [
  { id: "w-chima", big: "치마", hint: "банзал" },
  { id: "w-gochu", big: "고추", hint: "чинжүү", pic: "🌶️" },
  { id: "w-heori", big: "허리", hint: "бэлхүүс" },
  { id: "w-hoju", big: "호주", hint: "Австрали", pic: "🦘" },
];
const W3_ALL = [...W3_1, ...W3_2];

const letterGame3 = (pool: Item[], count: number) => () =>
  hearRounds({ dir: D3, ask: "Сонсоод эхний үсгийг ол", pool, count, choices: 4, option: jamo });

const wordGame3 = (pool: Item[]) => () => [
  ...hearRounds({ dir: D3, ask: "Сонсоод үгээ ол", pool, count: Math.min(pool.length, 4), option: word }),
  ...showRounds({
    dir: D3,
    ask: "Уншаад утгаа ол",
    pool,
    count: Math.min(pool.length, 4),
    option: meaning,
    show: (w) => w.big,
  }),
];

const LESSON_3: Lesson = {
  id: "3",
  audioDir: D3,
  stages: [
    {
      kind: "intro",
      title: "Хийтэй таван гийгүүлэгч",
      lead: "Өмнөх хичээлийн үсгүүд дээр ганц зураас нэмэхэд шинэ үсэг гарна. Дуудахдаа амнаасаа хий гаргана. Өнөөдөр таван үсэг, арван үг.",
      preview: A_ALL.map((c) => c.big),
    },
    {
      kind: "story",
      title: "Зураас нэмбэл хий нэмэгдэнэ",
      panels: [
        {
          glyph: "ㄱ → ㅋ",
          title: "Нэг зураас, илүү хий",
          text: "Хангылыг зохиохдоо хүчтэй, хийтэй авиаг үндсэн үсэг дээр нь зураас нэмж тэмдэглэсэн. Ягаан зураас бол нэмсэн зураас.",
          arts: [
            { kind: "k", label: "ㄱ → ㅋ" },
            { kind: "t", label: "ㄷ → ㅌ" },
            { kind: "p", label: "ㅂ → ㅍ" },
            { kind: "ch", label: "ㅈ → ㅊ" },
            { kind: "h", label: "ㅇ → ㅎ" },
          ],
        },
        {
          glyph: "가 · 카",
          title: "Цаасаар шалга",
          text: "Амныхаа өмнө нимгэн цаас барь. 가 гэхэд цаас бараг хөдлөхгүй. 카 гэхэд цаас дэрвэнэ. Дэрвэж байвал зөв хэлж байна.",
        },
      ],
    },
    {
      kind: "cards",
      title: "ㅋ ㅌ ㅍ",
      lead: "Гурвуулаа өмнө сурсан ㄱ ㄷ ㅂ-тэй нэг газраас дуугарна, зөвхөн хий нэмнэ. Ижил ㅏ эгшигтэй сонс.",
      items: A_1,
    },
    {
      kind: "twins",
      title: "Хийгүй ба хийтэй",
      lead: "Хос бүрийг дарж сонс. Хоёр авиа дараалж хэлэгдэнэ. Аль нь хийтэй вэ?",
      pairs: [
        { id: "p-gi-ki", pair: "기 · 키", tip: "Эхнийх нь зөөлөн, хоёр дахь нь хийтэй." },
        { id: "p-dae-tae", pair: "대 · 태", tip: "Эхнийх нь зөөлөн, хоёр дахь нь хийтэй." },
        { id: "p-peu-beu", pair: "프 · 브", tip: "Энд эхнийх нь хийтэй, хоёр дахь нь зөөлөн." },
      ],
    },
    { kind: "game", title: "Хийтэй юу, хийгүй юу", make: letterGame3([...PLAIN.slice(0, 3), ...A_1], 8) },
    {
      kind: "cards",
      title: "Зургаан үг",
      lead: "Ихэнх нь танил үг. Эхлээд өөрөө уншаад, дараа нь дарж шалга.",
      items: W3_1,
    },
    { kind: "game", title: "Үгээ тань", make: wordGame3(W3_1) },
    {
      kind: "cards",
      title: "ㅊ ㅎ",
      lead: "ㅊ бол ㅈ дээр зураас нэмсэн. ㅎ бол хоолойн дугуй ㅇ дээр зураас нэмсэн. Дарж сонс.",
      items: A_2,
    },
    {
      kind: "twins",
      title: "Дахиад хоёр хос",
      lead: "Хос бүрийг дарж сонс.",
      pairs: [
        { id: "p-chu-ju", pair: "추 · 주", tip: "Энд эхнийх нь хийтэй, хоёр дахь нь зөөлөн." },
        { id: "p-a-ha", pair: "아 · 하", tip: "아 чимээгүй ㅇ-тэй. 하 хоолойноос хий гаргана." },
      ],
    },
    { kind: "game", title: "Бүгдээрээ", make: letterGame3([...PLAIN, ...A_ALL], 9) },
    {
      kind: "cards",
      title: "Сүүлийн дөрвөн үг",
      lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.",
      items: W3_2,
    },
    {
      kind: "game",
      title: "Бүх үг",
      make: () => [
        ...hearRounds({ dir: D3, ask: "Сонсоод үгээ ол", pool: W3_ALL, count: 5, option: word }),
        ...showRounds({ dir: D3, ask: "Уншаад утгаа ол", pool: W3_ALL, count: 5, option: meaning, show: (w) => w.big }),
      ],
    },
    {
      kind: "chant",
      title: "차카타파하",
      lead: "가나다라마바사아자-ийн дараа цагаан толгой яг ингэж үргэлжилнэ. Дараалуулж сонсоод хамт хэл, дараа нь өөрөө дараалуулж дар.",
      tip: "Бүтнээр нь: 가나다라마바사 아자차카타파하.",
      items: A_CHANT,
    },
    {
      kind: "done",
      title: "Хийтэй гийгүүлэгчийг сурлаа",
      lead: "Чи одоо цагаан толгойн арван дөрвөн үндсэн гийгүүлэгчийг бүгдийг мэднэ. Дараагийн хичээлд чанга гийгүүлэгч сурна.",
      preview: A_ALL.map((c) => c.big),
      next: { href: "/hangul/4", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 4-р хичээл: чанга таван гийгүүлэгч ───────────── */

const D4 = "/hangul/l4";

const T_1: Item[] = [
  { id: "kka", big: "ㄲ", say: "까", top: "ㄱ + ㄱ", hint: "чанга «г»", trick: "ㄱ-г хоёр давхарласан. Хоолойгоо чангалж, хийгүй хэл" },
  { id: "tta", big: "ㄸ", say: "따", top: "ㄷ + ㄷ", hint: "чанга «д»", trick: "ㄷ-г хоёр давхарласан. Хэлээ чанга нааж хэл" },
  { id: "ppa", big: "ㅃ", say: "빠", top: "ㅂ + ㅂ", hint: "чанга «б»", trick: "ㅂ-г хоёр давхарласан. Уруулаа чанга жимийгээд хэл" },
];
const T_2: Item[] = [
  { id: "ssa", big: "ㅆ", say: "싸", top: "ㅅ + ㅅ", hint: "чанга «с»", trick: "ㅅ-г хоёр давхарласан. Хүчтэй, шингэн «с»" },
  { id: "jja", big: "ㅉ", say: "짜", top: "ㅈ + ㅈ", hint: "чанга «ж»", trick: "ㅈ-г хоёр давхарласан. Хийгүй, чанга хэл" },
];
const T_ALL = [...T_1, ...T_2];

/** Нэг газраас дуугардаг ах дүүс: зөөлөн · хийтэй · чанга. */
const FAMILIES: Item[][] = [
  [
    { id: "ga", big: "ㄱ", say: "가", hint: "зөөлөн" },
    { id: "ka", big: "ㅋ", say: "카", hint: "хийтэй" },
    { id: "kka", big: "ㄲ", say: "까", hint: "чанга" },
  ],
  [
    { id: "da", big: "ㄷ", say: "다", hint: "зөөлөн" },
    { id: "ta", big: "ㅌ", say: "타", hint: "хийтэй" },
    { id: "tta", big: "ㄸ", say: "따", hint: "чанга" },
  ],
  [
    { id: "ba", big: "ㅂ", say: "바", hint: "зөөлөн" },
    { id: "pa", big: "ㅍ", say: "파", hint: "хийтэй" },
    { id: "ppa", big: "ㅃ", say: "빠", hint: "чанга" },
  ],
  [
    { id: "ja", big: "ㅈ", say: "자", hint: "зөөлөн" },
    { id: "cha", big: "ㅊ", say: "차", hint: "хийтэй" },
    { id: "jja", big: "ㅉ", say: "짜", hint: "чанга" },
  ],
  [
    { id: "sa", big: "ㅅ", say: "사", hint: "зөөлөн" },
    { id: "ssa", big: "ㅆ", say: "싸", hint: "чанга" },
  ],
];

/** Сонсоод ах дүүсээс нь зөвийг ол: сонголт нь зөвхөн тухайн айлын үсгүүд. */
function familyRounds(families: Item[][], count: number): Round[] {
  const all = shuffle(families.flatMap((family) => family.map((item) => ({ item, family }))));
  return Array.from({ length: count }, (_, i) => all[i % all.length]).map(({ item, family }) => ({
    audio: `${D4}/${item.id}.mp3${AUDIO_V}`,
    ask: "Сонсоод аль нь болохыг ол",
    options: family.map((x) => ({ key: x.id, big: x.say ?? x.big, small: x.hint })),
    answer: item.id,
  }));
}

const W4_1: Item[] = [
  { id: "w-kokkiri", big: "코끼리", hint: "заан", pic: "🐘" },
  { id: "w-kkori", big: "꼬리", hint: "сүүл" },
  { id: "w-heoritti", big: "허리띠", hint: "бүс" },
  { id: "w-tteuda", big: "뜨다", hint: "хөвөх" },
  { id: "w-appa", big: "아빠", hint: "аав", pic: "👨" },
  { id: "w-ppuri", big: "뿌리", hint: "үндэс", pic: "🌱" },
];
const W4_2: Item[] = [
  { id: "w-ssi", big: "씨", hint: "үр" },
  { id: "w-sseuda", big: "쓰다", hint: "бичих", pic: "✍️" },
  { id: "w-jjigae", big: "찌개", hint: "шөл (жигэ)", pic: "🍲" },
];
const W4_ALL = [...W4_1, ...W4_2];

const wordGame4 = (pool: Item[], count: number) => () => [
  ...hearRounds({ dir: D4, ask: "Сонсоод үгээ ол", pool, count, choices: Math.min(pool.length, 4), option: word }),
  ...showRounds({
    dir: D4,
    ask: "Уншаад утгаа ол",
    pool,
    count,
    choices: Math.min(pool.length, 4),
    option: meaning,
    show: (w) => w.big,
  }),
];

const LESSON_4: Lesson = {
  id: "4",
  audioDir: D4,
  stages: [
    {
      kind: "intro",
      title: "Чанга таван гийгүүлэгч",
      lead: "Шинэ хэлбэр цээжлэх хэрэггүй. Мэддэг үсгээ хоёр давхарлаж бичихэд л чанга авиа болно. Өнөөдөр таван үсэг, есөн үг.",
      preview: T_ALL.map((c) => c.big),
    },
    {
      kind: "story",
      title: "Давхарлавал чангарна",
      panels: [
        {
          glyph: "ㄱ + ㄱ → ㄲ",
          title: "Нэг үсгийг хоёр бичнэ",
          text: "Чанга авиаг тэмдэглэхдээ шинэ үсэг зохиолгүй, үндсэн үсгийг нь зэрэгцүүлж хоёр бичсэн. Ийм таван үсэг бий: ㄲ ㄸ ㅃ ㅆ ㅉ.",
        },
        {
          glyph: "가 · 카 · 까",
          title: "Гурван ах дүү",
          text: "가 зөөлөн. 카 хийтэй, амны өмнөх цаас дэрвэнэ. 까 чанга: хоолойгоо чангалж, хий гаргалгүй хэлнэ, цаас хөдлөхгүй.",
        },
      ],
    },
    {
      kind: "cards",
      title: "ㄲ ㄸ ㅃ",
      lead: "Хоолойгоо чангалаад, хий гаргалгүй, огцом хэл. Ижил ㅏ эгшигтэй сонс.",
      items: T_1,
    },
    {
      kind: "twins",
      title: "Зөөлөн ба чанга",
      lead: "Хос бүрийг дарж сонс. Эхнийх нь зөөлөн, хоёр дахь нь чанга.",
      pairs: [
        { id: "p-gi-kki", pair: "기 · 끼", tip: "끼 гэхэд хоолой чангарна." },
        { id: "p-to-tto", pair: "토 · 또", tip: "토 хийтэй, 또 чанга бөгөөд хийгүй." },
        { id: "p-beu-ppeu", pair: "브 · 쁘", tip: "쁘 гэхэд уруулаа чанга жимийнэ." },
      ],
    },
    { kind: "game", title: "Гурван ах дүү", make: () => familyRounds(FAMILIES.slice(0, 3), 9) },
    {
      kind: "cards",
      title: "Зургаан үг",
      lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.",
      items: W4_1,
    },
    { kind: "game", title: "Үгээ тань", make: wordGame4(W4_1, 4) },
    {
      kind: "cards",
      title: "ㅆ ㅉ",
      lead: "ㅅ, ㅈ хоёрыг давхарласан. Дарж сонс.",
      items: T_2,
    },
    {
      kind: "twins",
      title: "Дахиад хоёр хос",
      lead: "Хос бүрийг дарж сонс.",
      pairs: [
        { id: "p-seo-sseo", pair: "서 · 써", tip: "써 гэхэд «с» хүчтэй, шингэн гарна." },
        { id: "p-chae-jjae", pair: "채 · 째", tip: "채 хийтэй, 째 чанга бөгөөд хийгүй." },
      ],
    },
    { kind: "game", title: "Бүх ах дүүс", make: () => familyRounds(FAMILIES, 10) },
    {
      kind: "cards",
      title: "Сүүлийн гурван үг",
      lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.",
      items: W4_2,
    },
    { kind: "game", title: "Бүх үг", make: wordGame4(W4_ALL, 5) },
    {
      kind: "done",
      title: "Чанга гийгүүлэгчийг сурлаа",
      lead: "Одоо чи солонгос хэлний бүх арван есөн гийгүүлэгчийг мэднэ. Дараагийн хичээлд нийлмэл эгшиг сурна.",
      preview: T_ALL.map((c) => c.big),
      next: { href: "/hangul/5", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 5-р хичээл: «й»-тэй зургаан эгшиг ───────────── */

const D5 = "/hangul/l5";

const Y_1: Item[] = [
  { id: "ya", big: "ㅑ", say: "야", top: "ㅏ + зураас", hint: "«я» шиг", trick: "ㅏ дээр нэг зураас нэмсэн: й + а" },
  { id: "yeo", big: "ㅕ", say: "여", top: "ㅓ + зураас", hint: "«ё» шиг", trick: "ㅓ дээр нэг зураас нэмсэн: й + о" },
  { id: "yo", big: "ㅛ", say: "요", top: "ㅗ + зураас", hint: "«ю» шиг", trick: "ㅗ дээр нэг зураас нэмсэн: й + у" },
  { id: "yu", big: "ㅠ", say: "유", top: "ㅜ + зураас", hint: "«ю» шиг", trick: "ㅜ дээр нэг зураас нэмсэн: й + ү" },
];
const Y_2: Item[] = [
  { id: "ye", big: "ㅖ", say: "예", top: "ㅔ + зураас", hint: "«е» шиг", trick: "ㅔ дээр нэг зураас нэмсэн: й + э" },
  { id: "yae", big: "ㅒ", say: "얘", top: "ㅐ + зураас", hint: "«е» шиг", trick: "ㅐ дээр нэг зураас нэмсэн: й + э" },
];
const Y_ALL = [...Y_1, ...Y_2];
/** Нэг зураастай эх эгшгүүд (1-р хичээл) — ялгах тоглоомд хамт орно. */
const Y_BASE: Item[] = [
  { id: "a", big: "ㅏ", say: "아", hint: "«а»" },
  { id: "eo", big: "ㅓ", say: "어", hint: "«о»" },
  { id: "o", big: "ㅗ", say: "오", hint: "«у»" },
  { id: "u", big: "ㅜ", say: "우", hint: "«ү»" },
];

const W5_1: Item[] = [
  { id: "w-yagu", big: "야구", hint: "бейсбол", pic: "⚾" },
  { id: "w-yaja", big: "야자", hint: "далдуу мод", pic: "🌴" },
  { id: "w-yeou", big: "여우", hint: "үнэг", pic: "🦊" },
  { id: "w-hyeo", big: "혀", hint: "хэл", pic: "👅" },
];
const W5_2: Item[] = [
  { id: "w-yori", big: "요리", hint: "хоол хийх", pic: "🍳" },
  { id: "w-pyo", big: "표", hint: "тасалбар", pic: "🎫" },
  { id: "w-yuri", big: "유리", hint: "шил" },
  { id: "w-hyuji", big: "휴지", hint: "цаасан алчуур", pic: "🧻" },
];
const W5_3: Item[] = [
  { id: "w-syepeu", big: "셰프", hint: "тогооч", pic: "👨‍🍳" },
  { id: "w-pye", big: "폐", hint: "уушги", pic: "🫁" },
  { id: "w-yaegi", big: "얘기", hint: "яриа", pic: "💬" },
  { id: "w-jyae", big: "쟤", hint: "тэр хүүхэд" },
];
const W5_ALL = [...W5_1, ...W5_2, ...W5_3];

const wordGameIn = (dir: string, pool: Item[], count: number) => () => [
  ...hearRounds({ dir, ask: "Сонсоод үгээ ол", pool, count, choices: Math.min(pool.length, 4), option: word }),
  ...showRounds({
    dir,
    ask: "Уншаад утгаа ол",
    pool,
    count,
    choices: Math.min(pool.length, 4),
    option: meaning,
    show: (w) => w.big,
  }),
];

const LESSON_5: Lesson = {
  id: "5",
  audioDir: D5,
  stages: [
    {
      kind: "intro",
      title: "«й»-тэй зургаан эгшиг",
      lead: "Мэддэг эгшиг дээрээ нэг богино зураас нэмэхэд урд нь «й» авиа орно. Өнөөдөр зургаан эгшиг, арван хоёр үг.",
      preview: Y_ALL.map((v) => v.big),
    },
    {
      kind: "story",
      title: "Хоёр нар бол «й»",
      panels: [
        {
          glyph: "ㅏ → ㅑ",
          title: "Зураас нэмбэл «й» нэмэгдэнэ",
          text: "Анх эгшгийн богино зураас нь цэг (нар) байсан. Нэг цэгтэй нь энгийн эгшиг, хоёр цэгтэй нь урдаа «й»-тэй эгшиг. 아 бол «а», 야 бол «я».",
        },
        {
          glyph: "ㅏㅑ ㅓㅕ ㅗㅛ ㅜㅠ",
          title: "Дөрвөн хос",
          text: "Хос бүрд амны хэлбэр адилхан. Зөвхөн эхэнд нь богинохон «й» хэлээд шилжинэ.",
        },
      ],
    },
    {
      kind: "cards",
      title: "ㅑ ㅕ ㅛ ㅠ",
      lead: "Нэг зураастай эхийг нь санаад, урд нь «й» нэмж хэл. Дарж сонс.",
      items: Y_1,
    },
    {
      kind: "game",
      title: "Нэг зураас уу, хоёр уу",
      make: () =>
        hearRounds({ dir: D5, ask: "Сонсоод үсгээ ол", pool: [...Y_BASE, ...Y_1], count: 8, choices: 4, option: jamo }),
    },
    { kind: "cards", title: "Дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W5_1 },
    { kind: "game", title: "Үгээ тань", make: wordGameIn(D5, W5_1, 4) },
    { kind: "cards", title: "Дахиад дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W5_2 },
    { kind: "game", title: "Үгээ тань", make: wordGameIn(D5, [...W5_1, ...W5_2], 5) },
    {
      kind: "cards",
      title: "ㅖ ㅒ",
      lead: "ㅔ ㅐ дээр зураас нэмсэн. Дарж сонс.",
      items: Y_2,
      note: "ㅖ ㅒ хоёр бараг адилхан дуудагддаг. Гийгүүлэгчийн ард орвол «й» нь сулардаг: 폐 нь «пэ» шиг сонсогдоно.",
    },
    { kind: "cards", title: "Сүүлийн дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W5_3 },
    { kind: "game", title: "Бүх үг", make: wordGameIn(D5, W5_ALL, 6) },
    {
      kind: "done",
      title: "«й»-тэй эгшгийг сурлаа",
      lead: "Чи одоо 야구, 여우, 요리, 유리 гэх мэт үгийг уншиж чадна. Дараагийн хичээлд хоёр эгшиг нийлсэн долоон эгшиг сурна.",
      preview: Y_ALL.map((v) => v.say ?? v.big),
      next: { href: "/hangul/6", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 6-р хичээл: хоёр эгшиг нийлсэн долоон эгшиг ───────────── */

const D6 = "/hangul/l6";

const O_1: Item[] = [
  { id: "wa", big: "ㅘ", say: "와", top: "ㅗ + ㅏ", hint: "«уа» шиг", trick: "ㅗ хэлээд тэр дороо ㅏ руу шилжинэ" },
  { id: "wo", big: "ㅝ", say: "워", top: "ㅜ + ㅓ", hint: "«үо» шиг", trick: "ㅜ хэлээд тэр дороо ㅓ руу шилжинэ" },
  { id: "wae", big: "ㅙ", say: "왜", top: "ㅗ + ㅐ", hint: "«уэ» шиг", trick: "ㅗ хэлээд тэр дороо ㅐ руу шилжинэ" },
  { id: "we", big: "ㅞ", say: "웨", top: "ㅜ + ㅔ", hint: "«үэ» шиг", trick: "ㅜ хэлээд тэр дороо ㅔ руу шилжинэ" },
];
const O_2: Item[] = [
  { id: "oe", big: "ㅚ", say: "외", top: "ㅗ + ㅣ", hint: "«уэ» шиг", trick: "Бичихдээ ㅗ + ㅣ, хэлэхдээ 웨-тэй адил" },
  { id: "wi", big: "ㅟ", say: "위", top: "ㅜ + ㅣ", hint: "«үй» шиг", trick: "ㅜ хэлээд тэр дороо ㅣ руу шилжинэ" },
  { id: "ui", big: "ㅢ", say: "의", top: "ㅡ + ㅣ", hint: "«өй» шиг", trick: "ㅡ хэлээд тэр дороо ㅣ руу шилжинэ" },
];
const O_ALL = [...O_1, ...O_2];
const SAME_WE = [["wae", "we", "oe"]];

const W6_1: Item[] = [
  { id: "w-gwaja", big: "과자", hint: "жигнэмэг", pic: "🍪" },
  { id: "w-hwaga", big: "화가", hint: "зураач", pic: "🎨" },
  { id: "w-mwo", big: "뭐", hint: "юу" },
  { id: "w-syawo", big: "샤워", hint: "шүршүүр", pic: "🚿" },
];
const W6_2: Item[] = [
  { id: "w-dwaeji", big: "돼지", hint: "гахай", pic: "🐷" },
  { id: "w-wae", big: "왜", hint: "яагаад" },
  { id: "w-weiteo", big: "웨이터", hint: "зөөгч" },
  { id: "w-seuweteo", big: "스웨터", hint: "ноосон цамц", pic: "🧶" },
];
const W6_3: Item[] = [
  { id: "w-noe", big: "뇌", hint: "тархи", pic: "🧠" },
  { id: "w-hoesa", big: "회사", hint: "компани", pic: "🏢" },
  { id: "w-gwi", big: "귀", hint: "чих", pic: "👂" },
  { id: "w-jwi", big: "쥐", hint: "хулгана", pic: "🐭" },
  { id: "w-uisa", big: "의사", hint: "эмч", pic: "🧑‍⚕️" },
  { id: "w-uija", big: "의자", hint: "сандал", pic: "🪑" },
];
const W6_ALL = [...W6_1, ...W6_2, ...W6_3];

const LESSON_6: Lesson = {
  id: "6",
  audioDir: D6,
  stages: [
    {
      kind: "intro",
      title: "Нийлсэн долоон эгшиг",
      lead: "Хоёр эгшгийг зэрэгцүүлж бичээд нэг амьсгаагаар хурдан хэлнэ. Өнөөдөр долоон эгшиг, арван дөрвөн үг. Үүгээр эгшиг дуусна.",
      preview: O_ALL.map((v) => v.big),
    },
    {
      kind: "story",
      title: "Хоёр эгшиг нийлнэ",
      panels: [
        {
          glyph: "ㅗ + ㅏ → ㅘ",
          title: "Хоёрыг хурдан хэлбэл нэг болно",
          text: "Шинэ хэлбэр байхгүй. Хэвтээ эгшгийг зүүн талд, босоо эгшгийг баруун талд нь бичнэ. Эхнийхийг богинохон хэлээд хоёр дахь руу шилжинэ.",
        },
        {
          glyph: "ㅗ+ㅏ   ㅜ+ㅓ",
          title: "Эр эгшиг эртэйгээ, эм эгшиг эмтэйгээ",
          text: "Монгол хэлний эр, эм эгшиг шиг солонгос эгшиг ч хоёр бүлэгтэй. ㅗ нь ㅏ-тай, ㅜ нь ㅓ-тэй л нийлнэ. Тиймээс ㅗ+ㅓ гэсэн үсэг байхгүй.",
        },
      ],
    },
    {
      kind: "cards",
      title: "ㅘ ㅝ ㅙ ㅞ",
      lead: "Эхний эгшгээр уруулаа дугуйлаад шууд хоёр дахь руу шилж. Дарж сонс.",
      items: O_1,
      note: "ㅙ ㅞ хоёр бараг адилхан дуудагддаг.",
    },
    {
      kind: "game",
      title: "Сонсоод ол",
      make: () =>
        hearRounds({ dir: D6, ask: "Сонсоод үсгээ ол", pool: O_1, count: 6, choices: 3, option: jamo, apart: SAME_WE }),
    },
    { kind: "cards", title: "Дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W6_1 },
    { kind: "cards", title: "Дахиад дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W6_2 },
    { kind: "game", title: "Үгээ тань", make: wordGameIn(D6, [...W6_1, ...W6_2], 5) },
    {
      kind: "cards",
      title: "ㅚ ㅟ ㅢ",
      lead: "Гурвуулаа ㅣ-ээр төгсөнө. Дарж сонс.",
      items: O_2,
      note: "ㅚ нь ㅙ ㅞ-тэй бараг адил дуудагдана. ㅢ нь гийгүүлэгчийн ард орвол зүгээр ㅣ болно: 희 нь «хи».",
    },
    {
      kind: "game",
      title: "Долуулаа",
      make: () =>
        hearRounds({ dir: D6, ask: "Сонсоод үсгээ ол", pool: O_ALL, count: 8, choices: 4, option: jamo, apart: SAME_WE }),
    },
    { kind: "cards", title: "Сүүлийн зургаан үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W6_3 },
    { kind: "game", title: "Бүх үг", make: wordGameIn(D6, W6_ALL, 6) },
    {
      kind: "done",
      title: "Бүх эгшгийг сурлаа",
      lead: "Солонгос хэлний хорин нэгэн эгшиг, арван есөн гийгүүлэгчийг чи бүгдийг үзлээ. Дараагийн хичээлд үеийн доор суудаг дэвсгэр үсэг сурна.",
      preview: O_ALL.map((v) => v.say ?? v.big),
      next: { href: "/hangul/7", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 7-р хичээл: дэвсгэр үсэг 1 (ㅁ ㅇ ㄴ ㄹ) ───────────── */

const D7 = "/hangul/l7";

/** Үе угсрах: дээд хэсэг + дэвсгэр = бүтэн үе. id нь дууны файл. */
type Built = { id: string; top: string; under: string; whole: string };

const B7_A: Built[] = [
  { id: "dam", top: "다", under: "ㅁ", whole: "담" },
  { id: "gam", top: "가", under: "ㅁ", whole: "감" },
  { id: "mom", top: "모", under: "ㅁ", whole: "몸" },
  { id: "gom", top: "고", under: "ㅁ", whole: "곰" },
  { id: "seong", top: "서", under: "ㅇ", whole: "성" },
  { id: "sang", top: "사", under: "ㅇ", whole: "상" },
  { id: "gong", top: "고", under: "ㅇ", whole: "공" },
];
const B7_B: Built[] = [
  { id: "don", top: "도", under: "ㄴ", whole: "돈" },
  { id: "nun", top: "누", under: "ㄴ", whole: "눈" },
  { id: "mul", top: "무", under: "ㄹ", whole: "물" },
  { id: "gil", top: "기", under: "ㄹ", whole: "길" },
  { id: "pal", top: "파", under: "ㄹ", whole: "팔" },
  { id: "bal", top: "바", under: "ㄹ", whole: "발" },
];

/** Сонсоод дээд хэсгийн доор аль дэвсгэрийг суулгахыг ол. */
function buildRoundsFor(dir: string, pool: Built[], unders: string[], count: number): Round[] {
  const order = shuffle(pool);
  return Array.from({ length: count }, (_, i) => order[i % order.length]).map((b) => ({
    audio: `${dir}/${b.id}.mp3${AUDIO_V}`,
    hear: true,
    show: `${b.top} + ?`,
    reveal: b.whole,
    ask: "Сонсоод дэвсгэрийг нь ол",
    options: unders.map((u) => ({ key: u, big: u })),
    answer: b.under,
  }));
}

const P7_1: Item[] = [
  { id: "gam", art: "m", big: "감", top: "가 + ㅁ", hint: "«м»-ээр төгсөнө", trick: "Уруулаа нийлүүлээд зогсоно" },
  { id: "seong", art: "ng", big: "성", top: "서 + ㅇ", hint: "хамрын «н»", trick: "Доор орсон ㅇ дуугарна. Хэл юунд ч хүрэхгүй, хамраар гарна" },
];
const P7_2: Item[] = [
  { id: "don", art: "n", big: "돈", top: "도 + ㄴ", hint: "хэлний «н»", trick: "Хэлний үзүүр дээд буйланд хүрээд зогсоно" },
  { id: "mul", art: "r", big: "물", top: "무 + ㄹ", hint: "«л»-ээр төгсөнө", trick: "Дэвсгэрт орсон ㄹ нь «р» биш «л» болно" },
];

const W7_1: Item[] = [
  { id: "gom", big: "곰", hint: "баавгай", pic: "🐻" },
  { id: "w-geurim", big: "그림", hint: "зураг", pic: "🖼️" },
  { id: "w-goyangi", big: "고양이", hint: "муур", pic: "🐱" },
  { id: "w-bihaenggi", big: "비행기", hint: "онгоц", pic: "✈️" },
];
const W7_2: Item[] = [
  { id: "nun", big: "눈", hint: "нүд", pic: "👁️" },
  { id: "w-usan", big: "우산", hint: "шүхэр", pic: "☂️" },
  { id: "bal", big: "발", hint: "тавхай", pic: "🦶" },
  { id: "w-eolgul", big: "얼굴", hint: "нүүр" },
];
const W7_3: Item[] = [
  { id: "mul", big: "물", hint: "ус", pic: "💧" },
  { id: "don", big: "돈", hint: "мөнгө", pic: "💰" },
  { id: "gil", big: "길", hint: "зам" },
  { id: "w-chingu", big: "친구", hint: "найз", pic: "🤝" },
];
const W7_ALL = [...W7_1, ...W7_2, ...W7_3];

const LESSON_7: Lesson = {
  id: "7",
  audioDir: D7,
  stages: [
    {
      kind: "intro",
      title: "Дэвсгэр үсэг",
      lead: "Одоог хүртэл үе бүр гийгүүлэгч, эгшиг хоёроос бүтэж байсан. Одоо доор нь гурав дахь үсэг сууна. Шинэ үсэг байхгүй, мэддэг үсгээ доор нь тавина.",
      preview: ["ㅁ", "ㅇ", "ㄴ", "ㄹ"],
    },
    {
      kind: "story",
      title: "Хоёр давхар байшин",
      panels: [
        {
          glyph: "가 + ㅁ → 감",
          title: "Доод давхарт нэг үсэг",
          text: "Үеийг байшин гэж бод. Дээд давхарт гийгүүлэгч, эгшиг хоёр суудаг. Доод давхарт дахиад нэг гийгүүлэгч сууж болно. Үүнийг 받침 буюу дэвсгэр гэдэг. Дээрээс доош уншина: г, а, м.",
        },
        {
          glyph: "아 · 앙",
          title: "ㅇ хоёр үүрэгтэй",
          text: "Дээр байхдаа ㅇ чимээгүй бөмбөг. Доор орвол дуугарна: «ан, он» гэхэд гардаг хамрын «н». Хэл юунд ч хүрэхгүй.",
        },
      ],
    },
    {
      kind: "cards",
      title: "ㅁ ㅇ",
      lead: "Дээд хэсгийг уншаад, төгсгөлд нь доод үсгийг нэм. Дарж сонс.",
      items: P7_1,
    },
    { kind: "game", title: "Үе угсар", make: () => buildRoundsFor(D7, B7_A, ["ㅁ", "ㅇ"], 7) },
    { kind: "cards", title: "Дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W7_1 },
    { kind: "game", title: "Үгээ тань", make: wordGameIn(D7, W7_1, 4) },
    {
      kind: "cards",
      title: "ㄴ ㄹ",
      lead: "Хоёулаа хэлний үсэг. Дарж сонс.",
      items: P7_2,
      note: "ㄴ, ㅇ хоёрыг ялга: ㄴ-д хэлний үзүүр дээшээ хүрнэ, ㅇ-д хэл хүрэхгүй.",
    },
    {
      kind: "game",
      title: "Үе угсар",
      make: () => buildRoundsFor(D7, [...B7_A, ...B7_B], ["ㅁ", "ㅇ", "ㄴ", "ㄹ"], 10),
    },
    { kind: "cards", title: "Дахиад дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W7_2 },
    { kind: "cards", title: "Өдөр тутмын дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W7_3 },
    { kind: "game", title: "Бүх үг", make: wordGameIn(D7, W7_ALL, 6) },
    {
      kind: "done",
      title: "Дэвсгэр үсгийг эхэллээ",
      lead: "Чи одоо 곰, 눈, 물, 친구 гэх мэт гурван үсэгтэй үе уншиж чадна. Дараагийн хичээлд огцом таслагддаг дэвсгэр сурна.",
      preview: ["감", "성", "돈", "물"],
      next: { href: "/hangul/8", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 8-р хичээл: дэвсгэр үсэг 2 ([ㄱ] [ㅂ] [ㄷ]) ───────────── */

const D8 = "/hangul/l8";

const P8: Item[] = [
  { id: "sok", art: "g", big: "속", top: "ㄱ ㅋ ㄲ", hint: "«к» гэж таслана", trick: "Хэлний угаар хоолойгоо таглаад тэндээ зогс. Хий гаргахгүй" },
  { id: "jip", art: "m", big: "집", top: "ㅂ ㅍ", hint: "«п» гэж таслана", trick: "Уруулаа нийлүүлээд нээлгүй зогс" },
  { id: "got", art: "d", big: "곧", top: "ㄷ ㅌ ㅅ ㅆ ㅈ ㅊ ㅎ", hint: "«т» гэж таслана", trick: "Хэлээ дээд буйланд наагаад тэндээ зогс" },
];

const W8_1: Item[] = [
  { id: "w-chaek", big: "책", hint: "ном", pic: "📚" },
  { id: "w-subak", big: "수박", hint: "тарвас", pic: "🍉" },
  { id: "w-bueok", big: "부엌", hint: "гал тогоо" },
  { id: "w-naksi", big: "낚시", hint: "загасчлал", pic: "🎣" },
];
const W8_2: Item[] = [
  { id: "w-keop", big: "컵", hint: "аяга", pic: "🥤" },
  { id: "w-mureup", big: "무릎", hint: "өвдөг" },
  { id: "w-ip", big: "입", hint: "ам", pic: "👄" },
  { id: "w-ip2", big: "잎", hint: "навч", pic: "🍃" },
];
const W8_3: Item[] = [
  { id: "w-ot", big: "옷", hint: "хувцас", pic: "👕" },
  { id: "w-kkot", big: "꽃", hint: "цэцэг", pic: "🌸" },
  { id: "w-beoseot", big: "버섯", hint: "мөөг", pic: "🍄" },
  { id: "w-sutgarak", big: "숟가락", hint: "халбага", pic: "🥄" },
];
const W8_ALL = [...W8_1, ...W8_2, ...W8_3];

/** Үгийн төгсгөл аль авиагаар таслагдахыг ол. */
const ENDS: { id: string; word: string; end: "k" | "p" | "t" }[] = [
  { id: "w-chaek", word: "책", end: "k" },
  { id: "w-bueok", word: "부엌", end: "k" },
  { id: "sok", word: "속", end: "k" },
  { id: "w-subak", word: "수박", end: "k" },
  { id: "w-keop", word: "컵", end: "p" },
  { id: "w-mureup", word: "무릎", end: "p" },
  { id: "w-ip2", word: "잎", end: "p" },
  { id: "jip", word: "집", end: "p" },
  { id: "w-ot", word: "옷", end: "t" },
  { id: "w-kkot", word: "꽃", end: "t" },
  { id: "w-beoseot", word: "버섯", end: "t" },
  { id: "mit", word: "밑", end: "t" },
  { id: "got", word: "곧", end: "t" },
];
function endRounds(count: number): Round[] {
  return shuffle(ENDS)
    .slice(0, count)
    .map((e) => ({
      audio: `${D8}/${e.id}.mp3${AUDIO_V}`,
      hear: true,
      show: e.word,
      ask: "Төгсгөл нь аль авиагаар таслагдах вэ?",
      options: [
        { key: "k", big: "ㄱ", small: "«к»" },
        { key: "p", big: "ㅂ", small: "«п»" },
        { key: "t", big: "ㄷ", small: "«т»" },
      ],
      answer: e.end,
    }));
}

const LESSON_8: Lesson = {
  id: "8",
  audioDir: D8,
  stages: [
    {
      kind: "intro",
      title: "Огцом таслагддаг дэвсгэр",
      lead: "Доод давхарт ямар ч гийгүүлэгч сууж болно. Гэхдээ дуудахдаа ердөө гурван янзаар л таслагдана. Өнөөдөр тэр гурвыг сурна.",
      preview: ["ㄱ", "ㅂ", "ㄷ"],
    },
    {
      kind: "story",
      title: "Бичихдээ олон, хэлэхдээ долоо",
      panels: [
        {
          glyph: "악 = 앜 = 앆",
          title: "Доор орвол адилхан сонсогдоно",
          text: "Дэвсгэрт суусан гийгүүлэгч хий гаргаж амждаггүй, амаа хаагаад тэндээ зогсдог. Тиймээс ㄱ ㅋ ㄲ гурвуулаа доор орвол адилхан «к» гэж таслагдана.",
        },
        {
          glyph: "ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅇ",
          title: "Долоохон төгсгөл",
          text: "Дэвсгэрт ердөө долоон авиа л сонсогдоно. Дөрвийг нь өмнөх хичээлд үзсэн: ㅁ ㅇ ㄴ ㄹ. Үлдсэн гурав нь ㄱ, ㅂ, ㄷ.",
        },
      ],
    },
    {
      kind: "cards",
      title: "Гурван төгсгөл",
      lead: "Карт бүрийн дээд талд тэгж таслагддаг үсгүүд байна. Дарж сонс. Төгсгөлд нь хий гаргахгүй.",
      items: P8,
    },
    {
      kind: "twins",
      title: "Бичлэг өөр, дуудлага адил",
      lead: "Дарж сонс. Хоёр өөр үг дараалж хэлэгдэнэ.",
      pairs: [{ id: "p-ip-ip", pair: "입 · 잎", tip: "Ам, навч. Бичихдээ ㅂ, ㅍ. Хэлэхдээ яг адилхан." }],
    },
    { kind: "cards", title: "ㄱ бүлгийн дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W8_1, note: "낚시 нь [낙씨] гэж дуудагдана." },
    { kind: "cards", title: "ㅂ бүлгийн дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W8_2 },
    { kind: "game", title: "Аль төгсгөл вэ", make: () => endRounds(8) },
    { kind: "cards", title: "ㄷ бүлгийн дөрвөн үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W8_3, note: "숟가락 нь [숟까락] гэж дуудагдана." },
    { kind: "game", title: "Аль төгсгөл вэ", make: () => endRounds(10) },
    { kind: "game", title: "Бүх үг", make: wordGameIn(D8, W8_ALL.filter((w) => w.id !== "w-ip2"), 6) },
    {
      kind: "done",
      title: "Долоон төгсгөлийг сурлаа",
      lead: "Одоо чи ямар ч дэвсгэртэй үеийг уншиж чадна. Дараагийн хичээлд хоёр үсэгтэй давхар дэвсгэр сурна.",
      preview: ["책", "컵", "옷", "꽃"],
      next: { href: "/hangul/9", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 9-р хичээл: давхар дэвсгэр ───────────── */

const D9 = "/hangul/l9";

/** Үгийг харуулаад сонсгож, өгсөн сонголтоос зөвийг олуулна. */
export type Choice = { id?: string; show: string; options: string[]; answer: string };
export function choiceRounds(dir: string, ask: string, pool: Choice[], count: number): Round[] {
  return shuffle(pool)
    .slice(0, count)
    .map((c) => ({
      audio: c.id ? `${dir}/${c.id}.mp3${AUDIO_V}` : undefined,
      hear: Boolean(c.id),
      show: c.show,
      ask,
      options: shuffle(c.options).map((o) => ({ key: o, big: o })),
      answer: c.answer,
    }));
}

const P9_1: Item[] = [
  { id: "dak", big: "닭", top: "ㄹ + ㄱ", hint: "[닥] гэж уншина", trick: "ㄺ: баруун талын ㄱ дуугарна" },
  { id: "yeodeol", big: "여덟", top: "ㄹ + ㅂ", hint: "[여덜] гэж уншина", trick: "ㄼ: зүүн талын ㄹ дуугарна" },
  { id: "kkeulta", big: "끓다", top: "ㄹ + ㅎ", hint: "[끌타] гэж уншина", trick: "ㅀ: ㄹ дуугарна, ㅎ нь дараагийн ㄷ-г хийтэй болгоно" },
];
const P9_2: Item[] = [
  { id: "gap", big: "값", top: "ㅂ + ㅅ", hint: "[갑] гэж уншина", trick: "ㅄ: зүүн талын ㅂ дуугарна" },
  { id: "anda", big: "앉다", top: "ㄴ + ㅈ", hint: "[안따] гэж уншина", trick: "ㄵ: зүүн талын ㄴ дуугарна" },
  { id: "manta", big: "많다", top: "ㄴ + ㅎ", hint: "[만타] гэж уншина", trick: "ㄶ: ㄴ дуугарна, ㅎ нь дараагийн ㄷ-г хийтэй болгоно" },
];

const WHICH9: Choice[] = [
  { id: "dak", show: "닭", options: ["ㄹ", "ㄱ"], answer: "ㄱ" },
  { id: "heuk", show: "흙", options: ["ㄹ", "ㄱ"], answer: "ㄱ" },
  { id: "ikda", show: "읽다", options: ["ㄹ", "ㄱ"], answer: "ㄱ" },
  { id: "yeodeol", show: "여덟", options: ["ㄹ", "ㅂ"], answer: "ㄹ" },
  { id: "jjalda", show: "짧다", options: ["ㄹ", "ㅂ"], answer: "ㄹ" },
  { id: "kkeulta", show: "끓다", options: ["ㄹ", "ㅎ"], answer: "ㄹ" },
  { id: "silta", show: "싫다", options: ["ㄹ", "ㅎ"], answer: "ㄹ" },
  { id: "gap", show: "값", options: ["ㅂ", "ㅅ"], answer: "ㅂ" },
  { id: "eopda", show: "없다", options: ["ㅂ", "ㅅ"], answer: "ㅂ" },
  { id: "anda", show: "앉다", options: ["ㄴ", "ㅈ"], answer: "ㄴ" },
  { id: "eonda", show: "얹다", options: ["ㄴ", "ㅈ"], answer: "ㄴ" },
  { id: "manta", show: "많다", options: ["ㄴ", "ㅎ"], answer: "ㄴ" },
  { id: "kkeunta", show: "끊다", options: ["ㄴ", "ㅎ"], answer: "ㄴ" },
];

const W9_1: Item[] = [
  { id: "dak", big: "닭", hint: "тахиа", pic: "🐔" },
  { id: "ikda", big: "읽다", hint: "унших", pic: "📖" },
  { id: "yeodeol", big: "여덟", hint: "найм", pic: "8" },
  { id: "jjalda", big: "짧다", hint: "богино" },
  { id: "kkeulta", big: "끓다", hint: "буцлах", pic: "♨️" },
  { id: "silta", big: "싫다", hint: "дургүй" },
];
const W9_2: Item[] = [
  { id: "gap", big: "값", hint: "үнэ", pic: "🏷️" },
  { id: "eopda", big: "없다", hint: "байхгүй" },
  { id: "anda", big: "앉다", hint: "суух", pic: "🪑" },
  { id: "eonda", big: "얹다", hint: "дээр нь тавих" },
  { id: "manta", big: "많다", hint: "их, олон" },
  { id: "kkeunta", big: "끊다", hint: "таслах", pic: "✂️" },
];
const W9_ALL = [...W9_1, ...W9_2];

const LESSON_9: Lesson = {
  id: "9",
  audioDir: D9,
  stages: [
    {
      kind: "intro",
      title: "Давхар дэвсгэр",
      lead: "Зарим үеийн доод давхарт хоёр гийгүүлэгч зэрэг суудаг. Бичихдээ хоёуланг бичнэ, хэлэхдээ нэгийг нь л хэлнэ. Өнөөдөр зургаан хос.",
      preview: ["ㄺ", "ㄼ", "ㅀ", "ㅄ", "ㄵ", "ㄶ"],
    },
    {
      kind: "story",
      title: "Хоёр суугаад нэг нь дуугарна",
      panels: [
        {
          glyph: "다 + ㄺ → 닭",
          title: "Нэг нь л дуугарна",
          text: "Доод давхарт хоёр үсэг багтсан ч нэг амьсгаагаар хоёуланг хэлж болдоггүй. Тиймээс нэг нь л сонсогдоно. 닭 гэж бичээд [닥] гэж уншина.",
        },
        {
          glyph: "ㄺ   ㄼ ㅀ ㅄ ㄵ ㄶ",
          title: "Аль нь дуугарах вэ",
          text: "Өнөөдрийн зургаагаас ганц ㄺ-д баруун талынх нь дуугарна. Бусад тавд нь зүүн талынх нь дуугарна. Нөгөө үсэг нь алга болдоггүй: дараагийн хичээлд эргэж гарч ирнэ.",
        },
      ],
    },
    { kind: "cards", title: "ㄺ ㄼ ㅀ", lead: "Карт дээр яаж уншихыг хаалтанд бичсэн. Дарж сонс.", items: P9_1 },
    { kind: "game", title: "Аль нь дуугарав", make: () => choiceRounds(D9, "Аль үсэг нь дуугарч байна вэ?", WHICH9.slice(0, 7), 7) },
    { kind: "cards", title: "Зургаан үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W9_1 },
    { kind: "game", title: "Үгээ тань", make: wordGameIn(D9, W9_1, 4) },
    { kind: "cards", title: "ㅄ ㄵ ㄶ", lead: "Гурвууланд нь зүүн талынх нь дуугарна. Дарж сонс.", items: P9_2 },
    { kind: "game", title: "Аль нь дуугарав", make: () => choiceRounds(D9, "Аль үсэг нь дуугарч байна вэ?", WHICH9, 10) },
    { kind: "cards", title: "Дахиад зургаан үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W9_2 },
    { kind: "game", title: "Бүх үг", make: wordGameIn(D9, W9_ALL, 6) },
    {
      kind: "done",
      title: "Давхар дэвсгэрийг сурлаа",
      lead: "Чи одоо 닭, 값, 여덟, 없다 гэх мэт үгийг зөв уншиж чадна. Дараагийн хичээлд дэвсгэр үсэг дараагийн үе рүү нүүдгийг сурна.",
      preview: ["닭", "값", "앉다", "많다"],
      next: { href: "/hangul/10", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 10-р хичээл: дэвсгэр дараагийн үе рүү нүүнэ ───────────── */

const D10 = "/hangul/l10";

const W10_1: Item[] = [
  { id: "hangugeo", big: "한국어", top: "[한구거]", hint: "солонгос хэл", pic: "🇰🇷" },
  { id: "eumak", big: "음악", top: "[으막]", hint: "хөгжим", pic: "🎵" },
  { id: "joreop", big: "졸업", top: "[조럽]", hint: "төгсөлт", pic: "🎓" },
  { id: "woryoil", big: "월요일", top: "[워료일]", hint: "даваа гараг" },
];
const W10_2: Item[] = [
  { id: "useoyo", big: "웃어요", top: "[우서요]", hint: "инээж байна", pic: "😄" },
  { id: "ibeoyo", big: "입어요", top: "[이버요]", hint: "өмсөж байна", pic: "👕" },
  { id: "meogeoyo", big: "먹어요", top: "[머거요]", hint: "идэж байна", pic: "🍚" },
  { id: "masisseoyo", big: "맛있어요", top: "[마시써요]", hint: "амттай", pic: "😋" },
];
const W10_3: Item[] = [
  { id: "ilgeoyo", big: "읽어요", top: "[일거요]", hint: "уншиж байна", pic: "📖" },
  { id: "jjalbayo", big: "짧아요", top: "[짤바요]", hint: "богино" },
  { id: "eopseoyo", big: "없어요", top: "[업써요]", hint: "байхгүй" },
  { id: "anjayo", big: "앉아요", top: "[안자요]", hint: "сууж байна", pic: "🪑" },
];
const W10_4: Item[] = [
  { id: "joayo", big: "좋아요", top: "[조아요]", hint: "сайн, таалагдаж байна", pic: "👍" },
  { id: "manayo", big: "많아요", top: "[마나요]", hint: "их байна" },
  { id: "sireoyo", big: "싫어요", top: "[시러요]", hint: "дургүй" },
  { id: "kkeureoyo", big: "끓어요", top: "[끄러요]", hint: "буцалж байна", pic: "♨️" },
];
const W10_ALL = [...W10_1, ...W10_2, ...W10_3, ...W10_4];

/** Бичсэнийг хараад яаж дуудагдахыг ол. Буруу сонголт нь түгээмэл буруу уншлага (нүүлгээгүй, эсвэл буруу үсгийг нүүлгэсэн). */
const SAY10: Choice[] = [
  { id: "hangugeo", show: "한국어", options: ["한구거", "한국어"], answer: "한구거" },
  { id: "eumak", show: "음악", options: ["으막", "음악"], answer: "으막" },
  { id: "joreop", show: "졸업", options: ["조럽", "졸업"], answer: "조럽" },
  { id: "woryoil", show: "월요일", options: ["워료일", "월요일"], answer: "워료일" },
  { id: "useoyo", show: "웃어요", options: ["우서요", "우더요"], answer: "우서요" },
  { id: "ibeoyo", show: "입어요", options: ["이버요", "입어요"], answer: "이버요" },
  { id: "meogeoyo", show: "먹어요", options: ["머거요", "먹어요"], answer: "머거요" },
  { id: "masisseoyo", show: "맛있어요", options: ["마시써요", "마디더요"], answer: "마시써요" },
  { id: "ilgeoyo", show: "읽어요", options: ["일거요", "익어요"], answer: "일거요" },
  { id: "jjalbayo", show: "짧아요", options: ["짤바요", "짤아요"], answer: "짤바요" },
  { id: "eopseoyo", show: "없어요", options: ["업써요", "업어요"], answer: "업써요" },
  { id: "anjayo", show: "앉아요", options: ["안자요", "안아요"], answer: "안자요" },
  { id: "joayo", show: "좋아요", options: ["조아요", "조하요"], answer: "조아요" },
  { id: "manayo", show: "많아요", options: ["마나요", "만하요"], answer: "마나요" },
  { id: "sireoyo", show: "싫어요", options: ["시러요", "실허요"], answer: "시러요" },
  { id: "kkeureoyo", show: "끓어요", options: ["끄러요", "끌허요"], answer: "끄러요" },
];

const LESSON_10: Lesson = {
  id: "10",
  audioDir: D10,
  stages: [
    {
      kind: "intro",
      title: "Дэвсгэр нүүнэ",
      lead: "Солонгос үг бичсэнээсээ өөр сонсогддог гол шалтгаан энэ. Дэвсгэр үсэг дараагийн үе рүү гулсаж ордог. Нэг дүрэм, арван зургаан үг.",
      preview: ["음", "악", "→", "으", "막"],
    },
    {
      kind: "story",
      title: "Хоосон суудал руу нүүнэ",
      panels: [
        {
          glyph: "음악 → [으막]",
          title: "Чимээгүй ㅇ бол хоосон суудал",
          text: "Дараагийн үе чимээгүй ㅇ-ээр эхэлж байвал тэр суудал хоосон гэсэн үг. Өмнөх үеийн дэвсгэр тийш нүүж суугаад эгшигтэй нь хамт дуугарна.",
        },
        {
          glyph: "읽어요 → [일거요]",
          title: "Давхар дэвсгэрээс нэг нь нүүнэ",
          text: "Өмнөх хичээлд дуугараагүй үлдсэн үсэг энд гарч ирнэ. Хоёр үсгийн баруун талынх нь нүүж, зүүн талынх нь байрандаа үлдэнэ.",
        },
        {
          glyph: "좋아요 → [조아요]",
          title: "ㅎ бол алга болно",
          text: "Дэвсгэрийн ㅎ эгшгийн өмнө дуугардаггүй. 좋아요 нь [조아요], 많아요 нь [마나요] болно.",
        },
      ],
    },
    { kind: "cards", title: "Дөрвөн нэр үг", lead: "Хаалтанд яаж дуудагдахыг бичсэн. Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: W10_1 },
    { kind: "cards", title: "Дөрвөн үйл үг", lead: "어요 бол «…ж байна» гэсэн эелдэг төгсгөл. Дарж сонс.", items: W10_2 },
    { kind: "game", title: "Яаж дуудах вэ", make: () => choiceRounds(D10, "Сонсоод яаж дуудагдахыг ол", SAY10.slice(0, 8), 8) },
    { kind: "cards", title: "Давхар дэвсгэртэй дөрөв", lead: "Баруун талын үсэг нь нүүнэ. Дарж сонс.", items: W10_3 },
    { kind: "cards", title: "ㅎ-тэй дөрөв", lead: "ㅎ дуугарахгүй. Дарж сонс.", items: W10_4 },
    { kind: "game", title: "Яаж дуудах вэ", make: () => choiceRounds(D10, "Сонсоод яаж дуудагдахыг ол", SAY10, 12) },
    { kind: "game", title: "Бүх үг", make: wordGameIn(D10, W10_ALL, 6) },
    {
      kind: "done",
      title: "Хангылыг уншиж сурлаа",
      lead: "Үсэг, дэвсгэр, нүүх дүрэм гурвыг мэдэж авлаа. Одоо чи солонгос бичвэрийг өөрөө уншиж чадна. Дараагийн хичээлд ангид хэрэглэдэг хэллэг сурна.",
      preview: ["한", "국", "어"],
      next: { href: "/hangul/11", label: "Дараагийн хичээл" },
    },
  ],
};

/* ───────────── 11, 12-р хичээл: хэллэг ───────────── */

export const phraseMeaning = (x: Item) => ({ big: x.hint, text: true });
export const phraseText = (x: Item) => ({ big: x.big, text: true });

/** Сонсоод утгыг нь ол, дараа нь утгыг нь хараад солонгосоор нь ол. */
export const phraseGame = (dir: string, pool: Item[], count: number) => () => [
  ...hearRounds({ dir, ask: "Сонсоод утгыг нь ол", pool, count, choices: Math.min(pool.length, 4), option: phraseMeaning }),
  ...showRounds({
    dir,
    ask: "Солонгосоор яаж хэлэх вэ?",
    pool,
    count,
    choices: Math.min(pool.length, 3),
    option: phraseText,
    show: (x) => x.hint,
  }),
];

/** Хэлсэн үгэнд тохирох хариуг ол. */
export type Reply = { id: string; say: string; right: string; wrong: string[] };
export function replyRounds(dir: string, pool: Reply[]): Round[] {
  return shuffle(pool).map((r) => ({
    audio: `${dir}/${r.id}.mp3${AUDIO_V}`,
    hear: true,
    show: r.say,
    ask: "Ямар хариу тохирох вэ?",
    options: shuffle([r.right, ...r.wrong]).map((o) => ({ key: o, big: o, text: true })),
    answer: r.right,
  }));
}

const D11 = "/hangul/l11";

const F11_1: Item[] = [
  { id: "boseyo", big: "보세요", hint: "Харна уу", pic: "👀" },
  { id: "deureuseyo", big: "들으세요", hint: "Сонсоно уу", pic: "👂" },
  { id: "ilgeuseyo", big: "읽으세요", hint: "Уншина уу", pic: "📖" },
  { id: "sseuseyo", big: "쓰세요", hint: "Бичнэ үү", pic: "✍️" },
];
const F11_2: Item[] = [
  { id: "malhaseyo", big: "말하세요", hint: "Хэлнэ үү", pic: "🗣️" },
  { id: "iyagihaseyo", big: "이야기하세요", hint: "Ярилцана уу", pic: "💬" },
  { id: "ttarahaseyo", big: "따라 하세요", hint: "Дагаж хэлнэ үү", pic: "🔁" },
  { id: "joayo", big: "좋아요", hint: "Сайн байна", pic: "👍" },
  { id: "jalhaesseoyo", big: "잘했어요", hint: "Сайн байлаа", pic: "👏" },
  { id: "swiseyo", big: "쉬세요", hint: "Амарна уу", pic: "☕" },
];
const F11_3: Item[] = [
  { id: "jilmun", big: "질문이 있어요?", hint: "Асуулт байна уу?" },
  { id: "ne-isseoyo", big: "네, 있어요.", hint: "Тийм, байна." },
  { id: "aniyo-eopseoyo", big: "아니요, 없어요.", hint: "Үгүй, байхгүй." },
  { id: "algesseoyo", big: "알겠어요?", hint: "Ойлгосон уу?" },
  { id: "ne-algesseoyo", big: "네, 알겠어요.", hint: "Тийм, ойлголоо." },
  { id: "aniyo-moreugesseoyo", big: "아니요, 모르겠어요.", hint: "Үгүй, ойлгосонгүй." },
];

const LESSON_11: Lesson = {
  id: "11",
  audioDir: D11,
  stages: [
    {
      kind: "intro",
      title: "Ангийн хэллэг",
      lead: "Одоо уншиж чаддаг болсон тул бүтэн хэллэг сурна. Солонгос хэлний хичээл дээр багш хамгийн их хэлдэг арван зургаан хэллэг.",
      preview: ["보", "세", "요"],
    },
    {
      kind: "story",
      title: "세요 гэж төгсвөл хүсэлт",
      panels: [
        {
          glyph: "보 + 세요",
          title: "«…на уу» гэсэн эелдэг хүсэлт",
          text: "Үйл үгийн ард 세요 залгавал хүндэтгэлтэй хүсэлт болно. 보세요 бол «харна уу», 쓰세요 бол «бичнэ үү». Багш энэ хэлбэрээр л даалгавар өгдөг.",
        },
        {
          glyph: "네 · 아니요",
          title: "Тийм ба үгүй",
          text: "네 бол «тийм», 아니요 бол «үгүй». Асуултын хариуг энэ хоёрын аль нэгээр эхэлнэ.",
        },
      ],
    },
    { kind: "phrases", title: "Дөрвөн үйлдэл", lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: F11_1 },
    { kind: "game", title: "Багш юу гэв", make: phraseGame(D11, F11_1, 4) },
    { kind: "phrases", title: "Хичээл дээр", lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: F11_2 },
    { kind: "game", title: "Багш юу гэв", make: phraseGame(D11, [...F11_1, ...F11_2], 6) },
    {
      kind: "phrases",
      title: "Асуулт, хариулт",
      lead: "Багш асууна, чи хариулна. Мөр бүрийг дарж сонс.",
      items: F11_3,
      note: "없어요 нь [업써요], 있어요 нь [이써요] гэж дуудагдана. Өмнөх хичээлийн нүүх дүрэм.",
    },
    {
      kind: "game",
      title: "Хариул",
      make: () =>
        replyRounds(D11, [
          { id: "jilmun", say: "질문이 있어요?", right: "네, 있어요.", wrong: ["네, 알겠어요.", "쉬세요."] },
          { id: "jilmun", say: "질문이 있어요?", right: "아니요, 없어요.", wrong: ["아니요, 모르겠어요.", "보세요."] },
          { id: "algesseoyo", say: "알겠어요?", right: "네, 알겠어요.", wrong: ["네, 있어요.", "쓰세요."] },
          { id: "algesseoyo", say: "알겠어요?", right: "아니요, 모르겠어요.", wrong: ["아니요, 없어요.", "좋아요."] },
        ]),
    },
    { kind: "game", title: "Бүх хэллэг", make: phraseGame(D11, [...F11_1, ...F11_2, ...F11_3], 6) },
    {
      kind: "done",
      title: "Ангийн хэллэгийг сурлаа",
      lead: "Одоо солонгос хэлний хичээл дээр багшийн хэлснийг ойлгоно. Дараагийн хичээлд мэндчилгээ, талархал, уучлал гуйх хэллэг сурна.",
      preview: ["네", "좋", "아", "요"],
      next: { href: "/hangul/12", label: "Дараагийн хичээл" },
    },
  ],
};

const D12 = "/hangul/l12";

const F12_1: Item[] = [
  { id: "annyeonghaseyo", big: "안녕하세요?", hint: "Сайн байна уу?", trick: "Хэнд ч, хэзээ ч хэлж болно" },
  { id: "annyeonghasimnikka", big: "안녕하십니까?", hint: "Сайн байна уу?", trick: "Албан ёсны" },
  { id: "annyeong", big: "안녕?", hint: "Сайн уу?", trick: "Найз, дүүдээ" },
  { id: "cheoeum", big: "처음 뵙겠습니다.", hint: "Танилцъя.", trick: "Анх уулзахад" },
  { id: "mannaseo", big: "만나서 반갑습니다.", hint: "Танилцсандаа таатай байна." },
  { id: "bangawoyo", big: "반가워요.", hint: "Таатай байна." },
];
const F12_2: Item[] = [
  { id: "sillyehamnida", big: "실례합니다.", hint: "Саад болсонд уучлаарай.", trick: "Хүнээс юм асуух, хажуугаар нь өнгөрөхийн өмнө" },
  { id: "gamsahamnida", big: "감사합니다.", hint: "Баярлалаа.", trick: "Хүндэтгэлтэй" },
  { id: "gomapseumnida", big: "고맙습니다.", hint: "Баярлалаа.", trick: "Хүндэтгэлтэй" },
  { id: "gomawoyo", big: "고마워요.", hint: "Баярлалаа.", trick: "Дотно" },
  { id: "animnida", big: "아닙니다.", hint: "Зүгээр ээ.", trick: "Талархалд хариулах" },
  { id: "anieyo", big: "아니에요.", hint: "Зүгээр зүгээр.", trick: "Талархалд хариулах" },
  { id: "byeolmalsseumeuryo", big: "별말씀을요.", hint: "Юу гэж дээ.", trick: "Талархалд хариулах" },
];
const F12_3: Item[] = [
  { id: "joesonghamnida", big: "죄송합니다.", hint: "Уучлаарай.", trick: "Буруу зүйл хийсэн үед, хүндэтгэлтэй" },
  { id: "mianhamnida", big: "미안합니다.", hint: "Уучлаарай.", trick: "Арай энгийн" },
  { id: "gwaenchanayo", big: "괜찮아요.", hint: "Зүгээр.", trick: "Уучлал гуйхад хариулах" },
  { id: "masitge-meogeoyo", big: "맛있게 먹어요.", hint: "Сайхан хооллоорой." },
  { id: "jal-meokgetseumnida", big: "잘 먹겠습니다.", hint: "Сайхан идье.", trick: "Хоолны өмнө" },
  { id: "masitge-meogeosseoyo", big: "맛있게 먹었어요?", hint: "Сайхан хооллов уу?" },
  { id: "jal-meogeotseumnida", big: "잘 먹었습니다.", hint: "Сайхан хооллолоо.", trick: "Хоолны дараа" },
  { id: "saengil", big: "생일 축하해요.", hint: "Төрсөн өдрийн мэнд." },
];
const F12_4: Item[] = [
  { id: "annyeonghi-gaseyo", big: "안녕히 가세요.", hint: "Сайн яваарай.", trick: "Явж байгаа хүнд" },
  { id: "annyeonghi-gyeseyo", big: "안녕히 계세요.", hint: "Сайн сууж байгаарай.", trick: "Үлдэж байгаа хүнд" },
  { id: "jal-gayo", big: "잘 가요.", hint: "Сайн яваарай.", trick: "Дотно" },
  { id: "tto-bwayo", big: "또 봐요.", hint: "Дараа уулзъя." },
];
/** Утга нь давхцдаггүй хэллэгүүд — утга олох тоглоомд. */
const F12_QUIZ: Item[] = [
  F12_1[0], F12_1[3], F12_1[4],
  F12_2[0], F12_2[1], F12_2[6],
  F12_3[0], F12_3[2], F12_3[3], F12_3[4], F12_3[6], F12_3[7],
  F12_4[0], F12_4[1], F12_4[3],
];

const LESSON_12: Lesson = {
  id: "12",
  audioDir: D12,
  stages: [
    {
      kind: "intro",
      title: "Мэндчилгээ ба эелдэг үг",
      lead: "Солонгос хүнтэй уулзахад эхний өдрөөс хэрэг болох хорин таван хэллэг: мэндлэх, талархах, уучлал гуйх, хооллох, салах.",
      preview: ["안", "녕"],
    },
    {
      kind: "story",
      title: "Хэнд хэлж байгаагаас төгсгөл нь өөрчлөгдөнө",
      panels: [
        {
          glyph: "습니다 · 요 · —",
          title: "Гурван түвшин",
          text: "습니다, ㅂ니다 гэж төгсвөл албан ёсны. 요 гэж төгсвөл эелдэг боловч энгийн. Юу ч залгахгүй бол найз, дүүдээ хэлнэ. 안녕하십니까, 안녕하세요, 안녕 гурав нэг л мэндчилгээ.",
        },
        {
          glyph: "가세요 · 계세요",
          title: "Салахдаа хоёр өөр үг",
          text: "Явж байгаа хүнд 안녕히 가세요 гэнэ, «сайн яваарай». Үлдэж байгаа хүнд 안녕히 계세요 гэнэ, «сайн байж байгаарай». Хоёулаа явж байвал хоёулаа 가세요 гэнэ.",
        },
      ],
    },
    { kind: "phrases", title: "Мэндлэх, танилцах", lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: F12_1 },
    { kind: "phrases", title: "Талархах", lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: F12_2 },
    {
      kind: "game",
      title: "Хариул",
      make: () =>
        replyRounds(D12, [
          { id: "cheoeum", say: "처음 뵙겠습니다.", right: "만나서 반갑습니다.", wrong: ["아닙니다.", "고마워요."] },
          { id: "gamsahamnida", say: "감사합니다.", right: "아닙니다.", wrong: ["안녕하세요?", "실례합니다."] },
          { id: "gomawoyo", say: "고마워요.", right: "별말씀을요.", wrong: ["반가워요.", "안녕?"] },
          { id: "gomapseumnida", say: "고맙습니다.", right: "아니에요.", wrong: ["처음 뵙겠습니다.", "감사합니다."] },
        ]),
    },
    { kind: "phrases", title: "Уучлал, хоол, баяр", lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: F12_3 },
    { kind: "phrases", title: "Салах", lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: F12_4 },
    {
      kind: "game",
      title: "Хариул",
      make: () =>
        replyRounds(D12, [
          { id: "joesonghamnida", say: "죄송합니다.", right: "괜찮아요.", wrong: ["잘 먹었습니다.", "또 봐요."] },
          { id: "masitge-meogeoyo", say: "맛있게 먹어요.", right: "잘 먹겠습니다.", wrong: ["잘 먹었습니다.", "안녕히 계세요."] },
          { id: "masitge-meogeosseoyo", say: "맛있게 먹었어요?", right: "잘 먹었습니다.", wrong: ["잘 먹겠습니다.", "괜찮아요."] },
          { id: "annyeonghi-gaseyo", say: "안녕히 가세요.", right: "안녕히 계세요.", wrong: ["생일 축하해요.", "죄송합니다."] },
          { id: "gamsahamnida", say: "감사합니다.", right: "아닙니다.", wrong: ["미안합니다.", "잘 가요."] },
        ]),
    },
    { kind: "game", title: "Бүх хэллэг", make: phraseGame(D12, F12_QUIZ, 7) },
    {
      kind: "done",
      title: "Хангылын хэсгийг дуусгалаа",
      lead: "Үсгээ уншдаг, мэндэлж чаддаг боллоо. Одоо сурах бичгийн нэгдүгээр хичээлээс жинхэнэ өгүүлбэр бүтээж эхэлнэ.",
      preview: ["잘", "했", "어", "요"],
      next: { href: "/korean/1/1", label: "Сурах бичгийн 1-р хичээл" },
    },
  ],
};

/**
 * Үсэг заасан карт бүрийн яг ард бичих дасгал суулгана.
 * Үсгийн карт гэдгийг: бүх зүйл нь ганц тэмдэгт бөгөөд `top` (язгуурын тэмдэглэл)-той гэдгээр нь таниа.
 */
function withWriting(lesson: Lesson): Lesson {
  const stages: Stage[] = [];
  for (const stage of lesson.stages) {
    stages.push(stage);
    if (stage.kind !== "cards") continue;
    if (!stage.items.every((item) => item.big.length === 1 && item.top)) continue;
    stages.push({
      kind: "write",
      title: "Бичиж үз",
      lead: "Эхлээд зурлагын дарааллыг хар. Дараа нь бүдэг үсгийг хуруугаараа яг тэр дарааллаар дагаж бич.",
      glyphs: stage.items.map((item) => item.big),
    });
  }
  return { ...lesson, stages };
}

const RAW_LESSONS: Record<string, Lesson> = {
  "1": LESSON_1,
  "2": LESSON_2,
  "3": LESSON_3,
  "4": LESSON_4,
  "5": LESSON_5,
  "6": LESSON_6,
  "7": LESSON_7,
  "8": LESSON_8,
  "9": LESSON_9,
  "10": LESSON_10,
  "11": LESSON_11,
  "12": LESSON_12,
};
export const HANGUL_LESSONS: Record<string, Lesson> = Object.fromEntries(
  Object.entries(RAW_LESSONS).map(([id, lesson]) => [id, withWriting(lesson)])
);
export const HANGUL_LESSON_IDS = Object.keys(HANGUL_LESSONS);

/** Курсийн нүүрэнд харуулах хангылын хичээлийн нэрс. */
export const HANGUL_INDEX: { id: string; title: string }[] = HANGUL_LESSON_IDS.map((id) => {
  const intro = HANGUL_LESSONS[id].stages[0];
  return { id, title: intro.kind === "intro" ? intro.title : `Хичээл ${id}` };
});
