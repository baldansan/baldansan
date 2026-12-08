"use client";

import { useMemo, useState } from "react";
import { temeePoseSrc } from "@/lib/temee/poses";
import { ConceptChips, type ConceptIndex } from "./concept-chips";
import type { CscaReaderItem, CscaTerm } from "@/types/csca";
import { shuffleCscaItem } from "./shuffle-item";
import "@/components/lesson/temee/temee.css";
import "./csca.css";

const RIGHT_LINES = ["Зөв.", "Тийм.", "Болж байна.", "Мэдээж."];

/** Асуултын хятад бичвэр дотроос нэр томьёог олж дарагддаг болгоно (урт үгийг эхэлж таарна). */
function splitByTerms(text: string, terms: CscaTerm[]): { t: string; term?: CscaTerm }[] {
  const sorted = [...terms].sort((a, b) => b.zh.length - a.zh.length);
  const out: { t: string; term?: CscaTerm }[] = [];
  let i = 0;
  let plain = "";
  while (i < text.length) {
    const hit = sorted.find((term) => text.startsWith(term.zh, i));
    if (hit) {
      if (plain) {
        out.push({ t: plain });
        plain = "";
      }
      out.push({ t: hit.zh, term: hit });
      i += hit.zh.length;
    } else {
      plain += text[i];
      i += 1;
    }
  }
  if (plain) out.push({ t: plain });
  return out;
}

export function QuestionText({
  text,
  terms,
  onTerm,
  active,
}: {
  text: string;
  terms: CscaTerm[];
  onTerm: (term: CscaTerm) => void;
  active: CscaTerm | null;
}) {
  const parts = useMemo(() => splitByTerms(text, terms), [text, terms]);
  return (
    <p className="csca-q" translate="no">
      {parts.map((p, i) =>
        p.term ? (
          <button
            key={i}
            type="button"
            className={`csca-term${active?.zh === p.term.zh ? " is-on" : ""}`}
            onClick={() => onTerm(p.term!)}
          >
            {p.t}
          </button>
        ) : (
          <span key={i}>{p.t}</span>
        )
      )}
    </p>
  );
}

/**
 * «Асуулт уншигч»: 1) асуулт юу хүсэж байгааг тайлна, 2) бодно.
 * Хятад асуултын нэр томьёонд дарвал утга гарна.
 */
