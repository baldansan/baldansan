"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app/app-shell";
import { readTopikLevel } from "@/components/hangul/korean-level";
import { cacheStudyLang } from "@/components/lang/study-lang";
import { readDailyStreak } from "@/lib/mock-test/daily-streak";
import { temeePoseSrc } from "@/lib/temee/poses";

const LEVEL_KEY = "bs-topik-daily-level";
const EXAM_DATE_KEY = "bs-topik-exam-date";

const LEVELS = [
  { level: 1, label: "TOPIK I", sub: "1–2-р түвшин" },
  { level: 2, label: "TOPIK II", sub: "3–6-р түвшин" },
];

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function daysUntil(iso: string): number | null {
  const target = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - new Date(`${todayIso()}T00:00:00`).getTime()) / 86400000);
}

function examPlan(days: number): string {
  if (days < 0) return "Шалгалтын өдөр өнгөрсөн байна. Дараагийн шалгалтын өдрөө оруулаарай.";
  if (days === 0) return "Өнөөдөр шалгалтын өдөр. Тайван бай, зангаас болгоомжил. Амжилт!";
  if (days <= 7) return "Сүүлийн долоо хоног: шинэ юм сурахгүй. Өдөр бүр 5 асуулт, алдсан төрлөө нэг давт, эрт унт.";
  if (days <= 30) return "Өдөр бүр 5 асуулт, долоо хоногт 2 бүтэн шалгалт цагтай өг. Шалгалт бүрийн дараа алдаагаа Тэмээ багштай давт.";
  if (days <= 90) return "Өдөр бүр 5 асуулт, долоо хоногт 1 бүтэн шалгалт. TOPIK II материалаас хамгийн их алддаг төрлөө эхэлж нух.";
  return "Хугацаа хангалттай. Өдөр бүр 5 асуулт бодож, хичээлээ үргэлжлүүл. 2 долоо хоногт 1 бүтэн шалгалт хангалттай.";
}

/** «Өдрийн 5 TOPIK асуулт»-ын түвшин сонгогч (хятадын HskDailyPicker-тэй адил бүтэц). */
export function TopikDailyPicker({ emptyLevel }: { emptyLevel: number | null }) {
  const [saved, setSaved] = useState<number | null>(null);
  const [examDate, setExamDate] = useState("");
  const [minDate, setMinDate] = useState("");
  const [streak, setStreak] = useState<{ count: number; doneToday: boolean }>({ count: 0, doneToday: false });
  useEffect(() => {
    cacheStudyLang("ko");
    try {
      const value = Number(window.localStorage.getItem(LEVEL_KEY));
      if (value === 1 || value === 2) setSaved(value);
      else setSaved((readTopikLevel() ?? 1) >= 3 ? 2 : 1);
      setExamDate(window.localStorage.getItem(EXAM_DATE_KEY) ?? "");
      setMinDate(todayIso());
      setStreak(readDailyStreak("ko"));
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
  const remember = (level: number) => {
    try {
      window.localStorage.setItem(LEVEL_KEY, String(level));
    } catch {
      /* ignore */
    }
  };
  const daysLeft = examDate ? daysUntil(examDate) : null;
  const savedLabel = LEVELS.find((item) => item.level === saved)?.label;

  return (
    <AppShell activeTab="home">
      <div className="bs-review-sub">
        <Link href="/korean" className="bs-review-back" aria-label="Нүүр" style={{ fontWeight: 800, fontSize: 22, textDecoration: "none" }}>
          ←
        </Link>
        <div className="bs-trapmap">
          <h1 className="bs-trapmap-title">Өдрийн 5 TOPIK асуулт</h1>
          <div className="bs-tn-say">
            {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
            <img src={temeePoseSrc("teach", "sm")} alt="" className="bs-tn-say-img" />
            <p className="bs-tn-say-bubble">
              Өдөр бүр жинхэнэ TOPIK шалгалтаас 5 асуулт: 2 сонсгол, 3 уншлага. Асуулт бүрийн дараа би монголоор тайлбарлаж өгнө. 5 минут л болно.
            </p>
          </div>

          {emptyLevel ? (
            <p className="bs-trapmap-advice">Энэ түвшний шалгалтын материал хараахан ороогүй байна. Нөгөө түвшнийг сонгоорой.</p>
          ) : null}

          {streak.count > 0 ? (
            <p className="bs-hskdaily-streak">
              🔥 {streak.count} өдөр дараалан
              {streak.doneToday ? " · өнөөдрийнхөө хийсэн ✓" : " · өнөөдрийнхөө хийгээгүй байна"}
            </p>
          ) : null}

          {saved && savedLabel ? (
            <Link href={`/korean/topik/daily?level=${saved}`} className="bs-trapmap-cta" prefetch={false}>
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
              aria-label="TOPIK шалгалт өгөх өдөр"
            />
            <p className="bs-trapmap-advice">
              {daysLeft != null ? examPlan(daysLeft) : "TOPIK өгөх өдрөө оруулбал хэдэн хоног үлдсэн, өдөрт юу хийхийг хэлж өгнө."}
            </p>
          </section>

          <p className="bs-trapmap-again">{saved ? "Өөр түвшин сонгох:" : "Түвшнээ сонго:"}</p>
          <div className="bs-hskdaily-grid">
            {LEVELS.map((item) => (
              <Link
                key={item.level}
                href={`/korean/topik/daily?level=${item.level}`}
                prefetch={false}
                className={`bs-hskdaily-level${item.level === saved ? " is-saved" : ""}`}
                onClick={() => remember(item.level)}
              >
                {item.label}
                <small style={{ display: "block", fontSize: 11, fontWeight: 600, opacity: 0.75 }}>{item.sub}</small>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
