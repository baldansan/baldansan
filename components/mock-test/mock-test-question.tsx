"use client";

import { useEffect, useRef, useState } from "react";
import { getPracticeAudio, pauseOtherPracticeAudio } from "@/lib/mock-test/practice-audio-store";
import { useQuestionTimer } from "@/lib/analytics/attempt-metrics";
import { MockTestSentenceOrder } from "@/components/mock-test/mock-test-sentence-order";
import { QuestionFeedbackButtons } from "@/components/feedback/question-feedback-buttons";
import { TutorNoteCard } from "@/components/mock-test/tutor-note-card";
import { formatCorrectAnswer, formatMockTestAnswer } from "@/lib/mock-test/format-answer";
import { gradeQuestion } from "@/lib/mock-test/scoring";
import {
  mapMockQuestionType,
  recordQuestionAttempt,
} from "@/lib/analytics/record-question-attempt";
import {
  isMockSentenceOrderQuestion,
  parseSentenceOrderTokens,
} from "@/lib/mock-test/sentence-order";
import type {
  MockOption,
  MockTestAnswers,
  MockTestQuestionRow,
} from "@/lib/mock-test/types";

type Props = {
  question: MockTestQuestionRow;
  answers: MockTestAnswers;
  onAnswer: (qNo: number, value: string) => void;
  showResults?: boolean;
  resultCorrect?: boolean | null;
  hideQuestionAudio?: boolean;
  onAdvanceNext?: () => void;
  analyticsLessonId?: string;
};

const LONG_TEXT_TYPES = new Set([
  "picture_sentence",
  "essay",
  "essay_picture",
  "summary",
]);

function recordMockAttempt(
  lessonId: string | undefined,
  question: MockTestQuestionRow,
  selected: string,
  timeSpentMs?: number | null
) {
  if (!lessonId) return;
  const graded = gradeQuestion(question, selected);
  if (graded === null) return;
  recordQuestionAttempt({
    lessonId,
    stage: "mock_exam",
    questionId: `mock:${question.id}`,
    questionType: mapMockQuestionType(question.q_type),
    isCorrect: graded,
    selectedAnswer: selected,
    correctAnswer: question.correct_answer,
    timeSpentMs: timeSpentMs ?? null,
  });
}

function answerAndRecord(
  lessonId: string | undefined,
  question: MockTestQuestionRow,
  onAnswer: (qNo: number, value: string) => void,
  value: string,
  getElapsed?: () => number
) {
  onAnswer(question.q_no, value);
  recordMockAttempt(lessonId, question, value, getElapsed?.());
}

function MockQuestionFeedback({
  lessonId,
  questionId,
  answered,
  showResults,
}: {
  lessonId?: string;
  questionId: string;
  answered: boolean;
  showResults: boolean;
}) {
  if (!answered || showResults || !lessonId) return null;
  return (
    <QuestionFeedbackButtons lessonId={lessonId} questionId={questionId} />
  );
}

function QuestionHeader({
  question,
  showResults,
  resultCorrect,
}: {
  question: MockTestQuestionRow;
  showResults: boolean;
  resultCorrect: boolean | null;
}) {
  return (
    <p className="bs-mt-q-label">
      Асуулт {question.q_no}
      {showResults && resultCorrect != null ? (
        <span className={resultCorrect ? " bs-mt-q-ok" : " bs-mt-q-bad"}>
          {resultCorrect ? " ✓" : " ✗"}
        </span>
      ) : null}
      {showResults && resultCorrect == null && question.autograde === "manual" ? (
        <span className=" bs-mt-q-pending"> · хүлээгдэж байна</span>
      ) : null}
    </p>
  );
}

/**
 * Асуултын «▶ Сонсох» товч. Хэсгийн бүтэн бичлэгийг олон асуулт хуваалцдаг тул
 * асуулт бүр ЗӨВХӨН өөрийн хэсгийг (эхлэх–дуусах секунд) тоглуулна; тоглож
 * байх үед товч «⏸» болж, дахин дарвал зогсоно. Секунд нь мэдэгдээгүй
 * (хуучин зарим шалгалт) бол файлыг эхнээс нь тоглуулна.
 */
/** Одоо тоглож буй асуултын товчийг зогсоох функц (нэг зэрэг нэг л асуулт тоглоно). */
let stopActiveQuestionAudio: (() => void) | null = null;

