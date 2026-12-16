import type { Metadata } from "next";
import Link from "next/link";
import { KoreanDict } from "@/components/hangul/korean-dict";
import s from "@/components/hangul/korean-dict.module.css";

// Ноорог: солонгос хэлний хэсэгтэй хамт нуугдмал (цэснээс холбоогүй).
export const metadata: Metadata = {
  title: "Солонгос-монгол толь",
  robots: { index: false, follow: false },
};

export default function KoreanDictPage() {
  return (
    <main className={s.page}>
      <div className={s.inner}>
        <Link href="/korean" className={s.back}>
          ← Солонгос хэл
        </Link>
        <h1 className={s.h1}>📖 Солонгос-монгол толь</h1>
        <KoreanDict />
      </div>
    </main>
  );
}
