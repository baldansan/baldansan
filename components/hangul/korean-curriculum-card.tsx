"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { curriculumCourseLabel, type MyCurriculumClass } from "@/lib/classroom/types";
import { lessonPath } from "@/lib/content";
import { koreanBookFromCourseId } from "@/lib/korean/keys";

/**
 * Солонгос нүүр: ангийн заавал хөтөлбөр (багш солонгос ном сонгосон анги бүрд нэг карт).
 * Хятад нүүрний «Ангийн хөтөлбөр» карттай адил үүрэгтэй; хятад номын хөтөлбөр энд гарахгүй.
 * Ангигүй, хөтөлбөргүй, нэвтрээгүй бол юу ч харуулахгүй.
 */
export function KoreanCurriculumCard({ loggedIn }: { loggedIn: boolean }) {
  const [classes, setClasses] = useState<MyCurriculumClass[]>([]);

  useEffect(() => {
    if (!loggedIn) return;
    let alive = true;
    void (async () => {
      try {
        const { getMyCurriculum } = await import("@/lib/supabase/curriculum");
        const { data } = await getMyCurriculum();
        if (!alive || !data) return;
        setClasses(
          data.classes.filter(
            (c) => c.totalCount > 0 && (koreanBookFromCourseId(c.courseId) || c.lessons.some((l) => l.lessonId.startsWith("ko:")))
          )
        );
      } catch {
        /* хөтөлбөр уншигдаагүй бол карт гарахгүй */
      }
    })();
    return () => {
      alive = false;
    };
  }, [loggedIn]);

  if (classes.length === 0) return null;

  return (
    <div className="my-3 flex flex-col gap-3">
      {classes.map((c) => {
        const done = c.nextLessonId == null;
        return (
          <Link
            key={c.classroomId}
            href={c.nextLessonId ? lessonPath(c.nextLessonId) : "/my-assignments"}
            className="block rounded-3xl bg-white p-4 shadow-sm ring-1 ring-emerald-200"
          >
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">📚 Ангийн хөтөлбөр</p>
              <p className="text-sm font-bold text-emerald-700">
                {c.completedCount}/{c.totalCount}
              </p>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              <span translate="no">{c.classroomName}</span>
              {c.courseId ? <span className="text-slate-500"> · {curriculumCourseLabel(c.courseId)}</span> : null}
            </p>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={c.totalCount}
              aria-valuenow={c.completedCount}
            >
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${c.percent}%` }} />
            </div>
            <p className="mt-2 text-sm text-slate-700">
              {done ? (
                "🎉 Заавал хичээлүүдээ бүгдийг дуусгасан!"
              ) : (
                <>
                  <span className="font-semibold text-emerald-700">Дараагийн → </span>
                  <span lang="ko" translate="no">
                    {c.nextLessonTitle}
                  </span>
                </>
              )}
            </p>
          </Link>
        );
      })}
    </div>
  );
}
