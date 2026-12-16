import type { Metadata } from "next";
import { KoreanReview } from "@/components/hangul/review/korean-review";

// Солонгос хэлтэй шалгагчид зориулсан хурдан шалгах дэлгэц. Цэсэнд байхгүй, шууд холбоосоор орно.
export const metadata: Metadata = {
  title: "Солонгос хичээл шалгах",
  robots: { index: false, follow: false },
};

export default function KoreanReviewPage() {
  return <KoreanReview />;
}
