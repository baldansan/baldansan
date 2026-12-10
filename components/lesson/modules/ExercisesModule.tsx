"use client";
// components/lesson/modules/ExercisesModule.tsx
// "exercises_textbook" / "exercises_workbook" модуль — интерактив дасгал.

import { isAcceptedSentenceOrder } from "@/lib/quiz/order-alternatives";
import { useAutoAdvance } from "@/lib/hooks/use-auto-advance";
import {
  resolveExerciseImageUrl,
  type LessonPathImage,
} from "@/lib/lesson/lesson-path-images";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  clearBsExercisesProgress,
  getBsExercisesProgress,
  hasBsExercisesSavedProgress,
  markBsModuleCompleted,
  saveBsExercisesProgress,
  type BsExercisesProgressSource,
  type BsExercisesStepProgress,
  type BsGroupAnswerSnapshot,
} from "@/lib/lesson/bs-step-progress";
import { useQuestionTimer } from "@/lib/analytics/attempt-metrics";
import {
  mapExerciseKind,
  mapExerciseStage,
  recordQuestionAttempt,
} from "@/lib/analytics/record-question-attempt";
import { QuestionFeedbackButtons } from "@/components/feedback/question-feedback-buttons";
import {
  buildExerciseQuestions,
  buildMergedExerciseQuestions,
  buildExerciseIdKeys,
  countGradableExerciseQuestions,
  type ExerciseQuestion,
} from "@/lib/lesson/build-exercise-questions";
import {
  hasPassedSentenceStructureGate,
} from "@/lib/lesson/chinese-sentence-structure";
import { resolveLessonPackagePlayableUrl } from "@/lib/lesson/package-audio-resolve";
import type { HskLessonPackage } from "@/types/hsk-lesson-package";
import { MnGrammarTermText } from "@/components/lesson/mn-grammar-term-text";
import { speakWithSavedSettings, stopPronunciation } from "@/lib/tts/play-pronunciation";
import { SentenceStructureGate } from "./SentenceStructureGate";
import "./exercises-module.css";
import { BaldanReaction, StreakBadge, useAnswerStreak } from "@/components/lesson/answer-streak";

type Speed = 0.5 | 0.75 | 1;
const SPEEDS: Speed[] = [0.5, 0.75, 1];

type Question = ExerciseQuestion;

type GroupAnswerState = {
  picked: string | null;
  tf: boolean | null;
  checked: boolean;
  correct: boolean;
};

type NavEntry = { n: number; qi: number };

function norm(s: string): string {
  return String(s).replace(/[\s。，、！？!?,.;；：:""''「」（）()]/g, "");
}

function countGradableItems(questions: Question[]): number {
  return countGradableExerciseQuestions(questions);
}

function buildNavEntries(questions: Question[]): NavEntry[] {
  const entries: NavEntry[] = [];
  questions.forEach((q, qi) => {
    if (q.kind === "listening_group") {
      for (const item of q.items) {
        if (item.n != null) entries.push({ n: item.n, qi });
      }
    } else if (q.n != null) {
      entries.push({ n: q.n, qi });
    }
  });
  return entries;
}

function positionCounterLabel(q: Question, qi: number, questions: Question[]): string {
  if (q.kind === "listening_group") {
    const nums = q.items.map((it) => it.n).filter((n): n is number => n != null);
    if (nums.length >= 2) return `${nums[0]}–${nums[nums.length - 1]}`;
    if (nums.length === 1) return String(nums[0]);
  }
  if ("n" in q && q.n != null) return String(q.n);
  let offset = 0;
  for (let i = 0; i < qi; i++) {
    const step = questions[i];
    if (step.kind === "listening_group") offset += step.items.length;
    else offset += 1;
  }
  return String(offset + 1);
}

function emptyGroupAnswers(q: Question): GroupAnswerState[] {
  if (q.kind !== "listening_group") return [];
  return q.items.map(() => ({
    picked: null,
    tf: null,
    checked: false,
    correct: false,
  }));
}

function resultsByNFromSaved(raw: Record<string, "ok" | "no">): Record<number, "ok" | "no"> {
  const out: Record<number, "ok" | "no"> = {};
  for (const [k, v] of Object.entries(raw)) {
    const n = Number(k);
    if (!Number.isNaN(n)) out[n] = v;
  }
  return out;
}

function snapshotGroupAnswers(rows: GroupAnswerState[]): BsGroupAnswerSnapshot[] {
  return rows.map((row) => ({
    picked: row.picked,
    tf: row.tf,
    checked: row.checked,
    correct: row.correct,
  }));
}

