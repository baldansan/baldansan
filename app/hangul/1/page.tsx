import type { Metadata } from "next";
import { HangulPlay } from "@/components/hangul/hangul-play";

// Ноорог: хаанаас ч холбоогүй, зөвхөн шууд холбоосоор орно (Саруул шалгана).
export const metadata: Metadata = {
  title: "Хангыл 1 — Найман эгшиг",
  robots: { index: false, follow: false },
};

export default function HangulLesson1Page() {
  return <HangulPlay />;
}
