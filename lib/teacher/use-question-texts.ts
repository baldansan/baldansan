"use client";

import { useEffect, useMemo, useState } from "react";
import { getSetsByIds } from "@/lib/supabase/teacher-sets";
import { questionTextFor, setIdFromLessonId } from "@/lib/teacher-sets/types";

/**
 * Багшийн дэлгэцэд «Асуулт ex:6», «word:1994» гэсэн дотоод код биш, асуултын
 * жинхэнэ бичвэрийг харуулна. Сурагчийн «Миний алдаанууд»-ын ашигладаг
 * /api/review/mistake-context-оос (хичээлийн агуулгаас дугаараар нь хайдаг) авна.
 */

export type QuestionRef = { lessonId: string; questionId: string };

const keyOf = (r: QuestionRef) => `${r.lessonId}::${r.questionId}`;

export function useQuestionTexts(refs: QuestionRef[]): (r: QuestionRef) => string | null {
  const signature = useMemo(() => refs.map(keyOf).sort().join("|"), [refs]);
  const [texts, setTexts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!signature) return;
    let cancelled = false;
    const items = signature.split("|").map((k) => {
      const i = k.indexOf("::");
      return { lessonId: k.slice(0, i), questionId: k.slice(i + 2) };
    });
    void (async () => {
      // Багшийн өөрийн дасгалын асуултууд — багцаас нь шууд.
      const setRefs = items.filter((i) => setIdFromLessonId(i.lessonId));
      if (setRefs.length > 0) {
        try {
          const sets = await getSetsByIds(setRefs.map((i) => setIdFromLessonId(i.lessonId)!));
          const byId = new Map(sets.map((s) => [s.id, s]));
          const fromSets: Record<string, string> = {};
          for (const ref of setRefs) {
            const set = byId.get(setIdFromLessonId(ref.lessonId)!);
            const text = set ? questionTextFor(set, ref.questionId) : null;
            if (text) fromSets[keyOf(ref)] = text;
          }
          if (!cancelled && Object.keys(fromSets).length > 0) {
            setTexts((prev) => ({ ...prev, ...fromSets }));
          }
        } catch {
          /* бичвэргүй ч жагсаалт ажиллана */
        }
      }
      try {
        const res = await fetch("/api/review/mistake-context", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          contexts?: Record<string, { question: string | null } | null>;
        };
        const out: Record<string, string> = {};
        for (const [k, ctx] of Object.entries(json.contexts ?? {})) {
          const q = ctx?.question?.trim();
          if (!q) continue;
          out[k] = /::word:\d+$/.test(k) ? `Үг: ${q}` : q;
        }
        if (!cancelled) setTexts((prev) => ({ ...prev, ...out }));
      } catch {
        /* бичвэргүй ч жагсаалт ажиллана */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [signature]);

  // Солонгос хичээлийн алдаа: question_id нь асуултын бичвэр өөрөө (lib/korean/attempts.ts).
  return (r) => (r.lessonId.startsWith("ko:") ? r.questionId : (texts[keyOf(r)] ?? null));
}

/** Бичвэр олдоогүй үед дотоод кодын оронд харуулах энгийн нэр. */
export function fallbackQuestionLabel(questionId: string): string {
  if (questionId.startsWith("mock:")) return "Жинхэнэ шалгалтын асуулт";
  if (questionId.startsWith("word:")) return "Үгийн асуулт";
  if (questionId.startsWith("ex:")) return `Дасгалын ${questionId.replace(/^ex:(step:|t:)?/, "")}-р асуулт`;
  if (questionId.startsWith("quiz:")) return "Сорилын асуулт";
  if (questionId.startsWith("set:")) return "Багшийн дасгалын асуулт";
  return "Дүрмийн дасгал";
}

/** «hsk5» гэх мэт курсын кодыг хичээлийн нэрийн оронд гарахад уншигдахуйц болгоно. */
export function prettyLessonLabel(label: string): string {
  const t = label.trim();
  const m = /^hsk(\d)$/i.exec(t);
  if (m) return `HSK ${m[1]} үгийн сан`;
  // Загвар шалгалтын код: H40000, M12602, N4-01 …
  if (isMockTestId(t)) return `Загвар шалгалт ${t}`;
  return label;
}

/** Хичээл биш, загвар шалгалтын (mock_tests.id) код мөн үү. */
export function isMockTestId(id: string): boolean {
  return /^(?:[HM]\d{5}[A-Z]?|N\d-\d{2})$/.test(id.trim());
}
