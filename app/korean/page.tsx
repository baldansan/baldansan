import type { Metadata } from "next";
import { KoreanIndex } from "@/components/hangul/korean-index";
import { BOOK1_INDEX } from "@/components/hangul/book1";
import { BOOK2 } from "@/components/hangul/book2";
import { BOOK6_INDEX } from "@/components/hangul/book6";
import { HANGUL_INDEX } from "@/components/hangul/lessons";

// Ноорог: цэснээс холбоогүй, зөвхөн шууд холбоосоор орно (Саруул шалгана).
export const metadata: Metadata = {
  title: "Солонгос хэл — хичээлүүд",
  robots: { index: false, follow: false },
};

export default function KoreanIndexPage() {
  return (
    <KoreanIndex
      hangul={HANGUL_INDEX}
      book1={BOOK1_INDEX}
      books={[
        { key: "2", name: "2-р ном: 세종학당 한국어 2", rows: BOOK2.index, total: 20 },
        { key: "6", name: "6-р ном (ахисан шат): 세종학당 한국어 6A · 6B", rows: BOOK6_INDEX, total: 20 },
      ]}
    />
  );
}
