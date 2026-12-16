import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HangulPlay } from "@/components/hangul/hangul-play";
import { BOOK1_LESSON_IDS } from "@/components/hangul/book1";

// Ноорог: хаанаас ч холбоогүй, зөвхөн шууд холбоосоор орно (Саруул шалгана).
export const metadata: Metadata = {
  title: "Солонгос хэл 1 — хичээл",
  robots: { index: false, follow: false },
};

export function generateStaticParams() {
  return BOOK1_LESSON_IDS.map((n) => ({ n }));
}

export default async function Korean1LessonPage({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  if (!BOOK1_LESSON_IDS.includes(n)) notFound();
  return <HangulPlay key={n} lessonId={n} book="book1" />;
}
