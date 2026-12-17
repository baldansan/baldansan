"use client";

import Image from "next/image";
import { VoiceCompare } from "@/components/speech/voice-compare";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AUDIO_V,
  HANGUL_LESSONS,
  shuffle,
  type Item,
  type Lesson,
  type Round,
} from "./lessons";
import { markGrammarDone, readProgress, saveStars, touchLessonReview } from "./progress";
import { addSavedWord, isWordSaved } from "./practice/saved-words";
import { BOOK1_LESSONS } from "./book1";
import { MouthArt } from "./mouth-art";
import { HangulWrite } from "./hangul-write";
import { HangulStrokeWrite } from "./hangul-stroke-write";
import { hangulCharData } from "./hangul-strokes";
import { KoreanFontRoot } from "./korean-font-picker";
import { KoTap, KoreanGlossary } from "./korean-word-tap";
import { SaveWordButton } from "./practice/save-word-button";
import { teachStem, teachWord } from "./korean-teach";
import s from "./hangul-play.module.css";

/** Хангыл — тоглож сурах хичээлийн тоглуулагч. Агуулга: ./lessons.ts */
export function HangulPlay({
  lessonId,
  book = "hangul",
  lesson: given,
  progressKey,
}: {
  lessonId: string;
  book?: "hangul" | "book1";
  /** 2-р номоос хойш: хичээлийг гаднаас өгнө (ном бүр тусдаа багц болж ачаалагдана). */
  lesson?: Lesson;
  progressKey?: string;
}) {
  const lesson =
    given ?? (book === "book1" ? BOOK1_LESSONS : HANGUL_LESSONS)[lessonId];
  const stages = lesson.stages;
  // Хичээлийн өөрийн үгс: өгүүлбэр дэх үг дээр дарахад эндээс түрүүлж хайна.
  const glossary = useMemo(() => {
    const words = new Map<string, string>();
    for (const st of stages) {
      if (st.kind !== "cards") continue;
      for (const item of st.items) {
        const key = item.big.trim();
        if (/^[\uac00-\ud7a3]{1,8}$/.test(key) && item.hint && !words.has(key))
          words.set(key, item.hint);
      }
    }
    return words;
  }, [stages]);

  // Хичээлийн зам (зүүн багана): тоглоомоос бусад үе бүр нэг мөр, тоглоом нь өмнөх үедээ багтана.
  const path = useMemo(() => {
    const out: { index: number; title: string; sub: string }[] = [];
    stages.forEach((st, index) => {
      if (st.kind === "game") return;
      const hasGame = stages[index + 1]?.kind === "game";
      const sub =
        st.kind === "intro"
          ? "Энэ хичээл юу өгөх вэ"
          : st.kind === "story"
          ? "Тэмээ багшийн тайлбар"
          : st.kind === "cards"
          ? `${st.items.length} үг · сонсох${hasGame ? ", тоглох" : ""}`
          : st.kind === "phrases"
          ? `${st.items.length} өгүүлбэр · сонсох${hasGame ? ", тоглох" : ""}`
          : st.kind === "write"
          ? "Гараар бичих"
          : st.kind === "chant"
          ? "Дарааллаар нь цээжлэх"
          : st.kind === "rules"
          ? `Дүрэм${hasGame ? " · тоглох" : ""}`
          : st.kind === "twins"
          ? "Төстэй авиаг ялгах"
          : "Өнөөдрийн олз";
      out.push({ index, title: st.title, sub });
    });
    return out;
  }, [stages]);
  // Энэ хичээлийн үгс (баруун багана): картаар заасан бүх үг, давхардалгүй.
  const wordList = useMemo(() => {
    const seen = new Set<string>();
    const out: Item[] = [];
    for (const st of stages) {
      if (st.kind !== "cards") continue;
      for (const item of st.items) {
        if (!item.hint || seen.has(item.big)) continue;
        seen.add(item.big);
        out.push(item);
      }
    }
    return out;
  }, [stages]);
  const [sheet, setSheet] = useState<null | "path" | "words">(null);
  // «Тэмээ багшийн хичээл»: үгийн картыг нэг нэгээр нь задалж заана.
  const [teachAt, setTeachAt] = useState(0);
  // Дунд шатнаас дээш (3A-аас хойших ном): үгсийг нэг нэгээр нь биш, бүгдийг нэг дор харуулна (эзэн 2026-12-17: «хэт уйтгартай, хэрэггүй»).
  const gridDefault = /^k[3-6]/.test(progressKey ?? "");
  const [grid, setGrid] = useState(gridDefault);
  const examples = useMemo(() => {
    const all: { ko: string; mn: string }[] = [];
    for (const st of stages)
      if (st.kind === "phrases")
        for (const item of st.items) all.push({ ko: item.big, mn: item.hint });
    return all;
  }, [stages]);

  // Алхамтай хичээл: сурагч алхмыг (үгс, дүрэм бүр, яриа, уншлага) тус тусад нь нээнэ.
  const parts = lesson.parts && lesson.parts.length > 1 ? lesson.parts : null;
  const lessonKey = progressKey ?? `${book === "book1" ? "b" : "h"}${lessonId}`;
  const [view, setView] = useState<"map" | "run" | "partDone">(parts ? "map" : "run");
  const [partKey, setPartKey] = useState<string | null>(null);
  const [partMistakes, setPartMistakes] = useState(0);
  const [partStars, setPartStars] = useState<Record<string, number>>({});
  const seq = useMemo(
    () => (partKey ? stages.map((st, i) => (st.part === partKey ? i : -1)).filter((i) => i >= 0) : []),
    [partKey, stages]
  );

  const [step, setStep] = useState(0);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [wrong, setWrong] = useState<string[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [heard, setHeard] = useState<string[]>([]);
  const [tiles, setTiles] = useState<Item[]>([]);
  const [chantAt, setChantAt] = useState(-1);
  const [ordered, setOrdered] = useState(0);
  const [chantWrong, setChantWrong] = useState<string | null>(null);
  const [chantMode, setChantMode] = useState<"listen" | "order">("listen");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stage = stages[step];

  // Дуу хаах: сурагч хаавал ЭНЭ хичээлийн турш (алхам сольсон, гараад буцаж орсон ч) дуу автоматаар гарахгүй.
  // Дараагийн хичээлд дахин нээлттэй эхэлнэ. Сонсголын асуултын 🔊 товчийг өөрөө дарвал л (force) тоглоно.
  const muteKey = `bs:ko-mute:${progressKey ?? `${book}-${lessonId}`}`;
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  useEffect(() => {
    try {
      const on = window.sessionStorage.getItem(muteKey) === "1";
      mutedRef.current = on;
      setMuted(on);
    } catch {
      /* хувийн горим */
    }
  }, [muteKey]);
  const toggleMute = () => {
    const on = !mutedRef.current;
    mutedRef.current = on;
    setMuted(on);
    try {
      if (on) window.sessionStorage.setItem(muteKey, "1");
      else window.sessionStorage.removeItem(muteKey);
    } catch {
      /* хувийн горим */
    }
    if (on) {
      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.pause();
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
      setChantAt(-1);
    }
  };

  const play = useCallback((src: string, force?: boolean) => {
    if (mutedRef.current && !force) return;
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
      const target = stages[next];
      if (!target) return;
      if (audioRef.current) audioRef.current.onended = null;
      setHeard([]);
      setPicked(null);
      setWrong([]);
      if (target.kind === "game") {
        const made = target.make();
        setRounds(made);
        setRoundIndex(0);
        if (made[0]?.audio && (!made[0].show || made[0].hear))
          play(made[0].audio);
      }
      if (target.kind === "chant") {
        setChantMode("listen");
        setChantAt(-1);
        setOrdered(0);
        setChantWrong(null);
      }
      setTeachAt(0);
      setGrid(gridDefault);
      if (!gridDefault && target.kind === "cards" && isWordCards(target.items)) {
        const first = target.items[0];
        if (first && !first.mute)
          play(`${lesson.audioDir}/${first.id}.mp3${AUDIO_V}`);
        if (first) setHeard([first.id]);
      }
      setStep(next);
      setSheet(null);
      if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    },
    [play, stages, lesson.audioDir, gridDefault]
  );

  const round = stage.kind === "game" ? rounds[roundIndex] : undefined;
  const part = parts?.find((x) => x.key === partKey) ?? null;
  const pos = seq.indexOf(step);
  const nextStage = parts && view === "run" && stage.kind !== "done" ? stages[seq[pos + 1]] : stages[step + 1];

  const startPart = useCallback(
    (key: string) => {
      const first = stages.findIndex((st) => st.part === key);
      if (first < 0) return;
      setPartKey(key);
      setPartMistakes(0);
      setView("run");
      goTo(first);
    },
    [goTo, stages]
  );

  // Хадгалсан алхмын одыг унших; ?p=<алхам> холбоосоор шууд тэр алхам руу орно (өдрийн төлөвлөгөөнөөс).
  useEffect(() => {
    if (!parts) return;
    const all = readProgress();
    const mine: Record<string, number> = {};
    for (const x of parts) if (all[`${lessonKey}#${x.key}`]) mine[x.key] = all[`${lessonKey}#${x.key}`];
    setPartStars(mine);
    const want = new URLSearchParams(window.location.search).get("p");
    if (want && parts.some((x) => x.key === want)) startPart(want);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonKey]);

  /** Хичээлийн замаас шууд үе рүү үсрэх: алхамтай хичээлд тэр үеийн алхмыг нээнэ. */
  const jumpTo = (index: number) => {
    const key = stages[index]?.part;
    if (!parts) return goTo(index);
    setSheet(null);
    if (!key) {
      setView("map");
      return;
    }
    setPartKey(key);
    setPartMistakes(0);
    setView("run");
    goTo(index);
  };
  const partResult = partMistakes <= 1 ? 3 : partMistakes <= 4 ? 2 : 1;
  const finishPart = () => {
    if (!partKey) return;
    if (audioRef.current) audioRef.current.onended = null;
    saveStars(`${lessonKey}#${partKey}`, partResult);
    setPartStars((m) => ({ ...m, [partKey]: Math.max(m[partKey] ?? 0, partResult) }));
    if (part?.kind === "grammar") markGrammarDone(`${lessonKey}#${partKey}`);
    setView("partDone");
    // Багш зөвхөн энэ алхмыг (жнь «Дүрэм 1») даалгавар болгож өгсөн бол «дууссан» гэж тэмдэглэнэ.
    const partLessonId = `ko:${lessonKey}#${partKey}`;
    void import("@/lib/classroom/assignment-completion").then(({ completeKoreanLessonAssignments }) =>
      completeKoreanLessonAssignments(partLessonId, { stars: partResult, mistakes: partMistakes })
    );
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  /** Дараагийн шат: алхам дотор бол алхмын дараагийн шат, алхам дуусвал дүнгийн дэлгэц. */
  const advance = () => {
    if (parts && view === "run" && stage.kind !== "done") {
      if (pos >= 0 && pos < seq.length - 1) goTo(seq[pos + 1]);
      else finishPart();
    } else goTo(step + 1);
  };
  const miss = () => {
    setMistakes((m) => m + 1);
    setPartMistakes((m) => m + 1);
  };

  /** Багшийн «анги юун дээр алдаж байна»-д: асуулт бүрийн эхний хариултыг бүртгэнэ (нэвтэрсэн хүнд л). */
  const logAttempt = (correct: boolean, pickedKey: string) => {
    if (!round || round.again) return;
    const label = (k: string) => round.options.find((o) => o.key === k)?.big ?? k;
    const text = [round.ask, round.show ?? round.speak ?? ""].filter(Boolean).join(" · ").slice(0, 160);
    void import("@/lib/korean/attempts").then(({ logKoreanAttempt }) =>
      logKoreanAttempt({
        lessonId: `ko:${lessonKey}`,
        stage: partKey ?? "lesson",
        question: text,
        correct,
        selected: label(pickedKey),
        answer: label(round.answer),
      })
    );
  };

  const choose = (key: string) => {
    if (!round || picked) return;
    if (key !== round.answer) {
      if (!wrong.includes(key)) {
        if (wrong.length === 0) logAttempt(false, key);
        setWrong((w) => [...w, key]);
        miss();
      }
      return;
    }
    if (wrong.length === 0) logAttempt(true, key);
    setPicked(key);
    // Дүрмийг нухах: буруу хариулсан асуултыг энэ тоглоомын төгсгөлд дахин асууна (нэг удаа).
    const list = part?.kind === "grammar" && wrong.length > 0 && !round.again ? [...rounds, { ...round, again: true }] : rounds;
    if (list !== rounds) setRounds(list);
    if (round.show && round.audio) play(round.audio);
    else if (round.speak) speakKo(round.speak);
    timer.current = setTimeout(() => {
      const nextIndex = roundIndex + 1;
      if (nextIndex >= list.length) {
        advance();
        return;
      }
      setPicked(null);
      setWrong([]);
      setRoundIndex(nextIndex);
      const next = list[nextIndex];
      if (next.audio && (!next.show || next.hear)) play(next.audio);
    }, 900);
  };

  /** Номын бичлэггүй бичвэрийг төхөөрөмжийн солонгос уншигчаар уншуулна. */
  const speakKo = (text: string) => {
    if (mutedRef.current) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ko-KR";
    utterance.rate = 0.85;
    const voice = synth
      .getVoices()
      .find((v) => v.lang?.toLowerCase().startsWith("ko"));
    if (voice) utterance.voice = voice;
    synth.speak(utterance);
  };

  const hear = (id: string, mute?: boolean, text?: string) => {
    if (mute) {
      if (text) speakKo(text);
    } else play(`${lesson.audioDir}/${id}.mp3${AUDIO_V}`);
    setHeard((h) => (h.includes(id) ? h : [...h, id]));
  };

  /** Бүгдийг дарааллаар нь нэг нэгээр тоглуулна. */
  const playChant = (items: Item[]) => {
    if (mutedRef.current) {
      // Дуу хаалттай: тоглуулахгүй, сонссонд тооцож цааш явуулна.
      setHeard(items.map((i) => i.id));
      return;
    }
    if (!audioRef.current) audioRef.current = new Audio();
    const el = audioRef.current;
    let index = 0;
    const step1 = () => {
      if (index >= items.length) {
        el.onended = null;
        setChantAt(-1);
        setHeard(items.map((i) => i.id));
        return;
      }
      setChantAt(index);
      el.src = `${lesson.audioDir}/${items[index].id}.mp3${AUDIO_V}`;
      index += 1;
      void el.play().catch(() => {});
    };
    el.onended = step1;
    step1();
  };

  const startOrder = (items: Item[]) => {
    if (audioRef.current) audioRef.current.onended = null;
    setTiles(shuffle(items));
    setOrdered(0);
    setChantWrong(null);
    setChantAt(-1);
    setChantMode("order");
  };

  const tapOrder = (items: Item[], item: Item) => {
    if (items[ordered]?.id !== item.id) {
      setChantWrong(item.id);
      miss();
      return;
    }
    setChantWrong(null);
    play(`${lesson.audioDir}/${item.id}.mp3${AUDIO_V}`);
    setOrdered((n) => n + 1);
  };

  const stars = mistakes <= 2 ? 3 : mistakes <= 6 ? 2 : 1;

  // Дуусгасан хичээлийн одыг энэ төхөөрөмжид хадгална (курсийн нүүрэнд харагдана).
  const finished = stage.kind === "done";
  // Энэ хичээлийн үгс (үгийн картууд) — дуусгах дэлгэцийн «цээжлэх үгсдээ нэмэх» товчинд.
  const [addedAll, setAddedAll] = useState(false);
  const lessonWords = useMemo(() => {
    const seen = new Set<string>();
    const out: { ko: string; mn: string; audio?: string }[] = [];
    for (const st of lesson.stages) {
      if (st.kind !== "cards" || !isWordCards(st.items)) continue;
      for (const item of st.items) {
        if (!/^[가-힣 ]{2,12}$/.test(item.big) || !item.hint || seen.has(item.big)) continue;
        seen.add(item.big);
        out.push({ ko: item.big, mn: item.hint, audio: item.mute ? undefined : `${lesson.audioDir}/${item.id}.mp3${AUDIO_V}` });
      }
    }
    return out;
  }, [lesson]);
  useEffect(() => {
    if (!finished) return;
    const key = lessonKey;
    saveStars(key, stars);
    touchLessonReview(key);
    // Аппын оноо (долоо хоногийн шилдгүүд): хичээл бүр нэг удаа 50 оноо — сервер давхардлыг өөрөө шүүнэ.
    void import("@/lib/points/award").then(({ awardPoints }) =>
      awardPoints("lesson_complete", `ko:${key}`, 50, {
        label: `Солонгос: ${
          lesson.stages[0]?.kind === "intro" ? lesson.stages[0].title : key
        }`,
        lessonId: `ko:${key}`,
        // Админы «Солонгос хэл» тайланд: анх дуусгахдаа хэдэн од, хэдэн алдаатай байсан.
        stars,
        mistakes,
      })
    );
    // Багш энэ хичээлийг ангид даалгавар болгож өгсөн бол «дууссан» гэж тэмдэглэнэ.
    void import("@/lib/classroom/assignment-completion").then(({ completeKoreanLessonAssignments }) =>
      completeKoreanLessonAssignments(`ko:${key}`, { stars, mistakes })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, stars, lessonKey]);
  const inPart = Boolean(parts) && view !== "map" && stage.kind !== "done";
  const percent = inPart
    ? Math.round(((view === "partDone" ? seq.length : Math.max(0, pos)) / Math.max(1, seq.length)) * 100)
    : Math.round((step / (stages.length - 1)) * 100);
  const intro = stages[0].kind === "intro" ? stages[0] : null;
  const doneIndex = stages.findIndex((st) => st.kind === "done");
  const nextPart = parts?.find((x) => !partStars[x.key]) ?? null;
  const allDone = Boolean(parts) && !nextPart;
  const partIndex = parts && partKey ? parts.findIndex((x) => x.key === partKey) : -1;
  const following = parts && partIndex >= 0 ? (parts.slice(partIndex + 1).find((x) => !partStars[x.key]) ?? nextPart) : null;
  const finishLesson = () => {
    setView("run");
    setPartKey(null);
    goTo(doneIndex);
  };
  const starRow = (n: number) => (
    <span className={s.partStars} aria-label={`${n} од`}>
      {[1, 2, 3].map((k) => (
        <span key={k} className={k <= n ? s.starOn : s.starOff}>
          ★
        </span>
      ))}
    </span>
  );
  const activePath = Math.max(
    0,
    path.findLastIndex((entry) => entry.index <= step)
  );
  const lessonTitle = stages[0]?.kind === "intro" ? stages[0].title : "Хичээл";

  return (
    <main className={s.page}>
      <KoreanFontRoot />
      <KoreanGlossary words={glossary}>
        <div className={s.shell}>
          <aside
            className={`${s.side} ${sheet === "path" ? s.sheetOpen : ""}`}
            aria-label="Хичээлийн зам"
          >
            <div className={s.sideHead}>
              <span className={s.sideKicker}>Солонгос хэл</span>
              <strong className={s.sideTitle}>{lessonTitle}</strong>
              <div className={s.sideBar} aria-hidden>
                <div style={{ width: `${percent}%` }} />
              </div>
              <span className={s.sideCount}>
                {activePath + 1}/{path.length} үе
              </span>
              <button
                type="button"
                className={s.sheetClose}
                onClick={() => setSheet(null)}
                aria-label="Хаах"
              >
                ✕
              </button>
            </div>
            <ol className={s.pathList}>
              {path.map((entry, index) => (
                <li key={entry.index}>
                  <button
                    type="button"
                    className={`${s.pathRow} ${
                      index === activePath ? s.pathOn : ""
                    }`}
                    onClick={() => jumpTo(entry.index)}
                  >
                    <span
                      className={`${s.pathNum} ${
                        index < activePath ? s.pathDone : ""
                      }`}
                    >
                      {index < activePath ? "✓" : index + 1}
                    </span>
                    <span className={s.pathBody}>
                      <span className={s.pathTitle}>{entry.title}</span>
                      <span className={s.pathSub}>{entry.sub}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </aside>
          <div className={s.inner}>
            <header className={s.top}>
          {inPart ? (
            <button
              type="button"
              className={s.close}
              aria-label="Хичээлийн алхмууд руу буцах"
              onClick={() => {
                if (audioRef.current) audioRef.current.onended = null;
                audioRef.current?.pause();
                setView("map");
              }}
            >
              ✕
            </button>
          ) : (
            <Link href="/korean" className={s.close} aria-label="Хичээлийн жагсаалт руу гарах">
              ✕
            </Link>
          )}
          {parts && view === "map" ? (
            <span className={s.mapCount}>
              {parts.filter((x) => partStars[x.key]).length}/{parts.length} алхам
            </span>
          ) : (
            <>
              <div className={s.bar} aria-hidden>
                <div className={s.barFill} style={{ width: `${percent}%` }} />
              </div>
              <span className={s.count}>{inPart ? `${Math.min(seq.length, pos + 1)}/${seq.length}` : `${step + 1}/${stages.length}`}</span>
            </>
          )}
          <button
            type="button"
            className={`${s.muteBtn} ${muted ? s.muteOn : ""}`}
            aria-pressed={muted}
            aria-label={muted ? "Дууг нээх" : "Энэ хичээлийн дууг хаах"}
            title={muted ? "Дуу хаалттай (энэ хичээлийн турш)" : "Дууг хаах"}
            onClick={toggleMute}
          >
            {muted ? "🔇" : "🔊"}
          </button>
              <button
                type="button"
                className={s.chip}
                onClick={() => setSheet("path")}
              >
                ☰ Зам
              </button>
              {wordList.length > 0 && (
                <button
                  type="button"
                  className={s.chip}
                  onClick={() => setSheet("words")}
                >
                  Үгс {wordList.length}
                </button>
              )}
            </header>

        {parts && view === "map" && (
          <section>
            {intro && (
              <>
                <h1 className={intro.title.length > 14 ? `${s.h1} ${s.h1Long}` : s.h1} lang="ko">
                  {intro.title}
                </h1>
                <p className={s.lead}>{intro.lead}</p>
              </>
            )}
            <ol className={s.partList}>
              {parts.map((x, i) => {
                const got = partStars[x.key] ?? 0;
                const isNext = nextPart?.key === x.key;
                return (
                  <li key={x.key}>
                    <button
                      type="button"
                      className={`${s.partRow} ${got ? s.partDone : ""} ${isNext ? s.partNext : ""}`}
                      onClick={() => startPart(x.key)}
                    >
                      <span className={s.partIcon}>{got ? "✓" : x.icon}</span>
                      <span className={s.partBody}>
                        <span className={s.partLabel}>
                          {i + 1}. {x.label}
                        </span>
                        {x.sub && (
                          <span className={s.partSub} lang="ko">
                            {x.sub}
                          </span>
                        )}
                      </span>
                      {got ? starRow(got) : isNext ? <span className={s.partGo}>Эхлэх</span> : null}
                    </button>
                  </li>
                );
              })}
            </ol>
            {allDone ? (
              <button type="button" className={s.primary} onClick={finishLesson}>
                Хичээлээ дуусгах
              </button>
            ) : (
              nextPart && (
                <button type="button" className={s.primary} onClick={() => startPart(nextPart.key)}>
                  {Object.keys(partStars).length ? "Үргэлжлүүлэх" : "Эхлэх"}: {nextPart.label}
                </button>
              )
            )}
          </section>
        )}

        {parts && view === "partDone" && part && (
          <section className={s.center}>
            <Image src="/temee/v3/celebrate.webp" alt="Тэмээ багш баярлаж байна" width={140} height={140} />
            <div className={s.stars} aria-label={`${partResult} од`}>
              {[1, 2, 3].map((n) => (
                <span key={n} className={n <= partResult ? s.starOn : s.starOff}>
                  ★
                </span>
              ))}
            </div>
            <h1 className={s.h1}>
              {part.kind === "grammar"
                ? partResult >= 2
                  ? "Энэ дүрэм болсон!"
                  : "Дахиад нэг нухвал бат болно"
                : `«${part.label}» дууслаа`}
            </h1>
            <p className={s.lead}>
              {part.kind === "grammar" && partResult < 2
                ? `${partMistakes} удаа андуурлаа. Дахин нэг үзээд бататгах уу, эсвэл цааш явах уу — өөрөө шийд.`
                : allDone
                  ? "Энэ хичээлийн бүх алхам дууслаа."
                  : following
                    ? `Дараагийн алхам: ${following.label}${following.sub ? ` (${following.sub})` : ""}`
                    : ""}
            </p>
            {part.kind === "grammar" && partResult < 2 && (
              <button type="button" className={s.primary} onClick={() => startPart(part.key)}>
                Дахин нухах
              </button>
            )}
            {allDone ? (
              <button type="button" className={part.kind === "grammar" && partResult < 2 ? s.secondary : s.primary} onClick={finishLesson}>
                Хичээлээ дуусгах
              </button>
            ) : (
              following && (
                <button
                  type="button"
                  className={part.kind === "grammar" && partResult < 2 ? s.secondary : s.primary}
                  onClick={() => startPart(following.key)}
                >
                  Дараагийнх: {following.label}
                </button>
              )
            )}
            {!(part.kind === "grammar" && partResult < 2) && (
              <button type="button" className={s.secondary} onClick={() => startPart(part.key)}>
                Дахин үзэх
              </button>
            )}
            <button type="button" className={s.secondary} onClick={() => setView("map")}>
              Хичээлийн алхмууд
            </button>
          </section>
        )}

            {view === "run" && stage.kind === "intro" && (
              <section className={s.center}>
                <Image
                  src="/temee/v3/wave.webp"
                  alt="Тэмээ багш даллаж байна"
                  width={180}
                  height={180}
                  priority
                />
                <h1
                  className={
                    stage.title.length > 14 ? `${s.h1} ${s.h1Long}` : s.h1
                  }
                >
                  {stage.title}
                </h1>
                <p className={s.lead}>{stage.lead}</p>
                <div className={s.preview} lang="ko">
                  {stage.preview.map((g, index) => (
                    <span key={`${g}-${index}`}>{g}</span>
                  ))}
                </div>
                <button
                  type="button"
                  className={s.primary}
                  onClick={() => goTo(1)}
                >
                  Эхлэх
                </button>
              </section>
            )}

            {view === "run" && stage.kind === "story" && (
              <section>
                <h1 className={s.h1}>{stage.title}</h1>
                {stage.lead && <Teach pose="teach">{stage.lead}</Teach>}
                <div className={s.panels}>
                  {stage.panels.map((panel) => (
                    <div key={panel.title} className={s.panel}>
                      <div
                        className={`${s.panelGlyph} ${
                          panel.glyph.length > 11 ? s.panelGlyphLong : ""
                        }`}
                        lang="ko"
                      >
                        <KoTap
                          text={panel.glyph}
                          context={`${panel.title} ${panel.text}`}
                        />
                      </div>
                      <h2 className={s.panelTitle}>{panel.title}</h2>
                      <p className={s.panelText}>{panel.text}</p>
                      {panel.arts && (
                        <div className={s.panelArts}>
                          {panel.arts.map((art) => (
                            <div key={art.label} className={s.panelArt}>
                              <MouthArt kind={art.kind} />
                              <span lang="ko">{art.label}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className={s.primary}
                  onClick={advance}
                >
                  Ойлголоо
                </button>
              </section>
            )}

            {view === "run" && stage.kind === "cards" && isWordCards(stage.items) && !grid && (
              <WordTeach
                title={stage.title}
                items={stage.items}
                at={teachAt}
                examples={examples}
                nextLabel={
                  nextStage?.kind === "game" ? "Тоглоё →" : "Цааш →"
                }
                onHear={(item) =>
                  hear(item.id, item.mute, item.say ?? item.big)
                }
                audioOf={(item) =>
                  item.mute ? undefined : `${lesson.audioDir}/${item.id}.mp3${AUDIO_V}`
                }
                onMove={(to) => {
                  const next = stage.items[to];
                  if (!next) return;
                  setTeachAt(to);
                  hear(next.id, next.mute, next.say ?? next.big);
                }}
                onDone={advance}
                onGrid={() => setGrid(true)}
              />
            )}

            {view === "run" && stage.kind === "cards" && (!isWordCards(stage.items) || grid) && (
              <section>
                <h1 className={s.h1}>{stage.title}</h1>
                <Teach pose="listen">{stage.lead}</Teach>
                <div className={s.cards}>
                  {stage.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`${s.card} ${
                        heard.includes(item.id) ? s.cardHeard : ""
                      }`}
                      onClick={() =>
                        hear(item.id, item.mute, item.say ?? item.big)
                      }
                    >
                      {item.top && (
                        <span className={s.cardTop}>{item.top}</span>
                      )}
                      {item.art && <MouthArt kind={item.art} />}
                      {item.pic && (
                        <span className={s.wordPic}>{item.pic}</span>
                      )}
                      <span
                        className={item.big.length > 1 ? s.wordKo : s.cardJamo}
                        lang="ko"
                        style={
                          item.big.length > 6
                            ? { fontSize: 22, wordBreak: "keep-all" }
                            : item.big.length > 4
                            ? { fontSize: 28, wordBreak: "keep-all" }
                            : undefined
                        }
                      >
                        {item.big}
                      </span>
                      <span className={s.cardHint}>{item.hint}</span>
                      {item.trick && (
                        <span className={s.cardTrick}>{item.trick}</span>
                      )}
                      <span className={s.cardPlay}>
                        {item.mute ? (
                          "🤖 Уншигч"
                        ) : (
                          <>
                            🔊{" "}
                            {item.say ? (
                              <span lang="ko">{item.say}</span>
                            ) : (
                              "Сонсох"
                            )}
                          </>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
                {stage.note && <p className={s.note}>{stage.note}</p>}
                <button
                  type="button"
                  className={s.primary}
                  onClick={advance}
                >
                  {nextStage?.kind === "game"
                    ? "Тоглоё"
                    : "Цааш"}
                </button>
              </section>
            )}

            {view === "run" && stage.kind === "write" && (
              <section>
                <h1 className={s.h1}>{stage.title}</h1>
                <Teach pose="write">{stage.lead}</Teach>
                {stage.glyphs.every((g) => hangulCharData(g)) ? (
                  <HangulStrokeWrite
                    key={step}
                    glyphs={stage.glyphs}
                    onDone={advance}
                    onMistake={() => {
                      /* бичих дасгалын алдааг одонд тооцохгүй */
                    }}
                  />
                ) : (
                  <HangulWrite
                    key={step}
                    glyphs={stage.glyphs}
                    onDone={advance}
                    onMistake={() => {
                      /* бичих дасгалын алдааг одонд тооцохгүй */
                    }}
                  />
                )}
              </section>
            )}

            {view === "run" && stage.kind === "phrases" && (
              <section>
                <h1 className={s.h1}>{stage.title}</h1>
                <Teach pose="read">{stage.lead}</Teach>
                <div className={s.phrases}>
                  {stage.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`${s.phrase} ${
                        heard.includes(item.id) ? s.phraseHeard : ""
                      }`}
                      onClick={() =>
                        hear(item.id, item.mute, item.say ?? item.big)
                      }
                    >
                      <span className={s.phraseIcon}>
                        {item.pic ?? (item.mute ? "🤖" : "🔊")}
                      </span>
                      <span className={s.phraseBody}>
                        <span className={s.phraseKo} lang="ko">
                          <KoTap text={item.big} context={item.hint} />
                        </span>
                        <span className={s.phraseMn}>{item.hint}</span>
                        {item.trick && (
                          <span className={s.phraseWhen}>{item.trick}</span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
                {/* Дуудлага: сүүлд сонссон өгүүлбэрээ өөрөө хэлж бичээд багшийнхтай зэрэгцүүлж сонсоно (хятад талынхтай адил, заавал биш). */}
                {(() => {
                  const spoken = stage.items.filter((item) => !item.mute);
                  if (spoken.length === 0) return null;
                  const last = [...heard].reverse().find((id) => spoken.some((item) => item.id === id));
                  const item = spoken.find((x) => x.id === last) ?? spoken[0];
                  return (
                    <div style={{ margin: "14px 0 4px" }}>
                      <VoiceCompare
                        key={`voice-${item.id}`}
                        targets={[{ label: item.big, urls: [`${lesson.audioDir}/${item.id}.mp3${AUDIO_V}`] }]}
                      />
                    </div>
                  );
                })()}
                {stage.note && <p className={s.note}>{stage.note}</p>}
                <button
                  type="button"
                  className={s.primary}
                  onClick={advance}
                >
                  {nextStage?.kind === "game"
                    ? "Тоглоё"
                    : "Цааш"}
                </button>
              </section>
            )}

            {view === "run" && stage.kind === "game" && round && (
              <section>
                <p className={s.gameTitle}>
                  {stage.title} · {roundIndex + 1}/{rounds.length}
                </p>
                <h1 className={s.h1}>{round.ask}</h1>
                {round.show ? (
                  <>
                    <div
                      className={`${s.show} ${
                        round.show.length > 6 ? s.showLong : ""
                      }`}
                      lang="ko"
                    >
                      {picked && round.reveal ? round.reveal : round.show}
                    </div>
                    {round.hear && (
                      <button
                        type="button"
                        className={s.replay}
                        onClick={() => round.audio && play(round.audio, true)}
                      >
                        {muted ? "🔇 Дуу хаалттай · дарж сонс" : "🔊 Дахин сонсох"}
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    className={s.speaker}
                    onClick={() => round.audio && play(round.audio, true)}
                  >
                    {muted ? "🔇" : "🔊"}
                    <span>{muted ? "Дуу хаалттай · дарж сонс" : "Дахин сонсох"}</span>
                  </button>
                )}
                <div
                  className={
                    round.options.some((o) => o.big.length > 22)
                      ? s.optionsStack
                      : round.options.length === 3
                      ? s.options3
                      : s.options
                  }
                >
                  {round.options.map((o) => {
                    const isRight = picked === o.key;
                    const isWrong = wrong.includes(o.key);
                    return (
                      <button
                        key={o.key}
                        type="button"
                        className={`${s.option} ${isRight ? s.right : ""} ${
                          isWrong ? s.wrong : ""
                        }`}
                        disabled={isWrong}
                        onClick={() => choose(o.key)}
                      >
                        <span
                          className={
                            o.text
                              ? s.optionText
                              : o.big.length > 3
                              ? `${s.optionBig} ${s.longKo}`
                              : s.optionBig
                          }
                          lang={o.text ? undefined : "ko"}
                        >
                          {o.big}
                        </span>
                        {o.small && (
                          <span className={s.optionSmall}>{o.small}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className={s.cheer} aria-live="polite">
                  {(picked || wrong.length > 0) && (
                    <>
                      <Image
                        src={`/temee/v3/${
                          picked ? "thumbsup" : "encourage"
                        }-sm.webp`}
                        alt=""
                        width={56}
                        height={56}
                      />
                      <span className={picked ? s.cheerRight : s.cheerTry}>
                        {picked
                          ? "Зөв! Сайн байна."
                          : "Бараг л боллоо. Дахиад нэг оролд."}
                      </span>
                    </>
                  )}
                </div>
              </section>
            )}

            {view === "run" && stage.kind === "chant" && (
              <section>
                <h1 className={s.h1} lang="ko">
                  {stage.title}
                </h1>
                <Teach pose={chantMode === "listen" ? "listen" : "play"}>
                  {chantMode === "listen"
                    ? stage.lead
                    : "Одоо холилдсон байна. Эхнээс нь дараалуулж дар."}
                </Teach>
                {chantMode === "order" && (
                  <p className={s.chantLine} lang="ko">
                    {stage.items
                      .slice(0, ordered)
                      .map((i) => i.say ?? i.big)
                      .join("") || "\u00a0"}
                  </p>
                )}
                <div className={s.chant}>
                  {(chantMode === "listen" ? stage.items : tiles).map(
                    (item, index) => {
                      const done =
                        chantMode === "order" &&
                        stage.items.findIndex((i) => i.id === item.id) <
                          ordered;
                      const on = chantMode === "listen" && chantAt === index;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={done}
                          className={`${s.chantTile} ${on ? s.chantOn : ""} ${
                            done ? s.chantDone : ""
                          } ${chantWrong === item.id ? s.wrong : ""}`}
                          onClick={() =>
                            chantMode === "listen"
                              ? hear(item.id)
                              : tapOrder(stage.items, item)
                          }
                        >
                          <span lang="ko">{item.say ?? item.big}</span>
                          <small lang="ko">{item.big}</small>
                        </button>
                      );
                    }
                  )}
                </div>
                {chantMode === "listen" && stage.tip && (
                  <p className={s.note}>{stage.tip}</p>
                )}
                {chantMode === "listen" ? (
                  <>
                    <button
                      type="button"
                      className={s.primary}
                      onClick={() => playChant(stage.items)}
                    >
                      ▶ Дараалуулж сонсох
                    </button>
                    <button
                      type="button"
                      className={s.secondary}
                      onClick={() => startOrder(stage.items)}
                    >
                      Өөрөө дараалуулъя
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className={s.primary}
                    disabled={ordered < stage.items.length}
                    onClick={advance}
                  >
                    {ordered < stage.items.length
                      ? `${ordered}/${stage.items.length}`
                      : "Дуусгах"}
                  </button>
                )}
              </section>
            )}

            {view === "run" && stage.kind === "rules" && (
              <section>
                <h1 className={s.h1}>{stage.title}</h1>
                <Teach pose="teach">{stage.lead}</Teach>
                {stage.rules.map((rule) => (
                  <div key={rule.result} className={s.rule}>
                    <div className={s.ruleRow} lang="ko">
                      <span className={s.ball}>{rule.row[0]}</span>+
                      <span>{rule.row[1]}</span>=<b>{rule.result}</b>
                    </div>
                    <p>{rule.text}</p>
                    <div className={s.sylRow} lang="ko">
                      {rule.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={s.syl}
                          onClick={() => hear(item.id)}
                        >
                          {item.say ?? item.big}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  className={s.primary}
                  onClick={advance}
                >
                  Тоглоё
                </button>
              </section>
            )}

            {view === "run" && stage.kind === "twins" && (
              <section>
                <h1 className={s.h1}>{stage.title}</h1>
                <Teach pose="think">{stage.lead}</Teach>
                <div className={s.twins}>
                  {stage.pairs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={s.twin}
                      onClick={() => hear(t.id)}
                    >
                      <span className={s.twinPair} lang="ko">
                        {t.pair}
                      </span>
                      <span className={s.twinTip}>{t.tip}</span>
                      <span className={s.cardPlay}>🔊</span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={s.primary}
                  onClick={advance}
                >
                  Цааш
                </button>
              </section>
            )}

            {view === "run" && stage.kind === "done" && (
              <section className={s.center}>
                <Image
                  src="/temee/v3/celebrate.webp"
                  alt="Тэмээ багш баярлаж байна"
                  width={180}
                  height={180}
                />
                <div className={s.stars} aria-label={`${stars} од`}>
                  {[1, 2, 3].map((n) => (
                    <span key={n} className={n <= stars ? s.starOn : s.starOff}>
                      ★
                    </span>
                  ))}
                </div>
                <h1 className={s.h1}>{stage.title}</h1>
                <p className={s.lead}>{stage.lead}</p>
                <div className={s.preview} lang="ko">
                  {stage.preview.map((g, index) => (
                    <span key={`${g}-${index}`}>{g}</span>
                  ))}
                </div>
                {/* Хичээлийн үгсийг нэг товчоор цээжлэх үгсдээ нэмнэ (өөрөө дарахад л — автоматаар нэмэхгүй). */}
                {lessonWords.length > 0 && (
                  <button
                    type="button"
                    className={s.secondary}
                    disabled={addedAll}
                    onClick={() => {
                      for (const w of lessonWords) if (!isWordSaved(w.ko)) addSavedWord(w);
                      setAddedAll(true);
                    }}
                  >
                    {addedAll ? `✓ ${lessonWords.length} үг цээжлэх үгсэд нэмэгдлээ` : `＋ Энэ хичээлийн ${lessonWords.length} үгийг цээжлэх үгсдээ нэмэх`}
                  </button>
                )}
                {stage.next && (
                  <Link href={stage.next.href} className={s.primary}>
                    {stage.next.label}
                  </Link>
                )}
                <button
                  type="button"
                  className={stage.next ? s.secondary : s.primary}
                  onClick={() => {
                    setMistakes(0);
                    if (parts) setView("map");
                    goTo(0);
                  }}
                >
                  Дахин тоглох
                </button>
                <Link
                  href="/korean"
                  className={s.secondary}
                  style={{ textAlign: "center", textDecoration: "none" }}
                >
                  Хичээлийн жагсаалт
                </Link>
              </section>
            )}
            {step > 0 && stage.kind !== "done" && view === "run" && (
              <button
                type="button"
                className={s.prev}
                onClick={() => (inPart ? (pos > 0 ? goTo(seq[pos - 1]) : setView("map")) : goTo(step - 1))}
              >
                ← Өмнөх
              </button>
            )}
          </div>
          {wordList.length > 0 && (
            <aside
              className={`${s.wordsPane} ${
                sheet === "words" ? s.sheetOpen : ""
              }`}
              aria-label="Энэ хичээлийн үгс"
            >
              <div className={s.wordsHead}>
                <span>Энэ хичээлийн үгс</span>
                <b>{wordList.length}</b>
                <button
                  type="button"
                  className={s.sheetClose}
                  onClick={() => setSheet(null)}
                  aria-label="Хаах"
                >
                  ✕
                </button>
              </div>
              <ul className={s.wordRows}>
                {wordList.map((item) => (
                  <li key={item.id} className={s.wordLi}>
                    <SaveWordButton
                      compact
                      ko={item.big}
                      mn={item.hint}
                      audio={item.mute ? undefined : `${lesson.audioDir}/${item.id}.mp3${AUDIO_V}`}
                    />
                    <button
                      type="button"
                      className={s.wordRow}
                      onClick={() =>
                        item.mute
                          ? speakKo(item.say ?? item.big)
                          : play(`${lesson.audioDir}/${item.id}.mp3${AUDIO_V}`)
                      }
                    >
                      <span className={s.wordRowKo} lang="ko">
                        {item.big}
                      </span>
                      <span className={s.wordRowMn}>{item.hint}</span>
                      <span className={s.wordRowPlay} aria-hidden>
                        🔊
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </aside>
          )}
          {sheet && (
            <button
              type="button"
              className={s.scrim}
              aria-label="Хаах"
              onClick={() => setSheet(null)}
            />
          )}
        </div>
      </KoreanGlossary>
    </main>
  );
}

/** Үгийн карт уу (үсэг, ганц үе заах карт биш): талаас илүү нь 2-оос дээш үетэй солонгос үг. */
function isWordCards(items: Item[]): boolean {
  if (items.length === 0) return false;
  const words = items.filter((i) => /[\uac00-\ud7a3]{2}/.test(i.big)).length;
  return words * 2 > items.length;
}

/** Тэмээ багш хажууд нь зогсоод тайлбарлана (хятад хичээлийн «Тэмээ багшийн хичээл»-тэй адил хэв). */
function Teach({
  pose,
  children,
}: {
  pose: "teach" | "listen" | "read" | "write" | "think" | "play" | "point";
  children: React.ReactNode;
}) {
  return (
    <div className={s.teach}>
      <Image
        src={`/temee/v3/${pose}-sm.webp`}
        alt="Тэмээ багш"
        width={64}
        height={64}
        className={s.teachImg}
      />
      <div className={s.teachBubble}>{children}</div>
    </div>
  );
}

/** Нэг үгийг Тэмээ багш үе үеэр нь задалж заана. */
function WordTeach({
  title,
  items,
  at,
  examples,
  nextLabel,
  onHear,
  audioOf,
  onMove,
  onDone,
  onGrid,
}: {
  audioOf: (item: Item) => string | undefined;
  title: string;
  items: Item[];
  at: number;
  examples: { ko: string; mn: string }[];
  nextLabel: string;
  onHear: (item: Item) => void;
  onMove: (to: number) => void;
  onDone: () => void;
  onGrid: () => void;
}) {
  const item = items[Math.min(at, items.length - 1)];
  const tw = teachWord(item.big);
  const stem = teachStem(item.big);
  const example =
    stem.length >= 2 ? examples.find((e) => e.ko.includes(stem)) : undefined;
  const last = at >= items.length - 1;
  const sylCount = tw.syls.filter((x) => x.mn).length;
  return (
    <section>
      <p className={s.gameTitle}>
        Тэмээ багшийн хичээл · {title} · {at + 1}/{items.length}
      </p>
      <h1 className={s.h1}>
        <span lang="ko">{item.big}</span> гэж яаж хэлэх вэ
      </h1>
      <div className={s.board}>
        {item.pic && <span className={s.boardPic}>{item.pic}</span>}
        <div
          className={`${s.boardWord} ${
            item.big.length > 7 ? s.boardWordLong : ""
          }`}
          lang="ko"
        >
          {item.big}
        </div>
        <div className={s.boardMn}>{item.hint}</div>
        <div className={s.syls}>
          {tw.syls.map((x, index) =>
            x.mn ? (
              <span
                key={index}
                className={`${s.sylTile} ${x.changed ? s.sylChanged : ""}`}
              >
                <b lang="ko">{x.ko}</b>
                <small>{x.mn}</small>
              </span>
            ) : (
              <span key={index} className={s.sylGap} />
            )
          )}
        </div>
      </div>
      <button type="button" className={s.sayBtn} onClick={() => onHear(item)}>
        🔊 <span lang="ko">{item.big}</span> <em>дагаж хэл</em>
      </button>
      <p className={s.saveLine}>
        <SaveWordButton ko={item.big} mn={item.hint} audio={audioOf(item)} />
      </p>
      <Teach pose={tw.rules.length ? "point" : example ? "read" : "teach"}>
        <span className={s.teachLine}>
          {sylCount > 1
            ? `${sylCount} үе. Үе үеэр нь удаан хэлээд, дараа нь нийлүүлж хэл: ${tw.syls
                .map((x) => x.mn || " ")
                .join("·")
                .replace(/·?\s·?/g, "  ")}.`
            : "Нэг үетэй үг. Сонсоод дагаж хэл."}
        </span>
        {tw.rules.map((rule) => (
          <span key={rule.kind + rule.from} className={s.teachLine}>
            <b lang="ko">
              {rule.from} → [{rule.to}]
            </b>{" "}
            {rule.text}
          </span>
        ))}
        {item.trick && <span className={s.teachLine}>{item.trick}</span>}
        {example && (
          <span className={s.teachLine}>
            Өгүүлбэрт:{" "}
            <span lang="ko" className={s.teachKo}>
              <KoTap text={example.ko} context={example.mn} />
            </span>{" "}
            {example.mn}
          </span>
        )}
      </Teach>
      <div className={s.teachNav}>
        <button
          type="button"
          className={s.navPrev}
          disabled={at === 0}
          onClick={() => onMove(at - 1)}
        >
          ← Өмнөх үг
        </button>
        <button
          type="button"
          className={s.primary}
          onClick={() => (last ? onDone() : onMove(at + 1))}
        >
          {last ? nextLabel : "Дараах үг →"}
        </button>
      </div>
      <button type="button" className={s.linkBtn} onClick={onGrid}>
        Бүх үгийг нэг дор харах
      </button>
      {!last && (
        <button type="button" className={s.linkBtn} onClick={onDone}>
          Үгсийг алгасаад цааш →
        </button>
      )}
    </section>
  );
}
