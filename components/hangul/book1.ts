/**
 * «세종학당 한국어 1» сурах бичгийн хичээлүүд — хангылын тоглуулагчаар явна.
 * Үг, дүрэм, харилцан ярианы хүрээ нь номынх. Тайлбар, жишээ, дасгал нь өөрсдийнх:
 * солонгос өгүүлбэрийн дарааллыг монгол хэлтэй зэрэгцүүлж заана.
 * Дуу: бүгд scripts/korean/tts.py-аар (Supertonic) үүсгэсэн (эзний шийдвэр, 2026-12-16) — public/korean1/l<N>.
 * 2–20-р хичээл: book1/lNN.json → book1-build.ts; дуу scripts/korean/tts_book1.py.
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
  type Choice,
  type Item,
  type Lesson,
} from "./lessons";

import { buildBook1Lesson, buildBook1Review, type Book1Spec } from "./book1-build";
import l02 from "./book1/l02.json";
import l03 from "./book1/l03.json";
import l04 from "./book1/l04.json";
import l05 from "./book1/l05.json";
import l06 from "./book1/l06.json";
import l07 from "./book1/l07.json";
import l08 from "./book1/l08.json";
import l09 from "./book1/l09.json";
import l10 from "./book1/l10.json";
import l11 from "./book1/l11.json";
import l12 from "./book1/l12.json";
import l13 from "./book1/l13.json";
import l14 from "./book1/l14.json";
import l15 from "./book1/l15.json";
import l16 from "./book1/l16.json";
import l17 from "./book1/l17.json";
import l18 from "./book1/l18.json";
import l19 from "./book1/l19.json";
import l20 from "./book1/l20.json";

const K1 = "/korean1/l1";

const COUNTRIES: Item[] = [
  { id: "s-hanguk", big: "한국", hint: "Солонгос", pic: "🇰🇷", say: "저는 한국 사람이에요." },
  { id: "s-miguk", big: "미국", hint: "Америк", pic: "🇺🇸", say: "저는 미국 사람이에요." },
  { id: "s-reosia", big: "러시아", hint: "Орос", pic: "🇷🇺", say: "저는 러시아 사람이에요." },
  { id: "s-beteunam", big: "베트남", hint: "Вьетнам", pic: "🇻🇳", say: "저는 베트남 사람이에요." },
  { id: "s-jungguk", big: "중국", hint: "Хятад", pic: "🇨🇳", say: "저는 중국 사람이에요." },
  { id: "s-meksiko", big: "멕시코", hint: "Мексик", pic: "🇲🇽", say: "저는 멕시코 사람이에요." },
  { id: "s-monggol", big: "몽골", hint: "Монгол", pic: "🇲🇳", say: "저는 몽골 사람이에요." },
];

const WORDS: Item[] = [
  { id: "w-jeo", big: "저", hint: "би", trick: "Эелдэг хэлбэр" },
  { id: "w-saram", big: "사람", hint: "хүн" },
  { id: "w-nara", big: "나라", hint: "улс" },
  { id: "w-eoneu", big: "어느", hint: "аль, ямар" },
  { id: "s-seonsaengnim", big: "선생님", hint: "багш", pic: "🧑‍🏫", say: "선생님이에요." },
  { id: "s-haksaeng", big: "학생", hint: "оюутан, сурагч", pic: "🧑‍🎓", say: "학생이에요." },
  { id: "w-chingu", big: "친구", hint: "найз", pic: "🤝" },
  { id: "w-ssi", big: "씨", hint: "ноён, хатагтай", trick: "Нэрийн ард залгана: 리사 씨" },
];

const SENTENCES: Item[] = [
  { id: "s-annyeong", big: "안녕하세요?", hint: "Сайн байна уу?" },
  { id: "s-jihun", big: "저는 지훈이에요.", hint: "Би Жихүн." },
  { id: "s-risa", big: "저는 리사예요.", hint: "Би Лиса." },
  { id: "s-hanguk", big: "저는 한국 사람이에요.", hint: "Би солонгос хүн." },
  { id: "s-haksaeng", big: "학생이에요.", hint: "Оюутан." },
  { id: "s-yeongeo", big: "영어 선생님이에요.", hint: "Англи хэлний багш." },
];
const QUESTIONS: Item[] = [
  { id: "s-ireum", big: "이름이 뭐예요?", hint: "Нэр чинь хэн бэ?" },
  { id: "s-jihunieyo", big: "지훈이에요.", hint: "Жихүн." },
  { id: "q-gayeong", big: "가영 씨는 어느 나라 사람이에요?", hint: "Гаён та аль улсын хүн бэ?" },
  { id: "s-miguk", big: "저는 미국 사람이에요.", hint: "Би америк хүн." },
];
const DIALOGUE: Item[] = [
  { id: "d1", pic: "🧑", big: "안녕하세요? 저는 쯔엉이에요.", hint: "Сайн байна уу? Би Жыон." },
  { id: "d2", pic: "👩", big: "안녕하세요? 저는 나타샤예요.", hint: "Сайн байна уу? Би Наташа." },
  { id: "q-eoneu", pic: "🧑", big: "나타샤 씨는 어느 나라 사람이에요?", hint: "Наташа та аль улсын хүн бэ?" },
  { id: "s-reosia", pic: "👩", big: "저는 러시아 사람이에요.", hint: "Би орос хүн." },
  { id: "d5", pic: "🧑", big: "저는 베트남 사람이에요. 학생이에요.", hint: "Би вьетнам хүн. Оюутан." },
];
/** Өөрсдийн зохиосон уншлага (номын бичвэр биш) — уншигчаар уншина. */
const READING: Item[] = [
  { id: "r1", big: "안녕하세요? 저는 바트예요.", hint: "Сайн байна уу? Би Бат." },
  { id: "r2", big: "저는 몽골 사람이에요.", hint: "Би монгол хүн." },
  { id: "r3", big: "저는 학생이에요.", hint: "Би оюутан." },
  { id: "r4", big: "사라 씨는 친구예요.", hint: "Сараа бол найз." },
  { id: "r5", big: "사라 씨는 선생님이에요.", hint: "Сараа бол багш." },
];

