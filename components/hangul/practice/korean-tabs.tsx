"use client";

import { TemeeEmojiIcon } from "@/components/temee/temee-emoji-icon";
import { formatTopikLevel, readTopikLevel } from "@/components/hangul/korean-level";
import Link from "next/link";
import { ProfileAppView } from "@/components/mobile/profile-app-view";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app/app-shell";
import { cacheStudyLang } from "@/components/lang/study-lang";
import { supabase } from "@/lib/supabase/client";
import { fetchMyPointsToday } from "@/lib/points/rank";
import { KoreanFontPicker, KoreanFontRoot } from "../korean-font-picker";
import { readPlacement, type PlacementResult } from "../placement/placement-store";
import { dueLessonReviews, readProgress, syncProgress, touchLessonReview } from "../progress";
import { awardPoints, POINTS_AWARDED_EVENT } from "@/lib/points/award";
import { gamePoints } from "@/lib/points/points-config";
import { SaveWordButton } from "./save-word-button";
import { FolderChips, useWordFolders } from "@/components/words/word-folders-ui";
import { LESSON_FOLDER, folderName, folderOf } from "@/lib/words/word-folders";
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
import { KoreanPlay, PLAY_MODES, type PlayMode } from "./korean-play";
import { MASTERY_EVENT, dueExamWords, gradeWord, readMastery, type MasteryMap } from "./word-mastery";
import s from "./korean-tabs.module.css";

/**
 * Солонгос хэл сонгосон хүний доод цэсийн «Давтах», «Тоглоом», «Профайл».
 * Үгийн сан нь сурагчийн үзсэн хичээлүүдийн үгс (practice/words.ts).
 */
