"use client";

import { markDailyDone } from "@/lib/mock-test/daily-streak";
import { describeTopikId } from "@/lib/mock-test/test-lang";
import { chunkHref, markChunkDone, readTopikPlan, saveTopikPlan, type TopikPlan } from "@/lib/topik/material";
import { PREP_DAY_KEY, todayKey } from "@/lib/topik/prep";
import { mirrorLocalState } from "@/lib/resume/local-state-sync";
import { PaceChip, readingTargetSec } from "@/components/mock-test/pace-chip";
import { displayTestTitle } from "@/lib/mock-test/test-id-meta";
import { useAutoAdvance } from "@/lib/hooks/use-auto-advance";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import {
  MockTestPracticeQuestion,
  PracticeAudio,
} from "@/components/mock-test/mock-test-practice-question";
import { useActivityTracker } from "@/lib/analytics/activity-tracker";
import { useQuestionTimer } from "@/lib/analytics/attempt-metrics";
import {
  mapMockQuestionType,
  recordQuestionAttempt,
} from "@/lib/analytics/record-question-attempt";
import {
  buildPracticeFeedback,
  isSelfGradedPracticeQuestion,
  type PracticeFeedback,
} from "@/lib/mock-test/practice-feedback";
import { SKILL_LABELS_MN, type MockTestQuestionRow, type MockTestRow } from "@/lib/mock-test/types";
import type { LessonTitleRow } from "@/lib/mock-test/weak-lessons";
import { TemeePartGuide } from "@/components/mock-test/temee-test-guide";
import { TrapSummary } from "@/components/mock-test/trap-summary";
import { summarizeTraps } from "@/lib/mock-test/trap-types";
import { findGuidePart, guidePartSeenKey, type TestGuide } from "@/lib/mock-test/temee-test-guide";

type Props = {
  test: MockTestRow;
  questions: MockTestQuestionRow[];
  lessonTitles: LessonTitleRow[];
  /** Тэмээ багшийн шалгалтын заавар (HSK 3.0) — хэсэг эхлэхийн өмнө анх удаа гарна. */
  guide?: TestGuide | null;
  /** «Алдаагаа давтах»: зөвхөн эдгээр дугаартай асуултыг шууд эхлүүлнэ (?q=3,7,12). */
  drillQNos?: number[];
};

type Phase = "pick" | "guide" | "run" | "done";

type Answered = {
  qNo: number;
  questionId: string;
  answer: string | null;
  isCorrect: boolean | null;
};

/** Хэсэг = ур чадвар + хэсгийн дугаар. Нэг удаад 5–25 асуулт. */
type PracticeGroup = {
  key: string;
  skill: string;
  part: number;
  desc: string;
  questions: MockTestQuestionRow[];
};

const DRILL_KEY = "drill";

function partDescription(test: MockTestRow, skill: string, part: number): string {
  const section = test.sections.find((item) => item.skill === skill);
  const meta = section?.parts?.find((item) => item.part === part);
  return meta?.desc?.trim() || `${part}-р хэсэг`;
}

function buildGroups(
  test: MockTestRow,
  questions: MockTestQuestionRow[]
): PracticeGroup[] {
  const byKey = new Map<string, PracticeGroup>();
  for (const question of questions) {
    const key = `${question.skill}:${question.part}`;
    let group = byKey.get(key);
    if (!group) {
      group = {
        key,
        skill: question.skill,
        part: question.part,
        desc: partDescription(test, question.skill, question.part),
        questions: [],
      };
      byKey.set(key, group);
    }
    group.questions.push(question);
  }
  return [...byKey.values()].sort((a, b) => {
    const order = ["listening", "reading", "writing"];
    const diff = order.indexOf(a.skill) - order.indexOf(b.skill);
    if (diff !== 0) return diff;
    return a.part - b.part;
  });
}

