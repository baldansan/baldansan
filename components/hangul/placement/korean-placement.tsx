"use client";

import Link from "next/link";
import { useState } from "react";
import { KoreanFontRoot } from "../korean-font-picker";
import pool from "./pool.json";
import { savePlacement, type PlacementResult } from "./placement-store";
import s from "./korean-placement.module.css";

/**
 * Солонгос хэлний түвшин тогтоох шалгалт: 20 асуулт, амархнаас хэцүү рүү
 * (Хангыл → 1 → 2 → 3A → 3B → 4A → 4B → 5A → 5B → 6-р ном, ном бүрийн эхний ба хоёр дахь хагасаас нэг нэг).
 * Асуултууд нь тухайн номын хичээл доторх асуултаас санамсаргүй сонгогдоно (scripts/korean/build_placement.ts).
 * Дүн: анх бүдэрсэн хэсгийн эхний хичээлээс эхлэхийг зөвлөнө. Гурав дараалан алдвал шалгалт тэндээ дуусна.
 */
type Q = { ko: string; title: string; ask: string; options: string[]; answer: number };
type Slot = { book: string; half: number; start: string; startLabel: string; questions: Q[] };

const BOOK_NAME: Record<string, string> = {
  hangul: "Хангыл (үсэг)",
  "1": "1-р ном",
  "2": "2-р ном",
  "3a": "3A ном",
  "3b": "3B ном",
  "4a": "4A ном",
  "4b": "4B ном",
  "5a": "5A ном",
  "5b": "5B ном",
  "6": "6-р ном",
};
const STAGE: Record<string, string> = {
  hangul: "Эхлэн суралцагч",
  "1": "Анхан шат",
  "2": "Анхан шат",
  "3a": "Дунд шат",
  "3b": "Дунд шат",
  "4a": "Дунд шат",
  "4b": "Дунд шат",
  "5a": "Ахисан шат",
  "5b": "Ахисан шат",
  "6": "Ахисан шат",
};

const read = (ko: string, right: string, wrong: string[]): Q => ({
  ko,
  title: "Хангыл унших",
  ask: "Энэ үеийг яаж унших вэ?",
  options: [right, ...wrong],
  answer: 0,
});
// Хангылын асуулт: зөвхөн маргаангүй дуудлагатай үсгээр (ㅏ = а, ㅣ = и; ㄴ ㅁ ㅅ ㄹ).
const HANGUL: Slot[] = [
  {
    book: "hangul",
    half: 0,
    start: "1",
    startLabel: "1 · Үндсэн эгшиг",
    questions: [
      read("나", "на", ["ма", "са", "ни"]),
      read("마", "ма", ["на", "ми", "ра"]),
      read("사", "са", ["на", "си", "ма"]),
      read("미", "ми", ["ни", "ма", "си"]),
      read("니", "ни", ["ми", "на", "ри"]),
      read("라", "ра", ["на", "ри", "са"]),
    ],
  },
  {
    book: "hangul",
    half: 1,
    start: "7",
    startLabel: "7 · Дэвсгэр үсэг",
    questions: [
      read("산", "сан", ["сам", "сал", "са"]),
      read("맘", "мам", ["ман", "мал", "ма"]),
      read("날", "нал", ["нан", "нам", "на"]),
      read("민", "мин", ["мим", "мил", "ми"]),
      read("살", "сал", ["сан", "сам", "са"]),
      read("님", "ним", ["нин", "нил", "ни"]),
    ],
  },
];

const SLOTS: Slot[] = [...HANGUL, ...(pool as Slot[])];
const TOTAL = SLOTS.length;

const hrefOf = (slot: Slot) => (slot.book === "hangul" ? `/hangul/${slot.start}` : `/korean/${slot.book}/${slot.start}`);
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

type Asked = { slot: Slot; q: Q; order: number[] };

function draw(): Asked[] {
  return SLOTS.map((slot) => {
    const q = pick(slot.questions);
    const order = q.options.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return { slot, q, order };
  });
}

/** Анх бүдэрсэн хэсэг. Ганц алдааны дараагийн хоёрыг зөв хийсэн бол санамсаргүй алдаа гэж үзнэ (нэг л удаа). */
function firstMiss(answers: boolean[]): number {
  let forgiven = false;
  for (let i = 0; i < answers.length; i++) {
    if (answers[i]) continue;
    if (!forgiven && answers[i + 1] && answers[i + 2]) {
      forgiven = true;
      continue;
    }
    return i;
  }
  return answers.length;
}

function judge(asked: Asked[], answers: boolean[]): PlacementResult {
  const miss = firstMiss(answers);
  const right = answers.filter(Boolean).length;
  if (miss >= TOTAL) {
    const last = SLOTS[TOTAL - 1];
    return {
      level: "Ахисан шат — бүх номын түвшнийг давлаа",
      lessonLabel: `${BOOK_NAME[last.book]} · ${last.startLabel}`,
      href: hrefOf(last),
      right,
      asked: answers.length,
      at: Date.now(),
    };
  }
  const slot = asked[miss].slot;
  const part = slot.book === "hangul" ? (slot.half ? "дэвсгэр үсэг" : "эхнээс нь") : slot.half ? "хоёр дахь хагас" : "эхлэл";
  return {
    level: `${STAGE[slot.book]} — ${BOOK_NAME[slot.book]}, ${part}`,
    lessonLabel: `${BOOK_NAME[slot.book]} · ${slot.startLabel}`,
    href: hrefOf(slot),
    right,
    asked: answers.length,
    at: Date.now(),
  };
}

