"use client";

import { AiWritingGrade } from "@/components/mock-test/ai-writing-grade";

import { useEffect, useRef, useState } from "react";
import {
  getPracticeAudio,
  pauseOtherPracticeAudio,
  prefetchPracticeAudio,
  readPracticeAutoplay,
  writePracticeAutoplay,
} from "@/lib/mock-test/practice-audio-store";
import {
  isSelfGradedPracticeQuestion,
  type PracticeFeedback,
} from "@/lib/mock-test/practice-feedback";
import {
  buildSentenceFromTokenIndices,
  isMockSentenceOrderQuestion,
  parseSentenceOrderTokens,
  sentenceOrderInstruction,
} from "@/lib/mock-test/sentence-order";
import type { MockOption, MockTestQuestionRow } from "@/lib/mock-test/types";
import { TapZh } from "@/components/mock-test/tap-zh";
import { replayPracticeAudio } from "@/lib/mock-test/practice-audio-store";
import { DrawInputSheet } from "@/components/dictionary/draw-input-sheet";
import { TutorNoteCard } from "@/components/mock-test/tutor-note-card";
import { temeePoseSrc } from "@/lib/temee/poses";
import { WritingScoreGuide } from "@/components/mock-test/writing-score-guide";

type Props = {
  question: MockTestQuestionRow;
  /** Хариулсан утга (илгээгдсэн бол). null = хараахан хариулаагүй. */
  answer: string | null;
  revealed: boolean;
  onAnswer: (value: string) => void;
  onSelfGrade: (isCorrect: boolean) => void;
  feedback: PracticeFeedback | null;
  /**
   * Энэ асуултын аудио нь хэсгийн БҮТЭН бичлэг (олон асуулт дундаа
   * хуваалцдаг) тул дээд талд нэг тоглуулагчаар тусад нь харуулж байгаа —
   * картан дотор давхардуулахгүй.
   */
  hideAudio?: boolean;
  /** Дараагийн асуултуудын аудио url — урьдчилж татахад. */
  prefetchAudioUrls?: Array<string | null | undefined>;
  /** Сонсголын эхний буруу сонголт: бичвэр харуулахын өмнө дахин нэг сонсгож, дахин сонгуулна. */
  retryWrongKey?: string | null;
};

/** Сонголт бүрийн харагдах төлөв — будаж харуулахад хэрэглэнэ. */
type OptionState = "idle" | "picked" | "correct" | "wrong";

function optionState(
  key: string,
  answer: string | null,
  correctKey: string | null,
  revealed: boolean
): OptionState {
  const picked = answer != null && answer === key;
  if (!revealed) return picked ? "picked" : "idle";
  if (correctKey != null && key === correctKey) return "correct";
  if (picked) return "wrong";
  return "idle";
}

const OPTION_STATE_CLASS: Record<OptionState, string> = {
  idle: "",
  picked: " bs-mtp-option--picked",
  correct: " bs-mtp-option--correct",
  wrong: " bs-mtp-option--wrong",
};

function OptionMark({ state }: { state: OptionState }) {
  if (state === "correct") return <span className="bs-mtp-mark bs-mtp-mark--ok">✓</span>;
  if (state === "wrong") return <span className="bs-mtp-mark bs-mtp-mark--bad">✗</span>;
  return null;
}

/**
 * Аудио тоглуулагч. Шалгалтаас ялгаатай нь ХЯЗГААРГҮЙ дахин сонсоно —
 * сурах горимын гол утга нь энэ.
 *
 * Аудио элементийг url-аар нь кэшлэсэн (practice-audio-store) тул асуулт
 * солигдоход файл дахин татагдахгүй; автомат тоглуулалт асаалттай бол
 * дараагийн асуулт руу шилжмэгц тэр хэсэг нь шууд эхэлнэ.
 */
const PRACTICE_SPEEDS = [1, 1.25, 0.75];
const PRACTICE_SPEED_KEY = "bs.mtp.speed.v1";

function readPracticeSpeed(): number {
  try {
    const v = Number(window.localStorage.getItem(PRACTICE_SPEED_KEY));
    return PRACTICE_SPEEDS.includes(v) ? v : 1;
  } catch {
    return 1;
  }
}

