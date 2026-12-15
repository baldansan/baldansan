"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import s from "./hangul-play.module.css";

/**
 * Хангыл 1 — найман эгшгийг тоглож сурах хичээл.
 * Эх: «세종학당 한국어 입문» 1-р хичээл (ㅏ ㅓ ㅗ ㅜ ㅡ ㅣ ㅔ ㅐ, 이 · 오 · 오이 · 아이).
 * Дуу: номын жинхэнэ бичлэгээс тайрсан (public/hangul/l1). Зохиомол дуу байхгүй.
 */

const A = (name: string) => `/hangul/l1/${name}.mp3`;

type Vowel = { id: string; jamo: string; syl: string; hint: string; trick: string; dir: string };

const SET_A: Vowel[] = [
  { id: "a", jamo: "ㅏ", syl: "아", hint: "а", trick: "Богино зураас баруун тийш заана", dir: "→" },
  { id: "eo", jamo: "ㅓ", syl: "어", hint: "о", trick: "Богино зураас зүүн тийш заана", dir: "←" },
  { id: "o", jamo: "ㅗ", syl: "오", hint: "у", trick: "Богино зураас дээшээ заана", dir: "↑" },
  { id: "u", jamo: "ㅜ", syl: "우", hint: "ү", trick: "Богино зураас доошоо заана", dir: "↓" },
];

const SET_B: Vowel[] = [
  { id: "eu", jamo: "ㅡ", syl: "으", hint: "ы", trick: "Хэвтээ ганц зураас. Уруулаа тэнийлгээд хэл", dir: "—" },
  { id: "i", jamo: "ㅣ", syl: "이", hint: "и", trick: "Босоо ганц зураас. Инээмсэглээд хэл", dir: "|" },
  { id: "e", jamo: "ㅔ", syl: "에", hint: "э", trick: "ㅓ дээр ㅣ нэмсэн", dir: "ㅓ+ㅣ" },
  { id: "ae", jamo: "ㅐ", syl: "애", hint: "э", trick: "ㅏ дээр ㅣ нэмсэн", dir: "ㅏ+ㅣ" },
];

const ALL = [...SET_A, ...SET_B];

type Word = { id: string; ko: string; mn: string; pic: string };
const WORDS: Word[] = [
  { id: "w-i", ko: "이", mn: "хоёр", pic: "2" },
  { id: "w-o", ko: "오", mn: "тав", pic: "5" },
  { id: "w-oi", ko: "오이", mn: "өргөст хэмх", pic: "🥒" },
  { id: "w-ai", ko: "아이", mn: "хүүхэд", pic: "🧒" },
];

type Option = { key: string; big: string; small?: string };
type Round = { audio?: string; show?: string; ask: string; options: Option[]; answer: string };

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Сонсоод үсгээ ол. */
function listenRounds(pool: Vowel[], count: number): Round[] {
  const order = shuffle(pool);
  const picks = Array.from({ length: count }, (_, i) => order[i % order.length]);
  return picks.map((v) => {
    // ㅔ ㅐ хоёр бараг адил дуудагддаг тул нэг асуултад хамт тавихгүй.
    const others = shuffle(
      pool.filter((x) => x.id !== v.id && !(["e", "ae"].includes(v.id) && ["e", "ae"].includes(x.id)))
    ).slice(0, 3);
    return {
      audio: A(v.id),
      ask: "Сонсоод үсгээ ол",
      options: shuffle([v, ...others]).map((x) => ({ key: x.id, big: x.jamo })),
      answer: v.id,
    };
  });
}

/** ㅇ + эгшиг = ? */
function buildRounds(): Round[] {
  return shuffle(ALL)
    .slice(0, 6)
    .map((v) => {
      const others = shuffle(ALL.filter((x) => x.id !== v.id)).slice(0, 2);
      return {
        show: `ㅇ + ${v.jamo}`,
        audio: A(v.id),
        ask: "Нийлүүлбэл аль нь вэ?",
        options: shuffle([v, ...others]).map((x) => ({ key: x.id, big: x.syl })),
        answer: v.id,
      };
    });
}