export function KoreanPlacement() {
  const [asked, setAsked] = useState<Asked[] | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [result, setResult] = useState<PlacementResult | null>(null);

  const start = () => {
    setAsked(draw());
    setAnswers([]);
    setChosen(null);
    setResult(null);
  };

  const answer = (ok: boolean) => {
    if (!asked) return;
    const next = [...answers, ok];
    const n = next.length;
    const threeMisses = n >= 3 && !next[n - 1] && !next[n - 2] && !next[n - 3];
    if (n >= TOTAL || threeMisses) {
      const res = judge(asked, next);
      savePlacement(res);
      setResult(res);
    }
    setAnswers(next);
    setChosen(null);
  };

  if (result) {
    return (
      <main className={s.page}>
        <KoreanFontRoot />
        <div className={s.inner}>
          <p className={s.kicker}>Таны түвшин</p>
          <h1 className={s.level}>{result.level}</h1>
          <p className={s.score}>
            {result.asked} асуултаас {result.right} зөв
            {result.asked < TOTAL ? " (гурав дараалан алдсан тул шалгалт энд дууслаа)" : ""}
          </p>
          <div className={s.advice}>
            <p className={s.adviceLabel}>Энэ хичээлээс эхэлж үзвэл зохилтой:</p>
            <p className={s.adviceLesson} lang="ko">
              {result.lessonLabel}
            </p>
            <Link href={result.href} className={s.primary}>
              Энэ хичээлээс эхлэх →
            </Link>
          </div>
          <div className={s.dots} aria-label="Асуулт бүрийн дүн">
            {answers.map((ok, i) => (
              <span key={i} className={ok ? s.dotOk : s.dotNo} title={`${BOOK_NAME[asked![i].slot.book]}`}>
                {ok ? "✓" : "✕"}
              </span>
            ))}
          </div>
          <p className={s.note}>
            Асуултууд амархнаас хэцүү рүү: Хангыл → 1-р ном → … → 6-р ном. Анх бүдэрсэн хэсгээс чинь эхлэхийг зөвлөж байна. Өмнөх
            хичээлүүд ч нээлттэй, хүссэнээ үзэж болно.
          </p>
          <div className={s.row}>
            <button type="button" className={s.ghost} onClick={start}>
              Дахин өгөх
            </button>
            <Link href="/korean" className={s.ghost}>
              Нүүр рүү
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!asked) {
    return (
      <main className={s.page}>
        <KoreanFontRoot />
        <div className={s.inner}>
          <Link href="/korean" className={s.back}>
            ← Солонгос хэл
          </Link>
          <h1 className={s.h1}>Түвшин тогтоох</h1>
          <p className={s.lead}>
            {TOTAL} асуулт, 5 орчим минут. Асуулт амархнаас эхлээд аажмаар хүндэрнэ. Дуусахад «таны түвшин ийм байна, энэ хичээлээс
            эхэл» гэж хэлж өгнө.
          </p>
          <ul className={s.rules}>
            <li>Мэдэхгүй бол таах хэрэггүй, «Мэдэхгүй» товчийг дар. Таавал түвшин чинь буруу гарна.</li>
            <li>Гурав дараалан алдвал шалгалт тэндээ дуусна.</li>
            <li>Оноо, одонд нөлөөлөхгүй. Хэдэн ч удаа өгч болно.</li>
          </ul>
          <button type="button" className={s.primary} onClick={start}>
            Эхлэх →
          </button>
        </div>
      </main>
    );
  }

  const index = answers.length;
  const { q, order, slot } = asked[index];
  return (
    <main className={s.page}>
      <KoreanFontRoot />
      <div className={s.inner}>
        <div className={s.top}>
          <Link href="/korean" className={s.close} aria-label="Шалгалтаас гарах">
            ✕
          </Link>
          <div className={s.bar} aria-hidden>
            <span style={{ width: `${(index / TOTAL) * 100}%` }} />
          </div>
          <span className={s.count}>
            {index + 1} / {TOTAL}
          </span>
        </div>
        <p className={s.kicker}>
          {BOOK_NAME[slot.book]} · {q.title}
        </p>
        <p className={s.ask}>{q.ask}</p>
        <p className={q.ko.length > 14 ? `${s.ko} ${s.koLong}` : s.ko} lang="ko">
          {q.ko}
        </p>
        <div className={s.options}>
          {order.map((oi) => (
            <button
              key={oi}
              type="button"
              lang={slot.book === "hangul" ? undefined : "ko"}
              className={chosen === oi ? `${s.option} ${s.optionOn}` : s.option}
              onClick={() => setChosen(oi)}
            >
              {q.options[oi]}
            </button>
          ))}
        </div>
        <div className={s.row}>
          <button type="button" className={s.ghost} onClick={() => answer(false)}>
            Мэдэхгүй
          </button>
          <button type="button" className={s.primary} disabled={chosen === null} onClick={() => answer(chosen === q.answer)}>
            Дараагийнх →
          </button>
        </div>
      </div>
    </main>
  );
}
