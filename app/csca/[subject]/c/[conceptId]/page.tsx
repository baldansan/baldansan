import { notFound } from "next/navigation";
import { CscaConceptPlayer } from "@/components/csca/csca-concept-player";
import { CscaVisit } from "@/components/csca/csca-visit";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { cscaAllTerms, cscaSubject, loadCscaConcepts } from "@/lib/csca/load";
import type { CscaConceptSummary, CscaTerm } from "@/types/csca";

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
  // Хятад асуултын үгийг дардаг болгох толь: энэ ойлголт → хичээлийн бусад ойлголт → бүх хичээлийн үг.
  // Клиент рүү зөвхөн энэ ойлголтын асуултад гардаг үгсийг л явуулна.
  const text = [concept.example.q_zh, ...concept.drills.flatMap((d) => [d.q_zh, ...d.options])].join("\n");
  const termMap = new Map<string, CscaTerm>();
  const addTerm = (t: CscaTerm) => {
    if (!termMap.has(t.zh) && !/[…\s]/.test(t.zh) && text.includes(t.zh)) termMap.set(t.zh, { zh: t.zh, py: t.py, mn: t.mn, en: t.en });
  };
  concept.terms.forEach(addTerm);
  file.concepts.forEach((c) => c.terms.forEach(addTerm));
  (await cscaAllTerms()).forEach(addTerm);
  const terms = [...termMap.values()];
  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <CscaVisit
        subject={subject}
        href={`/csca/${subject}/c/${concept.id}`}
        title={concept.title_mn}
        conceptId={concept.id}
        nextHref={next ? `/csca/${subject}/c/${next.id}` : null}
        nextTitle={next?.title_mn ?? null}
      />
      <CscaConceptPlayer concept={concept} terms={terms} prereqs={prereqs} nextHref={next ? `/csca/${subject}/c/${next.id}` : null} mapHref={`/csca/${subject}/map`} />
    </MobileAppShell>
  );
}
