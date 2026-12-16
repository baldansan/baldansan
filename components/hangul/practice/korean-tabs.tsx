"use client";

import { formatTopikLevel, readTopikLevel } from "@/components/hangul/korean-level";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app/app-shell";
import { LangTabs } from "@/components/lang/lang-tabs";
import { setStudyLang } from "@/components/lang/study-lang";
import { supabase } from "@/lib/supabase/client";
import { fetchMyPointsToday } from "@/lib/points/rank";
import { KoreanFontPicker, KoreanFontRoot } from "../korean-font-picker";
import { readPlacement, type PlacementResult } from "../placement/placement-store";
import { readProgress, syncProgress } from "../progress";
import { awardPoints, POINTS_AWARDED_EVENT } from "@/lib/points/award";
import { gamePoints } from "@/lib/points/points-config";
import { SaveWordButton } from "./save-word-button";
import {
  SAVED_WORDS_EVENT,
  addSavedWord,
  dueSavedWords,
  gradeGrammar,
  gradeSavedWord,
  readGrammarBoxes,
  readSavedWords,
  syncGrammarBoxes,
  syncSavedWords,
  type GrammarBox,
  type SavedWord,
} from "./saved-words";
import { BOOK_LABEL, loadPractice, shuffle, type GrammarQ, type Practice, type PracticeWord } from "./words";
import s from "./korean-tabs.module.css";

/**
 * Солонгос хэл сонгосон хүний доод цэсийн «Давтах», «Тоглоом», «Профайл».
 * Үгийн сан нь сурагчийн үзсэн хичээлүүдийн үгс (practice/words.ts).
 */
