"use client";

import { useEffect, useState } from "react";
import { courseIntro } from "@/lib/course-intro";
import { temeePoseSrc } from "@/lib/temee/poses";
import { CoursePassportPanel } from "@/components/mobile/course-passport-panel";

/**
 * Курсын хуудасны дээр гарах «Оршил» карт — Тэмээ багш номыг танилцуулна.
 * Эхний удаа дэлгэрэнгүй нээлттэй; хэрэглэгч хаасан бол дараагийн удаа
 * зөвхөн нэг мөр толгой харагдаж, дарвал дахин нээгдэнэ.
 */
export function CourseIntroCard({ courseId }: { courseId: string }) {
  const intro = courseIntro(courseId);
  const storageKey = `course-intro-collapsed:${courseId}`;
  const [open, setOpen] = useState(true);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey) === "1") setOpen(false);
    } catch {
      /* localStorage хаалттай байж болно */
    }
  }, [storageKey]);

  if (!intro) return null;

  function toggle() {
    const next = !open;
    setOpen(next);
    try {
      window.localStorage.setItem(storageKey, next ? "0" : "1");
    } catch {
      /* хадгалахгүй ч болно */
    }
  }

  return (
    <div className="app-card mb-4 overflow-hidden p-0">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={temeePoseSrc("teach")}
          alt=""
          width={44}
          height={44}
          className="h-11 w-11 shrink-0 rounded-full object-cover"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold text-[var(--app-text)]">{intro.title}</span>
          <span className="block text-xs text-[var(--app-muted)]">
            {open ? "Тэмээ багшийн оршил · хураах" : "Тэмээ багшийн оршил · нээх"}
          </span>
        </span>
        <span className="text-[var(--app-muted)]" aria-hidden>
          {open ? "▴" : "▾"}
        </span>
      </button>

      {open ? (
        <div className="border-t border-[var(--app-border)] px-4 pb-4 pt-3">
          <p className="text-sm leading-6 text-[var(--app-text)]">{intro.greeting}</p>

          <ul className="mt-3 space-y-2">
            {intro.facts.map((f) => (
              <li key={f.text} className="flex gap-2 text-sm leading-5 text-[var(--app-text)]">
                <span className="shrink-0" aria-hidden>
                  {f.icon}
                </span>
                <span>{f.text}</span>
              </li>
            ))}
          </ul>

          <CoursePassportPanel courseId={courseId} />

          <p className="mt-4 text-xs font-extrabold uppercase tracking-wide text-[var(--app-muted)]">
            Хичээл бүр ингэж явна
          </p>
          <ol className="mt-1.5 space-y-1">
            {intro.flow.map((step, i) => (
              <li key={step} className="flex gap-2 text-sm leading-5 text-[var(--app-text)]">
                <span className="w-5 shrink-0 text-right font-bold text-[var(--app-primary)]">{i + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <p className="mt-4 text-xs font-extrabold uppercase tracking-wide text-[var(--app-muted)]">
            Тэмээ багшийн зөвлөгөө
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {intro.tips.map((t) => (
              <li key={t} className="flex gap-2 text-sm leading-5 text-[var(--app-text)]">
                <span className="shrink-0 text-[var(--app-primary)]" aria-hidden>
                  ✓
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ul>

          {intro.next ? (
            <p className="mt-4 rounded-xl bg-[var(--app-primary-light)] px-3 py-2 text-xs leading-5 text-[var(--app-text)]">
              {intro.next}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
