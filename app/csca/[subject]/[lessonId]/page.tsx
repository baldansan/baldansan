import { notFound } from "next/navigation";
import { CscaLessonPlayer } from "@/components/csca/csca-lesson-player";
import { CscaVisit } from "@/components/csca/csca-visit";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { cscaConceptIndex, cscaSubject, loadCscaLesson } from "@/lib/csca/load";

type Props = {
  params: Promise<{ subject: string; lessonId: string }>;
  searchParams: Promise<{ draft?: string }>;
};

export async function generateMetadata({ params, searchParams }: Props) {
  const { subject, lessonId } = await params;
  const { draft } = await searchParams;
  const lesson = await loadCscaLesson(subject, lessonId, { includeDraft: draft === "1" });
  return { title: lesson ? `${lesson.title_mn} — CSCA` : "Хичээл олдсонгүй" };
}

export default async function CscaLessonPage({ params, searchParams }: Props) {
  const { subject, lessonId } = await params;
  const { draft } = await searchParams;
  const includeDraft = draft === "1";
  const meta = cscaSubject(subject);
  const lesson = await loadCscaLesson(subject, lessonId, { includeDraft });
  if (!meta || !lesson) notFound();

  const q = includeDraft ? "?draft=1" : "";
  const index = meta.lessons.indexOf(lessonId);
  const nextId = index >= 0 ? meta.lessons[index + 1] : undefined;
  let nextHref: string | null = null;
  if (nextId) {
    const next = await loadCscaLesson(subject, nextId, { includeDraft });
    if (next) nextHref = `/csca/${subject}/${nextId}${q}`;
  }

  const conceptIndex = await cscaConceptIndex(subject);
  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      {includeDraft ? null : <CscaVisit subject={subject} href={`/csca/${subject}/${lessonId}`} title={lesson.title_mn} />}
      <CscaLessonPlayer lesson={lesson} backHref={`/csca/${subject}${q}`} nextHref={nextHref} conceptIndex={conceptIndex} />
    </MobileAppShell>
  );
}
