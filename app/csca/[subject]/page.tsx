import Link from "next/link";
import { notFound } from "next/navigation";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { CscaConceptPct } from "@/components/csca/csca-concept-map";
import { cscaBankSummaries, cscaLessonSummaries, cscaSubject, loadCscaConcepts } from "@/lib/csca/load";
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
  const banks = await cscaBankSummaries(meta.id as CscaSubject, { includeDraft: draft === "1" });
  const q = draft === "1" ? "?draft=1" : "";
  const conceptFile = await loadCscaConcepts(meta.id);
  const conceptIds = conceptFile?.concepts.map((c) => c.id) ?? [];

  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <div className="csca-wrap">
        <Link href="/csca" className="csca-back">
          ← CSCA
        </Link>
        <p className="csca-eyebrow">CSCA · {meta.title_zh}</p>
        <h1 className="csca-h1">{meta.title_mn}</h1>
        <p className="csca-lead">{meta.exam_mn}</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- статик зураг */}
        <img src={`/csca/covers/${meta.id}.webp`} alt="" className="csca-cover csca-cover--hero" />

        {conceptIds.length > 0 ? (
          <Link href={`/csca/${meta.id}/map`} className="csca-card csca-card--map">
            <p className="csca-card-t">
              Ойлголтын газрын зураг
              <span className="csca-pct-inline">
                <CscaConceptPct subject={meta.id as CscaSubject} ids={conceptIds} />
              </span>
            </p>
            <p className="csca-card-s">{conceptIds.length} ойлголт · яагаад → санаа → хамт бодох → 3 дасгал · суурь ойлголтоос эхлээд дарааллаар</p>
          </Link>
        ) : null}
        {lessons.length > 0 ? (
          <Link href={`/csca/${meta.id}/exam${draft === "1" ? "?draft=1" : ""}`} className="csca-card">
            <p className="csca-card-t">
              Цагтай шалгалт
              <span className="csca-badge">CSCA хурдаар</span>
            </p>
            <p className="csca-card-s">Бүх хичээлийн асуулт, жинхэнэ шалгалтын цагаар · дуусахад хичээл бүрээр дүгнэлт</p>
          </Link>
        ) : null}
        {lessons.length === 0 && banks.length === 0 ? (
          <p className="csca-note">Энэ хичээл удахгүй нэмэгдэнэ.</p>
        ) : null}
        {lessons.length > 0 ? <p className="csca-eyebrow csca-section">Тэмээ багшийн хичээл</p> : null}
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

        {banks.length > 0 ? (
          <>
            <p className="csca-eyebrow csca-section">Жинхэнэ шалгалтын сан · огноогоор</p>
            <p className="csca-note" style={{ margin: "0 2px 10px" }}>
              Удаа бүрийн шалгалтын асуултын төрлийг тоо, бодисыг нь өөрчилж дагасан дасгал. «Цагтай» бол яг тэр шалгалтын хэмжээ, цагаар.
            </p>
            {banks.map((b) => (
              <div key={b.id} className="csca-card is-static">
                <p className="csca-card-t">
                  {b.exam_date ? b.exam_date : b.title_mn}
                  <small>{b.exam_date ? b.title_mn : b.title_zh}</small>
                </p>
                <p className="csca-card-s">{b.count} асуулт</p>
                <div className="csca-row">
                  <Link href={`/csca/${meta.id}/${b.id}${q}`} className="csca-chip">
                    Дасгалаар (тайлбартай)
                  </Link>
                  <Link href={`/csca/${meta.id}/exam?set=${b.id}${draft === "1" ? "&draft=1" : ""}`} className="csca-chip is-on">
                    Цагтай шалгалт
                  </Link>
                </div>
              </div>
            ))}
          </>
        ) : null}
      </div>
    </MobileAppShell>
  );
}
