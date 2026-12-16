import type { Metadata } from "next";
import { koreanShelfKeys } from "@/components/hangul/korean-shelf";
import { KoreanProfileTab } from "@/components/hangul/practice/korean-tabs";

// Доод цэсийн «Профайл» — солонгос хэл сонгосон хүнд (components/lang/study-lang: KOREAN_NAV).
export const metadata: Metadata = { title: "Профайл — солонгос хэл — Бөөндөө Сурцгаая" };

export default function Page() {
  return <KoreanProfileTab shelf={koreanShelfKeys()} />;
}
