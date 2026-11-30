"use client";
// components/lesson/lesson-dictation-stage.tsx
// 听写 — үг сонсоод бич. Шинэ үгийн дуудлагыг сонсоод 4 ханзнаас сонгоно (үндсэн горим),
// эсвэл пиньиньг нь бичнэ (ахисан горим). Дасгалын үеийн эхний алхам (HSK 3.0 номууд).
// Дуу: үгийн бичлэг (audio) → audio-cmn / HSK-3.0 бичлэг → TTS (playChineseWordAudio).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HskLessonPackage, HskPackageVocabItem } from "@/types/hsk-lesson-package";
import { globalAudio } from "@/lib/audio/global-audio-store";
import { playChineseWordAudio } from "@/lib/tts/play-chinese-word-audio";
import { temeePoseSrc } from "@/lib/temee/poses";
import "./temee/temee.css";
import "./lesson-dictation.css";

type Mode = "hanzi" | "pinyin";

const MODE_KEY = "dictation-mode";
const MAX_WORDS = 10;
const CHOICES = 4;

type DictItem = {
  zh: string;
  pinyin: string;
  mn: string;
  audio?: string;
  choices: string[];
};

function normPinyin(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ü/g, "v")
    .replace(/u:/g, "v")
    .replace(/[0-5]/g, "")
    .replace(/[^a-z]/g, "");
}

