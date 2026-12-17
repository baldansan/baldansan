"use client";

import "@/components/lesson/lesson-player.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CharacterWriter } from "@/components/hanzi/CharacterWriter";
import { HangulStrokeWrite } from "@/components/hangul/hangul-stroke-write";
import { hangulCharData } from "@/components/hangul/hangul-strokes";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { MobileCard } from "@/components/mobile/mobile-card";
import { MobilePageHeader } from "@/components/mobile/mobile-page-header";
import { recordQuestionAttempt } from "@/lib/analytics/record-question-attempt";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { getSet } from "@/lib/supabase/teacher-sets";
import { supabase } from "@/lib/supabase/client";
import {
  BLANK,
  KIND_META,
  attemptQuestionId,
  fillBank,
  seededShuffle,
  setLessonId,
  setPoints,
  typedMatches,
  type ChoiceItem,
  type FillItem,
  type InputItem,
  type MatchItem,
  type OrderItem,
  type SetItem,
  type TeacherSet,
  type TfItem,
  type WriteItem,
} from "@/lib/teacher-sets/types";
import { recallSucceeded, recordWordWrite } from "@/lib/writing/hanzi-history";

type ItemResult = { correct: number; total: number };

/** Нэг асуултын дүнг бүртгэх (урьдчилан үзэх болон багш өөрөө туршихад бүртгэхгүй). */
type Recorder = (input: {
  itemId: string;
  sub?: number;
  type: "choice" | "judge" | "order" | "fill";
  isCorrect: boolean;
  selected: string;
  correct: string;
}) => void;

const primaryBtn = "app-btn-primary w-full disabled:opacity-50";
const optionBase =
  "min-h-[48px] w-full rounded-xl border px-4 py-3 text-left text-base font-medium transition";

function optionTone(state: "idle" | "picked" | "right" | "wrong"): string {
  if (state === "right") return "border-emerald-400 bg-emerald-100 text-emerald-900";
  if (state === "wrong") return "border-red-300 bg-red-50 text-red-800";
  if (state === "picked") return "border-[var(--app-primary)] bg-[var(--app-card)] text-[var(--app-text)]";
  return "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-text)]";
}

/* ------------------------------ Сонгох ------------------------------ */

function ChoiceStep({
  item,
  seed,
  record,
  onDone,
}: {
  item: ChoiceItem;
  seed: string;
  record: Recorder;
  onDone: (r: ItemResult) => void;
}) {
  const options = useMemo(() => seededShuffle(item.options, seed + item.id), [item, seed]);
  const [picked, setPicked] = useState<string | null>(null);
  const answered = picked !== null;
  const pick = (opt: string) => {
    if (answered) return;
    setPicked(opt);
    record({
      itemId: item.id,
      type: "choice",
      isCorrect: opt === item.answer,
      selected: opt,
      correct: item.answer,
    });
  };
  return (
    <>
      <p className="whitespace-pre-wrap text-lg font-bold leading-8 text-[var(--app-text)]" translate="no">
        {item.question}
      </p>
      <div className="mt-4 flex flex-col gap-2">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => pick(opt)}
            disabled={answered}
            translate="no"
            className={`${optionBase} ${optionTone(
              !answered ? "idle" : opt === item.answer ? "right" : opt === picked ? "wrong" : "idle"
            )}`}
          >
            {opt}
          </button>
        ))}
      </div>
      {answered ? (
        <button
          type="button"
          className={`${primaryBtn} mt-4`}
          onClick={() => onDone({ correct: picked === item.answer ? 1 : 0, total: 1 })}
        >
          Дараах
        </button>
      ) : null}
    </>
  );
}

/* --------------------------- Зөв / буруу --------------------------- */

