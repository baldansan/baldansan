"use client";

import Link from "next/link";
import { useMemo } from "react";
import { WEAK_SPOT_AREA_LABELS } from "@/lib/analytics/weak-spots";
import type { ClassInsights } from "@/lib/teacher/class-insights";
import type { HanziSummary } from "@/lib/teacher/hanzi-summary";
import {
  fallbackQuestionLabel,
  isMockTestId,
  prettyLessonLabel,
  useQuestionTexts,
} from "@/lib/teacher/use-question-texts";

type Props = {
  classroomId: string;
  insights: ClassInsights;
  /** null = 128 ажиллаагүй (ханзны мөр гарахгүй). */
  hanzi: Map<string, HanziSummary> | null;
  /** Жишээ ангид даалгавар өгөх товч нуугдана. */
  readOnly?: boolean;
};

function shorten(text: string, n = 90): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/**
 * «Өнөөдөр» самбарын товч хэсэг: анги юун дээр хамгийн их алдаж байна, түүнд ямар
 * дасгал өгөх вэ. Дэлгэрэнгүй нь ангийн «Сул тал», «Алдсан асуултууд» табд.
 */
export function ClassMistakesSummary({ classroomId, insights, hanzi, readOnly = false }: Props) {
  const areas = useMemo(
    () =>
      insights.areas
        .filter((a) => a.wrong > 0 && a.area !== "mistake_review")
        .sort((a, b) => b.wrong - a.wrong)
        .slice(0, 3),
    [insights.areas]
  );
  const missed = useMemo(() => insights.missed.slice(0, 3), [insights.missed]);
  const missing = useMemo(
    () =>
      missed.filter((q) => !q.text).map((q) => ({ lessonId: q.lessonId, questionId: q.questionId })),
    [missed]
  );
  const textOf = useQuestionTexts(missing);

  const hanziLine = useMemo(() => {
    if (!hanzi) return null;
    const rows = [...hanzi.values()].filter((h) => h.charsWritten > 0);
    if (rows.length === 0) return { writers: 0, avgWritten: 0, avgMemorized: 0 };
    const sum = (f: (h: HanziSummary) => number) => rows.reduce((n, h) => n + f(h), 0);
    return {
      writers: rows.length,
      avgWritten: Math.round(sum((h) => h.charsWritten) / rows.length),
      avgMemorized: Math.round(sum((h) => h.memorized) / rows.length),
    };
  }, [hanzi]);

  if (areas.length === 0 && missed.length === 0 && !hanziLine) return null;

  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-slate-200" aria-label="Анги юун дээр алдаж байна">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900">Анги юун дээр алдаж байна</h2>
        {readOnly ? null : (
          <Link
            href={`/teacher/classes/${classroomId}?tab=weak`}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Дэлгэрэнгүй →
          </Link>
        )}
      </div>

      {areas.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">
          Сурагчид дасгал ажилласны дараа энд гарна.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-slate-100">
          {areas.map((a) => {
            const label = WEAK_SPOT_AREA_LABELS[a.area];
            // «hsk5» мэт курсын код нь хичээл биш (үгийн сангийн тоглоом) — хичээл болгож өгөхгүй.
            const lessonId =
              a.suggestedLessonId &&
              !/^hsk\d$/i.test(a.suggestedLessonId) &&
              !isMockTestId(a.suggestedLessonId)
                ? a.suggestedLessonId
                : null;
            const mockId =
              a.suggestedLessonId && isMockTestId(a.suggestedLessonId) ? a.suggestedLessonId : null;
            const lesson = lessonId
              ? prettyLessonLabel(insights.lessonTitles[lessonId] ?? lessonId)
              : null;
            const wrongPct = Math.round((a.wrong / Math.max(1, a.total)) * 100);
            const href =
              `/teacher/assignments/new?classroom=${classroomId}` +
              (lessonId ? `&lesson=${encodeURIComponent(lessonId)}` : "");
            return (
              <li key={a.area} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block text-sm font-semibold text-slate-900">{label}</span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-100">
                      <span
                        className="block h-full rounded-full bg-red-400"
                        style={{ width: `${wrongPct}%` }}
                      />
                    </span>
                    <span className="text-xs tabular-nums text-slate-500">
                      {a.total} хариултаас {a.wrong} буруу
                      {a.weakStudents.length > 0 ? ` · ${a.weakStudents.length} сурагч сул` : ""}
                    </span>
                  </span>
                  {lesson ? (
                    <span className="mt-1 block truncate text-xs text-slate-500">
                      Хамгийн их алдсан хичээл: <span translate="no">{lesson}</span>
                    </span>
                  ) : mockId ? (
                    <span className="mt-1 block truncate text-xs text-slate-500">
                      Хамгийн их алдсан нь: <span translate="no">{prettyLessonLabel(mockId)}</span>
                    </span>
                  ) : null}
                </span>
                {readOnly ? null : (
                  <Link
                    href={href}
                    className="shrink-0 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    {lesson ? "Энэ хичээлийг давтуулах" : "Ангид дасгал өгөх"}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {missed.length > 0 ? (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <p className="text-xs font-semibold text-slate-500">Хамгийн олон сурагч алдсан асуулт</p>
          <ul className="mt-1 flex flex-col gap-1.5">
            {missed.map((q) => (
              <li key={`${q.lessonId}-${q.questionId}`} className="flex items-baseline gap-2 text-sm">
                <span className="shrink-0 text-xs font-bold tabular-nums text-red-600">
                  {q.wrong}/{q.attempts}
                </span>
                <span className="min-w-0 flex-1 truncate text-slate-800" translate="no">
                  {shorten(q.text ?? textOf(q) ?? fallbackQuestionLabel(q.questionId))}
                </span>
              </li>
            ))}
          </ul>
          {readOnly ? null : (
            <Link
              href={`/teacher/classes/${classroomId}?tab=missed`}
              className="mt-2 inline-block text-xs font-semibold text-emerald-700 hover:underline"
            >
              Бүх алдсан асуулт, «Давтуулах» →
            </Link>
          )}
        </div>
      ) : null}

      {hanziLine ? (
        <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-700">
          <span className="font-semibold text-slate-900">Ханз бичих:</span>{" "}
          {hanziLine.writers === 0
            ? "энэ ангиас хэн ч ханз бичээгүй байна."
            : `${hanziLine.writers} сурагч бичиж байна — дунджаар ${hanziLine.avgWritten} ханз бичиж, ${hanziLine.avgMemorized}-г цээжилсэн.`}
        </p>
      ) : null}
    </section>
  );
}