export function MockTestPracticeClient({ test, questions, lessonTitles, guide = null, drillQNos }: Props) {
  useActivityTracker("mock", test.id);

  const drillKey = (drillQNos ?? []).join(",");
  const groups = useMemo(() => {
    const base = buildGroups(test, questions);
    const wanted = new Set(drillKey ? drillKey.split(",").map(Number) : []);
    const drill = questions.filter((q) => wanted.has(q.q_no));
    if (drill.length === 0) return base;
    return [
      { key: DRILL_KEY, skill: "drill", part: 0, desc: "Алдаагаа Тэмээ багштай давтах", questions: drill },
      ...base,
    ];
  }, [test, questions, drillKey]);
  const hasDrill = groups[0]?.key === DRILL_KEY;
  // «TOPIK II материал»-аас ирсэн бол (?topik=1) төрлийн нэр, дараагийн хэсгийг төлөвлөгөөнөөс авна.
  const [topikPlan, setTopikPlan] = useState<TopikPlan | null>(null);
  useEffect(() => {
    if (!/[?&]topik=1/.test(window.location.search)) return;
    const plan = readTopikPlan();
    if (plan && plan.chunks[plan.i]?.testId === test.id) setTopikPlan(plan);
  }, [test.id]);
  const topikOn = Boolean(topikPlan) && hasDrill;
  // «Өдрийн 5 TOPIK асуулт»-аас ирсэн бол (?daily=ko) гарчиг, буцах зам солонгос тал руу.
  const [koDaily, setKoDaily] = useState(false);
  useEffect(() => {
    setKoDaily(/[?&]daily=ko/.test(window.location.search));
  }, []);
  const koDailyOn = koDaily && hasDrill;
  const lessonTitleById = useMemo(
    () => new Map(lessonTitles.map((row) => [row.id, row.title])),
    [lessonTitles]
  );

  const [phase, setPhase] = useState<Phase>(hasDrill ? "run" : "pick");
  const [groupKey, setGroupKey] = useState<string | null>(hasDrill ? DRILL_KEY : null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [retry, setRetry] = useState<{ questionId: string; wrongKey: string } | null>(null);
  const [answered, setAnswered] = useState<Answered[]>([]);
  /** Дуусгасан хэсгүүд (энэ төхөөрөмж дээр) — жагсаалтад ✓ тэмдэг, ахиц харуулна. */
  const doneKey = `bs.mtp.done.v1:${test.id}`;
  const [doneGroups, setDoneGroups] = useState<Record<string, number>>({});
  useEffect(() => {
    try {
      const raw = localStorage.getItem(doneKey);
      if (raw) setDoneGroups(JSON.parse(raw) as Record<string, number>);
    } catch {
      /* ignore */
    }
  }, [doneKey]);

  const activeGroup = groups.find((group) => group.key === groupKey) ?? null;
  const activeQuestions = useMemo(
    () => activeGroup?.questions ?? [],
    [activeGroup]
  );

  /**
   * HSK 2–6-ийн шалгалтуудад асуулт бүрийн `audio_url` нь ТУС АСУУЛТЫН биш,
   * ХЭСГИЙН бүтэн бичлэг (30 орчим минут) байдаг. Түүнийг асуулт бүрийн дотор
   * тавибал хүн бүр асуулт дээр эхнээс нь сонсох болно — утгагүй. Тиймээс
   * олон асуулт нэг л файл хуваалцаж байвал дээд талд НЭГ тоглуулагч
   * байрлуулж, асуулт солигдоход зогсохгүй үргэлжлүүлнэ.
   */
  const sharedAudioUrl = useMemo(() => {
    const urls = activeQuestions
      .map((item) => item.audio_url)
      .filter((url): url is string => Boolean(url));
    if (urls.length < 2) return null;
    const first = urls[0];
    if (!urls.every((url) => url === first)) return null;
    // Асуулт бүрийн хэсэг (эхлэх/дуусах секунд) мэдэгдэж байвал нэг том
    // тоглуулагч хэрэггүй — асуулт бүр өөрийн хэсгээ тоглуулна.
    const everySliced = activeQuestions
      .filter((item) => item.audio_url)
      .every((item) => item.audio_start_sec != null);
    return everySliced ? null : first;
  }, [activeQuestions]);
  const question = activeQuestions[index] ?? null;
  const getElapsed = useQuestionTimer(question?.id ?? "none");

  const correctCount = answered.filter((row) => row.isCorrect === true).length;
  const wrongCount = answered.filter((row) => row.isCorrect === false).length;

  const startGroup = useCallback(
    (key: string, opts: { forceGuide?: boolean; skipGuide?: boolean } = {}) => {
      setGroupKey(key);
      setIndex(0);
      setAnswer(null);
      setRevealed(false);
      setFeedback(null);
      setRetry(null);
      setAnswered([]);
      // Тэмээ багшийн заавар: энэ төрлийг анх удаа хийж байгаа бол (эсвэл «Заавар» дарсан бол) эхлээд гарна.
      const g = groups.find((item) => item.key === key);
      const part = g ? findGuidePart(guide, g.skill, g.part) : null;
      if (part && !opts.skipGuide) {
        let seen = false;
        try {
          seen = window.localStorage.getItem(guidePartSeenKey(guide!, g!.skill, g!.part)) === "1";
        } catch {
          /* ignore */
        }
        if (opts.forceGuide || !seen) {
          setPhase("guide");
          return;
        }
      }
      setPhase("run");
    },
    [groups, guide]
  );

  const record = useCallback(
    (current: MockTestQuestionRow, value: string | null, isCorrect: boolean | null) => {
      if (isCorrect == null) return;
      recordQuestionAttempt({
        lessonId: test.id,
        // Шалгалтын асуулт тул «шалгалт» гэсэн ангилалд бичнэ — ингэснээр
        // «Миний сул тал» дэлгэц дээр нэг дор нийлж харагдана.
        stage: "mock_exam",
        questionId: `mock:${current.id}`,
        questionType: mapMockQuestionType(current.q_type),
        isCorrect,
        selectedAnswer: value,
        correctAnswer: current.correct_answer,
        timeSpentMs: getElapsed(),
      });
    },
    [test.id, getElapsed]
  );

  const handleAnswer = useCallback(
    (value: string) => {
      if (!question || revealed) return;
      const built = buildPracticeFeedback(question, value);
      const selfGraded = isSelfGradedPracticeQuestion(question);
      const secondTry = retry?.questionId === question.id;

      // Сонсгол: эхний удаа буруу сонговол бичвэр, хариуг шууд харуулахгүй — дахин нэг сонсоод сонгоно.
      // Оноонд эхний (буруу) хариу тооцогдоно.
      if (
        !secondTry &&
        !selfGraded &&
        !built.isCorrect &&
        question.skill === "listening" &&
        question.tutor_note &&
        (question.options?.length ?? 0) >= 3
      ) {
        record(question, value, false);
        setAnswered((prev) => [
          ...prev,
          { qNo: question.q_no, questionId: question.id, answer: value, isCorrect: false },
        ]);
        setRetry({ questionId: question.id, wrongKey: value });
        return;
      }

      setAnswer(value);
      setFeedback(built);
      setRevealed(true);

      if (!selfGraded && !secondTry) {
        record(question, value, built.isCorrect);
        setAnswered((prev) => [
          ...prev,
          {
            qNo: question.q_no,
            questionId: question.id,
            answer: value,
            isCorrect: built.isCorrect,
          },
        ]);
      }
    },
    [question, revealed, record, retry]
  );

  const handleSelfGrade = useCallback(
    (isCorrect: boolean) => {
      if (!question) return;
      const built = buildPracticeFeedback(question, answer, isCorrect);
      setFeedback(built);
      record(question, answer, isCorrect);
      setAnswered((prev) =>
        prev.some((row) => row.questionId === question.id)
          ? prev
          : [
              ...prev,
              {
                qNo: question.q_no,
                questionId: question.id,
                answer,
                isCorrect,
              },
            ]
      );
    },
    [question, answer, record]
  );

  const goNext = useCallback(() => {
    if (index + 1 >= activeQuestions.length) {
      if (groupKey) {
        setDoneGroups((prev) => {
          const next = { ...prev, [groupKey]: Date.now() };
          try {
            localStorage.setItem(doneKey, JSON.stringify(next));
          } catch {
            /* ignore */
          }
          return next;
        });
      }
      // «Өдрийн 5 асуулт»-аас ирсэн бол тасралтгүй өдрийн тоонд тэмдэглэнэ.
      if (typeof window !== "undefined" && /[?&]daily=1/.test(window.location.search)) markDailyDone();
      if (typeof window !== "undefined" && /[?&]daily=ko/.test(window.location.search)) markDailyDone("ko");
      if (topikPlan && groupKey === DRILL_KEY) {
        markChunkDone(topikPlan, topikPlan.chunks[topikPlan.i]);
        // Өдрийн даалгаврын сүүлийн хэсэг дуусахад өнөөдрийг «хийсэн» гэж тэмдэглэнэ.
        if (topikPlan.daily && !topikPlan.chunks[topikPlan.i + 1]) {
          try {
            const count = topikPlan.chunks.reduce((n, c) => n + c.qNos.length, 0);
            const raw = JSON.stringify({ updatedAt: new Date().toISOString(), date: todayKey(), count });
            window.localStorage.setItem(PREP_DAY_KEY, raw);
            mirrorLocalState(PREP_DAY_KEY, raw);
          } catch {
            /* ignore */
          }
        }
      }
      setPhase("done");
      return;
    }
    setIndex((value) => value + 1);
    setAnswer(null);
    setRevealed(false);
    setFeedback(null);
    setRetry(null);
  }, [index, activeQuestions.length, groupKey, doneKey]);

  // «Мэдэхгүй» гэдэг нь бодит мэдээлэл — алдаатай адилаар бүртгэнэ, ингэснээр
  // алдааны дэвтэр, сул талын задаргаанд нь орно.
  const skip = useCallback(() => {
    if (!question || revealed) return;
    const built = buildPracticeFeedback(question, null);
    setFeedback(built);
    setRevealed(true);
    setAnswer(null);

    if (!isSelfGradedPracticeQuestion(question)) {
      record(question, null, false);
      setAnswered((prev) => [
        ...prev,
        {
          qNo: question.q_no,
          questionId: question.id,
          answer: null,
          isCorrect: false,
        },
      ]);
    }
  }, [question, revealed, record]);

  // ---------------------------------------------------------------- pick ---
  // Тэмээ багшийн тайлбартай асуулт дээр зөв хариулсан ч өөрөө шилжихгүй: тайлбараа уншаад «Дараагийн асуулт» дарна.
  // Тайлбаргүй асуулт л зөв хариулахад өөрөө шилжинэ.
  const autoNext =
    phase === "run" &&
    revealed &&
    feedback?.isCorrect === true &&
    index + 1 < activeQuestions.length &&
    !question?.tutor_note;
  useAutoAdvance(autoNext, index, goNext);

  if (phase === "guide" && activeGroup && guide) {
    const part = findGuidePart(guide, activeGroup.skill, activeGroup.part);
    if (part) {
      return (
        <MobileAppShell activeTab="study" showBottomNav>
          <div className="bs-mtp-wrap">
            <button type="button" className="bs-mtp-back" onClick={() => setPhase("pick")}>
              ← Хэсгүүд
            </button>
            <TemeePartGuide
              key={activeGroup.key}
              guide={guide}
              part={part}
              onSkip={() => startGroup(activeGroup.key, { skipGuide: true })}
              onDone={() => startGroup(activeGroup.key, { skipGuide: true })}
            />
          </div>
        </MobileAppShell>
      );
    }
  }

  if (phase === "pick" || !activeGroup || !question) {
    const partGroups = groups.filter((g) => g.key !== DRILL_KEY);
    const doneCount = partGroups.filter((g) => doneGroups[g.key]).length;
    const nextGroup = partGroups.find((g) => !doneGroups[g.key]) ?? partGroups[0];
    const totalQuestions = partGroups.reduce((sum, g) => sum + g.questions.length, 0);
    const SKILL_META: Record<string, { icon: string; tone: string }> = {
      listening: { icon: "🎧", tone: "violet" },
      reading: { icon: "📖", tone: "blue" },
      writing: { icon: "✍️", tone: "amber" },
    };
    const skillOrder = ["listening", "reading", "writing"].filter((sk) =>
      partGroups.some((g) => g.skill === sk)
    );
    /** Хэсгийг хийхэд ойролцоогоор хэдэн минут (сонсгол/унших ~35с, бичих ~3 мин нэг асуулт). */
    const minutes = (g: (typeof groups)[number]) =>
      Math.max(1, Math.round((g.questions.length * (g.skill === "writing" ? 180 : 35)) / 60));

    return (
      <MobileAppShell activeTab="study" showBottomNav>
        <div className="bs-mtp-wrap bs-mtp-pick">
          <Link href="/review/practice" className="bs-mtp-back">
            ← Дасгалын жагсаалт
          </Link>

          <div className="bs-mtp-hero">
            <p className="bs-mtp-hero-kicker">Сурах горим · цаг хэмжихгүй</p>
            <h1 className="bs-mtp-hero-title">{displayTestTitle(test.id, test.title)}</h1>
            <p className="bs-mtp-hero-sub">
              {totalQuestions} асуулт · {partGroups.length} богино хэсэг. Хариулт сонгонгуут зөв нь, яагаад гэдэг
              тайлбар шууд гарна.
            </p>
            <div className="bs-mtp-hero-bar" aria-hidden>
              <span style={{ width: `${partGroups.length ? (doneCount / partGroups.length) * 100 : 0}%` }} />
            </div>
            <div className="bs-mtp-hero-foot">
              <span>
                {doneCount}/{partGroups.length} хэсэг хийсэн
              </span>
              {nextGroup ? (
                <button type="button" className="bs-mtp-hero-btn" onClick={() => startGroup(nextGroup.key)}>
                  {doneCount === 0 ? "Эхлэх" : doneCount >= partGroups.length ? "Дахин хийх" : "Үргэлжлүүлэх"} →
                </button>
              ) : null}
            </div>
          </div>

          {skillOrder.map((skill) => {
            const meta = SKILL_META[skill] ?? { icon: "📝", tone: "blue" };
            return (
              <section key={skill} className="bs-mtp-skill">
                <h2 className="bs-mtp-skill-head">
                  <span aria-hidden>{meta.icon}</span> {SKILL_LABELS_MN[skill] ?? skill}
                </h2>
                <div className="bs-mtp-rows">
                  {partGroups
                    .filter((g) => g.skill === skill)
                    .map((group) => {
                      const done = Boolean(doneGroups[group.key]);
                      const guidePart = findGuidePart(guide, group.skill, group.part);
                      return (
                        <div key={group.key} className="bs-mtp-row-wrap">
                        <button
                          type="button"
                          className={`bs-mtp-row${done ? " bs-mtp-row--done" : ""}`}
                          onClick={() => startGroup(group.key)}
                        >
                          <span className={`bs-mtp-row-badge bs-mtp-row-badge--${meta.tone}`} aria-hidden>
                            {done ? "✓" : group.part}
                          </span>
                          <span className="bs-mtp-row-body">
                            <span className="bs-mtp-row-title">{group.desc}</span>
                            <span className="bs-mtp-row-meta">
                              {group.questions.length} асуулт · ~{minutes(group)} мин
                              {done ? " · хийсэн" : ""}
                            </span>
                          </span>
                          <span className="bs-mtp-row-go" aria-hidden>
                            ›
                          </span>
                        </button>
                        {guidePart ? (
                          <button
                            type="button"
                            className="bs-mtp-row-guide"
                            onClick={() => startGroup(group.key, { forceGuide: true })}
                          >
                            🐫 Тэмээ багшийн заавар
                          </button>
                        ) : null}
                        </div>
                      );
                    })}
                </div>
              </section>
            );
          })}
        </div>
      </MobileAppShell>
    );
  }

  // ---------------------------------------------------------------- done ---
  if (phase === "done") {
    const graded = answered.filter((row) => row.isCorrect != null);
    const wrong = answered.filter((row) => row.isCorrect === false);
    const percent =
      graded.length > 0
        ? Math.round((correctCount / graded.length) * 100)
        : null;

    return (
      <MobileAppShell activeTab="study" showBottomNav>
        <div className="bs-mtp-wrap">
          <h1 className="bs-mtp-title">{topikOn && activeGroup.key === DRILL_KEY ? topikPlan!.title : koDailyOn && activeGroup.key === DRILL_KEY ? "Өдрийн 5 TOPIK асуулт" : activeGroup.desc}</h1>
          <p className="bs-mtp-sub">
            {SKILL_LABELS_MN[activeGroup.skill] ?? (activeGroup.key === DRILL_KEY ? (topikOn || koDailyOn ? `TOPIK · ${describeTopikId(test.id)?.label ?? ""}` : "Давталт") : activeGroup.skill)} ·{" "}
            {activeQuestions.length} асуулт
          </p>

          <div className="bs-mtp-score">
            <p className="bs-mtp-score-big">
              {percent == null ? "—" : `${percent}%`}
            </p>
            <p className="bs-mtp-score-meta">
              {correctCount} зөв · {wrongCount} буруу
            </p>
          </div>

          <TrapSummary
            rows={summarizeTraps(
              activeQuestions,
              wrong.map((row) => row.questionId)
            )}
          />

          {wrong.length > 0 ? (
            <div className="bs-mtp-wrong">
              <p className="bs-mtp-sec">Дахин үзэх асуултууд</p>
              <div className="bs-mtp-wrong-list">
                {wrong.map((row) => {
                  const source = activeQuestions.find(
                    (item) => item.id === row.questionId
                  );
                  const lessonId = source?.target_lesson_id ?? null;
                  const lessonTitle = lessonId
                    ? lessonTitleById.get(lessonId)
                    : null;
                  return (
                    <div key={row.questionId} className="bs-mtp-wrong-row">
                      <span className="bs-mtp-wrong-no">№{row.qNo}</span>
                      <span className="bs-mtp-wrong-text hanzi" translate="no">
                        {source?.stem?.trim() ||
                          source?.options
                            ?.map((opt) => opt.text)
                            .filter(Boolean)
                            .join(" / ") ||
                          "—"}
                      </span>
                      {lessonId && lessonTitle ? (
                        <Link
                          href={`/lessons/${lessonId}`}
                          className="bs-mtp-wrong-lesson"
                        >
                          <span translate="no">{lessonTitle}</span> →
                        </Link>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="bs-mtp-note">
              Энэ хэсэгт алдаагүй дуусгалаа. Дараагийн хэсэг рүү оръё.
            </p>
          )}

          {topikOn && activeGroup.key === DRILL_KEY ? (
            <div className="bs-mtp-done-actions">
              {topikPlan!.chunks[topikPlan!.i + 1] ? (
                <button
                  type="button"
                  className="bs-mtp-primary"
                  onClick={() => {
                    const nextPlan = { ...topikPlan!, i: topikPlan!.i + 1 };
                    saveTopikPlan(nextPlan);
                    window.location.href = chunkHref(nextPlan.chunks[nextPlan.i]);
                  }}
                >
                  Үргэлжлүүлэх: дараагийн хэсэг
                </button>
              ) : null}
              <Link href={topikPlan!.daily ? "/korean/topik" : `/korean/topik?s=${topikPlan!.skill}`} className={topikPlan!.chunks[topikPlan!.i + 1] ? "bs-mtp-secondary" : "bs-mtp-primary"}>
                «TOPIK-т бэлдэх» рүү буцах
              </Link>
              <button type="button" className="bs-mtp-secondary" onClick={() => startGroup(activeGroup.key)}>
                Эдгээрийг дахин хийх
              </button>
            </div>
          ) : koDailyOn && activeGroup.key === DRILL_KEY ? (
            <div className="bs-mtp-done-actions">
              <Link href="/korean" className="bs-mtp-primary">
                Нүүр рүү буцах
              </Link>
              <Link href="/korean/topik" className="bs-mtp-secondary">
                «TOPIK-т бэлдэх»-ээр үргэлжлүүлэх
              </Link>
              <button type="button" className="bs-mtp-secondary" onClick={() => startGroup(activeGroup.key)}>
                Эдгээрийг дахин хийх
              </button>
            </div>
          ) : (
          <div className="bs-mtp-done-actions">
            <button
              type="button"
              className="bs-mtp-primary"
              onClick={() => startGroup(activeGroup.key)}
            >
              Энэ хэсгийг дахин
            </button>
            <button
              type="button"
              className="bs-mtp-secondary"
              onClick={() => {
                setPhase("pick");
                setGroupKey(null);
              }}
            >
              Өөр хэсэг сонгох
            </button>
          </div>
          )}
        </div>
      </MobileAppShell>
    );
  }

  // ----------------------------------------------------------------- run ---
  const progressPercent = Math.round(
    ((index + (revealed ? 1 : 0)) / activeQuestions.length) * 100
  );
  const lessonId = feedback?.lessonId ?? null;
  const lessonTitle = lessonId ? lessonTitleById.get(lessonId) : null;
  const canAdvance =
    revealed &&
    (feedback?.isCorrect != null || !isSelfGradedPracticeQuestion(question));

  return (
    <MobileAppShell activeTab="study" showBottomNav>
      <div className="bs-mtp-wrap">
        <div className="bs-mtp-runbar">
          <button
            type="button"
            className="bs-mtp-back"
            onClick={() => {
              if (topikOn && topikPlan) {
                window.location.href = `/korean/topik?s=${topikPlan.skill}`;
                return;
              }
              if (koDailyOn) {
                window.location.href = "/korean/topik/daily";
                return;
              }
              setPhase("pick");
              setGroupKey(null);
            }}
          >
            ← Гарах
          </button>
          <span className="bs-mtp-counter">
            {index + 1} / {activeQuestions.length}
          </span>
          <span className="bs-mtp-tally">
            <b className="bs-mtp-tally-ok">{correctCount}</b>
            <span aria-hidden>·</span>
            <b className="bs-mtp-tally-bad">{wrongCount}</b>
          </span>
        </div>

        <div className="bs-mtp-progress">
          <span style={{ width: `${progressPercent}%` }} />
        </div>

        <p className="bs-mtp-group-line">
          {SKILL_LABELS_MN[activeGroup.skill] ?? (activeGroup.key === DRILL_KEY ? (topikOn || koDailyOn ? `TOPIK · ${describeTopikId(test.id)?.label ?? ""}` : "Давталт") : activeGroup.skill)} ·{" "}
          {topikOn && activeGroup.key === DRILL_KEY ? topikPlan!.title : koDailyOn && activeGroup.key === DRILL_KEY ? "Өдрийн 5 TOPIK асуулт" : activeGroup.desc}
        </p>

        {sharedAudioUrl ? (
          <section className="bs-mtp-section-audio">
            <p className="bs-mtp-section-audio-label">
              Хэсгийн бүтэн бичлэг · асуулт солигдоход зогсохгүй
            </p>
            <PracticeAudio key={sharedAudioUrl} url={sharedAudioUrl} />
            <p className="bs-mtp-section-audio-note">
              Энэ шалгалтын аудио нь хэсэг бүрээр нэг файл байдаг тул асуулт
              тус бүрээр тасалж өгөх боломжгүй. Жинхэнэ шалгалтын адил дараалан
              сонсоод, хүссэн газраа буцааж болно.
            </p>
          </section>
        ) : null}

        {question.skill === "reading" && (question.options?.length ?? 0) > 0 ? (
          <PaceChip key={`pace-${question.id}`} targetSec={readingTargetSec(test.hsk_level)} stopped={revealed} />
        ) : null}
        <MockTestPracticeQuestion
          key={question.id}
          question={question}
          answer={answer}
          revealed={revealed}
          onAnswer={handleAnswer}
          onSelfGrade={handleSelfGrade}
          feedback={feedback}
          retryWrongKey={retry?.questionId === question.id ? retry.wrongKey : null}
          hideAudio={Boolean(sharedAudioUrl)}
          prefetchAudioUrls={activeQuestions
            .slice(index + 1, index + 3)
            .map((item) => item.audio_url)}
        />

        {revealed && lessonId && lessonTitle ? (
          <Link href={`/lessons/${lessonId}`} className="bs-mtp-lesson-link">
            📘 Холбоотой хичээл: {lessonTitle} →
          </Link>
        ) : null}

        <div className="bs-mtp-footer">
          {!revealed ? (
            <button type="button" className="bs-mtp-secondary" onClick={skip}>
              Мэдэхгүй — хариултыг нь харах
            </button>
          ) : (
            <button
              type="button"
              className="bs-mtp-primary"
              disabled={!canAdvance}
              onClick={goNext}
            >
              {index + 1 >= activeQuestions.length
                ? "Дүнг харах"
                : autoNext
                  ? "Зөв ✓ дараагийнх руу…"
                  : "Дараагийн асуулт →"}
            </button>
          )}
        </div>
      </div>
    </MobileAppShell>
  );
}