function QuestionAudio({
  url,
  startSec = null,
  endSec = null,
}: {
  url: string;
  startSec?: number | null;
  endSec?: number | null;
}) {
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  const toggle = () => {
    if (playing) {
      stopRef.current?.();
      return;
    }
    // Өөр асуулт тоглож байвал эхлээд түүнийг зогсооно (ижил файл байсан ч).
    stopActiveQuestionAudio?.();
    const el = getPracticeAudio(url);
    pauseOtherPracticeAudio(el);

    let stopped = false;
    const onTime = () => {
      if (endSec != null && el.currentTime >= endSec) stop();
    };
    const stop = () => {
      if (stopped) return;
      stopped = true;
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("pause", stop);
      el.removeEventListener("ended", stop);
      el.removeEventListener("loadedmetadata", begin);
      if (!el.paused) el.pause();
      if (stopActiveQuestionAudio === stop) stopActiveQuestionAudio = null;
      stopRef.current = null;
      setPlaying(false);
    };
    function begin() {
      if (stopped) return;
      try {
        el.currentTime = startSec ?? 0;
      } catch {
        // seek дэмжигдэхгүй бол байгаагаас нь
      }
      el.addEventListener("timeupdate", onTime);
      el.addEventListener("ended", stop);
      el.play().then(
        () => {
          // «pause»-ийг тоглож эхэлсний дараа л сонсоно — өмнөх асуултын хоцорсон pause-д хууртахгүй.
          if (!stopped) el.addEventListener("pause", stop);
        },
        () => stop()
      );
    }

    stopRef.current = stop;
    stopActiveQuestionAudio = stop;
    setPlaying(true);
    if (el.readyState >= 1) begin();
    else el.addEventListener("loadedmetadata", begin, { once: true });
  };

  return (
    <button
      type="button"
      className={`bs-mt-q-audio-btn${playing ? " is-playing" : ""}`}
      onClick={toggle}
      aria-label={playing ? "Зогсоох" : "Сонсох"}
      aria-pressed={playing}
    >
      {playing ? "⏸" : "▶"}
    </button>
  );
}

function StemBlock({ question }: { question: MockTestQuestionRow }) {
  return (
    <>
      {question.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={question.image_url} alt="" className="bs-mt-q-image" />
      ) : null}
      {question.stem ? (
        <p className={`bs-mt-q-text hanzi${question.stem.length > 120 ? " bs-mt-q-text--long" : ""}`} translate="no">{question.stem}</p>
      ) : null}
    </>
  );
}

function ResultExtras({
  question,
  showResults,
  resultCorrect,
  hideCorrectLine = false,
  userAnswer = "",
}: {
  question: MockTestQuestionRow;
  showResults: boolean;
  resultCorrect: boolean | null;
  hideCorrectLine?: boolean;
  /** Суралцагчийн хариулт — багшийн тайлбар «чи яагаад бурууг сонгов» гэж хэлэхэд. */
  userAnswer?: string;
}) {
  if (!showResults) return null;

  // Багшийн бүтэцтэй тайлбар байвал энгийн тайлбарын оронд түүнийг харуулна.
  if (question.tutor_note) {
    const answered = userAnswer.trim();
    return (
      <TutorNoteCard
        question={question}
        note={question.tutor_note}
        isCorrect={resultCorrect}
        yourKey={answered || null}
        yourText={answered ? formatMockTestAnswer(question, answered) : null}
        correctText={formatCorrectAnswer(question)}
        selfGraded={question.autograde === "manual"}
      />
    );
  }

  const showCorrect =
    !hideCorrectLine &&
    question.correct_answer &&
    (resultCorrect === false || question.autograde === "manual");

  return (
    <>
      {showCorrect ? (
        <p className="bs-mt-correct-line hanzi">
          Зөв хариулт: {formatCorrectAnswer(question)}
        </p>
      ) : null}
      {question.explanation_mn ? (
        <p className="bs-mt-explain" translate="no">{question.explanation_mn}</p>
      ) : null}
    </>
  );
}