function useWords() {
  const [state, setState] = useState<Practice | null>(null);
  useEffect(() => {
    let alive = true;
    cacheStudyLang("ko");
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
  // Богино давталт: үзсэн хичээлийн үгээр (бүгд, эсвэл давтах хугацаа болсон нэг хичээлийн).
  const [quick, setQuick] = useState<{ words: PracticeWord[]; lessonKey: string | null } | null>(null);
  const [dueLessons, setDueLessons] = useState<string[]>([]);
  useEffect(() => {
    setDueLessons(dueLessonReviews());
  }, []);
  const prefixOfBook = (book: string) => (book === "hangul" ? "h" : book === "1" ? "b" : `k${book}-`);
  const lessonCards = dueLessons
    .map((lessonKey) => {
      const words = (data?.words ?? []).filter((w) => `${prefixOfBook(w.book)}${w.lesson}` === lessonKey);
      const first = words[0];
      return first && words.length >= 4 ? { lessonKey, words, label: `${BOOK_LABEL[first.book] ?? first.book} · ${first.lesson}-р хичээл` } : null;
    })
    .filter((x): x is { lessonKey: string; words: PracticeWord[]; label: string } => x !== null)
    .slice(0, 3);
  // Баруун самбарын «🔥 өдөр» — нүүрний статус мөртэй нэг эх сурвалж.
  const [streak, setStreak] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    void import("@/lib/retention/retention-service")
      .then(({ getStreakUnified }) => getStreakUnified())
      .then((v) => {
        if (alive) setStreak(v?.currentStreak ?? 0);
      })
      .catch(() => {
        if (alive) setStreak(0);
      });
    return () => {
      alive = false;
    };
  }, []);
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

  // Хавтас (хятадын «Миний үгс»-тэй ижил): сонговол зөвхөн тэр хавтсын үгээр давтана.
  const [folder, setFolder] = useState("all");
  const { version: foldersVersion } = useWordFolders("ko");
  const wordFolder = (w: SavedWord) => (foldersVersion >= 0 ? folderOf("ko", w.ko, LESSON_FOLDER) : LESSON_FOLDER);
  const allSaved = saved;
  const folderCounts: Record<string, number> = {};
  for (const w of allSaved ?? []) folderCounts[wordFolder(w)] = (folderCounts[wordFolder(w)] ?? 0) + 1;
  const inFolder = saved && folder !== "all" ? saved.filter((w) => wordFolder(w) === folder) : saved;
  const due = inFolder ? dueSavedWords(inFolder, 999) : [];
  const known = inFolder ? inFolder.filter((w) => w.box >= 2).length : 0;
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
  if (quick)
    return (
      <Shell tab="review" title="Давтах">
        <Game
          key={quick.lessonKey ?? "all"}
          words={quick.words}
          mode="meaning"
          signedIn={signedIn}
          onExit={() => {
            if (quick.lessonKey) {
              touchLessonReview(quick.lessonKey);
              setDueLessons(dueLessonReviews());
            }
            setQuick(null);
          }}
        />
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

  // ↓ Хятадын «Давтах» (components/review/review-menu-hub-client.tsx)-тай ижил бүтэц, ижил классууд.
  const learning = inFolder ? inFolder.length - known : 0;
  const startWords = () => {
    // Цээжлэх үг нэмээгүй ч үзсэн хичээлийн үгээр шууд давтана (хоосон дэлгэц гаргахгүй).
    if ((!saved || saved.length === 0) && data && !data.starter && data.words.length >= 4) return setQuick({ words: data.words, lessonKey: null });
    if (!saved || saved.length === 0) return setPicker(true);
    const pool = inFolder ?? saved;
    if (pool.length === 0) return;
    setWordQueue(due.length > 0 ? dueSavedWords(pool, 20) : pool.slice(0, 20));
  };
  const cardBtn = { width: "100%", textAlign: "left" as const };
  const rightRail = (
    <div className="bs-review-hub bs-review-hub--rail">
      <p className="bs-tm-sec">Өнөөдөр</p>
      <div className="bs-tm-stat-row">
        <div className="bs-tm-stat">
          <div className="bs-tm-stat-ic" aria-hidden>🔥</div>
          <div className="bs-tm-stat-n">{streak === null ? "—" : streak}</div>
          <div className="bs-tm-stat-l">өдөр</div>
        </div>
        <div className="bs-tm-stat">
          <div className="bs-tm-stat-ic" aria-hidden>⚡</div>
          <div className="bs-tm-stat-n">{saved === null ? "—" : `${due.length}/${saved.length}`}</div>
          <div className="bs-tm-stat-l">үг</div>
        </div>
      </div>
      <p className="bs-tm-sec">Материал</p>
      <Link href="/korean/nom" className="bs-tm-card">
        <span className="bs-tm-card-ic bs-tm-card-ic--3d" aria-hidden><img src="/icons3d/book.webp" alt="" width={44} height={44} /></span>
        <span className="bs-tm-card-body">
          <span className="bs-tm-card-title">Ном сонгох</span>
          <span className="bs-tm-card-sub">Хангыл · 1–6-р ном — бүх ном</span>
        </span>
        <span className="bs-tm-card-chev" aria-hidden>›</span>
      </Link>
    </div>
  );
  const row = (href: string, icon: string, title: string, sub: string) => (
    <Link href={href} className="bs-tm-card">
      <span className="bs-tm-card-ic bs-tm-card-ic--3d" aria-hidden><img src={`/icons3d/${icon}.webp`} alt="" width={44} height={44} /></span>
      <span className="bs-tm-card-body">
        <span className="bs-tm-card-title">{title}</span>
        <span className="bs-tm-card-sub">{sub}</span>
      </span>
      <span className="bs-tm-card-chev" aria-hidden>›</span>
    </Link>
  );

  return (
    <AppShell activeTab="review" desktopWidth="wide" rightRail={rightRail}>
      <KoreanFontRoot />
      <div className="bs-review-hub">
        <h1 className="bs-rv-title bs-page-in">Давтах</h1>

        <button type="button" className="bs-tm-feat" style={cardBtn} onClick={startWords}>
          <TemeeEmojiIcon variant="featured" className="bs-tm-feat-img" width={70} height={70} />
          <div className="flex-1 min-w-0">
            <p className="bs-tm-feat-title">Өнөөдрийн давталт 🔥</p>
            <p className="bs-tm-feat-sub">
              {saved === null
                ? "Ачааллаж байна…"
                : saved.length === 0
                  ? data && !data.starter && data.words.length >= 4
                    ? `Үзсэн хичээлийнхээ ${data.words.length} үгээс давтах`
                    : "Эхлээд нэг хичээл үз, эсвэл цээжлэх үгээ нэм"
                  : due.length > 0
                    ? `${due.length} үг хүлээж байна`
                    : "Өнөөдрийн үгээ давтсан — хүсвэл дахин давт"}
            </p>
          </div>
          <span className="bs-rv-go">Эхлэх</span>
        </button>

        {/* Давтах хугацаа болсон хичээл: дуусгаснаас хойш 1, 3, 7, 14, 30 хоногийн дараа */}
        {lessonCards.map((card) => (
          <button key={card.lessonKey} type="button" className="bs-tm-card" style={cardBtn} onClick={() => setQuick({ words: card.words, lessonKey: card.lessonKey })}>
            <span className="bs-tm-card-ic" aria-hidden style={{ fontSize: 26 }}>⏰</span>
            <span className="bs-tm-card-body">
              <span className="bs-tm-card-title">Давтах цаг боллоо: {card.label}</span>
              <span className="bs-tm-card-sub">Мартахаас өмнө {card.words.length} үгээ 2 минут сэргээ</span>
            </span>
            <span className="bs-tm-card-chev" aria-hidden>›</span>
          </button>
        ))}

        {/* Дүрмээ давтах — өдрийн давталтын дараах хоёр дахь гол хаалга (хятадын «Ханзны дэвтэр»-ийн байрлал) */}
        <button type="button" className="bs-hz-book" style={cardBtn} disabled={grammarDue.length === 0} onClick={startGrammar}>
          <img className="bs-hz-book-img" src="/icons3d/notebook.webp" alt="" width={58} height={58} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="bs-hz-book-title">🧩 Дүрмээ давтах</span>
            <span className="bs-hz-book-sub">
              {!data
                ? "Дүрмийн асуултыг бэлдэж байна…"
                : grammar.length === 0
                  ? "Хичээл үзсэний дараа тэр хичээлийн дүрмийн асуултууд энд орно."
                  : grammarDue.length > 0
                    ? `${grammarDue.length} асуулт хүлээж байна · ${grammarKnown} тогтсон · нийт ${grammar.length}`
                    : "Өнөөдөр давтах дүрэм алга. Шинэ хичээл үзвэл нэмэгдэнэ."}
            </span>
          </span>
          <span className="bs-rv-go">Давтах</span>
        </button>

        <p className="bs-tm-sec" style={{ marginTop: 18 }}>Үг</p>
        {allSaved && allSaved.length > 0 && (
          <FolderChips lang="ko" value={folder} onChange={setFolder} counts={folderCounts} total={allSaved.length} />
        )}
        <button type="button" className="bs-tm-card" style={cardBtn} onClick={startWords}>
          <span className="bs-tm-card-ic bs-tm-card-ic--3d" aria-hidden><img src="/icons3d/heart.webp" alt="" width={44} height={44} /></span>
          <span className="bs-tm-card-body">
            <span className="bs-tm-card-title">{folder === "all" ? "Миний үгс" : `📁 ${folderName("ko", folder)}`}</span>
            <span className="bs-tm-card-sub">
              {saved && saved.length > 0
                ? inFolder && inFolder.length === 0
                  ? "Энэ хавтсанд үг алга"
                  : `${learning} цээжилж буй · ${known} цээжилсэн · дарж давтана` : "Цээжлэх үгээ өөрөө сонгож цуглуулна"}
            </span>
          </span>
          <span className="bs-tm-card-chev" aria-hidden>›</span>
        </button>
        <button type="button" className="bs-tm-card" style={cardBtn} aria-expanded={picker} onClick={() => setPicker((v) => !v)}>
          <span className="bs-tm-card-ic bs-tm-card-ic--3d" aria-hidden><img src="/icons3d/cards.webp" alt="" width={44} height={44} /></span>
          <span className="bs-tm-card-body">
            <span className="bs-tm-card-title">Үг нэмэх</span>
            <span className="bs-tm-card-sub">Үзсэн хичээлийн үгсээс сонгох</span>
          </span>
          <span className="bs-tm-card-chev" aria-hidden>{picker ? "▴" : "›"}</span>
        </button>
        {picker &&
          (!data ? (
            <p className={s.muted}>Үгсийг бэлдэж байна…</p>
          ) : (
            <div className={s.card}>
              {data.starter && <p className={s.note}>Чи хараахан хичээл дуусгаагүй тул 1-р номын эхний 3 хичээлийн үгсийг харуулж байна.</p>}
              <WordPicker words={data.words} />
            </div>
          ))}
        {row("/korean/toli", "books", "Толь бичиг", "Солонгос, монголоор хайх · зурж хайна · 50 000 үг")}

        <p className="bs-tm-sec" style={{ marginTop: 18 }}>Сонсох · Ярих</p>
        {row("/korean/sonsgol", "head", "Жинхэнэ яриа сонсох", "Солонгос хүний яриаг сонсоод угсар")}

        <p className="bs-tm-sec" style={{ marginTop: 18 }}>Шалгалт</p>
        {row("/korean/topik/daily", "flame", "Өдрийн 5 асуулт", "Жинхэнэ TOPIK асуулт · 5 минут")}
        {row("/korean/topik", "puzzle", "TOPIK-т бэлдэх", "Өнөөдрийн даалгавар · алдаан дээр чинь тулгуурласан хичээл")}
        {row("/test?lang=ko", "trophy", "TOPIK шалгалт", "Шалгалтын хэлбэрээр өөрийгөө сорь")}
        {row("/korean/tuvshin", "pencil", "Түвшин тогтоох", "20 асуулт · аль хичээлээс үргэлжлүүлэхийг хэлнэ")}
        <PointsLine earned={0} signedIn={signedIn} />
      </div>
    </AppShell>
  );
}

/* ───────────────────────── Тоглоом ───────────────────────── */

type Mode = "meaning" | "korean" | "listen";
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
    gradeWord(round.answer, ok);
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
  // null = тоглоомын нүүр; бусад үед «Тоглож сурах» (тохиргоо → тоглоом). Товчлолоор орвол тэр ганц төрөл сонгогдоно.
  const [open, setOpen] = useState<PlayMode | "all" | "exam" | null>(null);
  const mastery = useMasteryMap();
  const mine: GameWord[] = (saved ?? []).map((w) => ({ key: w.ko, ko: w.ko, mn: w.mn, audio: w.audio }));
  const examDue = dueExamWords(mastery).length;
  // ↓ Хятадын «Тоглоом» (components/mobile/games-app-view.tsx)-той ижил бүтэц, ижил классууд.
  const tile = "rounded-[20px] border border-[var(--app-border)] bg-[var(--app-card)] px-3.5 py-3 text-left shadow-[var(--app-shadow)] transition active:scale-[0.98] disabled:opacity-50";
  if (open)
    return (
      <AppShell activeTab="games" desktopWidth="wide">
        <KoreanFontRoot />
        <div className={s.page}>
          <KoreanPlay
            key={open}
            lessonWords={data ? data.words : null}
            savedWords={mine}
            starter={!!data?.starter}
            preset={open === "all" ? null : open}
            onBack={() => setOpen(null)}
          />
        </div>
      </AppShell>
    );
  return (
    <AppShell activeTab="games" desktopWidth="wide">
      <KoreanFontRoot />
      <h1 className="bs-tm-page-title bs-page-in">Тоглоом</h1>

      <section className="bs-page-in overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#7C4DDB,#511CAD_55%,#A383F0)] p-5 text-white shadow-[0_10px_28px_rgba(124,77,219,0.35)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/temee/v3/play.webp"
          alt=""
          width={112}
          height={112}
          className="pointer-events-none float-right -mr-2 -mt-3 ml-2 h-28 w-28 select-none object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.2)]"
        />
        <h2 className="mt-1 text-2xl font-extrabold leading-tight">Тоглож сурах</h2>
        <p className="mt-1 text-sm leading-5 text-emerald-50">Түвшиндээ тохирсон үгсээр · цээжилсэн үг дахин гарахгүй · 3 минут</p>
        <button
          type="button"
          onClick={() => setOpen("all")}
          className="mt-4 inline-flex w-full items-center justify-center rounded-full bg-white px-6 py-3.5 text-base font-extrabold text-emerald-700 shadow-md transition active:scale-[0.98] disabled:opacity-60 sm:w-auto"
        >
          ▶ Эхлэх
        </button>
      </section>

      {examDue > 0 && (
        <button type="button" className={`${tile} mt-3 w-full`} onClick={() => setOpen("exam")}>
          <p className="text-[15px] font-extrabold text-[var(--app-text)]">📝 Шалгалт: {examDue} үг</p>
          <p className="text-xs text-[var(--app-muted)]">Цээжилсэн үгсээ шалгах цаг боллоо</p>
        </button>
      )}

      <p className="bs-tm-sec">Нэг төрлөөр тоглох</p>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {PLAY_MODES.map((m) => (
          <button key={m.id} type="button" className={tile} onClick={() => setOpen(m.id)}>
            <p className="text-2xl" aria-hidden>{m.icon}</p>
            <p className="mt-1 text-[15px] font-extrabold text-[var(--app-text)]">{m.label}</p>
            <p className="text-xs text-[var(--app-muted)]">{m.sub}</p>
          </button>
        ))}
        <Link href="/korean/sonsgol" className={tile}>
          <p className="text-2xl" aria-hidden>🎙️</p>
          <p className="mt-1 text-[15px] font-extrabold text-[var(--app-text)]">Диктант</p>
          <p className="text-xs text-[var(--app-muted)]">Өгүүлбэр сонсоод угсар</p>
        </Link>
      </div>
      <PointsLine earned={0} signedIn={signedIn} />
    </AppShell>
  );
}

