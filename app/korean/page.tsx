import type { Metadata } from "next";
import { KoreanIndex } from "@/components/hangul/korean-index";
import { BOOK1_INDEX, BOOK1_LESSONS } from "@/components/hangul/book1";
import { BOOK2 } from "@/components/hangul/book2";
import { BOOK3A } from "@/components/hangul/book3a";
import { BOOK3B } from "@/components/hangul/book3b";
import { BOOK4A } from "@/components/hangul/book4a";
import { BOOK4B } from "@/components/hangul/book4b";
import { BOOK5_INDEX, BOOK5_LESSONS } from "@/components/hangul/book5";
import { BOOK6_INDEX, BOOK6_LESSONS } from "@/components/hangul/book6";
import { bookOverview } from "@/components/hangul/overview";
import { HANGUL_INDEX } from "@/components/hangul/lessons";

// Солонгос хэлний нүүр: апп нээхэд «Солонгос хэл» сонгосон хүн энд орно (components/lang/language-gate).
export const metadata: Metadata = {
  title: "Солонгос хэл — Бөөндөө Сурцгаая",
  description: "Солонгос хэлийг монголоор: Хангыл, Сэжун 1–6-р ном, TOPIK шалгалт, солонгос-монгол толь.",
};

export default function KoreanIndexPage() {
  return (
    <KoreanIndex
      hangul={HANGUL_INDEX}
      book1={BOOK1_INDEX}
      book1Overview={bookOverview(BOOK1_LESSONS, BOOK1_INDEX)}
      books={[
        { key: "2", name: "2-р ном: 세종학당 한국어 2", rows: BOOK2.index, overview: bookOverview(BOOK2.lessons, BOOK2.index), total: 20 },
        { key: "3a", name: "3A ном: 세종학당 한국어 3A", rows: BOOK3A.index, overview: bookOverview(BOOK3A.lessons, BOOK3A.index), total: 10 },
        { key: "3b", name: "3B ном: 세종학당 한국어 3B", rows: BOOK3B.index, overview: bookOverview(BOOK3B.lessons, BOOK3B.index), total: 10 },
        { key: "4a", name: "4A ном: 세종학당 한국어 4A", rows: BOOK4A.index, overview: bookOverview(BOOK4A.lessons, BOOK4A.index), total: 10 },
        { key: "4b", name: "4B ном: 세종학당 한국어 4B", rows: BOOK4B.index, overview: bookOverview(BOOK4B.lessons, BOOK4B.index), total: 10 },
        { key: "5a", name: "5A ном (ахисан шат): 세종학당 한국어 5A", rows: BOOK5_INDEX["5a"], overview: bookOverview(BOOK5_LESSONS["5a"], BOOK5_INDEX["5a"]), total: 10 },
        { key: "5b", name: "5B ном (ахисан шат): 세종학당 한국어 5B", rows: BOOK5_INDEX["5b"], overview: bookOverview(BOOK5_LESSONS["5b"], BOOK5_INDEX["5b"]), total: 10 },
        { key: "6", name: "6-р ном (ахисан шат): 세종학당 한국어 6A · 6B", rows: BOOK6_INDEX, overview: bookOverview(BOOK6_LESSONS, BOOK6_INDEX), total: 20 },
      ]}
    />
  );
}