/** Үгийг сонсоод зургаа ол, дараа нь уншаад утгаа ол. */
function wordRounds(): Round[] {
  const hear: Round[] = shuffle(WORDS).map((w) => ({
    audio: A(w.id),
    ask: "Сонсоод зургаа ол",
    options: shuffle(WORDS).map((x) => ({ key: x.id, big: x.pic, small: x.mn })),
    answer: w.id,
  }));
  const read: Round[] = shuffle(WORDS).map((w) => ({
    show: w.ko,
    audio: A(w.id),
    ask: "Уншаад утгаа ол",
    options: shuffle(WORDS).map((x) => ({ key: x.id, big: x.pic, small: x.mn })),
    answer: w.id,
  }));
  return [...hear, ...read];
}

type Stage =
  | { kind: "intro" }
  | { kind: "cards"; title: string; lead: string; items: Vowel[] }
  | { kind: "game"; title: string; make: () => Round[] }
  | { kind: "ball" }
  | { kind: "words" }
  | { kind: "twins" }
  | { kind: "done" };

const STAGES: Stage[] = [
  { kind: "intro" },
  {
    kind: "cards",
    title: "Дөрвөн чиглэл",
    lead: "Урт зураас дээр богино зураас наана. Хаашаа зааж байгаагаар нь дуу нь өөрчлөгдөнө. Үсэг дээр дарж сонс.",
    items: SET_A,
  },
  { kind: "game", title: "Сонсоод ол", make: () => listenRounds(SET_A, 6) },
  {
    kind: "cards",
    title: "Дахиад дөрөв",
    lead: "Хоёр нь ганц зураас. Нөгөө хоёр нь өмнөх үсэг дээр босоо зураас нэмсэн. Дарж сонс.",
    items: SET_B,
  },
  { kind: "game", title: "Наймуулаа", make: () => [...listenRounds(SET_B, 4), ...listenRounds(ALL, 6)] },
  { kind: "ball" },
  { kind: "game", title: "Бөмбөгөө наа", make: buildRounds },
  { kind: "words" },
  { kind: "game", title: "Үгээ тань", make: wordRounds },
  { kind: "twins" },
  { kind: "done" },
];

