"use client";

import { useUiLocale } from "@/lib/i18n/ui-locale";
import { tr } from "@/lib/i18n/translate";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLearnerLanguageLessons } from "@/hooks/use-learner-language-lessons";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { MobileCard } from "@/components/mobile/mobile-card";
import { MobilePageHeader } from "@/components/mobile/mobile-page-header";
import { lessonPath, lessonTrainingPath } from "@/lib/content";
import { languageTrackShortLabel } from "@/lib/language-track";
import { isKoreanFlashcardVocabularyLesson } from "@/lib/lesson/korean-vocabulary-ui";
import {
  getLessonProgressMapSmart,
  type LessonStatus,
} from "@/lib/progress";
import type { LessonContent } from "@/types/lesson-content";

type Props = {
  allLessons: LessonContent[];
};

export function StudyAppView({ allLessons }: Props) {
  const locale = useUiLocale();
  const { lessons, trackLabel, ready, lang } = useLearnerLanguageLessons(allLessons);
  const [statusByLesson, setStatusByLesson] = useState<
    Record<string, LessonStatus>
  >({});

  useEffect(() => {
    async function load() {
      const ids = lessons.map((l) => l.id);
      if (ids.length === 0) return;
      const { byLesson } = await getLessonProgressMapSmart(ids);
      setStatusByLesson(byLesson);
    }
    void load();
  }, [lessons]);

  const completedCount = useMemo(
    () =>
      lessons.filter(
        (l) => (statusByLesson[l.id] ?? "not_started") === "completed"
      ).length,
    [lessons, statusByLesson]
  );
  const progressPercent =
    lessons.length > 0
      ? Math.round((completedCount / lessons.length) * 100)
      : 0;

  const progressLabel = lang ? languageTrackShortLabel(lang) : trackLabel;

  if (!ready) {
    return (
      <MobileAppShell activeTab="books" >
        <p className="py-16 text-center text-sm text-[var(--app-muted)]">
          Хичээл ачаалж байна...
        </p>
      </MobileAppShell>
    );
  }

  return (
    <MobileAppShell activeTab="books" >
      <MobilePageHeader
        title={tr(locale, "Хичээлүүд")}
        subtitle={trackLabel || "Хичээл, үгс"}
      />

      <div className="app-course-card mb-5 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/70">
          {progressLabel} явц
        </p>
        <p className="mt-1 text-2xl font-bold">{progressPercent}%</p>
        <p className="text-sm text-white/90">
          {completedCount}/{lessons.length} хичээл дууссан
        </p>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-white transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <Link href="/review" className="mb-5 block">
        <MobileCard className="flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-[var(--app-text)]">
              Миний үгийн сан
            </p>
            <p className="mt-0.5 text-xs text-[var(--app-muted)]">
              Сонгосон хэлний сурсан болон давтах үгс
            </p>
          </div>
          <span className="text-lg text-[var(--app-muted)]">›</span>
        </MobileCard>
      </Link>

      <Link href="/kanji" className="mb-5 block">
        <MobileCard className="flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-[var(--app-text)]">Үсэг · ханз</p>
            <p className="mt-0.5 text-xs text-[var(--app-muted)]">
              Ханз, ханз бичих дадлага
            </p>
          </div>
          <span className="text-lg text-[var(--app-muted)]">›</span>
        </MobileCard>
      </Link>

      <Link href="/library" className="mb-5 block">
        <MobileCard className="flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-[var(--app-text)]">Уншлагын сан</p>
            <p className="mt-0.5 text-xs text-[var(--app-muted)]">
              Зурагт ном, сонгодог, хэлц үг, жишээ өгүүлбэр
            </p>
          </div>
          <span className="text-lg text-[var(--app-muted)]">›</span>
        </MobileCard>
      </Link>

      <Link href="/writing" className="mb-5 block">
        <MobileCard className="flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-[var(--app-text)]">
              ✍️ {tr(locale, "Ханзны дэвтэр")}
            </p>
            <p className="mt-0.5 text-xs text-[var(--app-muted)]">
              {tr(locale, "Даалгаврын ханзаа оруулаад бичиж сур")}
            </p>
          </div>
          <span className="text-lg text-[var(--app-muted)]">›</span>
        </MobileCard>
      </Link>

      <section>
        <h2 className="mb-3 text-sm font-bold text-[var(--app-text)]">
          Хичээлийн бүлгүүд
        </h2>

        {lessons.length === 0 ? (
          <MobileCard className="text-center">
            <p className="text-sm text-[var(--app-muted)]">
              Энэ хэлний хичээл одоогоор байхгүй байна.
            </p>
            <Link href="/onboarding" className="app-btn-primary mt-3 inline-flex">
              Хэл сонгох
            </Link>
          </MobileCard>
        ) : (
          <MobileCard padding="sm" className="overflow-hidden !p-0">
            <div className="border-b border-[var(--app-border)] px-4 py-3">
              <p className="text-sm font-semibold text-[var(--app-text)]">
                Хичээл сонгох
              </p>
              <p className="text-xs text-[var(--app-muted)]">{trackLabel}</p>
            </div>
            <ul>
              {lessons.map((lesson) => {
                const status = statusByLesson[lesson.id] ?? "not_started";
                const progressStatusLabel =
                  status === "completed"
                    ? "Дууссан"
                    : status === "started"
                      ? "Яваж байна"
                      : `0/${lesson.quizCount || 10}`;
                const koreanFlashcard = isKoreanFlashcardVocabularyLesson(
                  lesson,
                  lesson.vocabulary
                );
                const startHref = koreanFlashcard
                  ? lessonTrainingPath(lesson.id)
                  : lessonPath(lesson.id);
                return (
                  <li key={lesson.id}>
                    <div className="app-menu-row flex-wrap gap-2 sm:flex-nowrap">
                      <Link href={lessonPath(lesson.id)} className="flex min-w-0 flex-1 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-xs font-bold text-emerald-700">
                          {Number(/-l(\d+)/.exec(lesson.id)?.[1] ?? 0) || "•"}
                        </span>
                        <span className="min-w-0 flex-1" translate="no">
                          <span className="block truncate font-semibold text-[var(--app-text)]">
                            {lesson.chineseTitle}
                          </span>
                          {locale === "zh" && lesson.chineseTitle ? null : (
                            <span className="block truncate text-xs text-[var(--app-muted)]">
                              {lesson.title}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {progressStatusLabel}
                        </span>
                      </Link>
                      <Link
                        href={startHref}
                        className="app-btn-primary shrink-0 px-4 py-2 text-sm"
                      >
                        Эхлэх
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </MobileCard>
        )}
      </section>
    </MobileAppShell>
  );
}
