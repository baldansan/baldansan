import type { ComponentType } from "react";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { BOOK2 } from "@/components/hangul/book2";
import { BOOK3A } from "@/components/hangul/book3a";
import { BOOK3B } from "@/components/hangul/book3b";
import { BOOK4A } from "@/components/hangul/book4a";
import { BOOK4B } from "@/components/hangul/book4b";
import { BOOK5_LESSON_IDS } from "@/components/hangul/book5";
import { BOOK6_LESSON_IDS } from "@/components/hangul/book6";

// 2-р номоос хойшхи номууд. Ноорог: цэснээс холбоогүй (Саруул шалгана). 1-р ном нь app/korean/1.
export const metadata: Metadata = {
  title: "Солонгос хэл — хичээл",
  robots: { index: false, follow: false },
};

const BOOKS: Record<string, { ids: string[]; Play: ComponentType<{ lessonId: string }> }> = {
  "2": { ids: BOOK2.ids, Play: dynamic(() => import("@/components/hangul/book-play/b2")) },
  "3a": { ids: BOOK3A.ids, Play: dynamic(() => import("@/components/hangul/book-play/b3a")) },
  "3b": { ids: BOOK3B.ids, Play: dynamic(() => import("@/components/hangul/book-play/b3b")) },
  "4a": { ids: BOOK4A.ids, Play: dynamic(() => import("@/components/hangul/book-play/b4a")) },
  "4b": { ids: BOOK4B.ids, Play: dynamic(() => import("@/components/hangul/book-play/b4b")) },
  // 5A, 5B (ахисан шат): id нь 1…10
  "5a": { ids: BOOK5_LESSON_IDS("5a"), Play: dynamic(() => import("@/components/hangul/book-play/b5a")) },
  "5b": { ids: BOOK5_LESSON_IDS("5b"), Play: dynamic(() => import("@/components/hangul/book-play/b5b")) },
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