function writePracticeSpeed(v: number) {
  try {
    window.localStorage.setItem(PRACTICE_SPEED_KEY, String(v));
  } catch {
    /* ignore */
  }
}

export function PracticeAudio({
  url,
  startSec = null,
  endSec = null,
  prefetchUrls = [],
}: {
  url: string;
  /** Хэсгийн бүтэн бичлэг дэх энэ асуултын эхлэх секунд. */
  startSec?: number | null;
  endSec?: number | null;
  /** Дараагийн асуултуудын аудио — урьдчилж татна. */
  prefetchUrls?: Array<string | null | undefined>;
}) {
  const sliced = startSec != null;
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const elRef = useRef<HTMLAudioElement | null>(null);
  /** Тоглуулах хурд — 1× нь хэвийн яриа; удаан/хурдан сонголт төхөөрөмж дээр хадгалагдана. */
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    const el = getPracticeAudio(url);
    elRef.current = el;
    pauseOtherPracticeAudio(el);
    const auto = readPracticeAutoplay();
    setAutoplay(auto);
    const savedSpeed = readPracticeSpeed();
    setSpeed(savedSpeed);
    el.playbackRate = savedSpeed;
    setProgress(0);

    const seekStart = () => {
      if (!sliced) return;
      try {
        if (Math.abs(el.currentTime - startSec) > 0.3) el.currentTime = startSec;
      } catch {
        // seek дэмжигдэхгүй бол эхнээс нь
      }
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => {
      if (endSec != null && el.currentTime >= endSec) {
        el.pause();
        setProgress(1);
        return;
      }
      const s = sliced ? startSec : 0;
      const e = endSec ?? (Number.isFinite(el.duration) ? el.duration : 0);
      if (e > s) setProgress(Math.min(1, Math.max(0, (el.currentTime - s) / (e - s))));
    };
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onPause);
    el.addEventListener("timeupdate", onTime);

    let cancelled = false;
    const start = () => {
      if (cancelled) return;
      seekStart();
      if (auto) {
        el.play().catch(() => {
          /* хөтөч автомат тоглуулалтыг хориглосон — товч дарна */
        });
      }
    };
    if (el.readyState >= 1) start();
    else el.addEventListener("loadedmetadata", start, { once: true });

    prefetchPracticeAudio(prefetchUrls);

    return () => {
      cancelled = true;
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onPause);
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", start);
      el.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, startSec, endSec]);

  const playFromStart = () => {
    const el = elRef.current;
    if (!el) return;
    pauseOtherPracticeAudio(el);
    if (sliced) el.currentTime = startSec;
    else el.currentTime = 0;
    void el.play();
  };

  const toggle = () => {
    const el = elRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      return;
    }
    pauseOtherPracticeAudio(el);
    if (
      sliced &&
      (el.currentTime < startSec || (endSec != null && el.currentTime >= endSec - 0.05))
    ) {
      el.currentTime = startSec;
    }
    void el.play();
  };

  return (
    <div className="bs-mtp-audio">
      <button type="button" className="bs-mtp-audio-btn" onClick={toggle}>
        <span aria-hidden>{playing ? "⏸" : "▶"}</span>
        {playing ? "Түр зогсоох" : "Сонсох"}
      </button>
      <button type="button" className="bs-mtp-audio-again" onClick={playFromStart}>
        ⟲ Эхнээс
      </button>
      <button
        type="button"
        className="bs-mtp-audio-again"
        aria-pressed={autoplay}
        title="Дараагийн асуулт руу шилжихэд аудио шууд эхлэх"
        onClick={() => {
          const next = !autoplay;
          setAutoplay(next);
          writePracticeAutoplay(next);
        }}
      >
        {autoplay ? "🔁 Автомат: асаалттай" : "🔁 Автомат: унтраалттай"}
      </button>
      <button
        type="button"
        className="bs-mtp-audio-again"
        title="Аудионы хурд"
        onClick={() => {
          const next = PRACTICE_SPEEDS[(PRACTICE_SPEEDS.indexOf(speed) + 1) % PRACTICE_SPEEDS.length] ?? 1;
          setSpeed(next);
          writePracticeSpeed(next);
          if (elRef.current) elRef.current.playbackRate = next;
        }}
      >
        {speed === 1 ? "Хурд: 1×" : speed < 1 ? `🐢 Хурд: ${speed}×` : `⚡ Хурд: ${speed}×`}
      </button>
      <div className="bs-mtp-audio-bar" aria-hidden>
        <span style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
    </div>
  );
}

