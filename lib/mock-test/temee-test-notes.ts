/**
 * «Тэмээ багшийн тайлбар» — загвар шалгалтын асуулт бүрт Тэмээ багшийн нэмэлт:
 * `say` (асуултад яаж хандах), `trap` (урхи), `tip` (зөвлөгөө).
 * Агуулга: content/temee-test-notes/<TEST_ID>.json, түлхүүр нь q_no.
 * DB-ийн `tutor_note` дээр давхарлана (DB-д байгаа trap/tip-ийг дарахгүй).
 * ЗӨВХӨН сервер талд импортлоно — JSON client багцад орохгүй.
 */
import "server-only";
import M42601 from "@/content/temee-test-notes/M42601.json";
import type { MockTestQuestionRow } from "@/lib/mock-test/types";

type TemeeNote = { say?: string; trap?: string; tip?: string };

const NOTES: Record<string, Record<string, TemeeNote>> = {
  M42601,
};

export function withTemeeNotes(questions: MockTestQuestionRow[]): MockTestQuestionRow[] {
  return questions.map((q) => {
    const extra = NOTES[q.test_id]?.[String(q.q_no)];
    if (!extra || !q.tutor_note) return q;
    return {
      ...q,
      tutor_note: {
        ...q.tutor_note,
        say: extra.say ?? q.tutor_note.say,
        trap: q.tutor_note.trap ?? extra.trap,
        tip: q.tutor_note.tip ?? extra.tip,
      },
    };
  });
}