function TfStep({
  item,
  record,
  onDone,
}: {
  item: TfItem;
  record: Recorder;
  onDone: (r: ItemResult) => void;
}) {
  const [picked, setPicked] = useState<boolean | null>(null);
  const answered = picked !== null;
  const pick = (v: boolean) => {
    if (answered) return;
    setPicked(v);
    record({
      itemId: item.id,
      type: "judge",
      isCorrect: v === item.answer,
      selected: v ? "Зөв" : "Буруу",
      correct: item.answer ? "Зөв" : "Буруу",
    });
  };
  return (
    <>
      <p className="whitespace-pre-wrap text-lg font-bold leading-8 text-[var(--app-text)]" translate="no">
        {item.statement}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            onClick={() => pick(v)}
            disabled={answered}
            className={`${optionBase} text-center ${optionTone(
              !answered ? "idle" : v === item.answer ? "right" : v === picked ? "wrong" : "idle"
            )}`}
          >
            {v ? "✓ Зөв" : "✕ Буруу"}
          </button>
        ))}
      </div>
      {answered ? (
        <button
          type="button"
          className={`${primaryBtn} mt-4`}
          onClick={() => onDone({ correct: picked === item.answer ? 1 : 0, total: 1 })}
        >
          Дараах
        </button>
      ) : null}
    </>
  );
}

/* ----------------------------- Үг нөхөх ----------------------------- */

