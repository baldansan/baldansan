/**
 * «Тэмээ багшийн тайлбар» — загвар шалгалтын асуулт бүрт Тэмээ багшийн нэмэлт:
 * `say` (сэжүүр), `trap` + `trapType` (урхи), `tip`, `again` (ижил урхитай шинэ асуулт), `lesson`.
 * Агуулга: content/temee-test-notes/<TEST_ID>.json, түлхүүр нь q_no.
 * DB-ийн `tutor_note` дээр давхарлана (DB-д байгаа trap/tip-ийг дарахгүй).
 * ЗӨВХӨН сервер талд, тест бүрийн файлыг хэрэгтэй үед нь л (dynamic import) ачаална —
 * 100+ файл байгаа тул бүгдийг нэг дор импортлохгүй.
 */
import "server-only";
import type { MockTestQuestionRow } from "@/lib/mock-test/types";
import type { TutorAgain } from "@/lib/mock-test/tutor-note";

type TemeeNote = {
  say?: string;
  trap?: string;
  trapType?: string;
  tip?: string;
  again?: TutorAgain;
  /** Энэ асуултын түлхүүр үг гардаг хичээл (scripts/temee-test-notes/link_lessons.py). */
  lesson?: string;
};

type TemeeNotes = Record<string, TemeeNote>;

const cache = new Map<string, TemeeNotes | null>();

async function loadNotes(testId: string): Promise<TemeeNotes | null> {
  if (!/^[A-Za-z0-9]+$/.test(testId)) return null;
  if (cache.has(testId)) return cache.get(testId) ?? null;
  let notes: TemeeNotes | null = null;
  try {
    const mod = (await import(`@/content/temee-test-notes/${testId}.json`)) as { default: TemeeNotes };
    notes = mod.default;
  } catch {
    notes = null;
  }
  cache.set(testId, notes);
  return notes;
}

export async function withTemeeNotes(questions: MockTestQuestionRow[]): Promise<MockTestQuestionRow[]> {
  const ids = [...new Set(questions.map((q) => q.test_id))];
  const byTest = new Map<string, TemeeNotes | null>();
  await Promise.all(ids.map(async (id) => byTest.set(id, await loadNotes(id))));
  return questions.map((q) => {
    const extra = byTest.get(q.test_id)?.[String(q.q_no)];
    if (!extra || !q.tutor_note) return q;
    return {
      ...q,
      tutor_note: {
        ...q.tutor_note,
        say: extra.say ?? q.tutor_note.say,
        trap: q.tutor_note.trap ?? extra.trap,
        tip: q.tutor_note.tip ?? extra.tip,
        trapType: extra.trapType ?? q.tutor_note.trapType,
        again: extra.again ?? q.tutor_note.again,
      },
      target_lesson_id: q.target_lesson_id ?? extra.lesson ?? null,
    };
  });
}
