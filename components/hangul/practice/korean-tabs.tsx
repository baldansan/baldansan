"use client";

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
import { dueWords, gradeWord, knownCount, loadPracticeWords, shuffle, type PracticeWord } from "./words";
import s from "./korean-tabs.module.css";

/**
 * Солонгос хэл сонгосон хүний доод цэсийн «Давтах», «Тоглоом», «Профайл».
 * Үгийн сан нь сурагчийн үзсэн хичээлүүдийн үгс (practice/words.ts).
 */
function useWords() {
  const [state, setState] = useState<{ words: PracticeWord[]; starter: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    setStudyLang("ko");
    void loadPracticeWords().then((res) => {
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

function Flashcards({ queue, onDone }: { queue: PracticeWord[]; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [knew, setKnew] = useState(0);
  const say = useSpeaker();
  const word = queue[index];
  useEffect(() => {
    if (word) say(word.audio);
  }, [word, say]);
  if (!word) {
    return (
      <div className={s.card}>
        <p className={s.big}>🎉</p>
        <p className={s.cardTitle}>Өнөөдрийн давталт дууслаа</p>
        <p className={s.muted}>
          {queue.length} үгээс {knew}-г мэдэж байна. Мартсан үгс дараагийн давталтад дахин гарна.
        </p>
        <button type="button" className={s.primary} onClick={onDone}>
          Болсон
        </button>
      </div>
    );
  }
  const grade = (ok: boolean) => {
    gradeWord(word.key, ok);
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
        {word.ko} <span className={s.spk}>🔊</span>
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

export function KoreanReviewTab() {
  const data = useWords();
  const [queue, setQueue] = useState<PracticeWord[] | null>(null);
  const [tick, setTick] = useState(0);
  const stats = useMemo(() => {
    if (!data) return null;
    return { total: data.words.length, due: dueWords(data.words, 999).length, known: knownCount(data.words) };
    // tick: давталт дууссаны дараа тоог шинэчилнэ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, tick]);

  return (
    <Shell tab="review" title="Давтах" lead="Үзсэн хичээлийнхээ үгсийг мартахаас өмнө давт.">
      {queue ? (
        <Flashcards
          queue={queue}
          onDone={() => {
            setQueue(null);
            setTick((n) => n + 1);
          }}
        />
      ) : (
        <>
          <div className={s.card}>
            <p className={s.cardTitle}>Үгээ давтах</p>
            {!data || !stats ? (
              <p className={s.muted}>Үгсийг бэлдэж байна…</p>
            ) : (
              <>
                {data.starter && <p className={s.note}>Чи хараахан хичээл дуусгаагүй тул 1-р номын эхний 3 хичээлийн үгсээр эхэлье.</p>}
                <div className={s.stats}>
                  <div>
                    <b>{stats.due}</b>
                    <span>өнөөдөр давтах</span>
                  </div>
                  <div>
                    <b>{stats.known}</b>
                    <span>тогтсон</span>
                  </div>
                  <div>
                    <b>{stats.total}</b>
                    <span>нийт үг</span>
                  </div>
                </div>
                {stats.due > 0 ? (
                  <button type="button" className={s.primary} onClick={() => setQueue(dueWords(data.words, 20))}>
                    Давтаж эхлэх ({Math.min(20, stats.due)} үг) →
                  </button>
                ) : (
                  <p className={s.muted}>Өнөөдөр давтах үг алга. Маргааш дахин ороорой, эсвэл шинэ хичээл үз.</p>
                )}
              </>
            )}
          </div>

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
        </>
      )}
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

type Round = { answer: PracticeWord; options: PracticeWord[] };

function makeRounds(words: PracticeWord[], mode: Mode): Round[] {
  const pool = mode === "listen" ? words.filter((w) => w.audio) : words;
  return shuffle(pool)
    .slice(0, ROUNDS)
    .map((answer) => {
      // Ижил утгатай, ижил бичлэгтэй үгийг сонголтод давхар оруулахгүй.
      const others = shuffle(pool.filter((w) => w.ko !== answer.ko && w.mn !== answer.mn)).slice(0, 3);
      return { answer, options: shuffle([answer, ...others]) };
    });
}

function Game({ words, mode, onExit }: { words: PracticeWord[]; mode: Mode; onExit: () => void }) {
  const [rounds, setRounds] = useState<Round[]>(() => makeRounds(words, mode));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const say = useSpeaker();
  const round = rounds[index];
  useEffect(() => {
    if (round && mode !== "korean") say(round.answer.audio);
  }, [round, mode, say]);

  if (!round) {
    return (
      <div className={s.card}>
        <p className={s.big}>{right === rounds.length ? "🏆" : right >= rounds.length * 0.7 ? "👏" : "💪"}</p>
        <p className={s.cardTitle}>
          {rounds.length}-аас {right} зөв
        </p>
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
  const choose = (w: PracticeWord) => {
    if (picked) return;
    setPicked(w.key);
    const ok = w.key === round.answer.key;
    if (ok) setRight((n) => n + 1);
    // Буруу хариулсан үг давтлагад дахин гарна.
    gradeWord(round.answer.key, ok);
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
          {round.answer.ko} <span className={s.spk}>🔊</span>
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
  const [mode, setMode] = useState<Mode | null>(null);
  return (
    <Shell tab="games" title="Тоглоом" lead="Үзсэн хичээлийнхээ үгсээр тоглож бататга.">
      {mode && data ? (
        <Game key={mode} words={data.words} mode={mode} onExit={() => setMode(null)} />
      ) : (
        <>
          {!data ? (
            <p className={s.muted}>Үгсийг бэлдэж байна…</p>
          ) : (
            <p className={s.note}>
              {data.starter
                ? "Чи хараахан хичээл дуусгаагүй тул 1-р номын эхний 3 хичээлийн үгсээр тоглоно."
                : `Чиний үзсэн хичээлүүдийн ${data.words.length} үгээс санамсаргүй ${ROUNDS}-ыг асууна.`}
            </p>
          )}
          <div className={s.links}>
            {MODES.map((m) => (
              <button key={m.id} type="button" className={s.link} disabled={!data || data.words.length < 4} onClick={() => setMode(m.id)}>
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
  useEffect(() => {
    let alive = true;
    setStudyLang("ko");
    setProgress(readProgress());
    setPlacement(readPlacement());
    void syncProgress().then((merged) => {
      if (alive) setProgress(merged);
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
            <small className={s.muted}>{email === null ? "Нэвтрээгүй — явц зөвхөн энэ утсанд хадгалагдана" : "Солонгос хэл сурч байна"}</small>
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
