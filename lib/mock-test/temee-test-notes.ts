/**
 * «Тэмээ багшийн тайлбар» — загвар шалгалтын асуулт бүрт Тэмээ багшийн нэмэлт:
 * `say` (асуултад яаж хандах), `trap` (урхи), `tip` (зөвлөгөө).
 * Агуулга: content/temee-test-notes/<TEST_ID>.json, түлхүүр нь q_no.
 * DB-ийн `tutor_note` дээр давхарлана (DB-д байгаа trap/tip-ийг дарахгүй).
 * ЗӨВХӨН сервер талд импортлоно — JSON client багцад орохгүй.
 */
import "server-only";
import M42601 from "@/content/temee-test-notes/M42601.json";
import M42602 from "@/content/temee-test-notes/M42602.json";
import M52601 from "@/content/temee-test-notes/M52601.json";
import M52602 from "@/content/temee-test-notes/M52602.json";
import M62601 from "@/content/temee-test-notes/M62601.json";
import M62602 from "@/content/temee-test-notes/M62602.json";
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

const NOTES: Record<string, Record<string, TemeeNote>> = {
  M42601: M42601 as Record<string, TemeeNote>,
  M42602: M42602 as Record<string, TemeeNote>,
  M52601: M52601 as Record<string, TemeeNote>,
  M52602: M52602 as Record<string, TemeeNote>,
  M62601: M62601 as Record<string, TemeeNote>,
  M62602: M62602 as Record<string, TemeeNote>,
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
        trapType: extra.trapType ?? q.tutor_note.trapType,
        again: extra.again ?? q.tutor_note.again,
      },
      target_lesson_id: q.target_lesson_id ?? extra.lesson ?? null,
    };
  });
}