export function MockTestQuestion({
  question,
  answers,
  onAnswer,
  showResults = false,
  resultCorrect = null,
  hideQuestionAudio = false,
  onAdvanceNext,
  analyticsLessonId,
}: Props) {
  const key = String(question.q_no);
  const value = answers[key] ?? "";
  const options = question.options ?? [];
  const getElapsed = useQuestionTimer(`mock:${question.id}`);
  const questionId = `mock:${question.id}`;

  if (question.q_type === "judge") {
    return (
      <div className="bs-mt-question">
        <QuestionHeader
          question={question}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
        {!hideQuestionAudio && question.audio_url ? (
          <QuestionAudio
            url={question.audio_url}
            startSec={question.audio_start_sec}
            endSec={question.audio_end_sec}
          />
        ) : null}
        <StemBlock question={question} />
        <div className="bs-mt-option-grid bs-mt-option-grid--judge">
          {[
            { label: "√", value: "√" },
            { label: "×", value: "×" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={showResults}
              className={`bs-mt-option ${value === opt.value ? "bs-mt-option--picked" : ""}`}
              onClick={() =>
                answerAndRecord(
                  analyticsLessonId,
                  question,
                  onAnswer,
                  opt.value,
                  getElapsed
                )
              }
            >
              {opt.label}
            </button>
          ))}
        </div>
        <ResultExtras
          question={question}
          userAnswer={value}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
        <MockQuestionFeedback
          lessonId={analyticsLessonId}
          questionId={questionId}
          answered={Boolean(value)}
          showResults={showResults}
        />
      </div>
    );
  }

  if (question.q_type === "order") {
    return (
      <OrderQuestion
        question={question}
        value={value}
        options={options}
        onAnswer={(v) =>
          answerAndRecord(analyticsLessonId, question, onAnswer, v, getElapsed)
        }
        showResults={showResults}
        resultCorrect={resultCorrect}
      />
    );
  }

  if (LONG_TEXT_TYPES.has(question.q_type)) {
    return (
      <div className="bs-mt-question">
        <QuestionHeader
          question={question}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
        <StemBlock question={question} />
        <textarea
          className="bs-mt-essay-input"
          rows={6}
          value={value}
          disabled={showResults}
          placeholder="Хариултаа энд бичнэ үү…"
          onChange={(e) => onAnswer(question.q_no, e.target.value)}
        />
        <ResultExtras
          question={question}
          userAnswer={value}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
      </div>
    );
  }

  if (question.q_type === "complete" || question.q_type === "fill_char") {
    if (isMockSentenceOrderQuestion(question)) {
      const tokens = parseSentenceOrderTokens(question);
      return (
        <div className="bs-mt-question">
          <QuestionHeader
            question={question}
            showResults={showResults}
            resultCorrect={resultCorrect}
          />
          <MockTestSentenceOrder
            question={question}
            tokens={tokens}
            value={value}
            onAnswer={(next) => onAnswer(question.q_no, next)}
            showResults={showResults}
            resultCorrect={resultCorrect}
            onAdvanceNext={onAdvanceNext}
            analyticsLessonId={analyticsLessonId}
          />
          {showResults ? (
            <ResultExtras
              question={question}
              userAnswer={value}
              showResults={showResults}
              resultCorrect={resultCorrect}
              hideCorrectLine
            />
          ) : null}
        </div>
      );
    }

    return (
      <div className="bs-mt-question">
        <QuestionHeader
          question={question}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
        <StemBlock question={question} />
        <input
          type="text"
          className="bs-mt-text-input hanzi"
          value={value}
          disabled={showResults}
          placeholder="Хариулт…"
          onChange={(e) => onAnswer(question.q_no, e.target.value)}
        />
        <ResultExtras
          question={question}
          userAnswer={value}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
      </div>
    );
  }

  if (question.q_type === "fill_word") {
    return (
      <div className="bs-mt-question">
        <QuestionHeader
          question={question}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
        <StemBlock question={question} />
        <select
          className="bs-mt-select"
          value={value}
          disabled={showResults}
          onChange={(e) => onAnswer(question.q_no, e.target.value)}
        >
          <option value="">Сонгох…</option>
          {options.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.text ? `${opt.key}. ${opt.text}` : opt.key}
            </option>
          ))}
        </select>
        <ResultExtras
          question={question}
          userAnswer={value}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
      </div>
    );
  }

  const hasImageOptions = options.some((o) => o.image_url);

  if (
    question.q_type === "match" ||
    question.q_type === "fill_match" ||
    hasImageOptions
  ) {
    return (
      <div className="bs-mt-question">
        <QuestionHeader
          question={question}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
        {!hideQuestionAudio && question.audio_url ? (
          <QuestionAudio
            url={question.audio_url}
            startSec={question.audio_start_sec}
            endSec={question.audio_end_sec}
          />
        ) : null}
        <StemBlock question={question} />
        {hasImageOptions ? (
          <div className="bs-mt-image-option-grid">
            {options.map((opt) => (
              <button
                key={opt.key}
                type="button"
                disabled={showResults}
                className={`bs-mt-image-option ${value === opt.key ? "bs-mt-image-option--picked" : ""}`}
                onClick={() =>
                  answerAndRecord(
                    analyticsLessonId,
                    question,
                    onAnswer,
                    opt.key,
                    getElapsed
                  )
                }
              >
                <span className="bs-mt-option-letter">{opt.key}</span>
                {opt.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={opt.image_url} alt="" />
                ) : (
                  <span className="hanzi" translate="no">{opt.text}</span>
                )}
              </button>
            ))}
          </div>
        ) : (
          <TextOptions
            options={options}
            value={value}
            showResults={showResults}
            onPick={(k) =>
              answerAndRecord(analyticsLessonId, question, onAnswer, k, getElapsed)
            }
          />
        )}
        <ResultExtras
          question={question}
          userAnswer={value}
          showResults={showResults}
          resultCorrect={resultCorrect}
        />
        <MockQuestionFeedback
          lessonId={analyticsLessonId}
          questionId={questionId}
          answered={Boolean(value)}
          showResults={showResults}
        />
      </div>
    );
  }

  return (
    <div className="bs-mt-question">
      <QuestionHeader
        question={question}
        showResults={showResults}
        resultCorrect={resultCorrect}
      />
      {!hideQuestionAudio && question.audio_url ? (
        <QuestionAudio
            url={question.audio_url}
            startSec={question.audio_start_sec}
            endSec={question.audio_end_sec}
          />
      ) : null}
      <StemBlock question={question} />
      <TextOptions
        options={options}
        value={value}
        showResults={showResults}
        onPick={(k) =>
          answerAndRecord(analyticsLessonId, question, onAnswer, k, getElapsed)
        }
      />
      <ResultExtras
        question={question}
        userAnswer={value}
        showResults={showResults}
        resultCorrect={resultCorrect}
      />
      <MockQuestionFeedback
        lessonId={analyticsLessonId}
        questionId={questionId}
        answered={Boolean(value)}
        showResults={showResults}
      />
    </div>
  );
}

