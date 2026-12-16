import type { Metadata } from "next";
import { KoreanGamesTab } from "@/components/hangul/practice/korean-tabs";

// Доод цэсийн таб — солонгос хэл сонгосон хүнд (components/lang/study-lang: KOREAN_NAV).
export const metadata: Metadata = { title: "Тоглоом — солонгос хэл — Бөөндөө Сурцгаая" };

export default function Page() {
  return <KoreanGamesTab />;
}