function FillStep({
  item,
  seed,
  record,
  onDone,
}: {
  item: FillItem;
  seed: string;
  record: Recorder;
  onDone: (r: ItemResult) => void;
}) {
  const bank = useMemo(() => seededShuffle(fillBank(item), seed + item.id), [item, seed]);
  const [placed, setPlaced] = useState<(string | null)[]>(() => item.sentences.map(() => null));
  const [active, setActive] = useState(0);
  const [checked, setChecked] = useState(false);

  // Ижил үг сан дотор нэг л удаа байдаг тул нэг өгүүлбэрт тавьсан үгийг өөрт тавихад шилжинэ.
  const place = (word: string) => {
    if (checked) return;
    setPlaced((prev) => {
      const next = prev.map((w) => (w === word ? null : w));
      next[active] = word;
      const nextEmpty = next.findIndex((w, i) => w === null && i !== active);
      if (nextEmpty >= 0) setActive(nextEmpty);
      return next;
    });
  };

  const check = () => {
    setChecked(true);
    item.sentences.forEach((s, i) => {
      record({
        itemId: item.id,
        sub: i,
        type: "fill",
        isCorrect: placed[i] === s.answer,
        selected: placed[i] ?? "",
        correct: s.answer,
      });
    });
  };

  const correct = item.sentences.filter((s, i) => placed[i] === s.answer).length;
  const allPlaced = placed.every((w) => w !== null);

  return (
    <>
      <p className="text-sm font-bold text-[var(--app-muted)]">
        Доорх үгсээс сонгож өгүүлбэр бүрийг нөх
      </p>
      <ul className="mt-2 flex flex-wrap gap-2" aria-label="Үгийн сан">
        {bank.map((w) => {
          const used = placed.includes(w);
          return (
            <li key={w}>
              <button
                type="button"
                onClick={() => place(w)}
                disabled={checked}
                translate="no"
                className={`min-h-[44px] rounded-full border px-4 text-base font-semibold ${
                  used
                    ? "border-[var(--app-border)] bg-transparent text-[var(--app-muted)] line-through opacity-60"
                    : "border-[var(--app-primary)] bg-[var(--app-card)] text-[var(--app-text)]"
                }`}
              >
                {w}
              </button>
            </li>
          );
        })}
      </ul>
      <ol className="mt-4 flex flex-col gap-2">
        {item.sentences.map((s, i) => {
          const [before, ...rest] = s.text.split(BLANK);
          const after = rest.join(BLANK);
          const ok = placed[i] === s.answer;
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => !checked && setActive(i)}
                className={`w-full rounded-xl border px-3 py-3 text-left text-base leading-8 ${
                  checked
                    ? ok
                      ? "border-emerald-400 bg-emerald-50 text-emerald-950"
                      : "border-red-300 bg-red-50 text-red-950"
                    : i === active
                      ? "border-[var(--app-primary)] bg-[var(--app-card)] text-[var(--app-text)]"
                      : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-text)]"
                }`}
                translate="no"
              >
                <span className="mr-2 text-xs font-bold opacity-60">{i + 1}.</span>
                {before}
                <span
                  className={`mx-1 inline-block min-w-[3.5rem] rounded-lg border-b-2 px-2 text-center font-bold ${
                    placed[i] ? "border-current" : "border-dashed border-current opacity-50"
                  }`}
                >
                  {placed[i] ?? " "}
                </span>
                {after}
                {checked && !ok ? (
                  <span className="mt-1 block text-sm font-semibold text-emerald-700">
                    Зөв нь: {s.answer}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
      {checked ? (
        <button
          type="button"
          className={`${primaryBtn} mt-4`}
          onClick={() => onDone({ correct, total: item.sentences.length })}
        >
          Дараах ({correct}/{item.sentences.length} зөв)
        </button>
      ) : (
        <button type="button" className={`${primaryBtn} mt-4`} disabled={!allPlaced} onClick={check}>
          Шалгах
        </button>
      )}
    </>
  );
}

/* ----------------------- Өгүүлбэр эвлүүлэх ----------------------- */

function OrderStep({
  item,
  seed,
  record,
  onDone,
}: {
  item: OrderItem;
  seed: string;
  record: Recorder;
  onDone: (r: ItemResult) => void;
}) {
  // Ижил үг давтагдаж болох тул хэсэг бүрийг индексээр нь ялгана.
  const pool = useMemo(
    () => seededShuffle(item.tokens.map((t, i) => ({ t, i })), seed + item.id),
    [item, seed]
  );
  const [chosen, setChosen] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const built = chosen.map((i) => item.tokens[i]!);
  const ok = built.join("\u0001") === item.tokens.join("\u0001");

  const check = () => {
    setChecked(true);
    record({
      itemId: item.id,
      type: "order",
      isCorrect: ok,
      selected: built.join(" "),
      correct: item.tokens.join(" "),
    });
  };

  return (
    <>
      <p className="text-sm font-bold text-[var(--app-muted)]">Үгсийг дарж зөв өгүүлбэр болго</p>
      {item.hint ? <p className="mt-1 text-base text-[var(--app-text)]">{item.hint}</p> : null}
      <div
        className={`mt-3 flex min-h-[64px] flex-wrap gap-2 rounded-xl border-2 border-dashed p-3 ${
          checked
            ? ok
              ? "border-emerald-400 bg-emerald-50"
              : "border-red-300 bg-red-50"
            : "border-[var(--app-border)]"
        }`}
        aria-label="Таны өгүүлбэр"
      >
        {chosen.map((i) => (
          <button
            key={i}
            type="button"
            disabled={checked}
            onClick={() => setChosen((prev) => prev.filter((x) => x !== i))}
            translate="no"
            className="min-h-[44px] rounded-lg bg-[var(--app-primary)] px-3 text-base font-semibold text-white"
          >
            {item.tokens[i]}
          </button>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {pool.map(({ t, i }) =>
          chosen.includes(i) ? null : (
            <li key={i}>
              <button
                type="button"
                disabled={checked}
                onClick={() => setChosen((prev) => [...prev, i])}
                translate="no"
                className="min-h-[44px] rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-base font-semibold text-[var(--app-text)]"
              >
                {t}
              </button>
            </li>
          )
        )}
      </ul>
      {checked && !ok ? (
        <p className="mt-3 text-sm font-semibold text-emerald-700" translate="no">
          Зөв нь: {item.tokens.join(" ")}
        </p>
      ) : null}
      {checked ? (
        <button
          type="button"
          className={`${primaryBtn} mt-4`}
          onClick={() => onDone({ correct: ok ? 1 : 0, total: 1 })}
        >
          Дараах
        </button>
      ) : (
        <button
          type="button"
          className={`${primaryBtn} mt-4`}
          disabled={chosen.length !== item.tokens.length}
          onClick={check}
        >
          Шалгах
        </button>
      )}
    </>
  );
}

/* ---------------------------- Ханз бичих ---------------------------- */

function WriteStep({
  item,
  preview,
  record,
  onDone,
}: {
  item: WriteItem;
  preview: boolean;
  record: Recorder;
  onDone: (r: ItemResult) => void;
}) {
  const logged = useRef(new Set<number>());
  const log = (i: number, ok: boolean, selected: string) => {
    if (logged.current.has(i)) return;
    logged.current.add(i);
    record({ itemId: item.id, sub: i, type: "fill", isCorrect: ok, selected, correct: item.words[i]! });
  };
  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [finished, setFinished] = useState(false);
  const word = item.words[index]!;
  const last = index === item.words.length - 1;
  // Солонгос үг үү: зурлагын өгөгдөлтэй хангыл үеүд (бусад тэмдэгтийг алгасна).
  const hangulMistakes = useRef(0);
  const hangulGlyphs = useMemo(() => {
    const g = [...word].filter((ch) => /[가-힣ㄱ-ㅣ]/.test(ch) && hangulCharData(ch));
    return g.length > 0 ? g : null;
  }, [word]);

  return (
    <>
      <p className="text-sm font-bold text-[var(--app-muted)]">
        {hangulGlyphs ? "Солонгос үсгийг гараар бич" : "Ханзыг гараар бич"} · {index + 1} / {item.words.length}
      </p>
      <div className="mt-3">
        {hangulGlyphs ? (
          // Солонгос үг: үе бүрийг зурлагын дарааллаар нь үзүүлээд дагуулж бичүүлнэ (хичээлийнхтэй адил).
          <div key={`${item.id}-${index}`}>
            <p className="mb-2 text-center text-2xl font-extrabold text-[var(--app-text)]" translate="no" lang="ko">
              {word}
            </p>
            {finished ? null : (
              <HangulStrokeWrite
                glyphs={hangulGlyphs}
                onMistake={() => {
                  hangulMistakes.current += 1;
                }}
                onDone={() => {
                  // Үе бүрд дунджаар 2-оос цөөн алдвал «бичиж чадсан» гэж тооцно.
                  const ok = hangulMistakes.current <= hangulGlyphs.length * 2;
                  hangulMistakes.current = 0;
                  if (ok) setCorrect((n) => n + 1);
                  log(index, ok, ok ? word : "олон алдсан");
                  setFinished(true);
                }}
              />
            )}
          </div>
        ) : (
        <CharacterWriter
          key={`${item.id}-${index}`}
          character={{ hanzi: word, pinyin: [], practice: "write" }}
          mode="write"
          onResult={(result) => {
            if (!preview) recordWordWrite(word, "book", result);
            const ok = recallSucceeded(result);
            if (ok) setCorrect((n) => n + 1);
            log(index, ok, ok ? word : "санаж бичиж чадаагүй");
            setFinished(true);
          }}
        />
        )}
      </div>
      <div className="mt-4 flex gap-2">
        {!finished ? (
          <button
            type="button"
            className="min-h-[44px] flex-1 rounded-full border border-[var(--app-border)] bg-[var(--app-card)] px-4 text-sm font-semibold text-[var(--app-muted)]"
            onClick={() => {
              log(index, false, "алгассан");
              setFinished(true);
            }}
          >
            Алгасах
          </button>
        ) : (
          <button
            type="button"
            className={primaryBtn}
            onClick={() => {
              if (last) {
                onDone({ correct, total: item.words.length });
              } else {
                setIndex((n) => n + 1);
                setFinished(false);
              }
            }}
          >
            {last ? "Дараах" : hangulGlyphs ? "Дараагийн үг" : "Дараагийн ханз"}
          </button>
        )}
      </div>
    </>
  );
}

/* --------------------------- Хос тааруулах --------------------------- */

function MatchStep({
  item,
  seed,
  record,
  onDone,
}: {
  item: MatchItem;
  seed: string;
  record: Recorder;
  onDone: (r: ItemResult) => void;
}) {
  const rights = useMemo(
    () => seededShuffle(item.pairs.map((p) => p.right), seed + item.id),
    [item, seed]
  );
  // chosen[i] = i-р зүүн үгэнд сонгосон баруун утга
  const [chosen, setChosen] = useState<(string | null)[]>(() => item.pairs.map(() => null));
  const [active, setActive] = useState(0);
  const [checked, setChecked] = useState(false);
  const allPlaced = chosen.every((c) => c !== null);
  const correct = item.pairs.filter((p, i) => chosen[i] === p.right).length;

  const pick = (right: string) => {
    if (checked) return;
    setChosen((prev) => {
      const next = prev.map((c) => (c === right ? null : c));
      next[active] = right;
      const nextEmpty = next.findIndex((c, i) => c === null && i !== active);
      if (nextEmpty >= 0) setActive(nextEmpty);
      return next;
    });
  };

  const check = () => {
    setChecked(true);
    item.pairs.forEach((p, i) => {
      record({
        itemId: item.id,
        sub: i,
        type: "choice",
        isCorrect: chosen[i] === p.right,
        selected: chosen[i] ?? "",
        correct: p.right,
      });
    });
  };

  return (
    <>
      <p className="text-sm font-bold text-[var(--app-muted)]">
        Үгээ дараад, тохирох утгыг нь доороос сонго.
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {item.pairs.map((p, i) => {
          const ok = chosen[i] === p.right;
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => !checked && setActive(i)}
                className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${
                  checked
                    ? ok
                      ? "border-emerald-400 bg-emerald-100"
                      : "border-red-300 bg-red-50"
                    : i === active
                      ? "border-[var(--app-primary)] bg-[var(--app-card)] ring-2 ring-[var(--app-primary)]"
                      : "border-[var(--app-border)] bg-[var(--app-card)]"
                }`}
              >
                <span className="text-lg font-bold text-[var(--app-text)]" translate="no">
                  {p.left}
                </span>
                <span className="ml-auto text-right text-sm text-[var(--app-text)]">
                  {chosen[i] ?? <span className="text-[var(--app-muted)]">—</span>}
                  {checked && !ok ? (
                    <span className="block text-xs font-bold text-emerald-800">Зөв: {p.right}</span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {!checked ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {rights.map((r) => {
            const used = chosen.includes(r);
            return (
              <button
                key={r}
                type="button"
                onClick={() => pick(r)}
                className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${
                  used
                    ? "border-[var(--app-border)] bg-transparent text-[var(--app-muted)] line-through"
                    : "border-[var(--app-primary)] bg-[var(--app-card)] text-[var(--app-text)]"
                }`}
              >
                {r}
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="mt-4">
        {!checked ? (
          <button type="button" className={primaryBtn} disabled={!allPlaced} onClick={check}>
            Шалгах
          </button>
        ) : (
          <button
            type="button"
            className={primaryBtn}
            onClick={() => onDone({ correct, total: item.pairs.length })}
          >
            Дараах · {correct} / {item.pairs.length}
          </button>
        )}
      </div>
    </>
  );
}

/* --------------------------- Бичиж хариулах --------------------------- */

function InputStep({
  item,
  record,
  onDone,
}: {
  item: InputItem;
  record: Recorder;
  onDone: (r: ItemResult) => void;
}) {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const ok = typedMatches(item, text);

  const check = () => {
    if (!text.trim() || checked) return;
    setChecked(true);
    record({
      itemId: item.id,
      type: "fill",
      isCorrect: ok,
      selected: text.trim(),
      correct: item.answers.join(" / "),
    });
  };

  return (
    <>
      <p className="whitespace-pre-line text-lg font-bold leading-7 text-[var(--app-text)]">
        {item.prompt}
      </p>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") check();
        }}
        readOnly={checked}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Хариултаа энд бич"
        className={`mt-3 min-h-[48px] w-full rounded-xl border px-4 text-base ${
          checked
            ? ok
              ? "border-emerald-400 bg-emerald-100 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-800"
            : "border-[var(--app-border)] bg-[var(--app-card)] text-[var(--app-text)]"
        }`}
      />
      {checked && !ok ? (
        <p className="mt-2 text-sm font-bold text-emerald-800">Зөв хариулт: {item.answers[0]}</p>
      ) : null}
      <div className="mt-4">
        {!checked ? (
          <button type="button" className={primaryBtn} disabled={!text.trim()} onClick={check}>
            Шалгах
          </button>
        ) : (
          <button
            type="button"
            className={primaryBtn}
            onClick={() => onDone({ correct: ok ? 1 : 0, total: 1 })}
          >
            Дараах
          </button>
        )}
      </div>
    </>
  );
}

/* ------------------------------ Үндсэн ------------------------------ */

export function SetPlayer({
  setId,
  preview,
  fixture,
}: {
  setId: string;
  preview: boolean;
  /** Туршилтад: өгөгдлийн сангүйгээр бэлэн багцаар ажиллуулна (дүн бүртгэхгүй). */
  fixture?: TeacherSet;
}) {
  const [set, setSet] = useState<TeacherSet | null>(fixture ?? null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "signin">(
    fixture ? "ready" : "loading"
  );
  const [userId, setUserId] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [results, setResults] = useState<ItemResult[]>([]);
  const [saved, setSaved] = useState<"idle" | "saving" | "done" | "skip">("idle");
  const savedRef = useRef(false);

  useEffect(() => {
    if (fixture) return;
    let alive = true;
    void (async () => {
      const { data: auth } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
      if (!alive) return;
      if (!auth.user) {
        setState("signin");
        return;
      }
      setUserId(auth.user.id);
      const res = await getSet(setId);
      if (!alive) return;
      if (!res.data || res.data.items.length === 0) setState("missing");
      else {
        setSet(res.data);
        setState("ready");
      }
    })();
    return () => {
      alive = false;
    };
  }, [setId, fixture]);

  // Багш өөрийн дасгалыг туршихад болон «урьдчилан үзэх»-д оноо, алдаа бүртгэхгүй.
  const dryRun =
    preview ||
    Boolean(fixture) ||
    (set !== null && userId !== null && set.teacherUserId === userId);
  const lessonId = setLessonId(setId);

  const record: Recorder = (input) => {
    if (dryRun) return;
    recordQuestionAttempt({
      lessonId,
      stage: input.type === "order" ? "order" : "quiz",
      questionId: attemptQuestionId(input.itemId, input.sub),
      questionType: input.type,
      isCorrect: input.isCorrect,
      selectedAnswer: input.selected,
      correctAnswer: input.correct,
    });
  };

  const items: SetItem[] = set?.items ?? [];
  const done = state === "ready" && step >= items.length;
  const totalPoints = setPoints(items);
  const earned = results.reduce((n, r) => n + r.correct, 0);
  const percent = totalPoints > 0 ? Math.round((earned / totalPoints) * 100) : 0;

  // Дуусмагц: энэ багцыг заасан, хийгээгүй даалгавруудыг «дууссан» болгоно.
  useEffect(() => {
    if (!done || savedRef.current) return;
    savedRef.current = true;
    if (dryRun || !userId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- дууссаны дараах нэг удаагийн төлөв
      setSaved("skip");
      return;
    }
    setSaved("saving");
    void (async () => {
      try {
        const { getStudentAssignments, upsertAssignmentResult } = await import(
          "@/lib/supabase/classrooms"
        );
        const { data } = await getStudentAssignments();
        const mine = (data ?? []).filter((a) => a.lessonId === lessonId);
        for (const a of mine) {
          await upsertAssignmentResult({
            assignmentId: a.id,
            studentUserId: userId,
            status: "completed",
            quizScore: earned,
            quizTotal: totalPoints,
            quizPercentage: percent,
            metadata: { kind: "teacher_set", setId },
          });
        }
      } catch {
        /* дүн хадгалагдаагүй ч сурагчид үр дүн нь харагдана */
      }
      setSaved("done");
    })();
  }, [done, dryRun, userId, lessonId, earned, totalPoints, percent, setId]);

  const next = (r: ItemResult) => {
    setResults((prev) => [...prev, r]);
    setStep((n) => n + 1);
  };

  const item = items[step];
  const seed = `${setId}:${userId ?? ""}`;

  return (
    <MobileAppShell activeTab="home" mainClassName={SHELL_MAIN_NARROW}>
      <MobilePageHeader
        title={set?.title ?? "Багшийн дасгал"}
        subtitle={set?.note ?? (dryRun && set ? "Урьдчилан үзэж байна — дүн бүртгэгдэхгүй" : undefined)}
      />

      {state === "loading" ? (
        <MobileCard>
          <p className="text-sm text-[var(--app-muted)]">Ачаалж байна…</p>
        </MobileCard>
      ) : state === "signin" ? (
        <MobileCard>
          <p className="text-sm text-[var(--app-text)]">Дасгалаа хийхийн тулд эхлээд нэвтэрнэ үү.</p>
          <Link href={`/login?next=/sets/${setId}`} className="app-btn-primary mt-3 block text-center">
            Нэвтрэх
          </Link>
        </MobileCard>
      ) : state === "missing" ? (
        <MobileCard>
          <p className="text-sm text-[var(--app-text)]">
            Энэ дасгал олдсонгүй. Багш тань устгасан эсвэл таны ангид өгөөгүй байж магадгүй.
          </p>
          <Link href="/home" className="app-btn-primary mt-3 block text-center">
            Нүүр рүү
          </Link>
        </MobileCard>
      ) : done ? (
        <MobileCard>
          <div className="text-center">
            <p className="text-5xl" aria-hidden>
              {percent >= 80 ? "🎉" : percent >= 50 ? "👍" : "💪"}
            </p>
            <h2 className="mt-2 text-xl font-black text-[var(--app-text)]">
              {earned} / {totalPoints} зөв · {percent}%
            </h2>
            <p className="mt-1 text-sm text-[var(--app-muted)]">
              {saved === "saving"
                ? "Дүнг багшид илгээж байна…"
                : saved === "done"
                  ? "Дүн тань багшид очлоо."
                  : "Урьдчилан үзсэн тул дүн бүртгэгдээгүй."}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                className="min-h-[44px] rounded-full border border-[var(--app-border)] bg-[var(--app-card)] px-4 text-sm font-semibold text-[var(--app-text)]"
                onClick={() => {
                  setResults([]);
                  setStep(0);
                  savedRef.current = false;
                  setSaved("idle");
                }}
              >
                Дахин хийх
              </button>
              <Link href="/home" className="app-btn-primary block text-center">
                Нүүр рүү
              </Link>
            </div>
          </div>
        </MobileCard>
      ) : item ? (
        <>
          <div className="mb-3 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--app-border)]">
              <div
                className="h-full rounded-full bg-[var(--app-primary)] transition-all"
                style={{ width: `${Math.round((step / items.length) * 100)}%` }}
              />
            </div>
            <span className="text-xs font-bold tabular-nums text-[var(--app-muted)]">
              {step + 1} / {items.length}
            </span>
          </div>
          <MobileCard>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-[var(--app-primary)]">
              {KIND_META[item.kind].label}
            </p>
            {item.kind === "choice" ? (
              <ChoiceStep key={item.id + step} item={item} seed={seed} record={record} onDone={next} />
            ) : item.kind === "tf" ? (
              <TfStep key={item.id + step} item={item} record={record} onDone={next} />
            ) : item.kind === "fill" ? (
              <FillStep key={item.id + step} item={item} seed={seed} record={record} onDone={next} />
            ) : item.kind === "order" ? (
              <OrderStep key={item.id + step} item={item} seed={seed} record={record} onDone={next} />
            ) : item.kind === "write" ? (
              <WriteStep
                key={item.id + step}
                item={item}
                preview={dryRun}
                record={record}
                onDone={next}
              />
            ) : item.kind === "match" ? (
              <MatchStep key={item.id + step} item={item} seed={seed} record={record} onDone={next} />
            ) : (
              <InputStep key={item.id + step} item={item} record={record} onDone={next} />
            )}
          </MobileCard>
        </>
      ) : null}
    </MobileAppShell>
  );
}
