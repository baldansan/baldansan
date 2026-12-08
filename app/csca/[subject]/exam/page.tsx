import { notFound } from "next/navigation";
import { CscaExamClient } from "@/components/csca/csca-exam-client";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { cscaConceptIndex, cscaExamPool, cscaSubject, loadCscaLesson } from "@/lib/csca/load";
import type { CscaSubject } from "@/types/csca";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ subject: string }>; searchParams: Promise<{ draft?: string; set?: string }> };

export async function generateMetadata({ params }: Props) {
  const { subject } = await params;
  const meta = cscaSubject(subject);
  return { title: meta ? `Цагтай шалгалт · ${meta.title_mn} — CSCA` : "CSCA" };
}

export default async function CscaExamPage({ params, searchParams }: Props) {
  const { subject } = await params;
  const { draft, set } = await searchParams;
  const meta = cscaSubject(subject);
  if (!meta) notFound();
  const pool = await cscaExamPool(meta.id as CscaSubject, { includeDraft: draft === "1", set });
  const setLesson = set ? await loadCscaLesson(meta.id, set, { includeDraft: draft === "1" }) : null;
  // CSCA: математик/физик/хими 48 асуулт 60 мин (75 с), 理科中文 80 асуулт 90 мин (67.5 с)
  const secPerQ = meta.id === "likezhongwen" || meta.id === "wenke" ? 67.5 : 75;
  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <CscaExamClient
        subject={meta.id as CscaSubject}
        subjectTitle={setLesson ? `${meta.title_mn} · ${setLesson.title_mn}` : meta.title_mn}
        items={pool}
        secPerQ={secPerQ}
        backHref={`/csca/${meta.id}${draft === "1" ? "?draft=1" : ""}`}
        conceptIndex={await cscaConceptIndex(meta.id)}
      />
    </MobileAppShell>
  );
}
