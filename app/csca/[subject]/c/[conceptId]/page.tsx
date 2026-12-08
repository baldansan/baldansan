import { notFound } from "next/navigation";
import { CscaConceptPlayer } from "@/components/csca/csca-concept-player";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { cscaSubject, loadCscaConcepts } from "@/lib/csca/load";
import type { CscaConceptSummary } from "@/types/csca";

type Props = { params: Promise<{ subject: string; conceptId: string }> };

export async function generateMetadata({ params }: Props) {
  const { subject, conceptId } = await params;
  const file = await loadCscaConcepts(subject);
  const c = file?.concepts.find((x) => x.id === conceptId);
  return { title: c ? `${c.title_mn} — CSCA` : "Ойлголт олдсонгүй" };
}

export default async function CscaConceptPage({ params }: Props) {
  const { subject, conceptId } = await params;
  const meta = cscaSubject(subject);
  const file = await loadCscaConcepts(subject);
  const idx = file?.concepts.findIndex((x) => x.id === conceptId) ?? -1;
  if (!meta || !file || idx < 0) notFound();
  const concept = file.concepts[idx];
  const prereqs: CscaConceptSummary[] = concept.prereq
    .map((p) => file.concepts.find((x) => x.id === p))
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .map((c) => ({ id: c.id, subject: c.subject, chapter: c.chapter, chapter_mn: c.chapter_mn, title_mn: c.title_mn, title_zh: c.title_zh, prereq: c.prereq }));
  const next = file.concepts[idx + 1];
  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <CscaConceptPlayer concept={concept} prereqs={prereqs} nextHref={next ? `/csca/${subject}/c/${next.id}` : null} mapHref={`/csca/${subject}/map`} />
    </MobileAppShell>
  );
}
