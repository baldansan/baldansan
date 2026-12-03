"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readDailyStreak } from "@/lib/mock-test/daily-streak";
import { temeePoseSrc } from "@/lib/temee/poses";

const LEVEL_KEY = "bs-hsk-daily-level";
const EXAM_DATE_KEY = "bs-hsk-exam-date";
/** Хэрэглэгчийн сонгосон ном (жнь «xinhsk4a», «hsk5») — түвшнийг эндээс таамаглана. */
const COURSE_KEYS = ["buunduu-selected-course-id-v1", "buunduu-selected-course-id"];

function levelFromCourse(): number | null {
  try {
    // Апп өөрөө хадгалдаг идэвхтэй HSK түвшин (жнь «5»).
    const active = Number(window.localStorage.getItem("activeHskLevel"));
    if (active >= 1 && active <= 7) return active;
    const preferred = /hsk[-_]?(\d)/i.exec(window.localStorage.getItem("buunduu-preferred-course-v1") ?? "");
    if (preferred) return Math.min(7, Math.max(1, Number(preferred[1])));
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i) ?? "";
      if (!COURSE_KEYS.includes(key) && !/selected-?course/i.test(key)) continue;
      const match = /hsk[-_]?(\d)/i.exec(window.localStorage.getItem(key) ?? "");
      if (match) return Math.min(7, Math.max(1, Number(match[1])));
    }
  } catch {
    /* ignore */
  }
  return null;
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function daysUntil(iso: string): number | null {
  const target = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date(`${todayIso()}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/** Үлдсэн хоногоос хамаарсан энгийн төлөвлөгөө. */
function examPlan(days: number): string {
  if (days < 0) return "Шалгалтын өдөр өнгөрсөн байна. Дараагийн шалгалтын өдрөө оруулаарай.";
  if (days === 0) return "Өнөөдөр шалгалтын өдөр. Тайван бай, зангаас болгоомжил. Амжилт!";
  if (days <= 7) return "Сүүлийн долоо хоног: шинэ юм сурахгүй. Өдөр бүр 5 асуулт, зангын зургаа нэг давт, эрт унт.";
  if (days <= 30) return "Өдөр бүр 5 асуулт, долоо хоногт 2 бүтэн тест цагтай өг. Тест бүрийн дараа алдаагаа Тэмээ багштай давт.";
  if (days <= 90) return "Өдөр бүр 5 асуулт, долоо хоногт 1 бүтэн тест. Зангын зурагтаа хамгийн их орсон төрлөө эхэлж зас.";
  return "Хугацаа хангалттай. Өдөр бүр 5 асуулт бодож, хичээлээ үргэлжлүүл. 2 долоо хоногт 1 бүтэн тест хангалттай.";
}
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
  const [examDate, setExamDate] = useState("");
  const [minDate, setMinDate] = useState("");
  const [streak, setStreak] = useState<{ count: number; doneToday: boolean }>({ count: 0, doneToday: false });
  useEffect(() => {
    try {
      const value = Number(window.localStorage.getItem(LEVEL_KEY));
      /* eslint-disable react-hooks/set-state-in-effect -- хөтчийн санах ойг зөвхөн клиент дээр уншина */
      if (value >= 1 && value <= 7) setSaved(value);
      else setSaved(levelFromCourse());
      setExamDate(window.localStorage.getItem(EXAM_DATE_KEY) ?? "");
      setMinDate(todayIso());
      setStreak(readDailyStreak());
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      /* ignore */
    }
  }, []);
  const changeExamDate = (value: string) => {
    setExamDate(value);
    try {
      if (value) window.localStorage.setItem(EXAM_DATE_KEY, value);
      else window.localStorage.removeItem(EXAM_DATE_KEY);
    } catch {
      /* ignore */
    }
  };
  const daysLeft = examDate ? daysUntil(examDate) : null;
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
          Өдөр бүр жинхэнэ HSK шалгалтаас 5 асуулт. Сонсгол, уншлага холилдоно. Асуулт бүрийн дараа би зангыг нь
          тайлбарлаж өгнө. 5 минут л болно.
        </p>
      </div>

      {streak.count > 0 ? (
        <p className="bs-hskdaily-streak">
          🔥 {streak.count} өдөр дараалан
          {streak.doneToday ? " · өнөөдрийнхөө хийсэн ✓" : " · өнөөдрийнхөө хийгээгүй байна"}
        </p>
      ) : null}

      {saved && savedLabel ? (
        <Link href={`/review/hsk-daily?level=${saved}`} className="bs-trapmap-cta" prefetch={false}>
          Өнөөдрийн 5 асуулт · {savedLabel} →
        </Link>
      ) : null}

      <section className="bs-trapmap-card">
        <div className="bs-trapmap-head">
          <span className="bs-trapmap-name">📅 Шалгалтын өдөр</span>
          {daysLeft != null && daysLeft >= 0 ? (
            <span className="bs-tn-trapsum-count">{daysLeft === 0 ? "Өнөөдөр" : `${daysLeft} хоног үлдлээ`}</span>
          ) : null}
        </div>
        <input
          type="date"
          className="bs-hskdaily-date"
          value={examDate}
          min={minDate || undefined}
          onChange={(event) => changeExamDate(event.target.value)}
          aria-label="HSK шалгалт өгөх өдөр"
        />
        <p className="bs-trapmap-advice">
          {daysLeft != null
            ? examPlan(daysLeft)
            : "HSK өгөх өдрөө оруулбал хэдэн хоног үлдсэн, өдөрт юу хийхийг хэлж өгнө."}
        </p>
      </section>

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
