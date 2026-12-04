import "server-only";

import manifest from "@/content/csca/manifest.json";
import type { CscaLesson, CscaLessonSummary, CscaSubject, CscaSubjectMeta } from "@/types/csca";

const LESSON_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SUBJECTS = new Set<string>(["math", "physics", "chemistry", "likezhongwen"]);

export function cscaSubjects(): CscaSubjectMeta[] {
  return manifest.subjects as CscaSubjectMeta[];
}

export function cscaSubject(id: string): CscaSubjectMeta | null {
  if (!SUBJECTS.has(id)) return null;
  return (manifest.subjects as CscaSubjectMeta[]).find((s) => s.id === id) ?? null;
}

export function cscaExamDates(): string[] {
  return manifest.examDates;
}

/**
 * Хичээл бүр `content/csca/<subject>/<lessonId>.json` — нэрээр нь автоматаар.
 * `status: "draft"` зөвхөн `?draft=1` холбоосоор (эзэн шалгахад).
 */
export async function loadCscaLesson(
  subject: string,
  lessonId: string,
  options: { includeDraft?: boolean } = {}
): Promise<CscaLesson | null> {
  if (!SUBJECTS.has(subject) || !LESSON_ID.test(lessonId)) return null;
  try {
    const mod = (await import(`@/content/csca/${subject}/${lessonId}.json`)) as { default: unknown };
    const lesson = mod.default as CscaLesson;
    if (lesson?.id !== lessonId || lesson.subject !== subject) return null;
    if (lesson.status === "draft" && !options.includeDraft) return null;
    return lesson;
  } catch {
    return null;
  }
}

export async function cscaLessonSummaries(
  subject: CscaSubject,
  options: { includeDraft?: boolean } = {}
): Promise<CscaLessonSummary[]> {
  const meta = cscaSubject(subject);
  if (!meta) return [];
  const out: CscaLessonSummary[] = [];
  for (const id of meta.lessons) {
    const lesson = await loadCscaLesson(subject, id, options);
    if (!lesson) continue;
    out.push({
      id: lesson.id,
      subject: lesson.subject,
      title_mn: lesson.title_mn,
      title_zh: lesson.title_zh,
      status: lesson.status,
      termCount: lesson.terms.length,
      readerCount: lesson.reader.length,
      minutes: (lesson.teach.minutes ?? 8) + Math.ceil(lesson.reader.length * 1.5),
    });
  }
  return out;
}
