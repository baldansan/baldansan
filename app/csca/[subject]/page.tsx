import Link from "next/link";
import { notFound } from "next/navigation";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { cscaLessonSummaries, cscaSubject } from "@/lib/csca/load";
import type { CscaSubject } from "@/types/csca";
import "@/components/csca/csca.css";

type Props = {
  params: Promise<{ subject: string }>;
  searchParams: Promise<{ draft?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { subject } = await params;
  const meta = cscaSubject(subject);
  return { title: meta ? `CSCA · ${meta.title_mn} — Бөөндөө Сурцгаая` : "CSCA" };
}

export default async function CscaSubjectPage({ params, searchParams }: Props) {
  const { subject } = await params;
  const { draft } = await searchParams;
  const meta = cscaSubject(subject);
  if (!meta) notFound();
  const lessons = await cscaLessonSummaries(meta.id as CscaSubject, { includeDraft: draft === "1" });

  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <div className="csca-wrap">
        <Link href="/csca" className="csca-back">
          ← CSCA
        </Link>
        <p className="csca-eyebrow">CSCA · {meta.title_zh}</p>
        <h1 className="csca-h1">{meta.title_mn}</h1>
        <p className="csca-lead">{meta.exam_mn}</p>

        {lessons.length > 0 ? (
          <Link href={`/csca/${meta.id}/exam${draft === "1" ? "?draft=1" : ""}`} className="csca-card">
            <p className="csca-card-t">
              Цагтай шалгалт
              <span className="csca-badge">CSCA хурдаар</span>
            </p>
            <p className="csca-card-s">Бүх хичээлийн асуулт, жинхэнэ шалгалтын цагаар · дуусахад хичээл бүрээр дүгнэлт</p>
          </Link>
        ) : null}
        {lessons.length === 0 ? (
          <p className="csca-note">Энэ хичээл удахгүй нэмэгдэнэ.</p>
        ) : null}
        {lessons.map((l, i) => (
          <Link
            key={l.id}
            href={`/csca/${meta.id}/${l.id}${draft === "1" ? "?draft=1" : ""}`}
            className="csca-card"
          >
            <p className="csca-card-t">
              {i + 1}. {l.title_mn}
              <small>{l.title_zh}</small>
              {l.status === "draft" ? <span className="csca-badge">ноорог</span> : null}
            </p>
            <p className="csca-card-s">
              {l.termCount} үг · {l.readerCount} асуулт · {l.minutes} мин
            </p>
          </Link>
        ))}
      </div>
    </MobileAppShell>
  );
}