/** Уншлагын эх дотор хариулт нуугдаж буй хэсэг (Тэмээ багшийн «түлхүүр»), хариулсны дараа тодруулна. */
function stemKeyParts(question: MockTestQuestionRow, revealed: boolean): [string, string, string] | null {
  if (!revealed || question.skill === "listening" || !question.stem) return null;
  const raw = question.tutor_note?.key;
  const key = (typeof raw === "string" ? raw : "").trim();
  if (key.length < 4 || key.length > question.stem.length * 0.8) return null;
  const at = question.stem.indexOf(key);
  if (at < 0) return null;
  return [question.stem.slice(0, at), key, question.stem.slice(at + key.length)];
}

function Stem({ question, revealed = false }: { question: MockTestQuestionRow; revealed?: boolean }) {
  const parts = stemKeyParts(question, revealed);
  return (
    <>
      {question.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={question.image_url} alt="" className="bs-mtp-image" />
      ) : null}
      {question.stem ? (
        <p className={`bs-mtp-stem hanzi${question.stem.length > 120 ? " bs-mt-q-text--long" : ""}`} translate="no">
          {parts ? (
            <>
              {parts[0] ? <TapZh text={parts[0]} /> : null}
              <mark className="bs-mtp-stem-key">
                <TapZh text={parts[1]} />
              </mark>
              {parts[2] ? <TapZh text={parts[2]} /> : null}
            </>
          ) : (
            <TapZh text={question.stem} />
          )}
        </p>
      ) : null}
      {parts ? <p className="bs-mtp-stem-key-note">🔑 Шараар будсан хэсэгт хариулт байна.</p> : null}
    </>
  );
}

function TextOptionList({
  options,
  answer,
  correctKey,
  revealed,
  onPick,
}: {
  options: MockOption[];
  answer: string | null;
  correctKey: string | null;
  revealed: boolean;
  onPick: (key: string) => void;
}) {
  return (
    <div className="bs-mtp-options">
      {options.map((opt) => {
        const state = optionState(opt.key, answer, correctKey, revealed);
        // Хариу гарсны дараа сонголтын үг дээр дарж утгыг нь харах, цээжлэх үгэнд нэмэх боломжтой.
        if (revealed) {
          return (
            <div
              key={opt.key}
              className={`bs-mtp-option bs-mtp-option--done${OPTION_STATE_CLASS[state]}`}
            >
              <span className="bs-mtp-option-key">{opt.key}</span>
              <span className="bs-mtp-option-text hanzi" translate="no">
                <TapZh text={opt.text ?? ""} />
              </span>
              <OptionMark state={state} />
            </div>
          );
        }
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onPick(opt.key)}
            className={`bs-mtp-option${OPTION_STATE_CLASS[state]}`}
          >
            <span className="bs-mtp-option-key">{opt.key}</span>
            <span className="bs-mtp-option-text hanzi" translate="no">{opt.text}</span>
            <OptionMark state={state} />
          </button>
        );
      })}
    </div>
  );
}

function ImageOptionList({
  options,
  answer,
  correctKey,
  revealed,
  onPick,
}: {
  options: MockOption[];
  answer: string | null;
  correctKey: string | null;
  revealed: boolean;
  onPick: (key: string) => void;
}) {
  return (
    <div className="bs-mtp-image-options">
      {options.map((opt) => {
        const state = optionState(opt.key, answer, correctKey, revealed);
        return (
          <button
            key={opt.key}
            type="button"
            disabled={revealed}
            onClick={() => onPick(opt.key)}
            className={`bs-mtp-image-option${OPTION_STATE_CLASS[state]}`}
          >
            <span className="bs-mtp-option-key">{opt.key}</span>
            {opt.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={opt.image_url} alt="" />
            ) : (
              <span className="hanzi" translate="no">{opt.text}</span>
            )}
            <OptionMark state={state} />
          </button>
        );
      })}
    </div>
  );
}

