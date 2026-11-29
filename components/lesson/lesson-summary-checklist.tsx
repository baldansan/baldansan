"use client";

import { useEffect, useState } from "react";

/**
 * Номын 学习小结 — хичээлийн төгсгөлд сурагч өөрийгөө үнэлнэ.
 * Мөр бүрд 3 сонголт (номынх шиг): Асуудалгүй / Болж байна / Хичээх хэрэгтэй.
 * Сонголт энэ төхөөрөмж дээр хадгалагдана (localStorage).
 */
type Level = "ok" | "mid" | "weak";
const LEVELS: { id: Level; label: string; icon: string }[] = [
  { id: "ok", label: "Асуудалгүй", icon: "😊" },
  { id: "mid", label: "Болж байна", icon: "😐" },
  { id: "weak", label: "Хичээх хэрэгтэй", icon: "💪" },
];

export function LessonSummaryChecklist({
  lessonId,
  teacher,
  items,
}: {
  lessonId: string;
  teacher?: string;
  items: string[];
}) {
  const key = `lesson-summary-check:${lessonId}`;
  const [picked, setPicked] = useState<Record<number, Level>>({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) setPicked(JSON.parse(raw) as Record<number, Level>);
    } catch {
      /* хадгалалт байхгүй байж болно */
    }
  }, [key]);

  function pick(i: number, lv: Level) {
    const next = { ...picked, [i]: lv };
    setPicked(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* ok */
    }
  }

  const weak = items.filter((_, i) => picked[i] === "weak").length;
  const done = Object.keys(picked).length;

  return (
    <div className="bs-card">
      <div className="bs-label">
        <span className="bs-dot" />
        Сурсны дүгнэлт · 学习小结
      </div>
      {teacher ? (
        <p translate="no" className="mb-3 text-sm leading-6 text-[var(--bs-text,inherit)]">
          {teacher}
        </p>
      ) : null}
      <ol className="space-y-3">
        {items.map((text, i) => (
          <li key={text} className="rounded-2xl border border-[var(--app-border)] p-3">
            <p className="text-sm font-semibold leading-5">
              {i + 1}. {text}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {LEVELS.map((lv) => {
                const on = picked[i] === lv.id;
                return (
                  <button
                    key={lv.id}
                    type="button"
                    onClick={() => pick(i, lv.id)}
                    aria-pressed={on}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                      on
                        ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                        : "border-[var(--app-border)] bg-transparent text-[var(--app-muted)]"
                    }`}
                  >
                    {lv.icon} {lv.label}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      {done === items.length ? (
        <p className="mt-3 text-sm leading-5 text-[var(--app-muted)]">
          {weak === 0
            ? "Бүгд болж байна — дараагийн хичээл рүү орж болно."
            : `«Хичээх хэрэгтэй» ${weak} мөр байна — маргааш эхлээд тэрийгээ давтаарай.`}
        </p>
      ) : null}
    </div>
  );
}