function restoreGroupAnswers(
  step: Question | undefined,
  saved?: BsGroupAnswerSnapshot[]
): GroupAnswerState[] {
  const empty = step ? emptyGroupAnswers(step) : [];
  if (!saved?.length) return empty;
  return empty.map((row, i) => {
    const snap = saved[i];
    if (!snap) return row;
    return {
      picked: snap.picked,
      tf: snap.tf,
      checked: snap.checked,
      correct: snap.correct,
    };
  });
}

function renderPromptWithSvoHint(text: string) {
  if (!/S\+V\+O/i.test(text)) return text;
  const parts = text.split(/(S\+V\+O)/i);
  return (
    <>
      {parts.map((part, i) =>
        /^S\+V\+O$/i.test(part) ? (
          <span key={i}>
            {part}
            <span className="bs-ex-svo-hint">
              {" "}
              (
              <MnGrammarTermText text="эзэн + үйл үг + тусагдахуун" nested />)
            </span>
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

export type PathExerciseFooterMeta = {
  visible: boolean;
  label: string;
  disabled: boolean;
  /** `next-exercise` = дасгал дотор урагшлах; `finish-stage` = үе дуусгах */
  action: "next-exercise" | "finish-stage";
  onAction: () => void;
};

export default function ExercisesModule({
  lessonId,
  lesson,
  source,
  onDone,
  active = true,
  embeddedInPath = false,
  onRegisterPathFooter,
  exerciseImages,
}: {
  lessonId: string;
  lesson: HskLessonPackage;
  source: BsExercisesProgressSource;
  onDone: () => void;
  /** When false, stop audio and skip auto-play (lesson path stage inactive). */
  active?: boolean;
  /** Lesson-path stage: show path-safe CTAs and hide standalone «Дараагийнх». */
  embeddedInPath?: boolean;
  /** Lesson-path доод товч — дасгал доторх «Дараагийн дасгал» / «Үе дуусгах». */
  onRegisterPathFooter?: (meta: PathExerciseFooterMeta | null) => void;
  /** media.json section=exercise зургууд — асуултын `image`-ийг URL болгоно. */
  exerciseImages?: LessonPathImage[];
}) {
  const base = lesson.audio_base_path;
  const questions = useMemo(() => {
    if (source === "both") return buildMergedExerciseQuestions(lesson);
    return buildExerciseQuestions(lesson, source);
  }, [lesson, source]);
  const exIdKeys = useMemo(() => buildExerciseIdKeys(lesson, source), [lesson, source]);
  const exQuestionId = (n: number | undefined, stepIndex: number) =>
    n != null ? `ex:${exIdKeys.get(n) ?? n}` : `ex:step:${stepIndex}`;
  const totalItems = useMemo(() => countGradableItems(questions), [questions]);
  const navEntries = useMemo(() => buildNavEntries(questions), [questions]);
  const firstScrambleQi = useMemo(
    () => questions.findIndex((step) => step.kind === "scramble"),
    [questions]
  );
  const hasScramble = firstScrambleQi >= 0;

  const [scrambleGatePassed, setScrambleGatePassed] = useState(() =>
    !hasScramble || hasPassedSentenceStructureGate()
  );

  const [phase, setPhase] = useState<"overview" | "active">("overview");
  const { streak, register: registerStreak } = useAnswerStreak(lessonId);
  const savedProgressRef = useRef<BsExercisesStepProgress | null>(null);

  const [qi, setQi] = useState(0);
  const [speed, setSpeed] = useState<Speed>(1);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [resultsByN, setResultsByN] = useState<Record<number, "ok" | "no">>({});

  const [picked, setPicked] = useState<string | null>(null);
  const [tf, setTf] = useState<boolean | null>(null);
  const [seq, setSeq] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [groupAnswers, setGroupAnswers] = useState<GroupAnswerState[]>([]);

  const hydrateDoneRef = useRef(false);
  const persistReadyRef = useRef(false);
  const skipResetOnceRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const q = questions[qi];
  const getElapsed = useQuestionTimer(`${lessonId}:ex:${qi}`);
  const totalSteps = questions.length;
  const showScrambleGate =
    hasScramble && !scrambleGatePassed && qi >= firstScrambleQi;

  const stopAudio = useCallback(() => {
    if (audioTimeoutRef.current != null) {
      clearTimeout(audioTimeoutRef.current);
      audioTimeoutRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    setPlaying(false);
  }, []);

  function audioUrl(path?: string | null): string | null {
    return resolveLessonPackagePlayableUrl(path, { packageAudioBase: base });
  }

  const startAudio = useCallback(() => {
    const raw =
      q?.kind === "listening_group"
        ? q.audio
        : q && "audio" in q
          ? q.audio
          : null;
    const src = audioUrl(raw);
    if (!src) return;
    stopAudio();
    const a = new Audio(src);
    a.playbackRate = speed;
    audioRef.current = a;
    setPlaying(true);
    const clear = () => setPlaying(false);
    a.onended = () => {
      if (audioRef.current === a) audioRef.current = null;
      clear();
    };
    a.onerror = clear;
    void a.play().catch(clear);
  }, [q, speed, base, stopAudio]);

  function playAudio() {
    if (playing) return stopAudio();
    startAudio();
  }

  function changeSpeed(s: Speed) {
    setSpeed(s);
    if (audioRef.current) audioRef.current.playbackRate = s;
  }

  function resetQForStep(stepIndex: number) {
    const step = questions[stepIndex];
    setPicked(null);
    setTf(null);
    setSeq([]);
    setChecked(false);
    setCorrect(false);
    setGroupAnswers(step ? emptyGroupAnswers(step) : []);
    stopAudio();
  }

  function goToStep(stepIndex: number) {
    if (stepIndex < 0 || stepIndex >= totalSteps) return;
    setQi(stepIndex);
  }

  function recordResult(n: number | undefined, ok: boolean) {
    if (n == null) return;
    setResultsByN((prev) => ({ ...prev, [n]: ok ? "ok" : "no" }));
  }

  function logExerciseAttempt(
    questionIndex: number,
    questionNo: number | undefined,
    kind: string,
    ok: boolean,
    selected: string,
    correct: string
  ) {
    recordQuestionAttempt({
      lessonId,
      stage: mapExerciseStage(kind),
      questionId: exQuestionId(questionNo, questionIndex),
      questionType: mapExerciseKind(kind),
      isCorrect: ok,
      selectedAnswer: selected,
      correctAnswer: correct,
      timeSpentMs: getElapsed(),
    });
  }

  function applySavedProgress(saved: BsExercisesStepProgress) {
    const nextQi = Math.min(Math.max(0, saved.qi), totalSteps - 1);
    skipResetOnceRef.current = true;
    setQi(nextQi);
    setScore(saved.score ?? 0);
    setDone(saved.done ?? false);
    setResultsByN(resultsByNFromSaved(saved.resultsByN ?? {}));
    const step = questions[nextQi];
    if (step?.kind === "listening_group") {
      setGroupAnswers(restoreGroupAnswers(step, saved.groupAnswers));
    }
  }

  function startFresh() {
    clearBsExercisesProgress(lessonId, source);
    savedProgressRef.current = null;
    persistReadyRef.current = true;
    // qi аль хэдийн 0 бол [qi] effect ажиллахгүй → skip флаг «үлдэж», дараагийн
    // алхам руу үсрэхэд reset алгасагдаж сонсголын бүлгийн асуултууд хоосон харагддаг байв.
    skipResetOnceRef.current = qi !== 0;
    setQi(0);
    setScore(0);
    setDone(false);
    setResultsByN({});
    resetQForStep(0);
    setPhase("active");
  }

  function continueFromSaved() {
    const saved = savedProgressRef.current;
    if (!saved) return;
    applySavedProgress(saved);
    persistReadyRef.current = true;
    setPhase("active");
  }

  function advanceFromStep(wasCorrect: number) {
    if (wasCorrect > 0) setScore((s) => s + wasCorrect);
    if (qi < totalSteps - 1) {
      setQi(qi + 1);
    } else {
      stopAudio();
      setDone(true);
      if (source === "both") {
        markBsModuleCompleted(lessonId, "exercises_workbook");
        markBsModuleCompleted(lessonId, "exercises_textbook");
      } else {
        const moduleKey =
          source === "workbook" ? "exercises_workbook" : "exercises_textbook";
        markBsModuleCompleted(lessonId, moduleKey);
      }
    }
  }

  function advanceSingle() {
    advanceFromStep(correct ? 1 : 0);
  }

  function advanceGroup() {
    const gained = groupAnswers.filter((a) => a.checked && a.correct).length;
    if (q.kind === "listening_group") {
      q.items.forEach((item, i) => {
        const state = groupAnswers[i];
        if (state?.checked) recordResult(item.n, state.correct);
      });
    }
    advanceFromStep(gained);
  }

  function pickChoice(opt: string) {
    if (checked || q.kind !== "choice") return;
    const ok =
      q.acceptableAnswers?.length
        ? q.acceptableAnswers.some((a) => norm(opt) === norm(a))
        : opt === q.answer;
    setPicked(opt);
    setChecked(true);
    setCorrect(ok);
    recordResult(q.n, ok);
    registerStreak(ok);
    logExerciseAttempt(qi, q.n, q.kind, ok, opt, String(q.answer));
  }

  function pickTf(val: boolean) {
    if (checked || q.kind !== "tf") return;
    const ok = val === q.answer;
    setTf(val);
    setChecked(true);
    setCorrect(ok);
    recordResult(q.n, ok);
    registerStreak(ok);
    logExerciseAttempt(
      qi,
      q.n,
      q.kind,
      ok,
      val ? "Үнэн" : "Худал",
      q.answer ? "Үнэн" : "Худал"
    );
  }

  function pickChoiceInGroup(index: number, opt: string) {
    if (q.kind !== "listening_group") return;
    const item = q.items[index];
    if (!item || item.kind !== "choice") return;
    const row = groupAnswers[index];
    if (!row || row.checked) return;
    const ok = opt === item.answer;
    if (item.n != null) recordResult(item.n, ok);
    registerStreak(ok);
    logExerciseAttempt(
      qi,
      item.n,
      item.kind,
      ok,
      opt,
      item.answer
    );
    setGroupAnswers((prev) => {
      const next = [...prev];
      next[index] = {
        ...row,
        picked: opt,
        checked: true,
        correct: ok,
      };
      return next;
    });
  }

  function pickTfInGroup(index: number, val: boolean) {
    if (q.kind !== "listening_group") return;
    const item = q.items[index];
    if (!item || item.kind !== "tf") return;
    const row = groupAnswers[index];
    if (!row || row.checked) return;
    const ok = val === item.answer;
    if (item.n != null) recordResult(item.n, ok);
    registerStreak(ok);
    logExerciseAttempt(
      qi,
      item.n,
      item.kind,
      ok,
      val ? "Үнэн" : "Худал",
      item.answer ? "Үнэн" : "Худал"
    );
    setGroupAnswers((prev) => {
      const next = [...prev];
      next[index] = {
        ...row,
        tf: val,
        checked: true,
        correct: ok,
      };
      return next;
    });
  }

  function toggleToken(idx: number) {
    if (checked) return;
    setSeq((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  }

  function checkSequence() {
    if (q.kind === "order") {
      const chosenKeys = seq.map((i) => q.keys[i]);
      const ok =
        chosenKeys.length === q.answer.length &&
        chosenKeys.every((k, i) => k === q.answer[i]);
      setChecked(true);
      setCorrect(ok);
      recordResult(q.n, ok);
      registerStreak(ok);
      logExerciseAttempt(
        qi,
        q.n,
        q.kind,
        ok,
        chosenKeys.join(" → "),
        q.answer.join(" → ")
      );
    } else if (q.kind === "scramble") {
      const built = seq.map((i) => q.tokens[i]).join("");
      const ok = isAcceptedSentenceOrder(built, q.answer);
      setChecked(true);
      setCorrect(ok);
      recordResult(q.n, ok);
      registerStreak(ok);
      logExerciseAttempt(qi, q.n, q.kind, ok, built, q.answer);
    }
  }

  function restartExercises() {
    startFresh();
  }

  const canContinueFromOverview =
    savedProgressRef.current != null &&
    hasBsExercisesSavedProgress(lessonId, source);

  const overviewResults = savedProgressRef.current
    ? resultsByNFromSaved(savedProgressRef.current.resultsByN ?? {})
    : {};

  const overviewAnswered = Object.keys(overviewResults).length;
  const overviewSaved = savedProgressRef.current;

  const groupAllChecked =
    q?.kind === "listening_group" &&
    groupAnswers.length === q.items.length &&
    groupAnswers.every((a) => a.checked);

  useEffect(() => () => stopAudio(), [stopAudio]);

  useEffect(() => {
    if (!active) stopAudio();
  }, [active, stopAudio]);

  useEffect(() => {
    if (totalSteps === 0 || hydrateDoneRef.current) return;
    hydrateDoneRef.current = true;
    savedProgressRef.current = getBsExercisesProgress(lessonId, source);
    // Анх удаа орж буй хүнд тооны сүлжээ («тойм») хэрэггүй — шууд 1-р дасгал.
    if (!hasBsExercisesSavedProgress(lessonId, source)) {
      persistReadyRef.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- хадгалсан ахицаас хамаарч нэг удаа
      setPhase("active");
    }
  }, [lessonId, source, totalSteps]);

  useEffect(() => {
    if (skipResetOnceRef.current) {
      skipResetOnceRef.current = false;
      return;
    }
    resetQForStep(qi);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qi]);

  useEffect(() => {
    if (phase !== "active" || !persistReadyRef.current || totalItems === 0) return;
    const resultsPayload: Record<string, "ok" | "no"> = {};
    for (const [n, v] of Object.entries(resultsByN)) {
      resultsPayload[String(n)] = v;
    }
    saveBsExercisesProgress(lessonId, source, {
      qi,
      score,
      done,
      completed: done,
      totalItems,
      resultsByN: resultsPayload,
      groupAnswers:
        q?.kind === "listening_group" ? snapshotGroupAnswers(groupAnswers) : undefined,
    });
  }, [
    phase,
    lessonId,
    source,
    qi,
    score,
    done,
    totalItems,
    resultsByN,
    groupAnswers,
    q,
  ]);

  useEffect(() => {
    if (phase !== "active" || !active || done || showScrambleGate) {
      stopAudio();
      return;
    }
    const step = questions[qi];
    const hasAudio =
      step?.kind === "listening_group"
        ? Boolean(step.audio)
        : step && "audio" in step && Boolean(step.audio);
    if (!hasAudio) return;
    audioTimeoutRef.current = setTimeout(() => {
      audioTimeoutRef.current = null;
      startAudio();
    }, 120);
    return () => {
      if (audioTimeoutRef.current != null) {
        clearTimeout(audioTimeoutRef.current);
        audioTimeoutRef.current = null;
      }
    };
  }, [qi, questions, startAudio, phase, active, done, showScrambleGate, stopAudio]);

  const canAdvanceCurrentStep =
    q?.kind === "listening_group"
      ? groupAllChecked
      : Boolean(q && checked);

  useLayoutEffect(() => {
    if (!embeddedInPath || !onRegisterPathFooter) return;

    const register = (meta: PathExerciseFooterMeta | null) => onRegisterPathFooter(meta);

    if (totalSteps === 0) {
      register({
        visible: true,
        label: "Үе дуусгах →",
        disabled: false,
        action: "finish-stage",
        onAction: () => {},
      });
      return () => register(null);
    }

    if (phase === "overview" || showScrambleGate) {
      register(null);
      return () => register(null);
    }

    if (done) {
      register({
        visible: true,
        label: "Үе дуусгах →",
        disabled: false,
        action: "finish-stage",
        onAction: () => {},
      });
      return () => register(null);
    }

    const isLast = qi >= totalSteps - 1;
    register({
      visible: true,
      label: isLast ? "Дүн харах →" : checked && correct && q?.kind !== "listening_group" ? "Зөв ✓ дараагийнх руу…" : "Дараагийн дасгал →",
      disabled: !canAdvanceCurrentStep,
      action: "next-exercise",
      onAction: () => {
        if (q?.kind === "listening_group") advanceGroup();
        else advanceSingle();
      },
    });
    return () => register(null);
  }, [
    embeddedInPath,
    onRegisterPathFooter,
    totalSteps,
    phase,
    showScrambleGate,
    done,
    qi,
    q,
    canAdvanceCurrentStep,
    checked,
    correct,
    groupAllChecked,
  ]);

  const sourceLabel =
    source === "both"
      ? "Дасгал"
      : source === "textbook"
        ? "Дасгал"
        : "Дасгал (ном)";

  // Зөв хариулбал «Дараагийн дасгал» дарахгүйгээр өөрөө шилжинэ; алдсан бол тайлбараа уншихаар зогсоно.
  const autoNext =
    totalSteps > 0 &&
    phase === "active" &&
    !showScrambleGate &&
    !done &&
    q != null &&
    q.kind !== "listening_group" &&
    checked &&
    correct &&
    qi < totalSteps - 1;
  useAutoAdvance(autoNext, qi, advanceSingle);

  if (totalSteps === 0) {
    return (
      <div className="bs-card">
        <div className="bs-soon">
          <div className="bs-soon-ic">🎯</div>
          <p>Энэ хичээлд (энэ хэсэгт) дасгал алга.</p>
        </div>
        <button className="bs-cta bs-path-visible-cta" onClick={onDone} style={{ marginTop: 4 }}>
          Дараагийнх →
        </button>
      </div>
    );
  }

  if (phase === "overview") {
    return (
      <>
        <div className="bs-card bs-ex">
          <div className="bs-vtop">
            <div className="bs-label" style={{ margin: 0 }}>
              <span className="bs-dot" />
              {sourceLabel}
            </div>
            <span className="bs-counter">
              {overviewAnswered} / {totalItems} хариулсан
            </span>
          </div>
          <p className="bs-ex-overview-hint">
            Дасгалын тойм — ногоон зөв, улаан буруу, саарал хийгээгүй.
          </p>
          {navEntries.length > 0 && (
            <nav
              className="bs-ex-nav bs-ex-overview-nav"
              aria-label="Дасгалын тойм"
            >
              {navEntries.map(({ n, qi: stepQi }) => {
                const result = overviewResults[n];
                const cls = [
                  "bs-ex-nav-btn",
                  result === "ok" ? "bs-done-ok" : "",
                  result === "no" ? "bs-done-no" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <span key={n} className={cls} aria-label={`Асуулт ${n}`}>
                    {n}
                  </span>
                );
              })}
            </nav>
          )}
          {overviewSaved?.done ? (
            <p className="bs-ex-overview-status">
              Өмнө дууссан: {overviewSaved.score ?? 0} /{" "}
              {overviewSaved.totalItems ?? totalItems} зөв
            </p>
          ) : overviewAnswered > 0 ? (
            <p className="bs-ex-overview-status">
              {overviewAnswered} / {totalItems} асуулт хариулсан
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="bs-cta bs-path-visible-cta"
          onClick={startFresh}
        >
          Эхнээс эхлэх
        </button>
        <button
          type="button"
          className="bs-cta bs-cta-secondary bs-path-visible-cta"
          onClick={continueFromSaved}
          disabled={!canContinueFromOverview}
        >
          Үргэлжлүүлэх
        </button>
      </>
    );
  }

  if (showScrambleGate) {
    return (
      <SentenceStructureGate
        onPassed={() => setScrambleGatePassed(true)}
      />
    );
  }

  if (done) {
    const pct = Math.round((score / totalItems) * 100);
    return (
      <>
        <div className="bs-card bs-ex">
          <div className="bs-ex-done">
            <div className="bs-ex-done-ic" aria-hidden>
              {pct >= 80 ? "🌟" : pct >= 50 ? "👍" : "💪"}
            </div>
            <div className="bs-ex-done-score">
              {score} / {totalItems}
            </div>
            <div className="bs-ex-done-sub">
              {pct >= 80
                ? "Маш сайн! Бараг бүгдийг зөв хийлээ."
                : pct >= 50
                  ? "Гайгүй байна — дахин давтвал бүр сайжирна."
                  : "Зүгээр ээ, дахин үзээд давтаарай. Чи чадна."}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="bs-cta bs-cta-secondary bs-path-visible-cta"
          onClick={restartExercises}
        >
          Дахин эхлэх
        </button>
        {!embeddedInPath ? (
          <button className="bs-cta bs-path-visible-cta" onClick={onDone}>
            Дараагийнх →
          </button>
        ) : null}
      </>
    );
  }

  const hasAudio =
    q.kind === "listening_group"
      ? Boolean(q.audio)
      : q.kind !== "order" && q.kind !== "scramble" && Boolean(q.audio);

  const counterLabel = positionCounterLabel(q, qi, questions);

  return (
    <div className="bs-card bs-ex">
      <div className="bs-vtop">
        <div className="bs-label" style={{ margin: 0 }}>
          <span className="bs-dot" />
          {sourceLabel}
        </div>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <StreakBadge n={streak.cur} />
          <span className="bs-counter">
            {counterLabel} / {totalItems} · ✓ {score}
          </span>
        </span>
      </div>

      {navEntries.length > 0 && (
        <nav className="bs-ex-nav" aria-label="Асуултын дугаар — шууд үсрэх">
          {navEntries.map(({ n, qi: stepQi }) => {
            const result = resultsByN[n];
            const isCurrent = stepQi === qi;
            const cls = [
              "bs-ex-nav-btn",
              isCurrent ? "bs-current" : "",
              result === "ok" ? "bs-done-ok" : "",
              result === "no" ? "bs-done-no" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={n}
                type="button"
                className={cls}
                onClick={() => goToStep(stepQi)}
                aria-label={`Асуулт ${n}`}
                aria-current={isCurrent ? "step" : undefined}
              >
                {n}
              </button>
            );
          })}
        </nav>
      )}

      <div className="bs-ex-section" translate="no">{q.section}</div>
      {q.instruction && q.instruction.trim() !== (q.section ?? "").trim() && <div className="bs-ex-instr" translate="no">{q.instruction}</div>}

      {hasAudio && (
        <div className="bs-ex-audiobar">
          <button
            type="button"
            className={`bs-txt-play ${playing ? "bs-on" : ""}`}
            onClick={playAudio}
            aria-label={playing ? "Зогсоох" : "Сонсох"}
          >
            <span aria-hidden>{playing ? "⏸" : "▶"}</span> Сонсох
          </button>
          <div className="bs-speeds" role="group" aria-label="Сонсох хурд">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                className={`bs-speed ${speed === s ? "bs-on" : ""}`}
                onClick={() => changeSpeed(s)}
                aria-pressed={speed === s}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>
      )}

      {q.kind === "listening_group" && (
        <div className="bs-ex-group">
          {q.items.map((item, index) => {
            const state = groupAnswers[index];
            if (!state) return null;
            return (
              <div key={item.n ?? index} className="bs-ex-group-item">
                {item.n != null && <div className="bs-ex-group-n">Асуулт {item.n}</div>}
                {item.prompt && <div className="bs-ex-prompt" translate="no">{item.prompt}</div>}
                {item.kind === "choice" && (
                  <div className="bs-ex-opts">
                    {item.options.map((opt, i) => {
                      let cls = "bs-ex-opt";
                      if (state.checked) {
                        if (opt === item.answer) cls += " bs-correct";
                        else if (opt === state.picked) cls += " bs-wrong";
                      }
                      return (
                        <button
                          key={i}
                          type="button"
                          className={cls}
                          onClick={() => pickChoiceInGroup(index, opt)}
                          translate="no"
                          disabled={state.checked}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}
                {item.kind === "tf" && (
                  <div className="bs-ex-tf">
                    {[
                      { v: true, label: "✓ Үнэн" },
                      { v: false, label: "✗ Худал" },
                    ].map(({ v, label }) => {
                      let cls = "bs-ex-opt";
                      if (state.checked) {
                        if (v === item.answer) cls += " bs-correct";
                        else if (v === state.tf) cls += " bs-wrong";
                      }
                      return (
                        <button
                          key={String(v)}
                          type="button"
                          className={cls}
                          onClick={() => pickTfInGroup(index, v)}
                          disabled={state.checked}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
                {state.checked && (
                  <div className={`bs-ex-fb ${state.correct ? "bs-ok" : "bs-no"}`}>
                    {state.correct ? (
                      <span>✓ Зөв!</span>
                    ) : (
                      <span>
                        ✗ Буруу.{" "}
                        {item.kind === "choice" && <b>Зөв: <span translate="no">{item.answer}</span></b>}
                        {item.kind === "tf" && (
                          <b>Зөв: {item.answer ? "Үнэн" : "Худал"}</b>
                        )}
                      </span>
                    )}
                    {item.script ? (
                      <p className="bs-ex-script" translate="no">
                        🎧 {item.script}
                      </p>
                    ) : null}
                    {item.explanation ? (
                      <p className="bs-ex-expl">
                        <MnGrammarTermText text={item.explanation} />
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!hasAudio && (q.kind === "choice" || q.kind === "tf") && q.script ? (
        <div className="bs-ex-audiobar">
          <button
            type="button"
            className="bs-txt-play"
            onClick={() => {
              stopPronunciation();
              setTtsError(null);
              void speakWithSavedSettings(q.script!, "zh-CN").then((r) => {
                if (!r.ok && r.error) setTtsError(r.error);
              });
            }}
            aria-label="Сонсох"
          >
            <span aria-hidden>🔊</span> Сонсох
          </button>
          <span className="bs-ex-script-hint">
            {ttsError ?? "Сонсоод хариул (бичвэр хариулсны дараа гарна)"}
          </span>
        </div>
      ) : null}

      {q.kind === "choice" && q.image
        ? (() => {
            const src = resolveExerciseImageUrl(q.image, exerciseImages);
            return src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={src}
                alt=""
                loading="lazy"
                style={{
                  display: "block",
                  maxWidth: "100%",
                  maxHeight: 220,
                  margin: "0 auto 10px",
                  borderRadius: 12,
                }}
              />
            ) : null;
          })()
        : null}
      {q.kind === "choice" && q.zh && <div className="bs-ex-zh">{q.zh}</div>}

      {(q.kind === "choice" || q.kind === "tf") && q.prompt && (
        <div className="bs-ex-prompt" translate="no">{q.prompt}</div>
      )}

      {q.kind === "choice" && (
        <div className="bs-ex-opts">
          {q.options.map((opt, i) => {
            let cls = "bs-ex-opt";
            if (checked) {
              if (opt === q.answer) cls += " bs-correct";
              else if (opt === picked) cls += " bs-wrong";
            }
            return (
              <button
                key={i}
                type="button"
                className={cls}
                onClick={() => pickChoice(opt)}
                translate="no"
                disabled={checked}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {q.kind === "tf" && (
        <div className="bs-ex-tf">
          {[
            { v: true, label: "✓ Үнэн" },
            { v: false, label: "✗ Худал" },
          ].map(({ v, label }) => {
            let cls = "bs-ex-opt";
            if (checked) {
              if (v === q.answer) cls += " bs-correct";
              else if (v === tf) cls += " bs-wrong";
            }
            return (
              <button
                key={String(v)}
                type="button"
                className={cls}
                onClick={() => pickTf(v)}
                disabled={checked}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {(q.kind === "order" || q.kind === "scramble") && (
        <>
          <div className="bs-ex-prompt" translate="no">{renderPromptWithSvoHint(q.prompt)}</div>
          {q.instruction ? (
            <div className="bs-ex-instr" translate="no">{renderPromptWithSvoHint(q.instruction)}</div>
          ) : null}
          <div className="bs-ex-build">
            {seq.length === 0 && <span className="bs-ex-ph">Доороос товшиж нэмнэ…</span>}
            {seq.map((idx, pos) => (
              <button
                key={pos}
                type="button"
                className="bs-ex-tok bs-built"
                onClick={() => toggleToken(idx)}
                disabled={checked}
              >
                {q.tokens[idx]}
              </button>
            ))}
          </div>
          <div className="bs-ex-pool">
            {q.tokens.map((tok, idx) =>
              seq.includes(idx) ? null : (
                <button
                  key={idx}
                  type="button"
                  className="bs-ex-tok"
                  onClick={() => toggleToken(idx)}
                  disabled={checked}
                >
                  {tok}
                </button>
              )
            )}
          </div>
          {!checked && (
            <button
              type="button"
              className="bs-ex-check"
              onClick={checkSequence}
              disabled={seq.length !== q.tokens.length}
            >
              Шалгах
            </button>
          )}
        </>
      )}

      {q.kind !== "listening_group" && checked && (
        <>
          <BaldanReaction ok={correct} streak={streak.cur} seed={qi} />
          <div className={`bs-ex-fb ${correct ? "bs-ok" : "bs-no"}`}>
            {correct ? (
              <span>✓ Зөв!</span>
            ) : (
              <span>
                ✗ Буруу.{" "}
                {q.kind === "scramble" && <b>Зөв: <span translate="no">{q.answer}</span></b>}
                {q.kind === "order" && <b>Зөв: <span translate="no">{q.answer.join(" → ")}</span></b>}
                {q.kind === "choice" && <b>Зөв: <span translate="no">{q.answer}</span></b>}
                {q.kind === "tf" && <b>Зөв: {q.answer ? "Үнэн" : "Худал"}</b>}
              </span>
            )}
            {(q.kind === "choice" || q.kind === "tf") && q.script ? (
              <p className="bs-ex-script" translate="no">
                🎧 {q.script}
              </p>
            ) : null}
            {q.explanation ? (
              <p className="bs-ex-expl">
                <MnGrammarTermText text={q.explanation} />
              </p>
            ) : null}
          </div>
          <QuestionFeedbackButtons
            lessonId={lessonId}
            questionId={exQuestionId(q.n, qi)}
          />
        </>
      )}

      {q.kind !== "listening_group" && checked && !embeddedInPath && (
        <button className="bs-cta" onClick={advanceSingle} style={{ marginTop: 12 }}>
          {qi === totalSteps - 1 ? "Дүн харах →" : "Дараагийнх →"}
        </button>
      )}

      {q.kind === "listening_group" && groupAllChecked && !embeddedInPath && (
        <button className="bs-cta" onClick={advanceGroup} style={{ marginTop: 12 }}>
          {qi === totalSteps - 1 ? "Дүн харах →" : "Дараагийнх →"}
        </button>
      )}
    </div>
  );
}