function JudgeButtons({
  answer,
  correctKey,
  revealed,
  onPick,
}: {
  answer: string | null;
  correctKey: string | null;
  revealed: boolean;
  onPick: (value: string) => void;
}) {
  const choices = [
    { value: "√", label: "Зөв", glyph: "√" },
    { value: "×", label: "Буруу", glyph: "×" },
  ];
  return (
    <div className="bs-mtp-options bs-mtp-options--judge">
      {choices.map((choice) => {
        const state = optionState(choice.value, answer, correctKey, revealed);
        return (
          <button
            key={choice.value}
            type="button"
            disabled={revealed}
            onClick={() => onPick(choice.value)}
            className={`bs-mtp-option bs-mtp-option--judge${OPTION_STATE_CLASS[state]}`}
          >
            <span className="bs-mtp-judge-glyph" aria-hidden>
              {choice.glyph}
            </span>
            <span className="bs-mtp-option-text">{choice.label}</span>
            <OptionMark state={state} />
          </button>
        );
      })}
    </div>
  );
}

/**
 * 排列顺序 (A, B, C өгүүлбэрийг зөв дараалалд оруулах). Хариулт нь ГУРВАН үсгийн
 * дараалал (жнь «CAB») тул нэг дарахад хариулсанд тооцож болохгүй — бүгдийг
 * дарааллаар нь дарсны дараа «Шалгах».
 */
function ParagraphOrderBuilder({
  options,
  answer,
  correctKey,
  revealed,
  onAnswer,
}: {
  options: MockOption[];
  answer: string | null;
  correctKey: string | null;
  revealed: boolean;
  onAnswer: (value: string) => void;
}) {
  const [picked, setPicked] = useState<string[]>(() =>
    answer ? answer.split("").filter(Boolean) : []
  );
  const built = picked.join(" → ");
  const ok = revealed && correctKey != null && picked.join("") === correctKey;

  return (
    <div className="bs-mtp-order">
      <p className="bs-mtp-order-hint">
        Өгүүлбэрүүдийг зөв дарааллаар нь нэг нэгээр дар.
      </p>
      <p className="bs-mtp-order-built hanzi" translate="no">{built || "…"}</p>
      <div className="bs-mtp-options">
        {options.map((opt) => {
          const pos = picked.indexOf(opt.key);
          return (
            <button
              key={opt.key}
              type="button"
              disabled={revealed || pos >= 0}
              className={`bs-mtp-option${pos >= 0 ? " bs-mtp-option--picked" : ""}`}
              onClick={() => setPicked((prev) => [...prev, opt.key])}
            >
              <span className="bs-mtp-option-key">{pos >= 0 ? `${pos + 1}.` : opt.key}</span>
              <span className="bs-mtp-option-text hanzi" translate="no">{opt.text}</span>
            </button>
          );
        })}
      </div>
      {!revealed ? (
        <div className="bs-mtp-order-actions">
          <button type="button" className="bs-mtp-link" onClick={() => setPicked([])}>
            Цэвэрлэх
          </button>
          <button
            type="button"
            className="bs-mtp-check"
            disabled={picked.length !== options.length || options.length === 0}
            onClick={() => onAnswer(picked.join(""))}
          >
            Шалгах
          </button>
        </div>
      ) : correctKey ? (
        <p className="bs-mtp-order-hint" translate="no">
          {ok ? "✓ Зөв дараалал" : `Зөв дараалал: ${correctKey.split("").join(" → ")}`}
        </p>
      ) : null}
    </div>
  );
}

