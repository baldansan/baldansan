"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { TemeeVisualView } from "@/components/lesson/temee/temee-visual";
import { temeePoseSrc } from "@/lib/temee/poses";
import type { CscaConcept, CscaConceptSummary, CscaTerm } from "@/types/csca";
import { CscaInteractive } from "./csca-interactive";
import { shuffleCscaItem } from "./shuffle-item";
import { useConceptProgress } from "./concept-progress";
import { QuestionText } from "./csca-reader-player";
import "@/components/lesson/temee/temee.css";
import "./csca.css";

type Stage = "why" | "idea" | "example" | "drills" | "done";

function Opts({
  options,
  answer,
  picked,
  onPick,
}: {
  options: string[];
  answer: number;
  picked: number | null;
  onPick: (i: number) => void;
}) {
  const answered = picked != null;
  return (
    <div className="tm-opts">
      {options.map((opt, i) => {
        const state = !answered ? "" : i === answer ? " is-right" : picked === i ? " is-wrong" : " is-dim";
        return (
          <button key={opt} type="button" className={`tm-opt csca-opt${state}`} disabled={answered} onClick={() => onPick(i)}>
            <span className="csca-opt-letter">{"ABCD"[i]}</span>
            <span translate="no">{opt}</span>
          </button>
        );
      })}
    </div>
  );
}