/** Дэвсгэртэй бол 이에요, дэвсгэргүй бол 예요. */
const IEYO: Choice[] = [
  { show: "사람 + ?", options: ["이에요", "예요"], answer: "이에요" },
  { show: "학생 + ?", options: ["이에요", "예요"], answer: "이에요" },
  { show: "선생님 + ?", options: ["이에요", "예요"], answer: "이에요" },
  { show: "지훈 + ?", options: ["이에요", "예요"], answer: "이에요" },
  { show: "가영 + ?", options: ["이에요", "예요"], answer: "이에요" },
  { show: "리사 + ?", options: ["이에요", "예요"], answer: "예요" },
  { show: "나타샤 + ?", options: ["이에요", "예요"], answer: "예요" },
  { show: "친구 + ?", options: ["이에요", "예요"], answer: "예요" },
  { show: "바트 + ?", options: ["이에요", "예요"], answer: "예요" },
];
/** Дэвсгэртэй бол 은, дэвсгэргүй бол 는. */
const EUN: Choice[] = [
  { show: "저 + ?", options: ["은", "는"], answer: "는" },
  { show: "선생님 + ?", options: ["은", "는"], answer: "은" },
  { show: "리사 씨 + ?", options: ["은", "는"], answer: "는" },
  { show: "학생 + ?", options: ["은", "는"], answer: "은" },
  { show: "친구 + ?", options: ["은", "는"], answer: "는" },
  { show: "이름 + ?", options: ["은", "는"], answer: "은" },
  { show: "지훈 + ?", options: ["은", "는"], answer: "은" },
];