function SentenceOrderBuilder({
  question,
  answer,
  revealed,
  onAnswer,
}: {
  question: MockTestQuestionRow;
  answer: string | null;
  revealed: boolean;
  onAnswer: (value: string) => void;
}) {
  const tokens = parseSentenceOrderTokens(question);
  const [picked, setPicked] = useState<number[]>([]);
  const built = buildSentenceFromTokenIndices(tokens, picked);

  return (
    <div className="bs-mtp-order">
      <p className="bs-mtp-order-hint">
        {sentenceOrderInstruction(question.stem)}
      </p>
      <p className="bs-mtp-order-built hanzi" translate="no">{built || "…"}</p>
      <div className="bs-mtp-chip-row">
        {tokens.map((token, index) => (
          <button
            key={`${token}-${index}`}
            type="button"
            disabled={revealed || picked.includes(index)}
            className={`bs-mtp-chip hanzi${picked.includes(index) ? " bs-mtp-chip--used" : ""}`}
            translate="no"
            onClick={() => setPicked((prev) => [...prev, index])}
          >
            {token}
          </button>
        ))}
      </div>
      {!revealed ? (
        <div className="bs-mtp-order-actions">
          <button
            type="button"
            className="bs-mtp-link"
            onClick={() => setPicked([])}
          >
            Цэвэрлэх
          </button>
          <button
            type="button"
            className="bs-mtp-check"
            disabled={picked.length !== tokens.length || tokens.length === 0}
            onClick={() => onAnswer(built)}
          >
            Шалгах
          </button>
        </div>
      ) : (
        <p className="bs-mtp-your-line hanzi">
          Таны эвлүүлсэн: {answer || "—"}
        </p>
      )}
    </div>
  );
}

function FreeTextAnswer({
  answer,
  revealed,
  onAnswer,
  multiline,
  korean = false,
}: {
  answer: string | null;
  revealed: boolean;
  onAnswer: (value: string) => void;
  multiline: boolean;
  /** TOPIK: ханз зурах товч хэрэггүй. */
  korean?: boolean;
}) {
  const [draft, setDraft] = useState("");
  // Хятад гаргүй утсан дээр ханз бичих боломжгүй байсан тул гараар зурж оруулах цонх.
  const [drawOpen, setDrawOpen] = useState(false);

  if (revealed) {
    return (
      <p className="bs-mtp-your-line hanzi">Таны бичсэн: {answer || "—"}</p>
    );
  }

  return (
    <div className="bs-mtp-free">
      {multiline ? (
        <textarea
          className="bs-mtp-textarea hanzi"
          rows={6}
          value={draft}
          placeholder="Хариултаа энд бичнэ үү…"
          onChange={(event) => setDraft(event.target.value)}
        />
      ) : (
        <input
          type="text"
          className="bs-mtp-input hanzi"
          value={draft}
          placeholder="Хариулт…"
          onChange={(event) => setDraft(event.target.value)}
        />
      )}
      {korean ? null : (
        <>
          <button type="button" className="bs-mtp-draw" onClick={() => setDrawOpen(true)}>
            ✍️ Ханзыг гараар зурж оруулах
          </button>
          <p className="bs-mtp-draw-note">Хятад гаргүй бол зураад сонго. Ханз хайрцагт нэмэгдэнэ.</p>
        </>
      )}
      <button
        type="button"
        className="bs-mtp-check"
        disabled={!draft.trim()}
        onClick={() => onAnswer(draft.trim())}
      >
        Шалгах
      </button>
      <DrawInputSheet
        open={drawOpen}
        onClose={() => setDrawOpen(false)}
        onPick={(char) => setDraft((value) => `${value}${char}`)}
      />
    </div>
  );
}

