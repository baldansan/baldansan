"use client";

import { useEffect, useState } from "react";

/** Жинхэнэ шалгалтад уншлагын нэг асуултад оногдох ойролцоо хугацаа (сек), түвшнээр. */
const READING_TARGET_SEC: Record<number, number> = { 1: 50, 2: 50, 3: 60, 4: 60, 5: 60, 6: 60, 7: 75 };

export function readingTargetSec(hskLevel: number): number {
  return READING_TARGET_SEC[hskLevel] ?? 60;
}

function clock(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

/**
 * Уншлагын асуултын хурдны хэмжүүр: хариулах хүртэл секунд тоолно, хариулсны дараа зогсоно.
 * Хугацаа хэтэрсэн бол жинхэнэ шалгалтын хэмнэлийг сануулна. `key`-ээр асуулт бүрд шинээр эхэлнэ.
 */
export function PaceChip({ targetSec, stopped }: { targetSec: number; stopped: boolean }) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (stopped) return;
    const timer = window.setInterval(() => setSec((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [stopped]);
  const over = sec > targetSec;
  return (
    <div className="bs-pace">
      <span className={`bs-pace-chip${over ? " is-over" : ""}`}>
        ⏱ {clock(sec)} / {clock(targetSec)}
      </span>
      {stopped && over ? (
        <span className="bs-pace-note">
          Жинхэнэ шалгалтад энэ төрлийн асуултад ойролцоогоор {clock(targetSec)} оногддог. Чи {clock(sec)} зарцууллаа.
        </span>
      ) : stopped && sec > 0 ? (
        <span className="bs-pace-note bs-pace-note--ok">Хугацаандаа амжлаа.</span>
      ) : null}
    </div>
  );
}
