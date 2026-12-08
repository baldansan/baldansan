import Link from "next/link";
import { notFound } from "next/navigation";
import { CscaConceptMap } from "@/components/csca/csca-concept-map";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { cscaSubject, loadCscaConcepts } from "@/lib/csca/load";
import type { CscaConceptSummary, CscaSubject } from "@/types/csca";
import "@/components/csca/csca.css";

type Props = { params: Promise<{ subject: string }> };

export async function generateMetadata({ params }: Props) {
  const { subject } = await params;
  const meta = cscaSubject(subject);
  return { title: meta ? `${meta.title_mn} · ойлголтын газрын зураг — CSCA` : "CSCA" };
}

export default async function CscaMapPage({ params }: Props) {
  const { subject } = await params;
  const meta = cscaSubject(subject);
  const file = await loadCscaConcepts(subject);
  if (!meta || !file) notFound();
  const concepts: CscaConceptSummary[] = file.concepts.map((c) => ({
    id: c.id,
    subject: c.subject,
    chapter: c.chapter,
    chapter_mn: c.chapter_mn,
    title_mn: c.title_mn,
    title_zh: c.title_zh,
    prereq: c.prereq,
  }));
  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <div className="csca-wrap">
        <Link href={`/csca/${meta.id}`} className="csca-back">
          ← {meta.title_mn}
        </Link>
        <p className="csca-eyebrow">CSCA · {meta.title_zh}</p>
        <h1 className="csca-h1">Ойлголтын газрын зураг</h1>
        <p className="csca-lead">Нэг ойлголт = яагаад → санаа → хамт бодох жишээ → 3 дасгал. Өмнөх ойлголт нь сурагдаагүй бол дараагийнх нь хэцүү — дарааллаар яв.</p>
        <CscaConceptMap subject={meta.id as CscaSubject} chapters={file.chapters} concepts={concepts} />
      </div>
    </MobileAppShell>
  );
}