const LESSON_B1_1: Lesson = {
  id: "1",
  audioDir: K1,
  stages: [
    {
      kind: "intro",
      title: "저는 한국 사람이에요",
      lead: "«Би солонгос хүн». Энэ хичээлийн дараа чи нэрээ, аль улсын хүн гэдгээ, юу хийдгээ солонгосоор хэлж чадна.",
      preview: ["저", "는", "이", "에", "요"],
    },
    {
      kind: "story",
      title: "Үгийн дараалал монголтой адил",
      panels: [
        {
          glyph: "저는 · 한국 사람 · 이에요",
          title: "Би бол · солонгос хүн · юм",
          text: "Солонгос өгүүлбэрт үгс монгол хэлнийхтэй яг нэг дарааллаар орно. Англи шиг эргүүлэх хэрэггүй. Үг үгээр нь орчуулаад л болно.",
        },
        {
          glyph: "사람이에요 · 리사예요",
          title: "이에요 / 예요 бол «юм»",
          text: "Нэр үгийн ард залгаж «…юм, …байна» гэсэн утга гаргана. Өмнөх үг дэвсгэрээр төгсвөл 이에요, эгшгээр төгсвөл 예요. Хэлэхэд урсуулахын тулд л хоёр хэлбэртэй.",
        },
        {
          glyph: "선생님은 · 저는",
          title: "은 / 는 бол «бол»",
          text: "Хэний тухай ярьж байгааг заана. «Би бол», «багш бол» гэдгийн «бол». Дэвсгэртэй үгийн ард 은, дэвсгэргүй үгийн ард 는.",
        },
      ],
    },
    {
      kind: "cards",
      title: "Улс",
      lead: "Улсын нэрийн ард 사람 (хүн) гэж нэмбэл тэр улсын хүн болно. Дарахад бүтэн өгүүлбэрээр нь хэлнэ.",
      items: COUNTRIES,
    },
    {
      kind: "game",
      title: "Аль улс вэ",
      make: () => [
        ...hearRounds({ dir: K1, ask: "Сонсоод аль улсын хүн болохыг ол", pool: COUNTRIES, count: 4, option: meaning }),
        ...showRounds({ dir: K1, ask: "Уншаад утгаа ол", pool: COUNTRIES, count: 5, option: meaning, show: (w) => w.big }),
      ],
    },
    { kind: "cards", title: "Найман үг", lead: "Эхлээд өөрөө уншаад, дараа нь дарж шалга.", items: WORDS },
    {
      kind: "game",
      title: "Үгээ тань",
      make: () => showRounds({ dir: K1, ask: "Уншаад утгаа ол", pool: WORDS, count: 8, option: meaning, show: (w) => w.big }),
    },
    {
      kind: "game",
      title: "이에요 уу, 예요 уу",
      make: () => choiceRounds(K1, "Дэвсгэртэй юу, дэвсгэргүй юу?", IEYO, 9),
    },
    { kind: "phrases", title: "Өөрийгөө танилцуулах", lead: "Мөр бүрийг дарж сонсоод дагаж хэл.", items: SENTENCES },
    { kind: "game", title: "Юу гэж хэлэв", make: phraseGame(K1, SENTENCES, 5) },
    {
      kind: "game",
      title: "은 уу, 는 уу",
      make: () => choiceRounds(K1, "Дэвсгэртэй юу, дэвсгэргүй юу?", EUN, 7),
    },
    {
      kind: "phrases",
      title: "Асуух, хариулах",
      lead: "Мөр бүрийг дарж сонсоод дагаж хэл.",
      items: QUESTIONS,
      note: "Асуулт, хариулт хоёр адилхан 이에요 / 예요-оор төгсөнө. Зөвхөн өргөлтөөр ялгана: асуултад төгсгөлөө өргөнө.",
    },
    {
      kind: "phrases",
      title: "Жыон, Наташа хоёр танилцаж байна",
      lead: "Номын харилцан яриа. Мөр бүрийг дарж сонс.",
      items: DIALOGUE,
    },
    {
      kind: "game",
      title: "Хариул",
      make: () =>
        replyRounds(K1, [
          { id: "q-eoneu", say: "나타샤 씨는 어느 나라 사람이에요?", right: "저는 러시아 사람이에요.", wrong: ["저는 나타샤예요.", "학생이에요."] },
          { id: "s-ireum", say: "이름이 뭐예요?", right: "지훈이에요.", wrong: ["한국 사람이에요.", "선생님이에요."] },
          { id: "q-gayeong", say: "가영 씨는 어느 나라 사람이에요?", right: "저는 한국 사람이에요.", wrong: ["저는 가영이에요.", "안녕하세요?"] },
          { id: "s-annyeong", say: "안녕하세요?", right: "안녕하세요?", wrong: ["지훈이에요.", "학생이에요."] },
        ]),
    },
    {
      kind: "phrases",
      title: "Одоо өөрөө унш",
      lead: "Бат өөрийгөө танилцуулж байна. Эхлээд өөрөө уншаад, дараа нь дарж уншигчаар шалга. Тэгээд нэрийг өөрийнхөөрөө сольж чанга хэл.",
      items: READING,
    },
    {
      kind: "game",
      title: "Орчуул",
      make: () => [
        ...showRounds({ dir: K1, ask: "Утгыг нь ол", pool: READING, count: 4, choices: 3, option: phraseMeaning, show: (x) => x.big }),
        ...showRounds({ dir: K1, ask: "Солонгосоор яаж хэлэх вэ?", pool: [...SENTENCES, ...READING], count: 5, choices: 3, option: phraseText, show: (x) => x.hint }),
      ],
    },
    {
      kind: "done",
      title: "Өөрийгөө танилцуулж чадна",
      lead: "«안녕하세요? 저는 …예요. 몽골 사람이에요.» гэж одоо хэлж чадна. 이에요 / 예요, 은 / 는 хоёр дүрмийг дараагийн хичээл бүрд хэрэглэнэ.",
      preview: ["잘", "했", "어", "요"],
      next: { href: "/korean/1/2", label: "2-р хичээл" },
    },
  ],
};

