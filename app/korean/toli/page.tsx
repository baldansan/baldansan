import type { Metadata } from "next";
import Link from "next/link";
import { KoreanDict } from "@/components/hangul/korean-dict";
import s from "@/components/hangul/korean-dict.module.css";

// Нийтэд нээлттэй (2026-12-16): аппын «Толь» дотроос ба /dictionary хуудаснаас орно.
export const metadata: Metadata = {
  title: "Солонгос-монгол толь — Бөөндөө Сурцгаая",
  description: "Солонгос эсвэл монгол үгээр хайдаг, гараар зурж хайж болдог солонгос-монгол толь бичиг (50 000 үг).",
};

export default function KoreanDictPage() {
  return (
    <main className={s.page}>
      <div className={s.inner}>
        <Link href="/dictionary" className={s.back}>
          ← Хятад-монгол толь
        </Link>
        <h1 className={s.h1}>📖 Солонгос-монгол толь</h1>
        <KoreanDict />
      </div>
    </main>
  );
}
