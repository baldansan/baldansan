"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { temeePoseSrc } from "@/lib/temee/poses";

const LEVEL_KEY = "bs-hsk-daily-level";
const LEVELS = [
  { level: 1, label: "HSK 1" },
  { level: 2, label: "HSK 2" },
  { level: 3, label: "HSK 3" },
  { level: 4, label: "HSK 4" },
  { level: 5, label: "HSK 5" },
  { level: 6, label: "HSK 6" },
  { level: 7, label: "HSK 7–9" },
];

/** «Өдрийн 5 асуулт»-ын түвшин сонгогч. Сонгосон түвшнийг санаж, дараа нь эхэнд нь тод харуулна. */
export function HskDailyPicker() {
  const [saved, setSaved] = useState<number | null>(null);
  useEffect(() => {
    try {
      const value = Number(window.localStorage.getItem(LEVEL_KEY));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- хөтчийн санах ойг зөвхөн клиент дээр уншина
      if (value >= 1 && value <= 7) setSaved(value);
    } catch {
      /* ignore */
    }
  }, []);
  const remember = (level: number) => {
    try {
      window.localStorage.setItem(LEVEL_KEY, String(level));
    } catch {
      /* ignore */
    }
  };
  const savedLabel = LEVELS.find((item) => item.level === saved)?.label;

  return (
    <div className="bs-trapmap">
      <h1 className="bs-trapmap-title">Өдрийн 5 асуулт</h1>
      <div className="bs-tn-say">
        {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
        <img src={temeePoseSrc("teach", "sm")} alt="" className="bs-tn-say-img" />
        <p className="bs-tn-say-bubble">
          Өдөр бүр жинхэнэ HSK шалгалтаас 5 асуулт. Сонсгол, уншлага холилдоно. Асуулт бүрийн дараа би урхийг нь
          тайлбарлаж өгнө. 5 минут л болно.
        </p>
      </div>

      {saved && savedLabel ? (
        <Link href={`/review/hsk-daily?level=${saved}`} className="bs-trapmap-cta" prefetch={false}>
          Өнөөдрийн 5 асуулт · {savedLabel} →
        </Link>
      ) : null}

      <p className="bs-trapmap-again">{saved ? "Өөр түвшин сонгох:" : "Түвшнээ сонго:"}</p>
      <div className="bs-hskdaily-grid">
        {LEVELS.map((item) => (
          <Link
            key={item.level}
            href={`/review/hsk-daily?level=${item.level}`}
            prefetch={false}
            className={`bs-hskdaily-level${item.level === saved ? " is-saved" : ""}`}
            onClick={() => remember(item.level)}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
