"use client";
// components/mock-test/temee-test-guide.tsx
// «Тэмээ багшийн шалгалтын заавар»: HSK 3.0 юу өөрчлөгдсөн (intro карт), төрөл бүрийн заавар
// (жишээ → алхам, урхи → дасгал). Шалгалтын нүүр ба сурах горимын хэсэг бүрийн өмнө гарна.

import { useCallback, useEffect, useMemo, useState } from "react";
import { temeePoseSrc } from "@/lib/temee/poses";
import { speakText, stopSpeaking } from "@/lib/tts/speech";
import {
  guidePartSeenKey,
  type TestGuide,
  type TestGuidePart,
  type TestGuideQuestion,
} from "@/lib/mock-test/temee-test-guide";
import { SKILL_LABELS_MN } from "@/lib/mock-test/types";
import "@/components/lesson/temee/temee.css";
import "./temee-test-guide.css";

/** Транскриптийг «男：…» шошгогүйгээр мөр мөрөөр уншина (хөтчийн дуу). */
async function speakTranscript(transcript: string) {
  stopSpeaking();
  const lines = transcript
    .split(/\n+/)
    .map((l) => l.replace(/^(男|女|问|男的|女的|问题)\s*[:：]\s*/, "").trim())
    .filter(Boolean);
  for (const line of lines) {
    const r = await speakText(line, { lang: "zh-CN", rate: 0.85 });
    if (!r.ok) break;
    await new Promise((res) => setTimeout(res, 350));
  }
}