const SPECS = [l02, l03, l04, l05, l06, l07, l08, l09, l10, l11, l12, l13, l14, l15, l16, l17, l18, l19, l20] as Book1Spec[];

/** Нэгдсэн давтлага: 5, 10, 15, 20-р хичээлийн ард. */
const REVIEWS = [
  { id: "r1", after: 5, title: "Давтлага 1" },
  { id: "r2", after: 10, title: "Давтлага 2" },
  { id: "r3", after: 15, title: "Давтлага 3" },
  { id: "r4", after: 20, title: "Давтлага 4" },
];

const lessonLink = (n: number) => ({ href: `/korean/1/${n}`, label: `${n}-р хичээл` });

function nextAfter(n: number) {
  const review = REVIEWS.find((r) => r.after === n);
  if (review) return { href: `/korean/1/${review.id}`, label: review.title };
  return n < 20 ? lessonLink(n + 1) : undefined;
}

export const BOOK1_LESSONS: Record<string, Lesson> = {
  "1": LESSON_B1_1,
  ...Object.fromEntries(SPECS.map((spec) => [String(spec.n), buildBook1Lesson(spec, nextAfter(spec.n))])),
  ...Object.fromEntries(
    REVIEWS.map((r) => [
      r.id,
      buildBook1Review(
        r.id,
        r.title,
        SPECS.filter((spec) => spec.n > r.after - 5 && spec.n <= r.after),
        r.after < 20 ? lessonLink(r.after + 1) : { href: "/korean", label: "Хичээлийн жагсаалт" }
      ),
    ])
  ),
};

/** Курсийн нүүрэнд харуулах дараалал (давтлага байрандаа). */
export const BOOK1_INDEX: { id: string; title: string; mn: string }[] = [
  { id: "1", title: "저는 한국 사람이에요", mn: "Би солонгос хүн" },
  ...SPECS.flatMap((spec) => {
    const review = REVIEWS.find((r) => r.after === spec.n);
    return [
      { id: String(spec.n), title: spec.title, mn: spec.mn },
      ...(review ? [{ id: review.id, title: review.title, mn: `${Math.max(2, review.after - 4)}–${review.after}-р хичээлийн давтлага` }] : []),
    ];
  }),
];
export const BOOK1_LESSON_IDS = Object.keys(BOOK1_LESSONS);
