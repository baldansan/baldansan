"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  buildLessonPathPlan,
  type LessonPathPlan,
  type LessonPathStage,
} from "@/lib/lesson/build-lesson-path";
import {
  allLessonPathStagesCompleted,
  hydrateLessonPathProgressSmart,
  markLessonPathStageCompleted,
  markLessonPathStageCompletedSmart,
  setLessonPathLastStage,
  type LessonPathProgress,
} from "@/lib/lesson/lesson-path-progress";
import {
  markLessonCompletedSmart,
  markLessonStartedSmart,
} from "@/lib/progress";
import type { HskLessonPackage } from "@/types/hsk-lesson-package";
import type { LessonDeepTeaching } from "@/types/lesson-deep-teaching";
import type { LessonContent } from "@/types/lesson-content";
import type { QuizQuestion } from "@/types/lesson";
import type { TemeeLesson, TemeeSection } from "@/types/temee-lesson";
import { temeeMetaFromLesson } from "@/lib/temee-lesson/meta";
import { preloadTemeeAudio } from "@/lib/temee-lesson/audio";
import {
  TemeeExtraPracticeOffer,
  TemeeExtraQuizOffer,
  TemeePracticePlayer,
  TemeeScreenPlayer,
} from "./temee/temee-screen-player";
import { markTodayLessonFull, markTodayStepDone } from "@/lib/today/today-path";
import { LessonPathHub } from "./lesson-path-hub";
import { LessonPathWarmupStage } from "./lesson-path-warmup-stage";
import { LessonPathQuizStage } from "./lesson-path-quiz-stage";
import { LessonPathSummaryStage } from "./lesson-path-summary-stage";
import LessonDictationStage, { lessonSupportsDictation } from "./lesson-dictation-stage";
import { baldanLine } from "@/lib/temee/baldan-lines";
import "./lesson-fresh.css";
import VocabularyCard from "./modules/VocabularyCard";
import SpeakButton from "./SpeakButton";
import CharactersModule from "./modules/CharactersModule";
import TextsModule from "./modules/TextsModule";
import GrammarModule from "./modules/GrammarModule";
import ExercisesModule, {
  type PathExerciseFooterMeta,
} from "./modules/ExercisesModule";
import { moduleHasContent } from "@/lib/lesson/resolve-hsk-lesson-package";
import { resolveLessonPathImages } from "@/lib/lesson/lesson-path-images";
import "./lesson-player.css";
import "./lesson-path.css";

type View = "intro" | "hub" | "stage";

type Props = {
  lessonId: string;
  lesson: HskLessonPackage;
  lessonContent: LessonContent;
  quizQuestions?: QuizQuestion[];
  useDatabaseQuizOptions?: boolean;
  /** Тэмээ багшийн сорил орлосон үед номын сорил — нэмэлт болж санал болгогдоно. */
  bookQuizQuestions?: QuizQuestion[];
  bookQuizFromDatabase?: boolean;
  nextLessonId?: string | null;
  adminPreview?: boolean;
  /** Нэмэлт, гүнзгий заах агуулга — байхгүй бол хичээл урьдын адил. */
  deep?: LessonDeepTeaching | null;
  /** «Тэмээ багшийн хичээл» — байхгүй бол хичээл урьдын адил. */
  temee?: TemeeLesson | null;
  onExit?: () => void;
};

