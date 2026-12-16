import type { Metadata } from "next";
import { KoreanIndex } from "@/components/hangul/korean-index";
import { koreanShelf } from "@/components/hangul/korean-shelf";

// Доод цэсийн «Ном» — солонгос хэл сонгосон хүнд (components/lang/study-lang: KOREAN_NAV).
export const metadata: Metadata = {
  title: "Солонгос номууд — Бөөндөө Сурцгаая",
  description: "Хангыл, Сэжун 1–6-р ном: хичээлийн жагсаалт, ахиц, ном бүрийн дүрэм, шинэ үгийн тоо.",
};

export default function KoreanBooksPage() {
  return <KoreanIndex {...koreanShelf()} view="books" />;
}
