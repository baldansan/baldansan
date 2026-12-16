import type { Metadata } from "next";
import { KoreanPlacement } from "@/components/hangul/placement/korean-placement";

export const metadata: Metadata = {
  title: "Солонгос хэлний түвшин тогтоох — Бөөндөө Сурцгаая",
  description: "20 асуултаар солонгос хэлний түвшнээ тогтоож, аль хичээлээс эхлэхээ мэд.",
};

export default function KoreanPlacementPage() {
  return <KoreanPlacement />;
}
