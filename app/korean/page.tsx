import type { Metadata } from "next";
import { KoreanIndex } from "@/components/hangul/korean-index";
import { koreanShelf } from "@/components/hangul/korean-shelf";

// Солонгос хэлний нүүр: апп нээхэд «Солонгос хэл» сонгосон хүн энд орно (components/lang/language-gate).
export const metadata: Metadata = {
  title: "Солонгос хэл — Бөөндөө Сурцгаая",
  description: "Солонгос хэлийг монголоор: Хангыл, Сэжун 1–6-р ном, TOPIK шалгалт, солонгос-монгол толь.",
};

export default function KoreanIndexPage() {
  return <KoreanIndex {...koreanShelf()} />;
}
