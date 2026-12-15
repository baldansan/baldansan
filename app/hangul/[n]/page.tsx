import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HangulPlay } from "@/components/hangul/hangul-play";
import { HANGUL_LESSON_IDS } from "@/components/hangul/lessons";

// Ноорог: хаанаас ч холбоогүй, зөвхөн шууд холбоосоор орно (Саруул шалгана).
export const metadata: Metadata = {
  title: "Хангыл — тоглож сурах",
  robots: { index: false, follow: false },
};

export function generateStaticParams() {
  return HANGUL_LESSON_IDS.map((n) => ({ n }));
}

export default async function HangulLessonPage({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  if (!HANGUL_LESSON_IDS.includes(n)) notFound();
  return <HangulPlay key={n} lessonId={n} />;
}
