import type { Metadata } from "next";
import { KoreanIndex } from "@/components/hangul/korean-index";
import { BOOK1_INDEX } from "@/components/hangul/book1";
import { HANGUL_INDEX } from "@/components/hangul/lessons";

// Ноорог: цэснээс холбоогүй, зөвхөн шууд холбоосоор орно (Саруул шалгана).
export const metadata: Metadata = {
  title: "Солонгос хэл — хичээлүүд",
  robots: { index: false, follow: false },
};

export default function KoreanIndexPage() {
  return <KoreanIndex hangul={HANGUL_INDEX} book1={BOOK1_INDEX} />;
}
