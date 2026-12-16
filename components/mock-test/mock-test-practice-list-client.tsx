"use client";

import { displayTestTitle } from "@/lib/mock-test/test-id-meta";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SKILL_LABELS_MN, type MockTestRow } from "@/lib/mock-test/types";
import { testLevelLabel } from "@/lib/mock-test/test-lang";

type Props = {
  tests: MockTestRow[];
  /** test_id → багшийн тайлбартай асуултын тоо («🎓 N/M тайлбартай»). */
  tutorCounts?: Record<string, number>;
  /** Ангийн нүүрээс ирэхэд тухайн түвшнийг шууд сонгоно (?level=N). */
  initialLevel?: number | null;
};

/** Түвшний товч: HSK 1–6 → тоогоор, TOPIK → 11 (I), 12 (II) гэж ялгаж хадгална. */
function levelKey(test: MockTestRow): number {
  return test.language === "ko" ? (test.hsk_level >= 2 ? 12 : 11) : test.hsk_level;
}
function levelKeyLabel(key: number): string {
  if (key === 11) return "TOPIK I";
  if (key === 12) return "TOPIK II";
  return key >= 7 ? "HSK 7–9" : `HSK ${key}`;
}

export function MockTestPracticeListClient({ tests, tutorCounts = {}, initialLevel }: Props) {
  const levels = useMemo(
    () => [...new Set(tests.map(levelKey))].sort((a, b) => a - b),
    [tests]
  );
  const [level, setLevel] = useState<number | null>(initialLevel ?? null);

  const shown = level == null ? tests : tests.filter((t) => levelKey(t) === level);

  return (
    <div className="bs-mtp-hub">
      <h1 className="bs-mtp-title">Шалгалтын дасгал</h1>
      <p className="bs-mtp-sub">
        Жинхэнэ HSK, TOPIK шалгалтын асуултууд — гэхдээ цаг хэмжихгүй. Хариулсан
        даруйд зөв хариулт, яагаад тэр болохыг нь шууд харуулна.
      </p>

      {tests.length === 0 ? (
        <p className="bs-mtp-note">
          Одоогоор шалгалт ороогүй байна. Админ хэсэгт шалгалт нэмсний дараа энд
          гарч ирнэ.
        </p>
      ) : null}

      {levels.length > 1 ? (
        <div className="bs-mtp-level-row">
          <button
            type="button"
            className={`bs-mtp-level${level == null ? " bs-mtp-level--on" : ""}`}
            onClick={() => setLevel(null)}
          >
            Бүгд
          </button>
          {levels.map((item) => (
            <button
              key={item}
              type="button"
              className={`bs-mtp-level${level === item ? " bs-mtp-level--on" : ""}`}
              onClick={() => setLevel(item)}
            >
              {levelKeyLabel(item)}
            </button>
          ))}
        </div>
      ) : null}

      <div className="bs-mtp-hub-list">
        {shown.map((test) => (
          <Link
            key={test.id}
            href={`/review/practice/${test.id}`}
            className="bs-mtp-hub-card"
          >
            <span className="bs-mtp-hub-level">{testLevelLabel(test)}</span>
            <span className="bs-mtp-hub-body">
              <span className="bs-mtp-hub-title">{displayTestTitle(test.id, test.title)}</span>
              <span className="bs-mtp-hub-meta">
                {test.total_questions} асуулт ·{" "}
                {test.sections
                  .map((section) => SKILL_LABELS_MN[section.skill] ?? section.skill)
                  .join(", ")}
              </span>
              {(tutorCounts[test.id] ?? 0) > 0 ? (
                <span className="bs-mtp-hub-tutor">
                  🎓 {tutorCounts[test.id]}/{test.total_questions} тайлбартай
                </span>
              ) : null}
            </span>
            <span className="bs-mtp-hub-chev" aria-hidden>
              ›
            </span>
          </Link>
        ))}
      </div>

      <div className="bs-mtp-note">
        Жинхэнэ цагтай шалгалт өгөхийг хүсвэл{" "}
        <Link href="/review/tests" className="bs-mtp-inline-link">
          HSK бэлтгэл
        </Link>{" "}
        хэсэг рүү ор.
      </div>
    </div>
  );
}