export function MockTestPracticeQuestion({
  question,
  answer,
  revealed,
  onAnswer,
  onSelfGrade,
  feedback,
  hideAudio = false,
  prefetchAudioUrls = [],
  retryWrongKey = null,
}: Props) {
  const options = question.options ?? [];
  const hasImageOptions = options.some((opt) => opt.image_url);
  const correctKey = feedback?.correctKey ?? null;
  const selfGraded = isSelfGradedPracticeQuestion(question);

  // Сонголт дарангуут шууд илчилнэ — тусдаа «Илгээх» товч байхгүй.
  const pick = (value: string) => {
    if (revealed) return;
    // Хоёр дахь оролдлогод өмнөх буруу сонголтоо дахин дарж болохгүй.
    if (retryWrongKey && value === retryWrongKey) return;
    onAnswer(value);
  };

  let body: React.ReactNode;

  if (question.q_type === "judge") {
    body = (
      <JudgeButtons
        answer={answer}
        correctKey={correctKey}
        revealed={revealed}
        onPick={pick}
      />
    );
  } else if (question.q_type === "order") {
    body = (
      <ParagraphOrderBuilder
        key={question.id}
        options={options}
        answer={answer}
        correctKey={correctKey}
        revealed={revealed}
        onAnswer={onAnswer}
      />
    );
  } else if (isMockSentenceOrderQuestion(question)) {
    body = (
      <SentenceOrderBuilder
        key={question.id}
        question={question}
        answer={answer}
        revealed={revealed}
        onAnswer={onAnswer}
      />
    );
  } else if (options.length > 0) {
    body = hasImageOptions ? (
      <ImageOptionList
        options={options}
        answer={answer}
        correctKey={correctKey}
        revealed={revealed}
        onPick={pick}
      />
    ) : (
      <TextOptionList
        options={options}
        answer={answer}
        correctKey={correctKey}
        revealed={revealed}
        onPick={pick}
      />
    );
  } else {
    body = (
      <FreeTextAnswer
        key={question.id}
        answer={answer}
        revealed={revealed}
        onAnswer={onAnswer}
        multiline={selfGraded}
        korean={/^K[12]\d{4}/i.test(question.test_id)}
      />
    );
  }

  return (
    <div className="bs-mtp-card">
      <p className="bs-mtp-qno">Асуулт {question.q_no}</p>
      {question.audio_url && !hideAudio ? (
        <PracticeAudio
          key={`${question.audio_url}#${question.audio_start_sec ?? 0}`}
          url={question.audio_url}
          startSec={question.audio_start_sec}
          endSec={question.audio_end_sec}
          prefetchUrls={prefetchAudioUrls}
        />
      ) : null}
      <Stem question={question} revealed={revealed} />
      {question.stem ? (
        <p className="bs-tap-zh-hint">Мэдэхгүй үг дээрээ дарвал утга нь гарч, цээжлэх үгэнд нэмж болно.</p>
      ) : null}
      <WritingScoreGuide question={question} />
      {!revealed && retryWrongKey ? (
        <div className="bs-tn-say bs-mtp-retry">
          {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
          <img src={temeePoseSrc("encourage", "sm")} alt="" className="bs-tn-say-img" />
          <div className="bs-tn-say-bubble">
            <p className="bs-mtp-retry-text">
              «{retryWrongKey}» биш байна. Бичвэрийг харахаасаа өмнө дахин нэг сонсоод өөр хариу сонго.
            </p>
            {question.audio_url ? (
              <button
                type="button"
                className="bs-tn-toggle bs-tn-toggle--on"
                onClick={() =>
                  replayPracticeAudio(question.audio_url as string, question.audio_start_sec, question.audio_end_sec)
                }
              >
                🔊 Дахин сонс
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {!revealed && question.tutor_note?.say ? <TemeeHint say={question.tutor_note.say} /> : null}
      {body}
      {/* Багшийн тайлбар өөрийн бичвэртэй бол автомат бичвэрийг давхардуулахгүй. */}
      {revealed &&
      question.audio_transcript?.trim() &&
      !(question.tutor_note?.transcript?.length) ? (
        <section className="bs-mtp-transcript">
          <p className="bs-mtp-transcript-label">Сонссон бичвэр</p>
          <p className="bs-mtp-transcript-text hanzi" translate="no">
            <TapZh text={question.audio_transcript.trim()} />
          </p>
          <p className="bs-mtp-transcript-note">
            Энэ бичвэрийг яриа таних програмаар автоматаар буулгасан тул
            нэр, ховор үг дээр алдаа гарсан байж болно. Албан ёсны HSK
            материалд сонсголын эх бичвэр нийтлэгддэггүй.
          </p>
        </section>
      ) : null}

      {revealed && feedback && question.tutor_note ? (
        <TutorNoteCard
          question={question}
          note={question.tutor_note}
          isCorrect={feedback.isCorrect}
          yourKey={answer?.trim() || null}
          yourText={feedback.yourText}
          correctText={feedback.correctText}
          selfGraded={selfGraded}
          stepwise
          footer={
            <>
              {feedback.tags.length > 0 ? (
                <div className="bs-mtp-tag-row">
                  {feedback.tags.map((tag) => (
                    <span key={tag.tag} className={`bs-mtp-tag bs-mtp-tag--${tag.category}`}>
                      {tag.label}
                    </span>
                  ))}
                </div>
              ) : null}
              {selfGraded && feedback.isCorrect == null ? (
                <>
                  <AiWritingGrade questionId={question.id} answer={answer} onGraded={(ok) => onSelfGrade(ok)} />
                  <SelfGradeButtons onSelfGrade={onSelfGrade} />
                </>
              ) : null}
            </>
          }
        />
      ) : revealed && feedback ? (
        <PracticeFeedbackPanel
          feedback={feedback}
          selfGraded={selfGraded}
          onSelfGrade={onSelfGrade}
          questionId={question.id}
          answer={answer}
        />
      ) : null}
    </div>
  );
}

/** «Сэжүүр авах» — хариулахаас өмнө Тэмээ багш асуултад яаж хандахыг заана (хариуг хэлэхгүй). */
function TemeeHint({ say }: { say: string }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="bs-tn-hint-btn" onClick={() => setOpen(true)}>
        🐫 Сэжүүр авах
      </button>
    );
  }
  return (
    <div className="bs-tn-say">
      {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
      <img src={temeePoseSrc("think", "sm")} alt="" className="bs-tn-say-img" />
      <p className="bs-tn-say-bubble" translate="no">
        {say}
      </p>
    </div>
  );
}

function PracticeFeedbackPanel({
  feedback,
  selfGraded,
  onSelfGrade,
  questionId,
  answer,
}: {
  feedback: PracticeFeedback;
  selfGraded: boolean;
  onSelfGrade: (isCorrect: boolean) => void;
  questionId: string;
  answer: string | null;
}) {
  const tone =
    feedback.isCorrect === true
      ? "ok"
      : feedback.isCorrect === false
        ? "bad"
        : "pending";

  const headline =
    feedback.isCorrect === true
      ? "Зөв! 🎉"
      : feedback.isCorrect === false
        ? "Буруу байна"
        : "Өөрөө үнэлнэ үү";

  return (
    <div className={`bs-mtp-feedback bs-mtp-feedback--${tone}`}>
      <p className="bs-mtp-feedback-title">{headline}</p>

      {feedback.isCorrect === false && feedback.yourText ? (
        <p className="bs-mtp-feedback-row">
          <span>Таны хариулт</span>
          <b className="hanzi" translate="no">{feedback.yourText}</b>
        </p>
      ) : null}

      <p className="bs-mtp-feedback-row">
        <span>{selfGraded ? "Жишиг хариу" : "Зөв хариулт"}</span>
        <b className="hanzi" translate="no">{feedback.correctText}</b>
      </p>

      {feedback.explanation ? (
        <p className="bs-mtp-feedback-why">
          <b>Яагаад:</b> <span translate="no">{feedback.explanation}</span>
        </p>
      ) : null}

      {feedback.hint ? (
        <p className="bs-mtp-feedback-hint">💡 {feedback.hint}</p>
      ) : null}

      {feedback.tags.length > 0 ? (
        <div className="bs-mtp-tag-row">
          {feedback.tags.map((tag) => (
            <span key={tag.tag} className={`bs-mtp-tag bs-mtp-tag--${tag.category}`}>
              {tag.label}
            </span>
          ))}
        </div>
      ) : null}

      {selfGraded && feedback.isCorrect == null ? (
        <>
          <AiWritingGrade questionId={questionId} answer={answer} onGraded={(ok) => onSelfGrade(ok)} />
          <SelfGradeButtons onSelfGrade={onSelfGrade} />
        </>
      ) : null}
    </div>
  );
}

function SelfGradeButtons({
  onSelfGrade,
}: {
  onSelfGrade: (isCorrect: boolean) => void;
}) {
  return (
    <div className="bs-mtp-self-grade">
      <button
        type="button"
        className="bs-mtp-self-btn bs-mtp-self-btn--ok"
        onClick={() => onSelfGrade(true)}
      >
        Зөв бичсэн
      </button>
      <button
        type="button"
        className="bs-mtp-self-btn bs-mtp-self-btn--bad"
        onClick={() => onSelfGrade(false)}
      >
        Алдсан
      </button>
    </div>
  );
}
