"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { temeePoseSrc } from "@/lib/temee/poses";
import type { CscaDailyPick } from "@/lib/csca/load";
import type { CscaSubject } from "@/types/csca";
import "@/components/lesson/temee/temee.css";
import "./csca.css";
import { shuffleCscaItem } from "./shuffle-item";
import { ConceptChips, type ConceptIndex } from "./concept-chips";

type Item = CscaDailyPick["items"][number];
type Answer = { picked: number | null; sec: number };

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r < 10 ? "0" : ""}${r}`;
}

/** Цагтай шалгалт: CSCA-ийн хурдаар (75 с/асуулт), дуусахад хичээл бүрээр дүгнэлт. */
export function CscaExamClient({
  subject,
  subjectTitle,
  items,
  secPerQ,
  backHref,
  conceptIndex,
}: {
  subject: CscaSubject;
  subjectTitle: string;
  items: Item[];
  secPerQ: number;
  backHref: string;
  conceptIndex?: ConceptIndex;
}) {
  const examSize = Math.min(items.length, subject === "likezhongwen" || subject === "wenke" ? 80 : 48);
  const total = Math.round(examSize * secPerQ);
  const [stage, setStage] = useState<"hub" | "run" | "done">("hub");
  const [order, setOrder] = useState<Item[]>(items);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(total);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [best, setBest] = useState<number | null>(null);
  const qStart = useRef(0);
  const key = `bs:csca:exam:${subject}`;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) setBest(JSON.parse(raw).best ?? null);
    } catch {
      /* ignore */
    }
  }, [key]);

  // Холилт зөвхөн клиент дээр, эхлэхэд (hydration зөрөхгүй).
  function start() {
    const salt = String(Date.now());
    const arr = items.map((it) => ({ ...it, ...shuffleCscaItem(it, salt) }));
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    // Жинхэнэ шалгалтын хэмжээнээс (48 / 80) илүү бол санамсаргүй сугална.
    setOrder(arr.slice(0, examSize));
    setIndex(0);
    setPicked(null);
    setAnswers([]);
    setLeft(total);
    qStart.current = Date.now();
    setStage("run");
  }

  useEffect(() => {
    if (stage !== "run") return;
    const t = window.setInterval(() => setLeft((v) => v - 1), 1000);
    return () => window.clearInterval(t);
  }, [stage]);

  const finish = (final: Answer[]) => {
    const correct = final.filter((a, i) => a.picked === order[i].answer).length;
    try {
      const prevBest = best ?? -1;
      window.localStorage.setItem(key, JSON.stringify({ best: Math.max(prevBest, correct), at: Date.now() }));
      setBest(Math.max(prevBest, correct));
    } catch {
      /* ignore */
    }
    setAnswers(final);
    setStage("done");
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (stage === "run" && left <= 0) {
      const final = [...answers];
      while (final.length < order.length) final.push({ picked: null, sec: 0 });
      finish(final);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- зөвхөн цаг дуусахад
  }, [left, stage]);

  const next = () => {
    const sec = Math.round((Date.now() - qStart.current) / 1000);
    const final = [...answers, { picked, sec }];
    if (index + 1 >= order.length) {
      finish(final);
      return;
    }
    setAnswers(final);
    setPicked(null);
    setIndex(index + 1);
    qStart.current = Date.now();
    window.scrollTo({ top: 0 });
  };

  const summary = useMemo(() => {
    if (stage !== "done") return null;
    const byLesson = new Map<string, { title: string; n: number; ok: number; sec: number }>();
    let correct = 0;
    let traps = 0;
    const wrong: { item: Item; picked: number | null }[] = [];
    answers.forEach((a, i) => {
      const it = order[i];
      const ok = a.picked === it.answer;
      if (ok) correct++;
      else {
        wrong.push({ item: it, picked: a.picked });
        if (it.trap && a.picked === it.trap.option) traps++;
      }
      const row = byLesson.get(it.lessonId) ?? { title: it.lessonTitle, n: 0, ok: 0, sec: 0 };
      row.n++;
      row.ok += ok ? 1 : 0;
      row.sec += a.sec;
      byLesson.set(it.lessonId, row);
    });
    const weakMap = new Map<string, number>();
    for (const w of wrong) for (const c of w.item.concepts ?? []) weakMap.set(c, (weakMap.get(c) ?? 0) + 1);
    const weak = [...weakMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    return { correct, traps, wrong, byLesson: [...byLesson.entries()], weak };
  }, [stage, answers, order]);

  if (stage === "run") {
    const it = order[index];
    const low = left <= 60;
    return (
      <div className="tm-root">
        <div className="tm-progress" aria-hidden>
          <span style={{ width: `${(index / order.length) * 100}%` }} />
        </div>
        <p className="tm-kicker">
          <span className={low ? "csca-timer is-low" : "csca-timer"}>{fmt(Math.max(0, left))}</span>
          <span>
            {index + 1} / {order.length}
          </span>
        </p>
        {it.figure ? <div className="csca-figure" dangerouslySetInnerHTML={{ __html: it.figure }} /> : null}
        <p className="csca-q" translate="no">{it.q_zh}</p>
        <div className="tm-opts">
          {it.options.map((opt, i) => (
            <button
              key={opt}
              type="button"
              className={`tm-opt csca-opt${picked === i ? " is-picked" : ""}`}
              onClick={() => setPicked(i)}
            >
              <span className="csca-opt-letter">{"ABCD"[i]}</span>
              <span translate="no">{opt}</span>
            </button>
          ))}
        </div>
        <div className="tm-nav">
          <button type="button" className="tm-nav-next" onClick={next}>
            {index + 1 >= order.length ? "Дуусгах ✓" : picked == null ? "Алгасах →" : "Дараах →"}
          </button>
        </div>
      </div>
    );
  }

  if (stage === "done" && summary) {
    const pct = Math.round((summary.correct / order.length) * 100);
    return (
      <div className="csca-wrap">
        <p className="csca-eyebrow">Цагтай шалгалт · {subjectTitle}</p>
        <h1 className="csca-h1">
          {summary.correct} / {order.length}
          <small>{pct} оноо (100-ын систем) · үлдсэн цаг {fmt(Math.max(0, left))}</small>
        </h1>
        <div className="tm-say">
          {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
          <img src={temeePoseSrc(pct >= 75 ? "celebrate" : "encourage", "sm")} alt="" className="tm-say-img" />
          <div className="tm-say-bubble">
            <p>{summary.traps > 0 ? `${summary.traps} асуултад зангад орсон.` : "Нэг ч зангад ороогүй."}</p>
            <p>
              {pct >= 75
                ? "Жинхэнэ шалгалтын хурдаар явж чадаж байна."
                : "Доорх хичээлүүдээс аль нь удаан, аль нь буруу байгааг хар."}
            </p>
          </div>
        </div>

        {conceptIndex && summary.weak.length ? (
          <>
            <p className="csca-eyebrow">Сул ойлголт</p>
            <div className="csca-card is-static">
              <p className="csca-card-s">Буруу хариулсан асуултууд чинь эдгээр ойлголт дээр тулгуурладаг. Нэгийг нь нээгээд сур.</p>
              <div className="csca-row">
                {summary.weak.map(([id, n]) => (
                  <Link key={id} href={`/csca/${subject}/c/${id}`} className="csca-chip is-shaky">
                    {conceptIndex.titles[id]} · {n}
                  </Link>
                ))}
              </div>
            </div>
          </>
        ) : null}

        <p className="csca-eyebrow">Хичээл бүрээр</p>
        {summary.byLesson.map(([id, r]) => (
          <Link key={id} href={`/csca/${subject}/${id}`} className="csca-card">
            <p className="csca-card-t">
              {r.title}
              <span className="csca-badge">
                {r.ok}/{r.n}
              </span>
            </p>
            <p className="csca-card-s">
              дунджаар {Math.round(r.sec / r.n)} сек/асуулт{Math.round(r.sec / r.n) > secPerQ ? " · удаан" : ""}
            </p>
          </Link>
        ))}

        {summary.wrong.length ? <p className="csca-eyebrow">Буруу хариулсан</p> : null}
        {summary.wrong.map(({ item, picked: p }) => (
          <div key={item.id} className="csca-card">
            <p className="csca-q" style={{ fontSize: 17 }} translate="no">{item.q_zh}</p>
            <p className="csca-card-s">
              Зөв: {"ABCD"[item.answer]} {item.options[item.answer]}
              {p != null ? ` · Чи: ${"ABCD"[p]}` : " · алгассан"}
            </p>
            {item.explain.map((l) => (
              <p key={l} className="csca-card-s">{l}</p>
            ))}
            {item.trap && p === item.trap.option ? <p className="csca-trap">Занга: {item.trap.why}</p> : null}
            <ConceptChips ids={item.concepts} index={conceptIndex} />
          </div>
        ))}

        <button type="button" className="csca-cta" onClick={start}>Дахин өгөх</button>
        <Link href={backHref} className="csca-cta is-ghost">Хичээлүүд</Link>
      </div>
    );
  }

  return (
    <div className="csca-wrap">
      <Link href={backHref} className="csca-back">← {subjectTitle}</Link>
      <p className="csca-eyebrow">CSCA хурдаар</p>
      <h1 className="csca-h1">Цагтай шалгалт</h1>
      <p className="csca-lead">
        {examSize} асуулт, {fmt(total)} минут — жинхэнэ шалгалтынхтай ижил, нэг асуултад {secPerQ} секунд.
        Тайлбар дуусахад л гарна. Алгасаж болно, буцаж болохгүй.
      </p>
      <div className="csca-count">
        <p>Хамгийн сайн</p>
        <strong>{best == null ? "—" : `${best} / ${items.length}`}</strong>
      </div>
      <button type="button" className="csca-cta" onClick={start} disabled={items.length === 0}>
        Эхлэх
      </button>
    </div>
  );
}
