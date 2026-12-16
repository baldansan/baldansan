import type { Metadata } from "next";
import { ZerothDictation } from "@/components/hangul/zeroth-dictation";

export const metadata: Metadata = {
  title: "Жинхэнэ яриа сонсоод угсар — Солонгос хэл",
  description: "Солонгос хүний жинхэнэ дуу хоолойг сонсоод өгүүлбэрийг үгээр нь угсрах сонсголын дасгал (ахисан шат).",
};

export default function KoreanListeningPage() {
  return <ZerothDictation />;
}