function TemeeSay({ lines, pose = "teach" }: { lines: string[]; pose?: "teach" | "thumbsup" | "think" | "point" }) {
  return (
    <div className="tm-say">
      {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
      <img src={temeePoseSrc(pose, "sm")} alt="" className="tm-say-img" />
      <div className="tm-say-bubble">
        {lines.map((l, i) => (
          <p key={i}>{l}</p>
        ))}
      </div>
    </div>
  );
}

export function GuideQuestion({
  q,
  skill,
  picked,
  reveal,
  onPick,
}: {
  q: TestGuideQuestion;
  skill: string;
  picked: string | null;
  reveal: boolean;
  onPick?: (key: string) => void;
}) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => stopSpeaking(), []);
  const listen = async () => {
    if (!q.transcript || speaking) return;
    setSpeaking(true);
    try {
      await speakTranscript(q.transcript);
    } finally {
      setSpeaking(false);
    }
  };
  const isWriting = skill === "writing" || q.options.length === 0;
  return (
    <div className="ttg-q">
      {q.transcript ? (
        <button type="button" className={`ttg-listen${speaking ? " is-on" : ""}`} onClick={() => void listen()}>
          <span aria-hidden>🔊</span> {speaking ? "Уншиж байна" : "Сонсох (хөтчийн дуу)"}
        </button>
      ) : null}
      {q.stem ? (
        <p className="ttg-stem" translate="no">
          {q.stem}
        </p>
      ) : null}
      {!isWriting ? (
        <div className="tm-opts ttg-opts">
          {q.options.map((o) => {
            let cls = "tm-opt ttg-opt";
            if (reveal) {
              if (o.key === q.answer) cls += " is-right";
              else if (o.key === picked) cls += " is-wrong";
              else cls += " is-dim";
            } else if (o.key === picked) cls += " is-picked";
            return (
              <button
                key={o.key}
                type="button"
                className={cls}
                disabled={reveal || !onPick}
                onClick={() => onPick?.(o.key)}
                translate="no"
              >
                <span className="ttg-opt-key">{o.key}</span>
                <span>{o.text}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      {reveal ? (
        <div className="ttg-answer">
          <p className="ttg-answer-label">{isWriting ? "Жишиг хариу" : "Зөв хариулт"}</p>
          <p className="ttg-answer-text" translate="no">
            {isWriting ? q.answer : `${q.answer}${q.options.find((o) => o.key === q.answer)?.text ? " · " + q.options.find((o) => o.key === q.answer)!.text : ""}`}
          </p>
          {q.transcript ? (
            <details className="ttg-transcript">
              <summary>Сонссон бичвэр</summary>
              <pre translate="no">{q.transcript}</pre>
            </details>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Нэг төрлийн заавар: 1 жишээ → 2 алхам, урхи → 3 дасгал → дуусах. */
export function TemeePartGuide({
  guide,
  part,
  onDone,
  onSkip,
  doneLabel = "Жинхэнэ асуултууд руу →",
}: {
  guide: TestGuide;
  part: TestGuidePart;
  onDone: () => void;
  onSkip?: () => void;
  doneLabel?: string;
}) {
  const [screen, setScreen] = useState<0 | 1 | 2>(0);
  const [exampleReveal, setExampleReveal] = useState(false);
  const [examplePicked, setExamplePicked] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const isWriting = part.skill === "writing" || part.practice.options.length === 0;

  const markSeen = useCallback(() => {
    try {
      window.localStorage.setItem(guidePartSeenKey(guide, part.skill, part.part), "1");
    } catch {
      /* ignore */
    }
  }, [guide.level, part.skill, part.part]);

  const finish = () => {
    markSeen();
    onDone();
  };

  const skillLabel = SKILL_LABELS_MN[part.skill] ?? part.skill;
  const correct = picked != null && picked === part.practice.answer;

  return (
    <div className="tm-root ttg">
      <p className="tm-kicker">
        {skillLabel} · {part.part}-р хэсэг
        <span>{screen + 1}/3</span>
      </p>
      <h2 className="tm-title">{part.title}</h2>

      {screen === 0 ? (
        <>
          <TemeeSay lines={part.say} />
          <p className="ttg-sec">Жишээ</p>
          <GuideQuestion
            q={part.example}
            skill={part.skill}
            picked={examplePicked}
            reveal={exampleReveal}
            onPick={(key) => {
              setExamplePicked(key);
              setExampleReveal(true);
            }}
          />
          {!exampleReveal ? (
            <button type="button" className="ttg-reveal" onClick={() => setExampleReveal(true)}>
              Хариултыг харах
            </button>
          ) : part.example.note ? (
            <TemeeSay lines={[part.example.note]} pose="point" />
          ) : null}
          <div className="tm-nav">
            {onSkip ? (
              <button type="button" className="tm-nav-back" onClick={onSkip}>
                Алгасах
              </button>
            ) : null}
            <button type="button" className="tm-nav-next" onClick={() => setScreen(1)}>
              Яаж хийх вэ →
            </button>
          </div>
        </>
      ) : null}

      {screen === 1 ? (
        <>
          <p className="ttg-sec">Ингэж хийнэ</p>
          <ol className="ttg-steps">
            {part.steps.map((s, i) => (
              <li key={i}>
                <span className="ttg-step-n">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <div className="ttg-trap">
            <span className="ttg-trap-label">Урхи</span>
            <span>{part.trap}</span>
          </div>
          <div className="tm-nav">
            <button type="button" className="tm-nav-back" onClick={() => setScreen(0)}>
              ←
            </button>
            <button type="button" className="tm-nav-next" onClick={() => setScreen(2)}>
              Өөрөө нэг үз →
            </button>
          </div>
        </>
      ) : null}

      {screen === 2 ? (
        <>
          <p className="ttg-sec">Дасгал · оноонд орохгүй</p>
          <GuideQuestion
            q={part.practice}
            skill={part.skill}
            picked={picked}
            reveal={reveal}
            onPick={(k) => {
              setPicked(k);
              setReveal(true);
            }}
          />
          {isWriting && !reveal ? (
            <button type="button" className="ttg-reveal" onClick={() => setReveal(true)}>
              Бичсэн бол жишиг хариуг харах
            </button>
          ) : null}
          {reveal ? (
            <TemeeSay
              pose={isWriting ? "teach" : correct ? "thumbsup" : "teach"}
              lines={[
                isWriting ? "Жишигтэй харьцуул. Утга, бүтэц, ханз гурав." : correct ? "Болж байна." : "Зүгээр. Энийг олон хүн андуурдаг.",
                ...(part.practice.explain ? [part.practice.explain] : []),
              ]}
            />
          ) : null}
          <div className="tm-nav">
            <button type="button" className="tm-nav-back" onClick={() => setScreen(1)}>
              ←
            </button>
            <button type="button" className="tm-nav-next" onClick={finish} disabled={!reveal}>
              {doneLabel}
            </button>
          </div>
          {!reveal ? <p className="tm-nav-hint">Эхлээд хариулаад үз.</p> : null}
        </>
      ) : null}
    </div>
  );
}

/** Шалгалтын нүүрэнд: HSK 3.0 юу өөрчлөгдсөн + төрөл бүрийн заавар руу орох жагсаалт. */
export function TemeeTestGuideCard({ guide }: { guide: TestGuide }) {
  const [open, setOpen] = useState(false);
  const [activePart, setActivePart] = useState<TestGuidePart | null>(null);
  const [seen, setSeen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const next: Record<string, boolean> = {};
    try {
      for (const p of guide.parts) {
        next[`${p.skill}:${p.part}`] = window.localStorage.getItem(guidePartSeenKey(guide, p.skill, p.part)) === "1";
      }
    } catch {
      /* ignore */
    }
    setSeen(next);
  }, [guide]);

  const seenCount = useMemo(() => Object.values(seen).filter(Boolean).length, [seen]);

  if (activePart) {
    const idx = guide.parts.indexOf(activePart);
    const nextPart = guide.parts[idx + 1] ?? null;
    return (
      <div className="ttg-card ttg-card--open">
        <TemeePartGuide
          key={`${activePart.skill}-${activePart.part}`}
          guide={guide}
          part={activePart}
          onSkip={() => setActivePart(null)}
          doneLabel={nextPart ? "Дараагийн төрөл →" : "Болсон, шалгалт руу →"}
          onDone={() => {
            setSeen((s) => ({ ...s, [`${activePart.skill}:${activePart.part}`]: true }));
            setActivePart(nextPart);
          }}
        />
      </div>
    );
  }

  return (
    <div className="ttg-card">
      <button type="button" className="ttg-card-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
        <img src={temeePoseSrc("teach", "sm")} alt="" className="ttg-card-img" />
        <span className="ttg-card-title">
          <b>Тэмээ багш: энэ шалгалт яаж өгөх вэ</b>
          <span>
            {guide.old ? "Хуучин бүтэц шинээс юугаараа өөр" : "HSK 3.0 юу өөрчлөгдсөн"} · {guide.parts.length} төрлийн заавар
            {seenCount ? ` · ${seenCount}/${guide.parts.length} үзсэн` : ""}
          </span>
        </span>
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {open ? (
        <div className="ttg-card-body">
          <TemeeSay lines={guide.intro.say} />
          <p className="ttg-sec">{guide.old ? "Энэ бүтэц шинэ HSK 3.0-оос юугаараа өөр" : "HSK 3.0 — өмнөхөөс юу өөрчлөгдсөн"}</p>
          <ul className="ttg-changes">
            {guide.intro.changes.map((c) => (
              <li key={c.title}>
                <span aria-hidden>{c.icon}</span>
                <span>
                  <b>{c.title}</b> — {c.text}
                </span>
              </li>
            ))}
          </ul>
          <p className="ttg-sec">Төрөл бүрийг нь үзэх</p>
          <div className="ttg-parts">
            {guide.parts.map((p) => {
              const done = seen[`${p.skill}:${p.part}`];
              return (
                <button
                  key={`${p.skill}-${p.part}`}
                  type="button"
                  className={`ttg-part${done ? " is-done" : ""}`}
                  onClick={() => setActivePart(p)}
                >
                  <span className="ttg-part-badge">{done ? "✓" : p.part}</span>
                  <span className="ttg-part-body">
                    <span className="ttg-part-title">{p.title}</span>
                    <span className="ttg-part-meta">
                      {SKILL_LABELS_MN[p.skill] ?? p.skill} · {p.part}-р хэсэг
                    </span>
                  </span>
                  <span aria-hidden>›</span>
                </button>
              );
            })}
          </div>
          <p className="ttg-sec">Зөвлөгөө</p>
          <ul className="ttg-tips">
            {guide.intro.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