function isDictWord(w: HskPackageVocabItem): boolean {
  const zh = (w.zh ?? "").trim();
  if (!zh || zh.length > 4) return false;
  if (/[a-zA-Z0-9，。！？、…·\s]/.test(zh)) return false;
  return Boolean(w.pinyin?.trim());
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function meaningOf(w: HskPackageVocabItem): string {
  return (w.meaning_mn ?? w.mn ?? "").trim();
}

export function lessonSupportsDictation(lessonId: string, lesson: HskLessonPackage): boolean {
  if (!/^xinhsk/.test(lessonId)) return false;
  const words = (lesson.vocabulary ?? []).filter(isDictWord);
  return words.length >= 4;
}

export function buildDictationItems(lesson: HskLessonPackage, rnd: () => number): DictItem[] {
  const pool = (lesson.vocabulary ?? []).filter(isDictWord);
  const seen = new Set<string>();
  const uniq = pool.filter((w) => {
    const k = w.zh.trim();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const picked = shuffle(uniq, rnd).slice(0, MAX_WORDS);
  return picked.map((w) => {
    const zh = w.zh.trim();
    const sameLen = uniq.filter((o) => o.zh.trim() !== zh && o.zh.trim().length === zh.length);
    const others = uniq.filter((o) => o.zh.trim() !== zh && o.zh.trim().length !== zh.length);
    const distractors = shuffle(sameLen, rnd)
      .concat(shuffle(others, rnd))
      .slice(0, CHOICES - 1)
      .map((o) => o.zh.trim());
    return {
      zh,
      pinyin: w.pinyin.trim(),
      mn: meaningOf(w),
      audio: w.audio,
      choices: shuffle([zh, ...distractors], rnd),
    };
  });
}

type Props = {
  lessonId: string;
  lesson: HskLessonPackage;
  onDone: () => void;
};

export default function LessonDictationStage({ lessonId, lesson, onDone }: Props) {
  const [items, setItems] = useState<DictItem[] | null>(null);
  const [mode, setMode] = useState<Mode>("hanzi");
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<"ok" | "no" | null>(null);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState<DictItem[]>([]);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setItems(buildDictationItems(lesson, Math.random));
    try {
      const saved = window.localStorage.getItem(MODE_KEY);
      if (saved === "pinyin" || saved === "hanzi") setMode(saved);
    } catch {
      /* ignore */
    }
  }, [lesson, lessonId]);

  const cur = items?.[idx] ?? null;
  const total = items?.length ?? 0;

  const play = useCallback(async () => {
    if (!cur || playing) return;
    setPlaying(true);
    try {
      if (cur.audio) {
        const r = await globalAudio.playClip(cur.audio);
        if (r.ok) return;
      }
      await playChineseWordAudio(cur.zh);
    } finally {
      setPlaying(false);
    }
  }, [cur, playing]);

  // Шинэ үг гарахад (эхнийхээс бусад) автоматаар нэг удаа тоглуулна.
  const autoPlayedFor = useRef<number>(-1);
  useEffect(() => {
    if (!cur || idx === 0 || autoPlayedFor.current === idx) return;
    autoPlayedFor.current = idx;
    void play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, cur]);

  useEffect(() => {
    if (mode === "pinyin" && result == null) inputRef.current?.focus();
  }, [mode, idx, result]);

  const changeMode = (m: Mode) => {
    setMode(m);
    try {
      window.localStorage.setItem(MODE_KEY, m);
    } catch {
      /* ignore */
    }
  };

  const grade = useCallback(
    (ok: boolean) => {
      if (!cur) return;
      setResult(ok ? "ok" : "no");
      if (ok) setScore((s) => s + 1);
      else setWrong((w) => [...w, cur]);
    },
    [cur]
  );

  const choose = (c: string) => {
    if (!cur || result != null) return;
    setPicked(c);
    grade(c === cur.zh);
  };

  const submitTyped = () => {
    if (!cur || result != null) return;
    const t = normPinyin(typed);
    if (!t) return;
    grade(t === normPinyin(cur.pinyin));
  };

  const next = () => {
    if (idx + 1 >= total) {
      setFinished(true);
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
    setTyped("");
    setResult(null);
  };

  const retryWrong = () => {
    if (!wrong.length) return;
    setItems(wrong.map((w) => ({ ...w, choices: shuffle(w.choices, Math.random) })));
    setWrong([]);
    setScore(0);
    setIdx(0);
    setPicked(null);
    setTyped("");
    setResult(null);
    setFinished(false);
    autoPlayedFor.current = -1;
  };

  const pct = useMemo(() => (total ? Math.round((score / total) * 100) : 0), [score, total]);

  if (!items) return <div className="tm-root" />;

  if (finished) {
    const good = pct >= 80;
    return (
      <div className="tm-root bs-dict">
        <p className="tm-kicker">听写 · Үг сонсоод бич</p>
        <h2 className="tm-title">
          {score}/{total} зөв
        </h2>
        <div className="tm-say">
          {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
          <img src={temeePoseSrc(good ? "thumbsup" : "teach", "sm")} alt="" className="tm-say-img" />
          <div className="tm-say-bubble">
            {good ? (
              <>
                <p>Чихээрээ ханзыг таньж байна. Сайн.</p>
                <p>Одоо номын дасгал руу.</p>
              </>
            ) : (
              <>
                <p>Сонсоод ханзаа тааруулах нь шалгалтын гол чадвар.</p>
                <p>Алдсан {wrong.length} үгээ нэг давтаад яв.</p>
              </>
            )}
          </div>
        </div>
        {wrong.length ? (
          <ul className="bs-dict-wrong">
            {wrong.map((w) => (
              <li key={w.zh}>
                <span className="bs-dict-wrong-zh" translate="no">{w.zh}</span>
                <span className="bs-dict-wrong-py" translate="no">{w.pinyin}</span>
                <span className="bs-dict-wrong-mn">{w.mn}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="tm-nav">
          {wrong.length ? (
            <button type="button" className="tm-nav-back" onClick={retryWrong}>
              Алдсанаа давтах
            </button>
          ) : null}
          <button type="button" className="tm-nav-next" onClick={onDone}>
            Үргэлжлүүлэх
          </button>
        </div>
      </div>
    );
  }

  if (!cur) return null;

  return (
    <div className="tm-root bs-dict">
      <p className="tm-kicker">
        听写 · Үг сонсоод бич
        <span>
          {idx + 1}/{total}
        </span>
      </p>
      <div className="bs-dict-modes" role="tablist" aria-label="Горим">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "hanzi"}
          className={`bs-dict-mode${mode === "hanzi" ? " is-on" : ""}`}
          onClick={() => changeMode("hanzi")}
        >
          Ханз сонгох
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "pinyin"}
          className={`bs-dict-mode${mode === "pinyin" ? " is-on" : ""}`}
          onClick={() => changeMode("pinyin")}
        >
          Пиньинь бичих
        </button>
      </div>

      <button
        type="button"
        className={`bs-dict-play${playing ? " is-playing" : ""}`}
        onClick={() => void play()}
        aria-label="Үгийг сонсох"
      >
        <span className="bs-dict-play-icon">🔊</span>
        <span className="bs-dict-play-label">{idx === 0 && result == null && !playing ? "Дарж сонс" : "Дахин сонсох"}</span>
      </button>

      {mode === "hanzi" ? (
        <div className="tm-opts bs-dict-opts">
          {cur.choices.map((c) => {
            let cls = "tm-opt bs-dict-opt";
            if (result != null) {
              if (c === cur.zh) cls += " is-right";
              else if (c === picked) cls += " is-wrong";
              else cls += " is-dim";
            }
            return (
              <button
                key={c}
                type="button"
                className={cls}
                onClick={() => choose(c)}
                disabled={result != null}
                translate="no"
              >
                {c}
              </button>
            );
          })}
        </div>
      ) : (
        <form
          className="bs-dict-form"
          onSubmit={(e) => {
            e.preventDefault();
            submitTyped();
          }}
        >
          <input
            ref={inputRef}
            className={`bs-dict-input${result === "ok" ? " is-right" : result === "no" ? " is-wrong" : ""}`}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="пиньинь (хөггүй болно: nihao)"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            lang="zh-Latn"
            disabled={result != null}
          />
          {result == null ? (
            <button type="submit" className="tm-nav-next bs-dict-submit" disabled={!typed.trim()}>
              Шалгах
            </button>
          ) : null}
        </form>
      )}

      {result != null ? (
        <div className={`tm-say tm-say--fb bs-dict-fb ${result === "ok" ? "is-right" : "is-wrong"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
          <img src={temeePoseSrc(result === "ok" ? "thumbsup" : "teach", "sm")} alt="" className="tm-say-img" />
          <div className="tm-say-bubble">
            <p>{result === "ok" ? "Зөв." : "Биш. Зөв нь:"}</p>
            <p className="bs-dict-answer" translate="no">
              <span className="bs-dict-answer-zh">{cur.zh}</span>
              <span className="bs-dict-answer-py">{cur.pinyin}</span>
            </p>
            {cur.mn ? <p className="bs-dict-answer-mn">{cur.mn}</p> : null}
          </div>
        </div>
      ) : null}

      <div className="tm-nav">
        {result == null ? (
          <button type="button" className="tm-nav-back" onClick={onDone}>
            Алгасах
          </button>
        ) : (
          <button type="button" className="tm-nav-next" onClick={next}>
            {idx + 1 >= total ? "Дүн харах" : "Дараагийн үг"}
          </button>
        )}
      </div>
      {result == null ? (
        <p className="tm-nav-hint">
          {mode === "hanzi" ? "Сонсоод зөв ханзыг сонго." : "Сонсоод пиньиньг нь бич. Хөгийн тэмдэг бичихгүй байж болно."}
        </p>
      ) : null}
    </div>
  );
}
