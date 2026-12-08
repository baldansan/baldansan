import "server-only";

import manifest from "@/content/csca/manifest.json";
import type { CscaConcept, CscaLesson, CscaLessonSummary, CscaSubject, CscaSubjectMeta } from "@/types/csca";

const LESSON_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SUBJECTS = new Set<string>(["math", "physics", "chemistry", "likezhongwen", "wenke"]);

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
    if (!lesson || lesson.bank) continue;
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

/** Тогтмол seed-тэй холилт (өдөр бүр өөр, нэг өдөрт бүгдэд ижил). */
function seededShuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type CscaDailyPick = {
  items: (CscaLesson["reader"][number] & { lessonId: string; lessonTitle: string; subject: CscaSubject })[];
  terms: CscaLesson["terms"];
};

/** «Өдрийн 5 томьёо» — бүх CSCA хичээлийн асуултаас өдөр бүр 5-ыг сонгоно. */
export async function pickCscaDaily(
  dayIndex: number,
  options: { includeDraft?: boolean; count?: number } = {}
): Promise<CscaDailyPick> {
  const count = options.count ?? 5;
  const pool: CscaDailyPick["items"] = [];
  const termMap = new Map<string, CscaLesson["terms"][number]>();
  for (const subj of cscaSubjects()) {
    for (const id of [...subj.lessons, ...(subj.bank ?? [])]) {
      const lesson = await loadCscaLesson(subj.id, id, options);
      if (!lesson) continue;
      for (const t of lesson.terms) if (!termMap.has(t.zh)) termMap.set(t.zh, t);
      for (const r of lesson.reader) {
        pool.push({ ...r, id: `${lesson.id}:${r.id}`, lessonId: lesson.id, lessonTitle: lesson.title_mn, subject: lesson.subject });
      }
    }
  }
  const items = seededShuffle(pool, dayIndex * 7919 + 17).slice(0, count);
  return { items, terms: [...termMap.values()] };
}

/** Цагтай шалгалтын асуултын сан — нэг хичээлийн бүх уншигчийн асуулт. */
export async function cscaExamPool(subject: CscaSubject, options: { includeDraft?: boolean; set?: string } = {}) {
  const meta = cscaSubject(subject);
  const pool: CscaDailyPick["items"] = [];
  if (!meta) return pool;
  const ids = options.set ? [options.set] : [...meta.lessons, ...(meta.bank ?? [])];
  for (const id of ids) {
    const lesson = await loadCscaLesson(subject, id, options);
    if (!lesson) continue;
    for (const r of lesson.reader) {
      pool.push({ ...r, id: `${lesson.id}:${r.id}`, lessonId: lesson.id, lessonTitle: lesson.title_mn, subject });
    }
  }
  return pool;
}

export type CscaTermEntry = CscaLesson["terms"][number] & {
  subject: CscaSubject;
  lessonId: string;
  lessonTitle: string;
};

/** Бүх хичээлийн нэр томьёо нэг жагсаалтад (ижил ханзыг нэгтгэнэ, эхний хичээл үлдэнэ). */
export async function cscaAllTerms(options: { includeDraft?: boolean } = {}): Promise<CscaTermEntry[]> {
  const seen = new Map<string, CscaTermEntry>();
  for (const s of cscaSubjects()) {
    for (const id of s.lessons) {
      const lesson = await loadCscaLesson(s.id, id, options);
      if (!lesson) continue;
      for (const t of lesson.terms) {
        if (seen.has(t.zh)) continue;
        seen.set(t.zh, { ...t, subject: s.id, lessonId: id, lessonTitle: lesson.title_mn });
      }
    }
  }
  return [...seen.values()];
}

export type CscaBankSummary = { id: string; title_mn: string; title_zh: string; exam_date?: string; count: number };

/** Жинхэнэ шалгалтын сангууд (огноогоор) — нэг хичээлийн. */
export async function cscaBankSummaries(subject: CscaSubject, options: { includeDraft?: boolean } = {}): Promise<CscaBankSummary[]> {
  const meta = cscaSubject(subject);
  if (!meta) return [];
  const out: CscaBankSummary[] = [];
  for (const id of meta.bank ?? []) {
    const lesson = await loadCscaLesson(subject, id, options);
    if (!lesson) continue;
    out.push({ id, title_mn: lesson.title_mn, title_zh: lesson.title_zh, exam_date: lesson.exam_date, count: lesson.reader.length });
  }
  return out.sort((a, b) => (b.exam_date ?? "").localeCompare(a.exam_date ?? ""));
}

export type CscaConceptFile = {
  subject: CscaSubject;
  chapters: { id: string; title_mn: string; title_zh: string }[];
  concepts: CscaConcept[];
};

/** Хичээлийн ойлголтын газрын зураг — content/csca/concepts/<subject>.json (байхгүй бол null). */
export async function loadCscaConcepts(subject: string): Promise<CscaConceptFile | null> {
  if (!SUBJECTS.has(subject)) return null;
  try {
    const mod = (await import(`@/content/csca/concepts/${subject}.json`)) as { default: unknown };
    const file = mod.default as CscaConceptFile;
    if (file?.subject !== subject) return null;
    return file;
  } catch {
    return null;
  }
}

export async function loadCscaConcept(subject: string, id: string): Promise<CscaConcept | null> {
  const file = await loadCscaConcepts(subject);
  return file?.concepts.find((c) => c.id === id) ?? null;
}

/** Ойлголтын id → монгол нэр (буруу хариултын доорх чипэнд). */
export async function cscaConceptIndex(subject: string): Promise<{ subject: string; titles: Record<string, string> } | undefined> {
  const file = await loadCscaConcepts(subject);
  if (!file || file.concepts.length === 0) return undefined;
  const titles: Record<string, string> = {};
  for (const c of file.concepts) titles[c.id] = c.title_mn;
  return { subject, titles };
}
