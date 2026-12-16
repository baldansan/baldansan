import type { ComponentType } from "react";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { BOOK2 } from "@/components/hangul/book2";
import { BOOK6_LESSON_IDS } from "@/components/hangul/book6";

// 2-р номоос хойшхи номууд. Ноорог: цэснээс холбоогүй (Саруул шалгана). 1-р ном нь app/korean/1.
export const metadata: Metadata = {
  title: "Солонгос хэл — хичээл",
  robots: { index: false, follow: false },
};

const BOOKS: Record<string, { ids: string[]; Play: ComponentType<{ lessonId: string }> }> = {
  "2": { ids: BOOK2.ids, Play: dynamic(() => import("@/components/hangul/book-play/b2")) },
  // 6A · 6B (ахисан шат): id нь a1…a10, b1…b10
  "6": { ids: BOOK6_LESSON_IDS, Play: dynamic(() => import("@/components/hangul/book-play/b6")) },
};

export function generateStaticParams() {
  return Object.entries(BOOKS).flatMap(([book, b]) => b.ids.map((n) => ({ book, n })));
}

export default async function KoreanBookLessonPage({ params }: { params: Promise<{ book: string; n: string }> }) {
  const { book, n } = await params;
  const entry = BOOKS[book];
  if (!entry || !entry.ids.includes(n)) notFound();
  const Play = entry.Play;
  return <Play lessonId={n} />;
}