export default function LessonPathPlayer({
  lessonId,
  lesson,
  lessonContent,
  quizQuestions = [],
  useDatabaseQuizOptions = false,
  bookQuizQuestions = [],
  bookQuizFromDatabase = false,
  nextLessonId = null,
  adminPreview = false,
  deep = null,
  temee = null,
  onExit,
}: Props) {
  const plan = useMemo(
    () => buildLessonPathPlan(lesson, quizQuestions, temee ? temeeMetaFromLesson(temee) : null),
    [lesson, quizQuestions, temee]
  );
  const pathImages = useMemo(
    () => resolveLessonPathImages(lessonContent),
    [lessonContent]
  );

  const [view, setView] = useState<View>("hub");
  const [activeStage, setActiveStage] = useState<LessonPathStage | null>(null);
  const [progress, setProgress] = useState<LessonPathProgress>({
    completedStageIds: [],
    lastStageId: null,
    updatedAt: "",
  });
  const [hydrated, setHydrated] = useState(false);
  const [skipWarning, setSkipWarning] = useState<string | null>(null);
  const [justCompleted, setJustCompleted] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  /** Үе дууссаны дараах «жижиг ялалт» дэлгэц: юу хийсэн, хэд үлдсэн, үргэлжлүүлэх эсэх. */
  const [doneStage, setDoneStage] = useState<LessonPathStage | null>(null);
  const [practiceFooter, setPracticeFooter] = useState<PathExerciseFooterMeta | null>(
    null
  );
  const practiceFooterActionRef = useRef<(() => void) | null>(null);
  /**
   * Тэмээ багшийн дасгалын дараа номын (хуучин) дасгалыг «нэмэлт» болгож санал болгоно:
   * "temee" → Тэмээ багшийн дасгал, "offer" → нэмж хийх үү гэж асуух, "extra" → номын дасгал.
   */
  // 听写 зөвхөн «Шинэ үгс» үеэ дуусгасан хүнд — үгээ үзээгүй байж сонсоод бичих нь хэцүү.
  const hasDictation = useMemo(
    () =>
      lessonSupportsDictation(lessonId, lesson) &&
      progress.completedStageIds.includes("vocabulary"),
    [lessonId, lesson, progress.completedStageIds]
  );
  const [practicePhase, setPracticePhase] = useState<"dictation" | "temee" | "offer" | "extra">(
    hasDictation ? "dictation" : "temee"
  );
  /** Сорилын үе: "main" → үндсэн сорил, "offer" → номын сорил өгөх үү, "extra" → номын сорил. */
  const [quizPhase, setQuizPhase] = useState<"main" | "offer" | "extra">("main");
  /** Эх бичвэрийн үе: "before" → Балдан чиглүүлнэ, "read" → унших, "after" → ойлголт шалгах. */
  const [textPhase, setTextPhase] = useState<"before" | "read" | "after">("before");
  const temeeText = temee?.text ?? null;
  const textBeforeSection = useMemo<TemeeSection | null>(
    () =>
      temeeText?.before?.length
        ? {
            label: "Эх бичвэр",
            hint: "",
            minutes: 1,
            parts: [
              {
                id: "tb",
                title: "Уншихын өмнө",
                screens: [{ id: "tb1", title: "Юуг анхаарч унших вэ", say: temeeText.before, pose: "point" }],
              },
            ],
          }
        : null,
    [temeeText]
  );
  const textAfterSection = useMemo<TemeeSection | null>(
    () =>
      temeeText?.after?.length
        ? {
            label: "Эх бичвэр",
            hint: "",
            minutes: 2,
            parts: [
              {
                id: "ta",
                title: "Уншсаны дараа",
                screens: [
                  {
                    id: "ta1",
                    title: "Ойлгосноо шалгая",
                    say: ["Эхээ уншлаа. Одоо хэдэн асуулт.", "Хариултаа мэдэхгүй бол буцаад харж болно."],
                    pose: "think",
                    checks: temeeText.after,
                  },
                ],
              },
            ],
          }
        : null,
    [temeeText]
  );

  const allStageIds = useMemo(() => plan.stages.map((s) => s.id), [plan.stages]);
  const activeIndex = activeStage
    ? plan.stages.findIndex((s) => s.id === activeStage.id)
    : -1;

  useEffect(() => {
    let cancelled = false;
    void hydrateLessonPathProgressSmart(lessonId, allStageIds).then((next) => {
      if (!cancelled) {
        setProgress(next);
        setHydrated(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [lessonId, allStageIds]);

  useEffect(() => {
    if (!hydrated) return;
    const warmupStage = plan.stages.find((s) => s.id === "goal_warmup");
    if (
      warmupStage &&
      !progress.completedStageIds.includes("goal_warmup")
    ) {
      setView("intro");
    }
  }, [hydrated, plan.stages, progress.completedStageIds]);

  useEffect(() => {
    if (!hydrated) return;
    void markLessonStartedSmart(lessonId);
  }, [hydrated, lessonId]);

  const goToHub = useCallback(() => {
    setView("hub");
    setActiveStage(null);
    setSkipWarning(null);
    setPracticeFooter(null);
    practiceFooterActionRef.current = null;
  }, []);

  const openStage = useCallback(
    (stage: LessonPathStage, skippedAhead: boolean) => {
      if (skippedAhead) {
        setSkipWarning("Эхлээд өмнөх үеүүдээ дуусгавал илүү сайн суралцана.");
      } else {
        setSkipWarning(null);
      }
      if (stage.id !== "practice") {
        setPracticeFooter(null);
        practiceFooterActionRef.current = null;
      }
      setPracticePhase(hasDictation ? "dictation" : "temee");
      setQuizPhase("main");
      setTextPhase("before");
      setActiveStage(stage);
      setView("stage");
      setLessonPathLastStage(lessonId, stage.id);
    },
    [lessonId, hasDictation]
  );

  const completeStage = useCallback(
    async (stage: LessonPathStage) => {
      // Эхлээд энэ төхөөрөмж дээр тэмдэглээд дэлгэцээ шууд сольно; сервер рүү ард нь илгээнэ.
      // (Өмнө нь серверийн хариуг хүлээдэг байсан тул «Дуусгах» дарахад 1–3 секунд гацдаг байв.)
      const next = markLessonPathStageCompleted(lessonId, stage.id, allStageIds);
      void markLessonPathStageCompletedSmart(lessonId, stage.id, allStageIds).catch(() => undefined);
      setProgress(next);
      setJustCompleted(true);
      markTodayStepDone("lesson");

      const allDone = allLessonPathStagesCompleted(next, allStageIds);
      if (allDone) {
        void markLessonCompletedSmart(lessonId);
        if (!adminPreview) markTodayLessonFull(lessonId);
        setShowCelebration(true);
        window.setTimeout(() => setShowCelebration(false), 1000);
      }

      const stageIdx = plan.stages.findIndex((s) => s.id === stage.id);
      const nextStage = plan.stages[stageIdx + 1];

      // Дунд үеүүдийн төгсгөлд шууд дараагийн үе рүү үсрэхгүй — завсарлагын дэлгэц гаргана.
      // (Халаалт, сорил → дүгнэлт, сүүлийн үе дээр хуучнаараа шууд шилжинэ.)
      if (nextStage && !allDone && stage.id !== "goal_warmup" && stage.id !== "quiz" && stage.id !== "summary") {
        setJustCompleted(false);
        setDoneStage(stage);
        return;
      }

      window.setTimeout(() => {
        setJustCompleted(false);
        if (nextStage) {
          openStage(nextStage, false);
        } else {
          goToHub();
        }
      }, allDone ? 1000 : 700);
    },
    [lessonId, allStageIds, plan.stages, openStage, goToHub, adminPreview]
  );

  // «Дүгнэлт» бол үр дүнгийн дэлгэц — нээгдмэгц дууссанд тооцно. Өмнө нь энэ үеийг дуусгах
  // товч байхгүй тул 7 үеийг бүгдийг хийсэн хүний хичээл «дууссан» болдоггүй байв.
  const summaryMarkedRef = useRef(false);
  useEffect(() => {
    if (view !== "stage" || activeStage?.id !== "summary") return;
    if (summaryMarkedRef.current || progress.completedStageIds.includes("summary")) return;
    summaryMarkedRef.current = true;
    void (async () => {
      const next = await markLessonPathStageCompletedSmart(lessonId, "summary", allStageIds);
      setProgress(next);
      if (allLessonPathStagesCompleted(next, allStageIds)) {
        await markLessonCompletedSmart(lessonId);
        if (!adminPreview) markTodayLessonFull(lessonId);
      }
    })();
  }, [view, activeStage?.id, progress.completedStageIds, lessonId, allStageIds, adminPreview]);

  // Сорилын сонсох асуултын дууг үе нээгдмэгц урьдчилан татна — «Сонсох» дарахад хүлээлгэхгүй.
  useEffect(() => {
    if (view !== "stage" || activeStage?.id !== "quiz") return;
    preloadTemeeAudio(quizQuestions.flatMap((q) => (q.audioUrl ? [q.audioUrl] : [])));
  }, [view, activeStage?.id, quizQuestions]);

  const handleFinishStage = useCallback(() => {
    if (!activeStage) return;
    if (activeStage.id === "quiz") return;
    void completeStage(activeStage);
  }, [activeStage, completeStage]);

  const warmupStage = plan.stages.find((s) => s.id === "goal_warmup");

  const handleIntroStart = useCallback(() => {
    if (warmupStage) {
      void completeStage(warmupStage);
    } else {
      const first = plan.stages[0];
      if (first) openStage(first, false);
    }
  }, [warmupStage, completeStage, plan.stages, openStage]);

  const handleRegisterPracticeFooter = useCallback(
    (meta: PathExerciseFooterMeta | null) => {
      setPracticeFooter(meta);
      practiceFooterActionRef.current = meta?.onAction ?? null;
    },
    []
  );

  const handlePracticeFooterClick = useCallback(() => {
    if (!practiceFooter || practiceFooter.disabled) return;
    if (practiceFooter.action === "finish-stage") {
      handleFinishStage();
      return;
    }
    practiceFooterActionRef.current?.();
  }, [practiceFooter, handleFinishStage]);

  const handleQuizFinished = useCallback(() => {
    if (activeStage) {
      void completeStage(activeStage);
    }
  }, [activeStage, completeStage]);

  function renderStageContent(stage: LessonPathStage, pathPlan: LessonPathPlan) {
    const finishModuleStage = () => {
      handleFinishStage();
    };

    switch (stage.id) {
      case "goal_warmup":
        return (
          <LessonPathWarmupStage
            lesson={lesson}
            plan={pathPlan}
            onStart={handleFinishStage}
            showWarmupModules
            deep={deep}
            images={pathImages}
          />
        );
      case "temee":
        return temee ? (
          <TemeeScreenPlayer
            lessonId={lessonId}
            sectionKey="teach"
            section={temee.teach}
            onDone={finishModuleStage}
          />
        ) : null;
      case "sounds":
        return temee?.sounds ? (
          <TemeeScreenPlayer
            lessonId={lessonId}
            sectionKey="sounds"
            section={temee.sounds}
            onDone={finishModuleStage}
          />
        ) : null;
      case "vocabulary":
        return (
          <>
            {moduleHasContent(lesson, "vocabulary") ? (
              <VocabularyCard
                lessonId={lessonId}
                lesson={lesson}
                deep={deep}
                onDone={finishModuleStage}
                images={pathImages.illustrations}
              />
            ) : null}
            {moduleHasContent(lesson, "characters") ? (
              <CharactersModule
                lessonId={lessonId}
                lesson={lesson}
                deep={deep}
                onDone={finishModuleStage}
              />
            ) : null}
          </>
        );
      case "text":
        if (textBeforeSection && textPhase === "before") {
          return (
            <TemeeScreenPlayer
              key="temee-text-before"
              lessonId={lessonId}
              sectionKey="text-before"
              section={textBeforeSection}
              onDone={() => setTextPhase("read")}
            />
          );
        }
        if (textAfterSection && textPhase === "after") {
          return (
            <TemeeScreenPlayer
              key="temee-text-after"
              lessonId={lessonId}
              sectionKey="text-after"
              section={textAfterSection}
              onDone={finishModuleStage}
            />
          );
        }
        return (
          <TextsModule
            lessonId={lessonId}
            lesson={lesson}
            timedSubtitles={lessonContent.timedSubtitles}
            onDone={textAfterSection ? () => setTextPhase("after") : finishModuleStage}
            trackHref={`/lessons/${lessonId}/watch`}
          />
        );
      case "grammar":
        return (
          <GrammarModule
            lessonId={lessonId}
            lesson={lesson}
            deep={deep}
            onDone={finishModuleStage}
          />
        );
      case "practice":
        if (practicePhase === "dictation") {
          return (
            <LessonDictationStage
              key="practice-dictation"
              lessonId={lessonId}
              lesson={lesson}
              onDone={() => {
                if (temee?.practice?.length) setPracticePhase("temee");
                else if (pathPlan.practiceSource) setPracticePhase("extra");
                else finishModuleStage();
              }}
            />
          );
        }
        if (temee?.practice?.length && practicePhase === "temee") {
          return (
            <TemeePracticePlayer
              lessonId={lessonId}
              items={temee.practice}
              onDone={pathPlan.practiceSource ? () => setPracticePhase("offer") : finishModuleStage}
            />
          );
        }
        if (temee?.practice?.length && practicePhase === "offer") {
          return (
            <TemeeExtraPracticeOffer
              onExtra={() => setPracticePhase("extra")}
              onSkip={finishModuleStage}
            />
          );
        }
        return pathPlan.practiceSource ? (
          <ExercisesModule
            key={`practice-${pathPlan.practiceSource}`}
            lessonId={lessonId}
            lesson={lesson}
            source={pathPlan.practiceSource}
            active
            embeddedInPath
            exerciseImages={pathImages.exerciseImages}
            onRegisterPathFooter={handleRegisterPracticeFooter}
            onDone={finishModuleStage}
          />
        ) : null;
      case "quiz":
        if (quizPhase === "offer") {
          return (
            <TemeeExtraQuizOffer
              total={bookQuizQuestions.length}
              onExtra={() => setQuizPhase("extra")}
              onSkip={handleQuizFinished}
            />
          );
        }
        if (quizPhase === "extra") {
          return (
            <LessonPathQuizStage
              key="lesson-path-quiz-book"
              lessonId={lessonId}
              lesson={lessonContent}
              quizQuestions={bookQuizQuestions}
              useDatabaseQuizOptions={bookQuizFromDatabase}
              extra
              onFinished={handleQuizFinished}
            />
          );
        }
        return (
          <LessonPathQuizStage
            key="lesson-path-quiz"
            lessonId={lessonId}
            lesson={lessonContent}
            quizQuestions={quizQuestions}
            useDatabaseQuizOptions={useDatabaseQuizOptions}
            onFinished={
              temee?.quiz?.length && bookQuizQuestions.length > 0
                ? () => setQuizPhase("offer")
                : handleQuizFinished
            }
          />
        );
      case "summary":
        return (
          <LessonPathSummaryStage
            lessonId={lessonId}
            lesson={lesson}
            courseId={lessonContent.courseId}
            nextLessonId={nextLessonId}
            adminPreview={adminPreview}
            quizTotal={quizQuestions.length}
            onReviewQuiz={() => {
              const quizStage = pathPlan.stages.find((st) => st.id === "quiz");
              if (quizStage) openStage(quizStage, false);
            }}
          />
        );
      default:
        return null;
    }
  }

  const isPracticeStage = activeStage?.id === "practice";
  const showStageFinishChip =
    activeStage &&
    activeStage.id !== "quiz" &&
    activeStage.id !== "summary" &&
    activeStage.id !== "goal_warmup";
  const showPracticeStageFooter = isPracticeStage && practiceFooter != null;

  /* ---- PC (≥920px) хажуугийн самбарууд — утсан дээр CSS-ээр нуугдана (lesson-player.css .bs-lp-*) ---- */
  const firstIncompleteIndex = plan.stages.findIndex(
    (s) => !progress.completedStageIds.includes(s.id)
  );
  const deskNav = (
    <aside className="bs-lp-nav" aria-label="Хичээлийн үеүүд">
      <div className="bs-lp-nav-head">
        <p className="bs-lp-nav-kicker">{lesson.level} · {lesson.lesson_number}-р хичээл</p>
        <p className="bs-lp-nav-title" translate="no">{lesson.title.mn}</p>
        <p className="bs-lp-nav-zh" translate="no">{lesson.title.zh}</p>
        <div className="bs-progress" style={{ margin: "10px 0 0" }}>
          <span
            style={{
              width: `${plan.stages.length ? (progress.completedStageIds.length / plan.stages.length) * 100 : 0}%`,
            }}
          />
        </div>
        <p className="bs-lp-nav-meta">
          {progress.completedStageIds.length}/{plan.stages.length} үе дууссан
        </p>
      </div>
      <button type="button" className="bs-lp-nav-item" onClick={goToHub}>
        <span className="bs-lp-nav-dot">☰</span>
        <span className="bs-lp-nav-label">Хичээлийн зам</span>
      </button>
      {plan.stages.map((stage, index) => {
        const done = progress.completedStageIds.includes(stage.id);
        const active = view === "stage" && activeStage?.id === stage.id;
        const skippedAhead = firstIncompleteIndex >= 0 && index > firstIncompleteIndex;
        return (
          <button
            key={stage.id}
            type="button"
            className={`bs-lp-nav-item${active ? " bs-lp-nav-item--on" : ""}${done ? " bs-lp-nav-item--done" : ""}`}
            onClick={() => openStage(stage, skippedAhead)}
            aria-current={active ? "step" : undefined}
          >
            <span className="bs-lp-nav-dot">{done ? "✓" : stage.number}</span>
            <span className="bs-lp-nav-label">
              {stage.label}
              <small>{stage.minutes} мин · {stage.hint}</small>
            </span>
          </button>
        );
      })}
    </aside>
  );
  const deskVocab = (
    <aside className="bs-lp-vocab" aria-label="Энэ хичээлийн үгс">
      <div className="bs-lp-vocab-head">
        <span>Энэ хичээлийн үгс</span>
        <span className="bs-lp-vocab-count">{lesson.vocabulary.length}</span>
      </div>
      <ul className="bs-lp-vocab-list">
        {lesson.vocabulary.map((w) => (
          <li key={w.id} className="bs-lp-vocab-row" translate="no">
            <span className="bs-lp-vocab-zh">{w.zh}</span>
            <span className="bs-lp-vocab-body">
              <span className="bs-lp-vocab-py">{w.pinyin}{w.pos ? ` · ${w.pos}` : ""}</span>
              <span className="bs-lp-vocab-mn">{w.meaning_mn ?? w.mn}</span>
            </span>
            <SpeakButton text={w.zh} src={w.audio} />
          </li>
        ))}
      </ul>
    </aside>
  );
  const withDesk = (node: ReactNode) => (
    <div className="bs-lp-grid">
      {deskNav}
      {node}
      {deskVocab}
    </div>
  );

  if (!hydrated) {
    return (
      <div className="bs-root">
        <p className="py-16 text-center text-sm text-[var(--bs-muted)]">
          Хичээл ачаалж байна...
        </p>
      </div>
    );
  }

  if (view === "intro") {
    return withDesk(
      <div className="bs-root">
        <div className="bs-topbar">
          <button
            type="button"
            className="bs-iconbtn"
            onClick={() => onExit?.()}
            aria-label="Буцах"
          >
            ←
          </button>
          <div className="bs-ttl">
            <h1>{lesson.level} · {lesson.lesson_number}-р хичээл</h1>
            <p translate="no">{lesson.title.mn}</p>
          </div>
        </div>
        <LessonPathWarmupStage
          lesson={lesson}
          plan={plan}
          onStart={handleIntroStart}
          images={pathImages}
        />
      </div>
    );
  }

  if (doneStage) {
    const doneIdx = plan.stages.findIndex((st) => st.id === doneStage.id);
    const nextStage = plan.stages[doneIdx + 1] ?? null;
    const completedCount = progress.completedStageIds.length;
    const minutesLeft = plan.stages
      .filter((st) => !progress.completedStageIds.includes(st.id))
      .reduce((sum, st) => sum + st.minutes, 0);
    return withDesk(
      <div className="bs-root">
        <div className="bs-stage-done">
          {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
          <img src="/temee/v3/celebrate.webp" alt="" className="bs-stage-done-img" />
          <p className="bs-stage-done-kicker">{doneStage.number}-р үе дууслаа</p>
          <h2 className="bs-stage-done-title">«{doneStage.label}» дууслаа</h2>
          <p className="bs-baldan-say bs-baldan-say--center">{baldanLine("stageDone", doneStage.number)}</p>
          <div className="bs-stage-done-card">
            <div className="bs-stage-done-bar" aria-hidden>
              {plan.stages.map((st) => (
                <span key={st.id} className={progress.completedStageIds.includes(st.id) ? "on" : ""} />
              ))}
            </div>
            <p className="bs-stage-done-meta">
              <b>
                {plan.stages.length} үеийн {completedCount}-г
              </b>{" "}
              хийлээ · үлдсэн ~{minutesLeft} минут
            </p>
          </div>
          {nextStage ? (
            <button
              type="button"
              className="bs-stage-done-next"
              onClick={() => {
                setDoneStage(null);
                openStage(nextStage, false);
              }}
            >
              Дараагийн үе: {nextStage.label} · {nextStage.minutes} мин →
            </button>
          ) : null}
          <button
            type="button"
            className="bs-stage-done-later"
            onClick={() => {
              setDoneStage(null);
              if (onExit) onExit();
              else goToHub();
            }}
          >
            Одоо болъё — дараа үргэлжлүүлнэ
          </button>
          <p className="bs-stage-done-note">Хаана зогссон чинь хадгалагдсан. Нүүр хуудаснаас шууд үргэлжлүүлнэ.</p>
        </div>
      </div>
    );
  }

  if (view === "hub" || !activeStage) {
    return withDesk(
      <div className="bs-root">
        <LessonPathHub
          lesson={lesson}
          plan={plan}
          progress={progress}
          onSelectStage={openStage}
          onExit={onExit}
        />
      </div>
    );
  }

  return withDesk(
    <div className="bs-root bs-path-active">
      <div className="bs-path-stage-header">
        <button
          type="button"
          className="bs-iconbtn"
          onClick={goToHub}
          aria-label="Зам руу буцах"
        >
          ←
        </button>
        <div className="bs-path-seg" aria-label="Үеийн явц">
          {plan.stages.map((s, i) => (
            <span
              key={s.id}
              className={
                i < activeIndex || progress.completedStageIds.includes(s.id)
                  ? "bs-path-seg-on"
                  : i === activeIndex
                    ? "bs-path-seg-now"
                    : undefined
              }
              aria-hidden
            />
          ))}
        </div>
        <div className="bs-path-stage-row2">
          <span className="bs-path-stage-name">
            <b>
              {activeStage.number} / {plan.stages.length}
            </b>{" "}
            · {activeStage.label}
          </span>
          {showStageFinishChip ? (
            <button
              type="button"
              className="bs-path-finish-chip"
              onClick={handleFinishStage}
              aria-label="Үе дуусгах"
            >
              Үе дуусгах ✓
            </button>
          ) : null}
        </div>
      </div>

      {justCompleted ? (
        <div className="bs-path-complete-toast" aria-live="polite">
          ✓ Үе дууслаа
        </div>
      ) : null}

      {showCelebration ? (
        <div className="bs-path-celebration" aria-hidden>
          ✨
        </div>
      ) : null}

      <div className="bs-path-stage-content" key={activeStage.id}>
        {renderStageContent(activeStage, plan)}
      </div>

      {showPracticeStageFooter && practiceFooter ? (
        <div className="bs-path-footer bs-path-footer--practice">
          <button
            type="button"
            className={`bs-cta bs-path-footer-cta bs-path-practice-footer-cta${
              practiceFooter.action === "finish-stage"
                ? " bs-path-practice-footer-cta--finish"
                : ""
            }`}
            onClick={handlePracticeFooterClick}
            disabled={practiceFooter.disabled}
          >
            {practiceFooter.label}
          </button>
        </div>
      ) : null}
    </div>
  );
}