function useMasteryMap(): MasteryMap {
  const [map, setMap] = useState<MasteryMap>({});
  useEffect(() => {
    const load = () => setMap(readMastery());
    load();
    window.addEventListener(MASTERY_EVENT, load);
    return () => window.removeEventListener(MASTERY_EVENT, load);
  }, []);
  return map;
}

/* ───────────────────────── Профайл ───────────────────────── */

/**
 * Профайл — хятад талын профайлтай ЯГ адил (нэр, зураг солих, амжилтын тэмдэг, сануулга, бүлэг, гарах);
 * дээр нь солонгос хэлний ахиц (хичээл, од, цээжлэх үгс, түвшин, номын ахиц) нэмэгдэнэ.
 */
export function KoreanProfileTab({ shelf }: { shelf: { id: string; name: string; keys: string[] }[] }) {
  return (
    <>
      <KoreanFontRoot />
      <ProfileAppView koreanExtras={<KoreanProfileExtras shelf={shelf} />} />
    </>
  );
}

function KoreanProfileExtras({ shelf }: { shelf: { id: string; name: string; keys: string[] }[] }) {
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
    cacheStudyLang("ko");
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

  return (
    <div className={s.profileExtras}>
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

      <h2 className={s.h2}>Солонгос үсгийн хэлбэр</h2>
      <KoreanFontPicker sample="한국어" />
    </div>
  );
}