export function HangulPlay() {
  const [step, setStep] = useState(0);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [heard, setHeard] = useState<string[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stage = STAGES[step];

  const play = useCallback((src: string) => {
    if (!audioRef.current) audioRef.current = new Audio();
    const el = audioRef.current;
    el.src = src;
    el.currentTime = 0;
    void el.play().catch(() => {});
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      audioRef.current?.pause();
    },
    []
  );

  const goTo = useCallback(
    (next: number) => {
      const target = STAGES[next];
      if (!target) return;
      setHeard([]);
      setPicked(null);
      setWrong([]);
      if (target.kind === "game") {
        const made = target.make();
        setRounds(made);
        setRoundIndex(0);
        if (made[0]?.audio && !made[0].show) play(made[0].audio);
      }
      setStep(next);
      if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    },
    [play]
  );

  const round = stage.kind === "game" ? rounds[roundIndex] : undefined;

  const choose = (key: string) => {
    if (!round || picked) return;
    if (key !== round.answer) {
      if (!wrong.includes(key)) {
        setWrong((w) => [...w, key]);
        setMistakes((m) => m + 1);
      }
      return;
    }
    setPicked(key);
    if (round.show && round.audio) play(round.audio);
    timer.current = setTimeout(() => {
      const nextIndex = roundIndex + 1;
      if (nextIndex >= rounds.length) {
        goTo(step + 1);
        return;
      }
      setPicked(null);
      setWrong([]);
      setRoundIndex(nextIndex);
      const next = rounds[nextIndex];
      if (next.audio && !next.show) play(next.audio);
    }, 900);
  };

  const hear = (id: string) => {
    play(A(id));
    setHeard((h) => (h.includes(id) ? h : [...h, id]));
  };

  const stars = mistakes <= 2 ? 3 : mistakes <= 6 ? 2 : 1;
  const percent = Math.round((step / (STAGES.length - 1)) * 100);

  return (
    <main className={s.page}>
      <div className={s.inner}>
        <header className={s.top}>
          <Link href="/home" className={s.close} aria-label="Гарах">
            ✕
          </Link>
          <div className={s.bar} aria-hidden>
            <div className={s.barFill} style={{ width: `${percent}%` }} />
          </div>
          <span className={s.count}>
            {step + 1}/{STAGES.length}
          </span>
        </header>

        {stage.kind === "intro" && (
          <section className={s.center}>
            <Image src="/temee/v3/wave.webp" alt="Тэмээ багш даллаж байна" width={180} height={180} priority />
            <h1 className={s.h1}>Солонгос үсэг амархан</h1>
            <p className={s.lead}>
              Солонгос үсгийг хангыл гэдэг. Зурааснуудаас бүтдэг болохоор хурдан сурдаг. Өнөөдөр найман эгшгийг
              тоглож сурна.
            </p>
            <div className={s.preview} lang="ko">
              {ALL.map((v) => (
                <span key={v.id}>{v.jamo}</span>
              ))}
            </div>
            <button type="button" className={s.primary} onClick={() => goTo(1)}>
              Эхлэх
            </button>
          </section>
        )}

        {stage.kind === "cards" && (
          <section>
            <h1 className={s.h1}>{stage.title}</h1>
            <p className={s.lead}>{stage.lead}</p>
            <div className={s.cards}>
              {stage.items.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className={`${s.card} ${heard.includes(v.id) ? s.cardHeard : ""}`}
                  onClick={() => hear(v.id)}
                >
                  <span className={s.cardDir}>{v.dir}</span>
                  <span className={s.cardJamo} lang="ko">
                    {v.jamo}
                  </span>
                  <span className={s.cardHint}>«{v.hint}» шиг</span>
                  <span className={s.cardTrick}>{v.trick}</span>
                  <span className={s.cardPlay}>🔊 Сонсох</span>
                </button>
              ))}
            </div>
            {stage.items.some((v) => v.id === "e") && (
              <p className={s.note}>ㅔ ㅐ хоёр одоо бараг адилхан дуудагддаг. Бичихдээ л ялгана.</p>
            )}
            <button
              type="button"
              className={s.primary}
              disabled={heard.length < stage.items.length}
              onClick={() => goTo(step + 1)}
            >
              {heard.length < stage.items.length ? "Дөрвүүлэнг нь сонс" : "Тоглоё"}
            </button>
          </section>
        )}

        {stage.kind === "game" && round && (
          <section>
            <p className={s.gameTitle}>
              {stage.title} · {roundIndex + 1}/{rounds.length}
            </p>
            <h1 className={s.h1}>{round.ask}</h1>
            {round.show ? (
              <div className={s.show} lang="ko">
                {round.show}
              </div>
            ) : (
              <button type="button" className={s.speaker} onClick={() => round.audio && play(round.audio)}>
                🔊<span>Дахин сонсох</span>
              </button>
            )}
            <div className={round.options.length === 3 ? s.options3 : s.options}>
              {round.options.map((o) => {
                const isRight = picked === o.key;
                const isWrong = wrong.includes(o.key);
                return (
                  <button
                    key={o.key}
                    type="button"
                    className={`${s.option} ${isRight ? s.right : ""} ${isWrong ? s.wrong : ""}`}
                    disabled={isWrong}
                    onClick={() => choose(o.key)}
                  >
                    <span className={s.optionBig} lang="ko">
                      {o.big}
                    </span>
                    {o.small && <span className={s.optionSmall}>{o.small}</span>}
                  </button>
                );
              })}
            </div>
            <p className={s.feedback} aria-live="polite">
              {picked ? "Зөв!" : wrong.length > 0 ? "Дахиад оролд" : " "}
            </p>
          </section>
        )}

        {stage.kind === "ball" && (
          <section>
            <h1 className={s.h1}>Чимээгүй бөмбөг ㅇ</h1>
            <p className={s.lead}>
              Эгшиг ганцаараа бичигддэггүй. Урд нь заавал ㅇ бөмбөг наана. Бөмбөг өөрөө дуугардаггүй.
            </p>
            <div className={s.rule}>
              <div className={s.ruleRow} lang="ko">
                <span className={s.ball}>ㅇ</span>+<span>ㅏ</span>=<b>아</b>
              </div>
              <p>Босоо эгшигт бөмбөг зүүн талд нь.</p>
              <div className={s.sylRow} lang="ko">
                {["a", "eo", "i", "e", "ae"].map((id) => {
                  const v = ALL.find((x) => x.id === id)!;
                  return (
                    <button key={id} type="button" className={s.syl} onClick={() => hear(id)}>
                      {v.syl}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className={s.rule}>
              <div className={s.ruleRow} lang="ko">
                <span className={s.ball}>ㅇ</span>+<span>ㅗ</span>=<b>오</b>
              </div>
              <p>Хэвтээ эгшигт бөмбөг дээр нь.</p>
              <div className={s.sylRow} lang="ko">
                {["o", "u", "eu"].map((id) => {
                  const v = ALL.find((x) => x.id === id)!;
                  return (
                    <button key={id} type="button" className={s.syl} onClick={() => hear(id)}>
                      {v.syl}
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="button" className={s.primary} onClick={() => goTo(step + 1)}>
              Тоглоё
            </button>
          </section>
        )}

        {stage.kind === "words" && (
          <section>
            <h1 className={s.h1}>Чи одоо үг уншиж чадна</h1>
            <p className={s.lead}>Сурсан үсгээрээ дөрвөн жинхэнэ үг уншина. Дарж сонс.</p>
            <div className={s.cards}>
              {WORDS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  className={`${s.card} ${heard.includes(w.id) ? s.cardHeard : ""}`}
                  onClick={() => hear(w.id)}
                >
                  <span className={s.wordPic}>{w.pic}</span>
                  <span className={s.wordKo} lang="ko">
                    {w.ko}
                  </span>
                  <span className={s.cardHint}>{w.mn}</span>
                  <span className={s.cardPlay}>🔊 Сонсох</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className={s.primary}
              disabled={heard.length < WORDS.length}
              onClick={() => goTo(step + 1)}
            >
              {heard.length < WORDS.length ? "Дөрвүүлэнг нь сонс" : "Тоглоё"}
            </button>
          </section>
        )}

        {stage.kind === "twins" && (
          <section>
            <h1 className={s.h1}>Андуурдаг хосууд</h1>
            <p className={s.lead}>Эдгээр хос ойролцоо сонсогддог. Уруулаа ажиглаж сонс. Дарахад хоёуланг нь дараалж хэлнэ.</p>
            <div className={s.twins}>
              {[
                { id: "p-o-eo", pair: "오 · 어", tip: "오 — уруулаа дугуйл. 어 — амаа ангай." },
                { id: "p-o-u", pair: "오 · 우", tip: "우 — уруулаа урагш цорвойлго." },
                { id: "p-eu-u", pair: "으 · 우", tip: "으 — уруулаа хажуу тийш тэнийлгэ." },
              ].map((t) => (
                <button key={t.id} type="button" className={s.twin} onClick={() => hear(t.id)}>
                  <span className={s.twinPair} lang="ko">
                    {t.pair}
                  </span>
                  <span className={s.twinTip}>{t.tip}</span>
                  <span className={s.cardPlay}>🔊</span>
                </button>
              ))}
            </div>
            <button type="button" className={s.primary} onClick={() => goTo(step + 1)}>
              Дуусгах
            </button>
          </section>
        )}

        {stage.kind === "done" && (
          <section className={s.center}>
            <Image src="/temee/v3/celebrate.webp" alt="Тэмээ багш баярлаж байна" width={180} height={180} />
            <div className={s.stars} aria-label={`${stars} од`}>
              {[1, 2, 3].map((n) => (
                <span key={n} className={n <= stars ? s.starOn : s.starOff}>
                  ★
                </span>
              ))}
            </div>
            <h1 className={s.h1}>Найман эгшгийг сурлаа</h1>
            <p className={s.lead}>
              Чи одоо 이, 오, 오이, 아이 гэсэн үгсийг уншиж чадна. Дараагийн хичээлд гийгүүлэгч сурна.
            </p>
            <div className={s.preview} lang="ko">
              {ALL.map((v) => (
                <span key={v.id}>{v.syl}</span>
              ))}
            </div>
            <button
              type="button"
              className={s.primary}
              onClick={() => {
                setMistakes(0);
                goTo(0);
              }}
            >
              Дахин тоглох
            </button>
          </section>
        )}
      </div>
    </main>
  );
}
