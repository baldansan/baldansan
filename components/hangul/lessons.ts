/**
 * Хангыл — тоглож сурах хичээлүүдийн агуулга.
 * Эх: «세종학당 한국어 입문» (үсэг, үг, дуу). Заах арга нь номоор яг биш:
 * үсэг бүрийг анх яаж үүссэн язгуураар нь тайлбарлаж, тоглоомоор бататгана.
 * Дуу: номын жинхэнэ бичлэгээс тайрсан (public/hangul/l<N>). Зохиомол дуу байхгүй.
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
};

export type Option = { key: string; big: string; small?: string; text?: boolean };
export type Round = { audio?: string; show?: string; ask: string; options: Option[]; answer: string };

export type Stage =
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
  | { kind: "game"; title: string; make: () => Round[] }
  | {
      kind: "rules";
      title: string;
      lead: string;
      rules: { row: string[]; result: string; text: string; items: Item[] }[];
    }
  | { kind: "twins"; title: string; lead: string; pairs: { id: string; pair: string; tip: string }[] }
  | { kind: "done"; title: string; lead: string; preview: string[]; next?: { href: string; label: string } };

export type Lesson = { id: string; audioDir: string; stages: Stage[] };

/** Дууны файлыг сольсон бол энэ тоог ахиулна — утасны хуучин хадгалсан хувилбарыг алгасуулна. */
export const AUDIO_V = "?v=2";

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
};

function pickRounds(spec: PickSpec, prompt: (item: Item) => Pick<Round, "audio" | "show">): Round[] {
  const order = shuffle(spec.pool);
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
  return pickRounds(spec, (item) => ({ audio: `${spec.dir}/${item.id}.mp3${AUDIO_V}` }));
}

/** Хараад сонго (зөв хариулахад дууг нь сонсгоно). */
export function showRounds(spec: PickSpec & { show: (item: Item) => string }): Round[] {
  return pickRounds(spec, (item) => ({ show: spec.show(item), audio: `${spec.dir}/${item.id}.mp3${AUDIO_V}` }));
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
const meaning = (x: Item) => ({ big: x.hint, text: true });
const word = (x: Item) => ({ big: x.big });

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
    },
  ],
};

export const HANGUL_LESSONS: Record<string, Lesson> = { "1": LESSON_1, "2": LESSON_2 };
export const HANGUL_LESSON_IDS = Object.keys(HANGUL_LESSONS);