function Say({ pose, lines }: { pose: "teach" | "think" | "point" | "celebrate" | "encourage"; lines: string[] }) {
  return (
    <div className="tm-say">
      {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
      <img src={temeePoseSrc(pose, "sm")} alt="" className="tm-say-img" />
      <div className="tm-say-bubble">
        {lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </div>
    </div>
  );
}

/**
 * Хятад асуулт: үг дээр дарвал утга гарна; монгол орчуулга нь товчны ард нуугдана
 * (шалгалт дээр орчуулга байхгүй тул эхлээд хятадаар нь уншуулна). Хариулсны дараа орчуулга өөрөө гарна.
 */
function ZhQuestion({
  zh,
  mn,
  terms,
  reveal,
}: {
  zh: string;
  mn: string;
  terms: CscaTerm[];
  reveal: boolean;
}) {
  const [term, setTerm] = useState<CscaTerm | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <QuestionText text={zh} terms={terms} onTerm={(t) => setTerm(term?.zh === t.zh ? null : t)} active={term} />
      {term ? (
        <div className="csca-term-pop" translate="no">
          <p className="csca-term-pop-zh">
            {term.zh} <span>{term.py}</span>
          </p>
          <p className="csca-term-pop-mn">{term.mn}</p>
        </div>
      ) : null}
      {open || reveal ? (
        <p className="csca-q-en">{mn}</p>
      ) : (
        <p className="csca-mn-row">
          <button type="button" className="csca-mn-btn" onClick={() => setOpen(true)}>
            Орчуулга харах
          </button>
          {terms.length > 0 ? <span>Эхлээд хятадаар нь унш · доогуур зураастай үг дээр дарвал утга нь гарна</span> : <span>Эхлээд хятадаар нь уншаад үз</span>}
        </p>
      )}
    </>
  );
}

export function CscaConceptPlayer({
  concept,
  terms,
  prereqs,
  nextHref,
  mapHref,
}: {
  concept: CscaConcept;
  terms: CscaTerm[];
  prereqs: CscaConceptSummary[];
  nextHref: string | null;
  mapHref: string;
}) {
  const [stage, setStage] = useState<Stage>("why");
  const [step, setStep] = useState(0);
  const [stepPick, setStepPick] = useState<number | null>(null);
  const [drill, setDrill] = useState(0);
  const [drillPick, setDrillPick] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const { progress, update } = useConceptProgress(concept.subject);

  // Дасгалын сонголтыг холино (зөв хариу үргэлж A байхгүй).
  const drills = useMemo(
    () =>
      concept.drills.map((d, i) => {
        const sh = shuffleCscaItem(
          { id: `${concept.id}-d${i}`, q_zh: d.q_zh, ask: { options: [], answer: 0, mn: "" }, options: d.options, answer: d.answer, explain: [], taught: [] },
          concept.id
        );
        return { ...d, options: sh.options, answer: sh.answer };
      }),
    [concept]
  );

  const total = 4;
  const stageIndex = { why: 0, idea: 1, example: 2, drills: 3, done: 4 }[stage];
  const pct = Math.round((stageIndex / total) * 100);

  const header = (
    <>
      <Link href={mapHref} className="csca-back">
        ← Ойлголтын газрын зураг
      </Link>
      <div className="csca-progress" aria-hidden>
        <i style={{ width: `${pct}%` }} />
      </div>
      <p className="csca-eyebrow" translate="no">
        {concept.chapter_mn} · {concept.title_zh}
      </p>
      <h1 className="csca-h1">{concept.title_mn}</h1>
    </>
  );

  if (stage === "why") {
    return (
      <div className="csca-wrap">
        {header}
        {prereqs.length ? (
          <p className="csca-note" style={{ margin: "0 2px 10px" }}>
            Өмнө нь:{" "}
            {prereqs.map((p) => {
              const st = progress[p.id]?.status;
              return (
                <Link key={p.id} href={`/csca/${p.subject}/c/${p.id}`} className={`csca-chip csca-chip--mini${st === "learned" ? " is-on" : ""}`}>
                  {st === "learned" ? "✓ " : ""}
                  {p.title_mn}
                </Link>
              );
            })}
          </p>
        ) : null}
        <p className="csca-stage-t">1 · Яагаад сурдаг вэ</p>
        <Say pose="think" lines={concept.why} />
        {concept.story ? (
          <div className="csca-story">
            <p className="csca-story-k">Түүх</p>
            <p className="csca-story-t">{concept.story.title}</p>
            {concept.story.lines.map((l) => (
              <p key={l} className="csca-story-l">
                {l}
              </p>
            ))}
          </div>
        ) : null}
        <button type="button" className="csca-cta" onClick={() => setStage("idea")}>
          Санаа нь →
        </button>
      </div>
    );
  }

  if (stage === "idea") {
    return (
      <div className="csca-wrap">
        {header}
        <p className="csca-stage-t">2 · Санаа</p>
        {concept.picture ? (
          <figure className="csca-pic">
            <div dangerouslySetInnerHTML={{ __html: concept.picture.svg }} />
            <figcaption>{concept.picture.caption}</figcaption>
          </figure>
        ) : null}
        {concept.idea.visual ? (
          concept.idea.visual.kind === "interactive" ? (
            <CscaInteractive name={concept.idea.visual.name} />
          ) : (
            <TemeeVisualView visual={concept.idea.visual} onPlay={() => {}} />
          )
        ) : null}
        <Say pose="teach" lines={concept.idea.say} />
        {concept.terms.length ? (
          <div className="csca-terms" translate="no">
            {concept.terms.map((t) => (
              <span key={t.zh}>
                {t.zh}
                <small>
                  {t.py} · {t.mn}
                </small>
              </span>
            ))}
          </div>
        ) : null}
<button type="button" className="csca-cta" onClick={() => setStage("example")}>
          Нэг жишээг хамт бодъё →
        </button>
      </div>
    );
  }

  if (stage === "example") {
    const s = concept.example.steps[step];
    const last = step === concept.example.steps.length - 1;
    return (
      <div className="csca-wrap">
        {header}
        <p className="csca-stage-t">
          3 · Жишээ · алхам {step + 1}/{concept.example.steps.length}
        </p>
        <ZhQuestion key="ex" zh={concept.example.q_zh} mn={concept.example.q_mn} terms={terms} reveal={false} />
        {concept.example.steps.slice(0, step).map((d, i) => (
          <p key={i} className="csca-step-done">
            ✓ {d.show_mn}
          </p>
        ))}
        <h2 className="csca-step">{s.ask_mn}</h2>
        <Opts options={s.options} answer={s.answer} picked={stepPick} onPick={(i) => setStepPick(i)} />
        {stepPick != null ? (
          <>
            <Say pose={stepPick === s.answer ? "teach" : "encourage"} lines={[stepPick === s.answer ? "Тийм." : "Зүгээр. Ингэж бодно:", s.show_mn]} />
            <button
              type="button"
              className="csca-cta"
              onClick={() => {
                setStepPick(null);
                if (last) {
                  // Санаа, жишээг үзээд дасгалд хүрсэн = «үзсэн» (дасгалын дүн байвал дарахгүй).
                  if (!progress[concept.id]) update(concept.id, { status: "seen", score: 0, total: 0, at: Date.now() });
                  setStage("drills");
                } else {
                  setStep(step + 1);
                }
                window.scrollTo({ top: 0 });
              }}
            >
              {last ? "Одоо өөрөө: 3 дасгал →" : "Дараагийн алхам →"}
            </button>
          </>
        ) : null}
      </div>
    );
  }

  if (stage === "drills") {
    const d = drills[drill];
    const last = drill === drills.length - 1;
    return (
      <div className="csca-wrap">
        {header}
        <p className="csca-stage-t">
          4 · Дасгал {drill + 1}/{drills.length} · {["амархан", "дунд", "шалгалтын түвшин"][d.level - 1]}
        </p>
        <ZhQuestion key={`d${drill}`} zh={d.q_zh} mn={d.q_mn} terms={terms} reveal={drillPick != null} />
        <Opts
          options={d.options}
          answer={d.answer}
          picked={drillPick}
          onPick={(i) => {
            setDrillPick(i);
            if (i === d.answer) setScore((n) => n + 1);
          }}
        />
        {drillPick != null ? (
          <>
            <Say pose={drillPick === d.answer ? "teach" : "encourage"} lines={[drillPick === d.answer ? "Болж байна." : "Энийг олон хүн андуурдаг.", d.explain]} />
            <button
              type="button"
              className="csca-cta"
              onClick={() => {
                const finalScore = score;
                setDrillPick(null);
                if (last) {
                  const status = finalScore >= 2 ? "learned" : "shaky";
                  update(concept.id, { status, score: finalScore, total: drills.length, at: Date.now() });
                  setStage("done");
                } else {
                  setDrill(drill + 1);
                }
                window.scrollTo({ top: 0 });
              }}
            >
              {last ? "Дүн →" : "Дараагийн дасгал →"}
            </button>
          </>
        ) : null}
      </div>
    );
  }

  const learned = score >= 2;
  return (
    <div className="csca-wrap">
      {header}
      <Say
        pose={learned ? "celebrate" : "encourage"}
        lines={[
          `${score} / ${drills.length} зөв.`,
          learned ? "Энэ ойлголт сурагдлаа. Газрын зураг дээр ✓ болно." : "Эргэлзээтэй хэвээр. Санаа хэсгээ дахин үзээд дасгалаа давт — 3 хоногийн дараа дахин асууна.",
        ]}
      />
      {!learned ? (
        <button
          type="button"
          className="csca-cta is-ghost"
          onClick={() => {
            setScore(0);
            setDrill(0);
            setStage("idea");
            window.scrollTo({ top: 0 });
          }}
        >
          Санаагаа дахин үзэх
        </button>
      ) : null}
      {nextHref ? (
        <Link href={nextHref} className="csca-cta">
          Дараагийн ойлголт →
        </Link>
      ) : null}
      <Link href={mapHref} className="csca-cta is-ghost">
        Газрын зураг
      </Link>
    </div>
  );
}