function TextOptions({
  options,
  value,
  showResults,
  onPick,
}: {
  options: MockOption[];
  value: string;
  showResults: boolean;
  onPick: (key: string) => void;
}) {
  if (!options.length) return null;
  return (
    <div className="bs-mt-option-grid">
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          disabled={showResults}
          className={`bs-mt-option ${value === opt.key ? "bs-mt-option--picked" : ""}`}
          onClick={() => onPick(opt.key)}
        >
          <span className="bs-mt-option-letter">{opt.key}</span>
          <span className="hanzi" translate="no">{opt.text}</span>
        </button>
      ))}
    </div>
  );
}

function OrderQuestion({
  question,
  value,
  options,
  onAnswer,
  showResults,
  resultCorrect,
}: {
  question: MockTestQuestionRow;
  value: string;
  options: MockOption[];
  onAnswer: (v: string) => void;
  showResults: boolean;
  resultCorrect: boolean | null;
}) {
  const picked = value ? value.split("").filter(Boolean) : [];

  function toggleKey(k: string) {
    if (showResults) return;
    const next = picked.includes(k)
      ? picked.filter((c) => c !== k)
      : [...picked, k];
    onAnswer(next.join(""));
  }

  function reset() {
    if (showResults) return;
    onAnswer("");
  }

  return (
    <div className="bs-mt-question">
      <QuestionHeader
        question={question}
        showResults={showResults}
        resultCorrect={resultCorrect}
      />
      <StemBlock question={question} />
      <p className="bs-mt-word-sentence hanzi" translate="no">{picked.join(" → ") || "…"}</p>
      <div className="bs-mt-chip-row">
        {options.map((opt) => (
          <button
            key={opt.key}
            type="button"
            disabled={showResults || picked.includes(opt.key)}
            className={`bs-mt-chip hanzi ${picked.includes(opt.key) ? "bs-mt-chip--used" : ""}`}
            translate="no"
            onClick={() => toggleKey(opt.key)}
          >
            {opt.key}
            {opt.text ? ` ${opt.text}` : ""}
          </button>
        ))}
      </div>
      {!showResults ? (
        <button type="button" className="bs-mt-link-btn" onClick={reset}>
          Дахин эхлэх
        </button>
      ) : null}
      <ResultExtras
        question={question}
        userAnswer={value}
        showResults={showResults}
        resultCorrect={resultCorrect}
      />
    </div>
  );
}