function useWords() {
  const [state, setState] = useState<Practice | null>(null);
  useEffect(() => {
    let alive = true;
    setStudyLang("ko");
    void loadPractice().then((res) => {
      if (alive) setState(res);
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

function useSpeaker() {
  const ref = useRef<HTMLAudioElement | null>(null);
  return useCallback((src?: string) => {
    if (!src) return;
    ref.current?.pause();
    const audio = new Audio(src);
    ref.current = audio;
    void audio.play().catch(() => undefined);
  }, []);
}

function Shell({ tab, title, lead, children }: { tab: "review" | "games" | "profile"; title: string; lead?: string; children: React.ReactNode }) {
  return (
    <AppShell activeTab={tab}>
      <KoreanFontRoot />
      <div className={s.page}>
        <LangTabs active="ko" />
        <h1 className={s.h1}>{title}</h1>
        {lead && <p className={s.lead}>{lead}</p>}
        {children}
      </div>
    </AppShell>
  );
}

/* ───────────────────────── Давтах ───────────────────────── */

/** Энэ хуудсанд байх хугацаанд бүртгэлд нэмэгдсэн оноо (нэвтрээгүй бол 0 хэвээр). */
function usePointsEarned(): number {
  const [earned, setEarned] = useState(0);
  useEffect(() => {
    const on = (event: Event) => setEarned((n) => n + Number((event as CustomEvent<{ points?: number }>).detail?.points ?? 0));
    window.addEventListener(POINTS_AWARDED_EVENT, on);
    return () => window.removeEventListener(POINTS_AWARDED_EVENT, on);
  }, []);
  return earned;
}

function PointsLine({ earned, signedIn }: { earned: number; signedIn: boolean | null }) {
  if (earned > 0) return <p className={s.points}>+{earned} оноо бүртгэлд чинь нэмэгдлээ</p>;
  if (signedIn === false)
    return (
      <p className={s.muted}>
        <Link href="/login">Нэвтэрвэл</Link> давталт, тоглоомоороо оноо авч, үгс чинь бүртгэлд хадгалагдана.
      </p>
    );
  return null;
}

function Flashcards({ queue, signedIn, onDone }: { queue: SavedWord[]; signedIn: boolean | null; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [knew, setKnew] = useState(0);
  const earned = usePointsEarned();
  const say = useSpeaker();
  const word = queue[index];
  useEffect(() => {
    if (word) say(word.audio);
  }, [word, say]);
  if (!word) {
    return (
      <div className={s.card}>
        <p className={s.big}>🎉</p>
        <p className={s.cardTitle}>Давталт дууслаа</p>
        <p className={s.muted}>
          {queue.length} үгээс {knew}-г мэдэж байна. Мартсан үгс дараагийн давталтад дахин гарна.
        </p>
        <PointsLine earned={earned} signedIn={signedIn} />
        <button type="button" className={s.primary} onClick={onDone}>
          Болсон
        </button>
      </div>
    );
  }
  const grade = (ok: boolean) => {
    gradeSavedWord(word.ko, ok);
    // Үг давтсан карт бүр 1 оноо (сервер өдөрт 50 хүртэл тоолно).
    awardPoints("srs_review", null, 1, { lang: "ko" });
    if (ok) setKnew((n) => n + 1);
    setShown(false);
    setIndex((i) => i + 1);
  };
  return (
    <div className={s.card}>
      <p className={s.count}>
        {index + 1} / {queue.length}
      </p>
      <button type="button" className={s.word} lang="ko" onClick={() => say(word.audio)} aria-label={`${word.ko} — дахин сонсох`}>
        {word.ko} {word.audio && <span className={s.spk}>🔊</span>}
      </button>
      {shown ? (
        <>
          <p className={s.meaning}>{word.mn}</p>
          <div className={s.two}>
            <button type="button" className={s.ghost} onClick={() => grade(false)}>
              Мартсан
            </button>
            <button type="button" className={s.primary} onClick={() => grade(true)}>
              Мэдэж байна
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={s.muted}>Утгыг нь санаж үз, дараа нь шалга.</p>
          <button type="button" className={s.primary} onClick={() => setShown(true)}>
            Утгыг харах
          </button>
        </>
      )}
    </div>
  );
}

const GRAMMAR_ROUNDS = 10;

/** Дүрмийн давталт: 10 асуулт; буруу хариулсан нь төгсгөлд дахин асуугдана (нухах). */
function GrammarQuiz({ questions, signedIn, onDone }: { questions: GrammarQ[]; signedIn: boolean | null; onDone: () => void }) {
  const [queue, setQueue] = useState<{ q: GrammarQ; order: number[]; retry: boolean }[]>(() =>
    questions.map((q) => ({ q, order: shuffle(q.options.map((_, i) => i)), retry: false }))
  );
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const earned = usePointsEarned();
  const cur = queue[index];
  if (!cur) {
    return (
      <div className={s.card}>
        <p className={s.big}>{right === questions.length ? "🏆" : "👏"}</p>
        <p className={s.cardTitle}>
          {questions.length} дүрмийн асуултаас {right}-д анхны оролдлогоор зөв хариуллаа
        </p>
        <p className={s.muted}>Буруу хариулсан асуултууд маргаашийн давталтад дахин орно.</p>
        <PointsLine earned={earned} signedIn={signedIn} />
        <button type="button" className={s.primary} onClick={onDone}>
          Болсон
        </button>
      </div>
    );
  }
  const choose = (oi: number) => {
    if (picked !== null) return;
    setPicked(oi);
    const ok = oi === cur.q.answer;
    if (!cur.retry) {
      gradeGrammar(cur.q.key, ok);
      if (ok) {
        setRight((n) => n + 1);
        // Асуулт бүрд анх зөв хариулахад 5 оноо (сервер нэг асуултад нэг л удаа өгнө).
        awardPoints("quiz_correct", `ko-g:${cur.q.key}`, 5, { lang: "ko" });
      }
    }
    if (!ok) setQueue((list) => [...list, { q: cur.q, order: shuffle(cur.order), retry: true }]);
  };
  return (
    <div className={s.card}>
      <div className={s.gameTop}>
        <button type="button" className={s.x} onClick={onDone} aria-label="Давталтаас гарах">
          ✕
        </button>
        <span className={s.count}>
          {Math.min(index + 1, queue.length)} / {queue.length}
          {cur.retry ? " · дахин" : ""}
        </span>
      </div>
      <p className={s.count}>
        {BOOK_LABEL[cur.q.book]} · {cur.q.lesson}-р хичээл · {cur.q.title}
      </p>
      <p className={s.ask}>{cur.q.ask}</p>
      <p className={cur.q.ko.length > 14 ? `${s.prompt} ${s.promptLong}` : s.prompt} lang="ko">
        {cur.q.ko}
      </p>
      <div className={s.options}>
        {cur.order.map((oi) => {
          const isAnswer = oi === cur.q.answer;
          const cls = picked === null ? s.option : isAnswer ? `${s.option} ${s.ok}` : picked === oi ? `${s.option} ${s.no}` : `${s.option} ${s.dim}`;
          return (
            <button key={oi} type="button" className={cls} lang="ko" onClick={() => choose(oi)}>
              {cur.q.options[oi]}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <button
          type="button"
          className={s.primary}
          onClick={() => {
            setPicked(null);
            setIndex((i) => i + 1);
          }}
        >
          Дараагийнх →
        </button>
      )}
    </div>
  );
}

/** Үзсэн хичээлийн үгсээс сонгож «Цээжлэх үгс»-д нэмэх. */
function WordPicker({ words }: { words: PracticeWord[] }) {
  const groups = useMemo(() => {
    const map = new Map<string, PracticeWord[]>();
    for (const w of words) {
      const id = `${w.book}|${w.lesson}`;
      map.set(id, [...(map.get(id) ?? []), w]);
    }
    return [...map.entries()];
  }, [words]);
  return (
    <div className={s.picker}>
      {groups.map(([id, list]) => {
        const [book, lesson] = id.split("|");
        return (
          <section key={id} className={s.group}>
            <div className={s.groupHead}>
              <b>
                {BOOK_LABEL[book]} · {lesson}-р хичээл
              </b>
              <button type="button" className={s.addAll} onClick={() => list.forEach((w) => addSavedWord({ ko: w.ko, mn: w.mn, audio: w.audio }))}>
                Бүгдийг нэмэх
              </button>
            </div>
            <ul className={s.pickList}>
              {list.map((w) => (
                <li key={w.key}>
                  <SaveWordButton compact ko={w.ko} mn={w.mn} audio={w.audio} />
                  <span className={s.pickText}>
                    <b lang="ko">{w.ko}</b>
                    <small>{w.mn}</small>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void supabase?.auth.getSession().then(({ data }) => {
      if (alive) setSignedIn(Boolean(data.session));
    });
    return () => {
      alive = false;
    };
  }, []);
  return signedIn;
}

/** Цээжлэх үгс: төхөөрөмж дээрхийг шууд, бүртгэл дээрхийг татаж нэгтгээд; өөрчлөгдөх бүрд шинэчилнэ. */
function useSavedWords(): SavedWord[] | null {
  const [saved, setSaved] = useState<SavedWord[] | null>(null);
  useEffect(() => {
    let alive = true;
    const refresh = () => setSaved(readSavedWords());
    refresh();
    void syncSavedWords().then((list) => {
      if (alive) setSaved(list);
    });
    window.addEventListener(SAVED_WORDS_EVENT, refresh);
    return () => {
      alive = false;
      window.removeEventListener(SAVED_WORDS_EVENT, refresh);
    };
  }, []);
  return saved;
}

export function KoreanReviewTab() {
  const data = useWords();
  const saved = useSavedWords();
  const signedIn = useSignedIn();
  const [wordQueue, setWordQueue] = useState<SavedWord[] | null>(null);
  const [grammarQueue, setGrammarQueue] = useState<GrammarQ[] | null>(null);
  const [picker, setPicker] = useState(false);
  const [boxes, setBoxes] = useState<Record<string, GrammarBox>>({});
  useEffect(() => {
    let alive = true;
    setBoxes(readGrammarBoxes());
    void syncGrammarBoxes().then((b) => {
      if (alive) setBoxes(b);
    });
    return () => {
      alive = false;
    };
  }, []);

  const due = saved ? dueSavedWords(saved, 999) : [];
  const known = saved ? saved.filter((w) => w.box >= 2).length : 0;
  const grammar = data?.grammar ?? [];
  const now = Date.now();
  const grammarDue = grammar.filter((q) => !boxes[q.key] || boxes[q.key].due <= now);
  const grammarKnown = grammar.filter((q) => (boxes[q.key]?.box ?? 0) >= 2).length;
  const startGrammar = () => {
    // Эхлээд хугацаа нь болсон (өмнө алдсан) асуулт, дараа нь хараахан давтаагүй нь.
    const seen = grammarDue.filter((q) => boxes[q.key]).sort((a, b) => boxes[a.key].due - boxes[b.key].due);
    const fresh = shuffle(grammarDue.filter((q) => !boxes[q.key]));
    setGrammarQueue([...seen, ...fresh].slice(0, GRAMMAR_ROUNDS));
  };

  if (wordQueue)
    return (
      <Shell tab="review" title="Давтах">
        <Flashcards queue={wordQueue} signedIn={signedIn} onDone={() => setWordQueue(null)} />
      </Shell>
    );
  if (grammarQueue)
    return (
      <Shell tab="review" title="Давтах">
        <GrammarQuiz
          questions={grammarQueue}
          signedIn={signedIn}
          onDone={() => {
            setGrammarQueue(null);
            setBoxes(readGrammarBoxes());
          }}
        />
      </Shell>
    );

  return (
    <Shell tab="review" title="Давтах" lead="Өөрийн нэмсэн үгс, үзсэн хичээлийнхээ дүрмийг мартахаас өмнө давт.">
      <div className={s.card}>
        <p className={s.cardTitle}>Цээжлэх үгс</p>
        {saved === null ? (
          <p className={s.muted}>Үгсийг бэлдэж байна…</p>
        ) : saved.length === 0 ? (
          <p className={s.note}>
            Одоогоор нэмсэн үг алга. Хичээл үзэж байхдаа үгийн хажуугийн «＋»-г, эсвэл үг дээр дараад гарах цонх, толь бичгийн «＋ Цээжлэх
            үгсэд»-г дарж нэмнэ. Үг өөрөө автоматаар нэмэгдэхгүй.
          </p>
        ) : (
          <>
            <div className={s.stats}>
              <div>
                <b>{due.length}</b>
                <span>өнөөдөр давтах</span>
              </div>
              <div>
                <b>{known}</b>
                <span>тогтсон</span>
              </div>
              <div>
                <b>{saved.length}</b>
                <span>нэмсэн үг</span>
              </div>
            </div>
            {due.length > 0 ? (
              <button type="button" className={s.primary} onClick={() => setWordQueue(dueSavedWords(saved, 20))}>
                Давтаж эхлэх ({Math.min(20, due.length)} үг) →
              </button>
            ) : (
              <p className={s.muted}>Өнөөдөр давтах үг алга. Маргааш дахин ороорой.</p>
            )}
          </>
        )}
        <button type="button" className={s.ghost} aria-expanded={picker} onClick={() => setPicker((v) => !v)}>
          {picker ? "Жагсаалтыг хураах ▴" : "Үзсэн хичээлийн үгсээс нэмэх ▾"}
        </button>
        {picker &&
          (!data ? (
            <p className={s.muted}>Үгсийг бэлдэж байна…</p>
          ) : (
            <>
              {data.starter && <p className={s.note}>Чи хараахан хичээл дуусгаагүй тул 1-р номын эхний 3 хичээлийн үгсийг харуулж байна.</p>}
              <WordPicker words={data.words} />
            </>
          ))}
      </div>

      <div className={s.card}>
        <p className={s.cardTitle}>Дүрмээ давтах</p>
        {!data ? (
          <p className={s.muted}>Дүрмийн асуултыг бэлдэж байна…</p>
        ) : grammar.length === 0 ? (
          <p className={s.note}>Хичээл үзсэний дараа тэр хичээлийн дүрмийн асуултууд энд автоматаар орно.</p>
        ) : (
          <>
            <div className={s.stats}>
              <div>
                <b>{grammarDue.length}</b>
                <span>давтах асуулт</span>
              </div>
              <div>
                <b>{grammarKnown}</b>
                <span>тогтсон</span>
              </div>
              <div>
                <b>{grammar.length}</b>
                <span>нийт</span>
              </div>
            </div>
            {grammarDue.length > 0 ? (
              <button type="button" className={s.primary} onClick={startGrammar}>
                Дүрмээ давтах ({Math.min(GRAMMAR_ROUNDS, grammarDue.length)} асуулт) →
              </button>
            ) : (
              <p className={s.muted}>Өнөөдөр давтах дүрэм алга. Шинэ хичээл үзвэл нэмэгдэнэ.</p>
            )}
          </>
        )}
      </div>
      <PointsLine earned={0} signedIn={signedIn} />

      <h2 className={s.h2}>Бусад давтлага</h2>
      <div className={s.links}>
        <Link href="/korean/togloom" className={s.link}>
          <span aria-hidden>🎮</span>
          <span>
            <b>Үгээр тоглох</b>
            <small>Утгыг нь ол, сонсоод ол</small>
          </span>
        </Link>
        <Link href="/korean/sonsgol" className={s.link}>
          <span aria-hidden>🎧</span>
          <span>
            <b>Жинхэнэ яриа сонсох</b>
            <small>Солонгос хүний яриаг сонсоод угсар</small>
          </span>
        </Link>
        <Link href="/test?lang=ko" className={s.link}>
          <span aria-hidden>📝</span>
          <span>
            <b>TOPIK загвар шалгалт</b>
            <small>Шалгалтын хэлбэрээр өөрийгөө сорь</small>
          </span>
        </Link>
        <Link href="/korean/tuvshin" className={s.link}>
          <span aria-hidden>🎯</span>
          <span>
            <b>Түвшин тогтоох</b>
            <small>20 асуулт · аль хичээлээс үргэлжлүүлэхийг хэлнэ</small>
          </span>
        </Link>
        <Link href="/korean/toli" className={s.link}>
          <span aria-hidden>📖</span>
          <span>
            <b>Солонгос-монгол толь</b>
            <small>50 000 үг, зурж хайна</small>
          </span>
        </Link>
      </div>
    </Shell>
  );
}

/* ───────────────────────── Тоглоом ───────────────────────── */

type Mode = "meaning" | "korean" | "listen";
const MODES: { id: Mode; icon: string; title: string; sub: string }[] = [
  { id: "meaning", icon: "🇰🇷", title: "Утгыг нь ол", sub: "Солонгос үг → монгол утга" },
  { id: "korean", icon: "🇲🇳", title: "Солонгосоор нь ол", sub: "Монгол утга → солонгос үг" },
  { id: "listen", icon: "👂", title: "Сонсоод ол", sub: "Дуу → солонгос үг" },
];
const ROUNDS = 10;

type GameWord = { key: string; ko: string; mn: string; audio?: string };
type Round = { answer: GameWord; options: GameWord[] };

function makeRounds(words: GameWord[], mode: Mode): Round[] {
  const pool = mode === "listen" ? words.filter((w) => w.audio) : words;
  return shuffle(pool)
    .slice(0, ROUNDS)
    .map((answer) => {
      // Ижил утгатай, ижил бичлэгтэй үгийг сонголтод давхар оруулахгүй.
      const others = shuffle(pool.filter((w) => w.ko !== answer.ko && w.mn !== answer.mn)).slice(0, 3);
      return { answer, options: shuffle([answer, ...others]) };
    });
}

function Game({ words, mode, signedIn, onExit }: { words: GameWord[]; mode: Mode; signedIn: boolean | null; onExit: () => void }) {
  const [rounds, setRounds] = useState<Round[]>(() => makeRounds(words, mode));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const earned = usePointsEarned();
  const say = useSpeaker();
  const round = rounds[index];
  useEffect(() => {
    if (round && mode !== "korean") say(round.answer.audio);
  }, [round, mode, say]);
  const finished = !round && rounds.length > 0;
  useEffect(() => {
    if (!finished) return;
    // Тоглоом бүр өдөрт нэг удаа оноо өгнө: 10 + зөв хариултын хувиар 20 хүртэл.
    const accuracy = Math.round((right / rounds.length) * 100);
    awardPoints("game", `ko-words:${mode}:${new Date().toISOString().slice(0, 10)}`, gamePoints(accuracy), { lang: "ko", mode, accuracy });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  if (!round) {
    return (
      <div className={s.card}>
        <p className={s.big}>{right === rounds.length ? "🏆" : right >= rounds.length * 0.7 ? "👏" : "💪"}</p>
        <p className={s.cardTitle}>
          {rounds.length}-аас {right} зөв
        </p>
        <PointsLine earned={earned} signedIn={signedIn} />
        {signedIn && earned === 0 && <p className={s.muted}>Энэ тоглоомын өнөөдрийн оноог аль хэдийн авсан. Маргааш дахин авна.</p>}
        <div className={s.two}>
          <button type="button" className={s.ghost} onClick={onExit}>
            Өөр тоглоом
          </button>
          <button
            type="button"
            className={s.primary}
            onClick={() => {
              setRounds(makeRounds(words, mode));
              setIndex(0);
              setRight(0);
              setPicked(null);
            }}
          >
            Дахин тоглох
          </button>
        </div>
      </div>
    );
  }
  const choose = (w: GameWord) => {
    if (picked) return;
    setPicked(w.key);
    const ok = w.key === round.answer.key;
    if (ok) setRight((n) => n + 1);
    // Зөвхөн сурагчийн өөрөө нэмсэн үгийн давталтын хугацаанд нөлөөлнө (шинээр үг нэмэхгүй).
    gradeSavedWord(round.answer.ko, ok);
    if (mode === "korean") say(round.answer.audio);
  };
  return (
    <div className={s.card}>
      <div className={s.gameTop}>
        <button type="button" className={s.x} onClick={onExit} aria-label="Тоглоомоос гарах">
          ✕
        </button>
        <span className={s.count}>
          {index + 1} / {rounds.length}
        </span>
      </div>
      {mode === "meaning" && (
        <button type="button" className={s.word} lang="ko" onClick={() => say(round.answer.audio)}>
          {round.answer.ko} {round.answer.audio && <span className={s.spk}>🔊</span>}
        </button>
      )}
      {mode === "korean" && <p className={s.prompt}>{round.answer.mn}</p>}
      {mode === "listen" && (
        <button type="button" className={s.listenBtn} onClick={() => say(round.answer.audio)}>
          🔊 Дахин сонсох
        </button>
      )}
      <div className={s.options}>
        {round.options.map((w) => {
          const isAnswer = w.key === round.answer.key;
          const cls = !picked ? s.option : isAnswer ? `${s.option} ${s.ok}` : picked === w.key ? `${s.option} ${s.no}` : `${s.option} ${s.dim}`;
          return (
            <button key={w.key} type="button" className={cls} lang={mode === "meaning" ? undefined : "ko"} onClick={() => choose(w)}>
              {mode === "meaning" ? w.mn : w.ko}
            </button>
          );
        })}
      </div>
      {picked && (
        <>
          <p className={s.reveal}>
            <span lang="ko">{round.answer.ko}</span> — {round.answer.mn}
          </p>
          <p className={s.saveLine}>
            <SaveWordButton ko={round.answer.ko} mn={round.answer.mn} audio={round.answer.audio} />
          </p>
          <button
            type="button"
            className={s.primary}
            onClick={() => {
              setPicked(null);
              setIndex((i) => i + 1);
            }}
          >
            Дараагийнх →
          </button>
        </>
      )}
    </div>
  );
}

export function KoreanGamesTab() {
  const data = useWords();
  const saved = useSavedWords();
  const signedIn = useSignedIn();
  const [mode, setMode] = useState<Mode | null>(null);
  const [source, setSource] = useState<"lessons" | "saved">("lessons");
  const mine: GameWord[] = (saved ?? []).map((w) => ({ key: w.ko, ko: w.ko, mn: w.mn, audio: w.audio }));
  const canMine = mine.length >= 4;
  const words: GameWord[] = source === "saved" && canMine ? mine : (data?.words ?? []);
  return (
    <Shell tab="games" title="Тоглоом" lead="Үгээрээ тоглож бататга. Тоглоом бүр өдөрт нэг удаа оноо өгнө.">
      {mode && words.length >= 4 ? (
        <Game key={`${mode}-${source}`} words={words} mode={mode} signedIn={signedIn} onExit={() => setMode(null)} />
      ) : (
        <>
          <div className={s.seg} role="radiogroup" aria-label="Аль үгсээр тоглох вэ">
            <button type="button" role="radio" aria-checked={source === "lessons"} className={source === "lessons" ? `${s.segBtn} ${s.segOn}` : s.segBtn} onClick={() => setSource("lessons")}>
              Үзсэн хичээлийн үгс{data ? ` (${data.words.length})` : ""}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={source === "saved"}
              disabled={!canMine}
              className={source === "saved" && canMine ? `${s.segBtn} ${s.segOn}` : s.segBtn}
              onClick={() => setSource("saved")}
            >
              Миний нэмсэн үгс ({mine.length})
            </button>
          </div>
          {!data ? (
            <p className={s.muted}>Үгсийг бэлдэж байна…</p>
          ) : (
            <p className={s.note}>
              {source === "saved" && canMine
                ? `Чиний «Цээжлэх үгс»-ийн ${mine.length} үгээс санамсаргүй ${Math.min(ROUNDS, mine.length)}-ыг асууна.`
                : data.starter
                  ? "Чи хараахан хичээл дуусгаагүй тул 1-р номын эхний 3 хичээлийн үгсээр тоглоно."
                  : `Чиний үзсэн хичээлүүдийн ${data.words.length} үгээс санамсаргүй ${ROUNDS}-ыг асууна.`}
              {!canMine && " «Миний нэмсэн үгс»-ээр тоглоход дор хаяж 4 үг нэмсэн байх хэрэгтэй."}
            </p>
          )}
          <div className={s.links}>
            {MODES.map((m) => (
              <button key={m.id} type="button" className={s.link} disabled={words.length < 4} onClick={() => setMode(m.id)}>
                <span aria-hidden>{m.icon}</span>
                <span>
                  <b>{m.title}</b>
                  <small>{m.sub}</small>
                </span>
              </button>
            ))}
            <Link href="/korean/sonsgol" className={s.link}>
              <span aria-hidden>🎧</span>
              <span>
                <b>Сонсоод угсар</b>
                <small>Жинхэнэ яриаг сонсоод өгүүлбэрийг эвлүүл</small>
              </span>
            </Link>
          </div>
          <PointsLine earned={0} signedIn={signedIn} />
        </>
      )}
    </Shell>
  );
}

/* ───────────────────────── Профайл ───────────────────────── */

export function KoreanProfileTab({ shelf }: { shelf: { id: string; name: string; keys: string[] }[] }) {
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [today, setToday] = useState<number | null>(null);
  const [placement, setPlacement] = useState<PlacementResult | null>(null);
  const [koLevel, setKoLevel] = useState<number | null>(null);
  // Хятад хэл ч сурдаг хүнд (түвшнээ сонгосон бол) HSK түвшнийг зэрэгцүүлж харуулна.
  const [hskLevel, setHskLevel] = useState<number | null>(null);
  const savedCount = useSavedWords()?.length ?? 0;
  useEffect(() => {
    let alive = true;
    setStudyLang("ko");
    setProgress(readProgress());
    setPlacement(readPlacement());
    setKoLevel(readTopikLevel());
    try {
      const n = Number(window.localStorage.getItem("activeHskLevel"));
      if (Number.isInteger(n) && n >= 1 && n <= 9) setHskLevel(n);
    } catch {
      /* ignore */
    }
    void syncProgress().then((merged) => {
      if (alive) {
        setProgress(merged);
        setKoLevel(readTopikLevel());
      }
    });
    void supabase?.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setEmail(data.session?.user.email ?? null);
      if (data.session) void fetchMyPointsToday().then((n) => alive && setToday(n));
    });
    return () => {
      alive = false;
    };
  }, []);
  const all = shelf.flatMap((b) => b.keys);
  const done = all.filter((k) => progress[k]).length;
  const stars = all.reduce((n, k) => n + (progress[k] ?? 0), 0);
  const name = email ? email.split("@")[0] : null;

  return (
    <Shell tab="profile" title="Профайл">
      <div className={s.card}>
        <div className={s.who}>
          <span className={s.avatar} aria-hidden>
            {name ? name[0].toUpperCase() : "🙂"}
          </span>
          <span>
            <b className={s.name}>{email === undefined ? "…" : (name ?? "Зочин")}</b>
            <small className={s.muted}>{email === null ? "Нэвтрээгүй — явц зөвхөн энэ утсанд хадгалагдана" : [koLevel ? formatTopikLevel(koLevel) : null, hskLevel ? `HSK ${hskLevel}` : null].filter(Boolean).join(" · ") || "Солонгос хэл сурч байна"}</small>
          </span>
        </div>
        {email === null && (
          <Link href="/login" className={s.primary}>
            Нэвтрэх / бүртгүүлэх
          </Link>
        )}
      </div>

      <div className={s.stats}>
        <div>
          <b>
            {done}
            <small>/{all.length}</small>
          </b>
          <span>хичээл</span>
        </div>
        <div>
          <b>★ {stars}</b>
          <span>од</span>
        </div>
        <div>
          <b>{today ?? "–"}</b>
          <span>өнөөдрийн оноо</span>
        </div>
      </div>
      <Link href="/korean/davtah" className={s.link}>
        <span aria-hidden>🔤</span>
        <span>
          <b>Цээжлэх үгс: {savedCount}</b>
          <small>Өөрөө нэмсэн үгсээ давтах, шинээр нэмэх</small>
        </span>
      </Link>

      <Link href="/chat" className={s.link}>
        <span aria-hidden>💬</span>
        <span>
          <b>Групп чат</b>
          <small>Солонгос хэл сурч буй нэг түвшнийхэнтэйгээ асууж, хамт суралц</small>
        </span>
      </Link>

      <Link href="/korean/tuvshin" className={s.link}>
        <span aria-hidden>🎯</span>
        <span>
          <b>{placement ? `Түвшин: ${placement.level}` : "Түвшнээ тогтоох"}</b>
          <small>{placement ? `Зөвлөсөн хичээл: ${placement.lessonLabel}` : "20 асуулт · 5 минут"}</small>
        </span>
      </Link>

      <h2 className={s.h2}>Номын ахиц</h2>
      <div className={s.card}>
        {shelf.map((b) => {
          const n = b.keys.filter((k) => progress[k]).length;
          return (
            <div key={b.id} className={s.bar}>
              <span className={s.barName}>{b.name}</span>
              <span className={s.barTrack} aria-hidden>
                <span style={{ width: `${b.keys.length ? Math.round((n / b.keys.length) * 100) : 0}%` }} />
              </span>
              <span className={s.barNum}>
                {n}/{b.keys.length}
              </span>
            </div>
          );
        })}
      </div>

      <h2 className={s.h2}>Тохиргоо</h2>
      <KoreanFontPicker sample="한국어" />
      <div className={s.links}>
        <Link href="/profile" className={s.link}>
          <span aria-hidden>👤</span>
          <span>
            <b>Бүртгэл, анги, гэрчилгээ</b>
            <small>Нийт бүртгэлийн хуудас (хятад хэлний ахицтай хамт)</small>
          </span>
        </Link>
        <Link href="/settings" className={s.link}>
          <span aria-hidden>⚙️</span>
          <span>
            <b>Аппын тохиргоо</b>
            <small>Өнгө, сануулга, хэл</small>
          </span>
        </Link>
      </div>
    </Shell>
  );
}