export function CscaReaderPlayer({
  lessonId,
  items,
  terms,
  labels,
  save,
  onDone,
  conceptIndex,
}: {
  lessonId: string;
  conceptIndex?: ConceptIndex;
  items: CscaReaderItem[];
  terms: CscaTerm[];
  labels?: { step1: string; step2: string; kicker?: string };
  save?: {
    loggedIn: boolean | null;
    saved: Set<string>;
    busy: string | null;
    toast: string | null;
    toggle: (t: CscaTerm) => Promise<void>;
  };
  onDone: (correct: number) => void;
}) {
  const step1 = labels?.step1 ?? "Энэ асуулт юу хүсэж байна вэ?";
  const step2 = labels?.step2 ?? "Одоо бод.";
  const kicker = labels?.kicker ?? "Асуулт уншигч";
  const [index, setIndex] = useState(0);
  const [askPicked, setAskPicked] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [showEn, setShowEn] = useState(false);
  const [term, setTerm] = useState<CscaTerm | null>(null);
  const [correct, setCorrect] = useState(0);
  const raw = items[index];
  const item = useMemo(() => (raw ? shuffleCscaItem(raw, lessonId) : raw), [raw, lessonId]);
  if (!item) return null;

  const askDone = askPicked != null;
  const askRight = askPicked === item.ask.answer;
  const answered = picked != null;
  const isRight = picked === item.answer;
  const isLast = index === items.length - 1;

  return (
    <div className="tm-root" data-lesson={lessonId}>
      <div className="tm-progress" aria-hidden>
        <span style={{ width: `${((index + (answered ? 1 : 0)) / items.length) * 100}%` }} />
      </div>
      <p className="tm-kicker">
        {kicker}
        <span>
          {index + 1} / {items.length} · ✓ {correct}
        </span>
      </p>

      {item.figure ? <div className="csca-figure" dangerouslySetInnerHTML={{ __html: item.figure }} /> : null}
      <QuestionText text={item.q_zh} terms={terms} onTerm={(t) => setTerm(term?.zh === t.zh ? null : t)} active={term} />
      {term ? (
        <div className="csca-term-pop" translate="no">
          <p className="csca-term-pop-zh">
            {term.zh} <span>{term.py}</span>
          </p>
          <p className="csca-term-pop-mn">{term.mn}</p>
          {term.en ? <p className="csca-term-pop-en">{term.en}</p> : null}
          {save?.loggedIn === true ? (
            <button
              type="button"
              className={`csca-term-pop-save${save.saved.has(term.zh) ? " is-on" : ""}`}
              disabled={save.busy === term.zh}
              onClick={() => void save.toggle(term)}
            >
              {save.saved.has(term.zh) ? "✓ Цээжлэх үгсэд байна" : "＋ Цээжлэх үгсэд"}
            </button>
          ) : null}
          {save?.toast ? <p className="csca-toast">{save.toast}</p> : null}
        </div>
      ) : (
        <p className="csca-hint">Үг дээр дарвал утга нь гарна.</p>
      )}
      {item.q_en ? (
        <button type="button" className="csca-en-toggle" onClick={() => setShowEn((v) => !v)}>
          {showEn ? "Англи хувилбарыг нуух" : "Англиар харах"}
        </button>
      ) : null}
      {showEn && item.q_en ? <p className="csca-q-en">{item.q_en}</p> : null}

      {/* 1-р алхам: асуулт юу хүсэж байна? */}
      <h2 className="csca-step">
        <span>1</span> {step1}
      </h2>
      <div className="tm-opts">
        {item.ask.options.map((opt, i) => {
          const state = !askDone
            ? ""
            : i === item.ask.answer
              ? " is-right"
              : askPicked === i
                ? " is-wrong"
                : " is-dim";
          return (
            <button
              key={opt}
              type="button"
              className={`tm-opt${state}`}
              disabled={askDone}
              onClick={() => setAskPicked(i)}
            >
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
      {askDone ? (
        <div className="tm-say tm-say--fb">
          {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
          <img src={temeePoseSrc(askRight ? "thumbsup" : "point", "sm")} alt="" className="tm-say-img" />
          <div className="tm-say-bubble">
            <p>{askRight ? "Асуултыг тайлсан." : "Асуултыг буруу уншсан. Энд л оноо алддаг."}</p>
            <p>{item.ask.mn}</p>
          </div>
        </div>
      ) : null}

      {/* 2-р алхам: бодох */}
      {askDone ? (
        <>
          <h2 className="csca-step">
            <span>2</span> {step2}
          </h2>
          <div className="tm-opts">
            {item.options.map((opt, i) => {
              const state = !answered
                ? ""
                : i === item.answer
                  ? " is-right"
                  : picked === i
                    ? " is-wrong"
                    : " is-dim";
              return (
                <button
                  key={opt}
                  type="button"
                  className={`tm-opt csca-opt${state}`}
                  disabled={answered}
                  onClick={() => {
                    setPicked(i);
                    if (i === item.answer) setCorrect((n) => n + 1);
                  }}
                >
                  <span className="csca-opt-letter">{"ABCD"[i]}</span>
                  <span translate="no">{opt}</span>
                </button>
              );
            })}
          </div>
          {answered ? (
            <div className="tm-say tm-say--fb">
              {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
              <img src={temeePoseSrc(isRight ? "celebrate" : "encourage", "sm")} alt="" className="tm-say-img" />
              <div className="tm-say-bubble">
                <p>{isRight ? RIGHT_LINES[index % RIGHT_LINES.length] : "Энийг олон хүн андуурдаг."}</p>
                {item.explain.map((line) => (
                  <p key={line}>{line}</p>
                ))}
                {item.trap && !isRight && picked === item.trap.option ? (
                  <p className="csca-trap">Занга: {item.trap.why}</p>
                ) : item.trap && isRight ? (
                  <p className="csca-trap">
                    Занга ({"ABCD"[item.trap.option]}): {item.trap.why}
                  </p>
                ) : null}
                {!isRight ? <ConceptChips ids={item.concepts} index={conceptIndex} /> : null}
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      <div className="tm-nav">
        <button
          type="button"
          className="tm-nav-next"
          disabled={!answered}
          onClick={() => {
            if (isLast) {
              onDone(correct);
            } else {
              setAskPicked(null);
              setPicked(null);
              setTerm(null);
              setShowEn(false);
              setIndex(index + 1);
              window.scrollTo({ top: 0 });
            }
          }}
        >
          {isLast ? "Дуусгах ✓" : "Дараагийн асуулт →"}
        </button>
      </div>
    </div>
  );
}
