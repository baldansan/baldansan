/**
 * «세종학당 한국어 1» сурах бичгийн хичээлүүд — хангылын тоглуулагчаар явна.
 * Үг, дүрэм, харилцан ярианы хүрээ нь номынх. Тайлбар, жишээ, дасгал нь өөрсдийнх:
 * солонгос өгүүлбэрийн дарааллыг монгол хэлтэй зэрэгцүүлж заана.
 * Дуу: номын болон дасгалын номын жинхэнэ бичлэгээс тайрсан (public/korean1/l<N>).
 * Бичлэггүй үг, өгүүлбэр `mute` тэмдэгтэй — төхөөрөмжийн солонгос уншигчаар уншуулна (эзний шийдвэр, 2026-12-16).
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

const K1 = "/korean1/l1";

const COUNTRIES: Item[] = [
  { id: "s-hanguk", big: "한국", hint: "Солонгос", pic: "🇰🇷", say: "저는 한국 사람이에요." },
  { id: "s-miguk", big: "미국", hint: "Америк", pic: "🇺🇸", say: "저는 미국 사람이에요." },
  { id: "s-reosia", big: "러시아", hint: "Орос", pic: "🇷🇺", say: "저는 러시아 사람이에요." },
  { id: "s-beteunam", big: "베트남", hint: "Вьетнам", pic: "🇻🇳", say: "저는 베트남 사람이에요." },
  { id: "w-jungguk", big: "중국", hint: "Хятад", pic: "🇨🇳", mute: true },
  { id: "w-meksiko", big: "멕시코", hint: "Мексик", pic: "🇲🇽", mute: true },
  { id: "w-monggol", big: "몽골", hint: "Монгол", pic: "🇲🇳", mute: true },
];

const WORDS: Item[] = [
  { id: "w-jeo", big: "저", hint: "би", trick: "Эелдэг хэлбэр", mute: true },
  { id: "w-saram", big: "사람", hint: "хүн", mute: true },
  { id: "w-nara", big: "나라", hint: "улс", mute: true },
  { id: "w-eoneu", big: "어느", hint: "аль, ямар", mute: true },
  { id: "s-seonsaengnim", big: "선생님", hint: "багш", pic: "🧑‍🏫", say: "선생님이에요." },
  { id: "s-haksaeng", big: "학생", hint: "оюутан, сурагч", pic: "🧑‍🎓", say: "학생이에요." },
  { id: "w-chingu", big: "친구", hint: "найз", pic: "🤝", mute: true },
  { id: "w-ssi", big: "씨", hint: "ноён, хатагтай", trick: "Нэрийн ард залгана: 리사 씨", mute: true },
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
  { id: "r1", big: "안녕하세요? 저는 바트예요.", hint: "Сайн байна уу? Би Бат.", mute: true },
  { id: "r2", big: "저는 몽골 사람이에요.", hint: "Би монгол хүн.", mute: true },
  { id: "r3", big: "저는 학생이에요.", hint: "Би оюутан.", mute: true },
  { id: "r4", big: "사라 씨는 친구예요.", hint: "Сараа бол найз.", mute: true },
  { id: "r5", big: "사라 씨는 선생님이에요.", hint: "Сараа бол багш.", mute: true },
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
      note: "🤖 тэмдэгтэй үгийг номын бичлэг биш, утасны солонгос уншигч уншина.",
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
    },
  ],
};

export const BOOK1_LESSONS: Record<string, Lesson> = { "1": LESSON_B1_1 };
export const BOOK1_LESSON_IDS = Object.keys(BOOK1_LESSONS);
