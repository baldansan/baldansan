"use client";

import { useEffect, useMemo, useState } from "react";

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
        if (!cancelled) setTexts(out);
      } catch {
        /* бичвэргүй ч жагсаалт ажиллана */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [signature]);

  return (r) => texts[keyOf(r)] ?? null;
}

/** Бичвэр олдоогүй үед дотоод кодын оронд харуулах энгийн нэр. */
export function fallbackQuestionLabel(questionId: string): string {
  if (questionId.startsWith("mock:")) return "Жинхэнэ шалгалтын асуулт";
  if (questionId.startsWith("word:")) return "Үгийн асуулт";
  if (questionId.startsWith("ex:")) return `Дасгалын ${questionId.replace(/^ex:(step:)?/, "")}-р асуулт`;
  if (questionId.startsWith("quiz:")) return "Сорилын асуулт";
  return "Дүрмийн дасгал";
}

/** «hsk5» гэх мэт курсын кодыг хичээлийн нэрийн оронд гарахад уншигдахуйц болгоно. */
export function prettyLessonLabel(label: string): string {
  const m = /^hsk(\d)$/i.exec(label.trim());
  return m ? `HSK ${m[1]} үгийн сан` : label;
}
