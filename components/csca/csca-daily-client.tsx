"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { temeePoseSrc } from "@/lib/temee/poses";
import type { CscaDailyPick } from "@/lib/csca/load";
import { CscaReaderPlayer } from "./csca-reader-player";
import { useCscaSavedTerms } from "./use-csca-saved-terms";
import "@/components/lesson/temee/temee.css";
import "./csca.css";

type Saved = { lastDay?: number; streak?: number; lastScore?: number };
const KEY = "bs:csca:daily";

function read(): Saved {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Saved;
  } catch {
    return {};
  }
}

export function CscaDailyClient({
  day,
  items,
  terms,
  examDate,
  daysLeft,
}: {
  day: number;
  items: CscaDailyPick["items"];
  terms: CscaDailyPick["terms"];
  examDate: string | null;
  daysLeft: number | null;
}) {
  const [saved, setSaved] = useState<Saved>({});
  const [stage, setStage] = useState<"hub" | "play" | "done">("hub");
  const [score, setScore] = useState(0);
  const save = useCscaSavedTerms(terms);

  useEffect(() => {
    setSaved(read());
  }, []);

  const doneToday = saved.lastDay === day;
  const streak = saved.streak ?? 0;

  if (stage === "play") {
    return (
      <CscaReaderPlayer
        lessonId="csca-daily"
        items={items}
        terms={terms}
        labels={{ step1: "Юу асууж байна вэ?", step2: "Хариулт", kicker: "Өдрийн 5 томьёо" }}
        save={save}
        onDone={(correct) => {
          const prev = read();
          const continued = prev.lastDay === day - 1 || prev.lastDay === day;
          const next: Saved = {
            lastDay: day,
            streak: prev.lastDay === day ? (prev.streak ?? 1) : continued ? (prev.streak ?? 0) + 1 : 1,
            lastScore: correct,
          };
          try {
            window.localStorage.setItem(KEY, JSON.stringify(next));
          } catch {
            /* хувийн горим */
          }
          setSaved(next);
          setScore(correct);
          setStage("done");
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  if (stage === "done") {
    return (
      <div className="csca-wrap">
        <p className="csca-eyebrow">Өдрийн 5 томьёо</p>
        <h1 className="csca-h1">{score} / {items.length}</h1>
        <div className="tm-say">
          {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
          <img src={temeePoseSrc(score >= 4 ? "celebrate" : "encourage", "sm")} alt="" className="tm-say-img" />
          <div className="tm-say-bubble">
            <p>Тасралтгүй {saved.streak ?? 1} өдөр.</p>
            <p>{score >= 4 ? "Маргааш өөр 5 ирнэ." : "Алдсан хичээл рүүгээ орж дахин үз. Маргааш өөр 5 ирнэ."}</p>
          </div>
        </div>
        <Link href="/csca" className="csca-cta">CSCA нүүр</Link>
      </div>
    );
  }

  return (
    <div className="csca-wrap">
      <Link href="/csca" className="csca-back">← CSCA</Link>
      <p className="csca-eyebrow">Өглөө · 2 минут</p>
      <h1 className="csca-h1">Өдрийн 5 томьёо</h1>
      <p className="csca-lead">
        Математик, 理科中文-ийн бүх хичээлээс өдөр бүр өөр 5 асуулт. Эхлээд асуултыг тайл, дараа нь хариул.
      </p>
      <div className="csca-count">
        <p>Тасралтгүй</p>
        <strong>{streak} өдөр{doneToday ? " · өнөөдрийнх хийгдсэн" : ""}</strong>
        {examDate && daysLeft != null ? <p>Шалгалт {examDate} · {daysLeft} хоног</p> : null}
      </div>
      {items.map((it, i) => (
        <div key={it.id} className="csca-stage">
          <b>{i + 1}</b>
          <p>
            {it.lessonTitle}
            <small>{it.subject === "math" ? "Математик" : it.subject === "physics" ? "Физик" : it.subject === "chemistry" ? "Хими" : it.subject === "wenke" ? "文科中文" : "理科中文"}</small>
          </p>
        </div>
      ))}
      <button type="button" className="csca-cta" onClick={() => setStage("play")}>
        {doneToday ? "Дахин хийх" : "Эхлэх"}
      </button>
    </div>
  );
}
