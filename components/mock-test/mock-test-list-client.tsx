"use client";

import { describeTestId, displayTestTitle, isHsk30TestId } from "@/lib/mock-test/test-id-meta";
import { describeTopikId, type MockTestLanguage } from "@/lib/mock-test/test-lang";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { useActiveHskLevelOptional } from "@/components/providers/active-hsk-level-provider";
import { SKILL_LABELS_MN, type MockTestRow } from "@/lib/mock-test/types";
import type { MockTestLatestScore } from "@/lib/supabase/mock-tests-server";
import { fetchCompletedLessonCountForLevelClient } from "@/lib/supabase/mock-tests-client";
import { temeePoseSrc } from "@/lib/temee/poses";
import { getStudyLang } from "@/components/lang/study-lang";

/** Анхан шатныхан (HSK 1–3) шалгалтад орохоос өмнө ядаж хэдэн хичээл үзсэн байвал зохих вэ. */
const READY_LESSONS = 5;

type Props = {
  tests: MockTestRow[];
  latestScores?: Record<string, MockTestLatestScore>;
  /** Давтах hub дотор — shell/back linkгүй */
  embedded?: boolean;
};

const SKILL_ORDER = ["listening", "reading", "writing"] as const;

const SKILL_ICONS: Record<string, TablerIconName> = {
  listening: "headphones",
  reading: "book",
  writing: "pencil",
};

type TablerIconName =
  | "clock"
  | "list-numbers"
  | "headphones"
  | "book"
  | "pencil";

function TablerIcon({ name }: { name: TablerIconName }) {
  const paths: Record<TablerIconName, ReactNode> = {
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 3" />
      </>
    ),
    "list-numbers": (
      <>
        <path d="M11 6h9" />
        <path d="M11 12h9" />
        <path d="M11 18h9" />
        <path d="M4 6h1v4" />
        <path d="M4 10h2" />
        <path d="M6 18h-2" />
        <path d="M5 18v-6h-1l1-2h2" />
      </>
    ),
    headphones: (
      <>
        <path d="M4 13a8 8 0 0 1 16 0" />
        <path d="M4 13v4a2 2 0 0 0 2 2h1v-7a2 2 0 0 0-2-2" />
        <path d="M20 13v4a2 2 0 0 1-2 2h-1v-7a2 2 0 0 1 2-2" />
      </>
    ),
    book: (
      <>
        <path d="M3 19a9 9 0 0 1 9 0" />
        <path d="M12 19a9 9 0 0 0 9 0" />
        <path d="M12 5v14" />
        <path d="M5 7a7 7 0 0 1 14 0" />
      </>
    ),
    pencil: (
      <>
        <path d="M4 20h4l10.5-10.5a2.828 2.828 0 1 0-4-4l-10.5 10.5v4" />
        <path d="M13.5 6.5l4 4" />
      </>
    ),
  };

  return (
    <svg
      className="bs-mt-chip-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {paths[name]}
    </svg>
  );
}

function skillKeysForTest(test: MockTestRow): string[] {
  const present = new Set(test.sections.map((s) => s.skill));
  return SKILL_ORDER.filter((sk) => present.has(sk));
}

export function MockTestListClient({
  tests,
  latestScores = {},
  embedded = false,
}: Props) {
  // Хэл: HSK (zh) / TOPIK (ko). TOPIK тест байвал дээд талд таб гарна.
  const hasKo = tests.some((t) => t.language === "ko");
  const hasZh = tests.some((t) => t.language !== "ko");
  const [lang, setLang] = useState<MockTestLanguage>(hasZh ? "zh" : "ko");
  // Нэг хүн = нэг хэл: сурах хэлээ сонгосон хүнд зөвхөн тэр хэлний шалгалт (HSK|TOPIK таб байхгүй);
  // ?lang= нь зөвхөн шууд холбоосоор ирэхэд.
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (!hasKo || !hasZh) return;
    const q = new URLSearchParams(window.location.search).get("lang");
    const mine = getStudyLang();
    if (q === "ko" || q === "zh") setLang(q);
    else if (mine) setLang(mine);
    setLocked(Boolean(mine) && (q === null || q === mine));
  }, [hasKo, hasZh]);
  const isKo = lang === "ko";
  const langTests = tests.filter((t) => (t.language === "ko") === isKo);

  // HSK 3.0 (шинэ бүтэц, 2026-) / HSK 2.0 (хуучин 真题) — хоёр ангилал (зөвхөн HSK).
  const has30 = langTests.some((t) => isHsk30TestId(t.id));
  const has20 = langTests.some((t) => !isHsk30TestId(t.id));
  const [standard, setStandard] = useState<"3.0" | "2.0">(has30 ? "3.0" : "2.0");
  const shown = isKo ? langTests : langTests.filter((t) => (standard === "3.0") === isHsk30TestId(t.id));

  const byLevel = shown.reduce<Record<number, MockTestRow[]>>((acc, t) => {
    const lvl = t.hsk_level;
    if (!acc[lvl]) acc[lvl] = [];
    acc[lvl].push(t);
    return acc;
  }, {});

  const levels = Object.keys(byLevel)
    .map(Number)
    .sort((a, b) => a - b);

  // Нэг л түвшин нээлттэй — анхдагч нь хэрэглэгчийн идэвхтэй HSK түвшин.
  const active = useActiveHskLevelOptional();
  // undefined = хэрэглэгч хараахан сонгоогүй → идэвхтэй түвшин нээлттэй.
  const [chosen, setChosen] = useState<number | null | undefined>(undefined);
  const defaultLevel =
    active?.hydrated && typeof active.level === "number" && byLevel[active.level] ? active.level : null;
  const openLevel = chosen === undefined ? defaultLevel : chosen;
  const setOpenLevel = (v: number | null) => setChosen(v);

  // Анхан шатны түвшин нээгдэхэд тухайн түвшний дуусгасан хичээлийн тоог нэг удаа асууна.
  const [lessonsDone, setLessonsDone] = useState<Record<number, number | null>>({});
  useEffect(() => {
    if (isKo || openLevel == null || openLevel > 3 || openLevel in lessonsDone) return;
    let alive = true;
    const lvl = openLevel;
    void fetchCompletedLessonCountForLevelClient(lvl).then((n) => {
      if (alive) setLessonsDone((prev) => ({ ...prev, [lvl]: n }));
    });
    return () => {
      alive = false;
    };
  }, [openLevel, lessonsDone]);

  const listBody = (
    <>
      {!embedded ? (
        <Link href="/games" className="bs-mem-back">
          ← Тоглоом
        </Link>
      ) : null}
      <h1 className={`bs-mt-title ${embedded ? "bs-mt-title--embedded" : "mt-3"}`}>
        {isKo ? "TOPIK загвар шалгалт" : "HSK загвар шалгалт"}
      </h1>
      <p className="bs-mt-sub">Түвшнээ сонгоод шалгалтаа эхлүүл.</p>

      {hasKo && hasZh && !locked ? (
        <div className="bs-mt-std" role="tablist" aria-label="Хэл">
          <button
            type="button"
            role="tab"
            aria-selected={!isKo}
            className={`bs-mt-std-btn${!isKo ? " bs-mt-std-btn--on" : ""}`}
            onClick={() => { setLang("zh"); setChosen(undefined); }}
          >
            HSK <span className="bs-mt-std-tag">хятад</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isKo}
            className={`bs-mt-std-btn${isKo ? " bs-mt-std-btn--on" : ""}`}
            onClick={() => { setLang("ko"); setChosen(undefined); }}
          >
            TOPIK <span className="bs-mt-std-tag">солонгос</span>
          </button>
        </div>
      ) : null}

      {!isKo && has30 && has20 ? (
        <div className="bs-mt-std" role="tablist" aria-label="Шалгалтын бүтэц">
          <button
            type="button"
            role="tab"
            aria-selected={standard === "3.0"}
            className={`bs-mt-std-btn${standard === "3.0" ? " bs-mt-std-btn--on" : ""}`}
            onClick={() => { setStandard("3.0"); setChosen(undefined); }}
          >
            HSK 3.0 <span className="bs-mt-std-tag">шинэ бүтэц</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={standard === "2.0"}
            className={`bs-mt-std-btn${standard === "2.0" ? " bs-mt-std-btn--on" : ""}`}
            onClick={() => { setStandard("2.0"); setChosen(undefined); }}
          >
            HSK 2.0 <span className="bs-mt-std-tag">хуучин 真题</span>
          </button>
        </div>
      ) : null}
      <p className="bs-mt-std-note">
        {isKo
          ? "Албан ёсны TOPIK шалгалтын асуултууд (한국어능력시험 기출문제): цаг хэмжинэ, жинхэнэ бичлэгтэй, оноо, түвшин автоматаар бодогдоно, монгол тайлбартай."
          : standard === "3.0"
          ? "2026 оны 12-р сараас авах шинэ хэлбэрийн 全真模拟 загвар шалгалтууд: цаг хэмжинэ, аудиотой, оноо автоматаар бодогдоно, монгол тайлбартай."
          : "Хуучин бүтцийн албан ёсны 真题 — бодит шалгалтын асуултууд, монгол тайлбартай."}
      </p>

      {shown.length === 0 ? (
        <div className="bs-mt-card mt-4">
          <p className="bs-mt-card-title">Тест олдсонгүй</p>
        </div>
      ) : (
        <div className="bs-mt-levels">
          {levels.map((lvl) => {
            const levelTests = [...byLevel[lvl]].sort((a, b) => b.id.localeCompare(a.id));
            const doneCount = levelTests.filter((t) => latestScores[t.id]).length;
            const open = openLevel === lvl;
            return (
              <section key={lvl} className={`bs-mt-level${open ? " bs-mt-level--open" : ""}`}>
                <button
                  type="button"
                  className="bs-mt-level-head"
                  onClick={() => setOpenLevel(open ? null : lvl)}
                  aria-expanded={open}
                >
                  <span className="bs-mt-level-badge">{isKo ? (lvl >= 2 ? "TOPIK II" : "TOPIK I") : lvl >= 7 ? "HSK 7–9" : `HSK ${lvl}`}</span>
                  <span className="bs-mt-level-meta">
                    {levelTests.length} шалгалт
                    {doneCount ? ` · ${doneCount} өгсөн` : ""}
                  </span>
                  <span className="bs-mt-level-chev" aria-hidden>{open ? "▾" : "▸"}</span>
                </button>

                {open ? (
                  <div className="bs-mt-rows">
                    {!isKo && lvl <= 3 && active?.level === lvl && typeof lessonsDone[lvl] === "number" && (lessonsDone[lvl] as number) < READY_LESSONS ? (
                      <div className="bs-mt-ready">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={temeePoseSrc("teach", "sm")} alt="" className="bs-mt-ready-img" />
                        <div className="bs-mt-ready-body">
                          <p className="bs-mt-ready-title">Тэмээ багшийн зөвлөгөө</p>
                          <p className="bs-mt-ready-text">
                            {lessonsDone[lvl] === 0
                              ? `Чи HSK ${lvl}-ийн хичээлээ хараахан эхлээгүй байна.`
                              : `Чи HSK ${lvl}-ийн ${lessonsDone[lvl]} хичээл үзсэн байна.`}{" "}
                            Шалгалт бол сурсан зүйлээ хэмждэг газар. Эхлээд ядаж {READY_LESSONS} хичээл үзчихвэл асуултын
                            үгс танил болж, оноо чинь хамаагүй дээр гарна. Одоо л туршиж үзмээр байвал «Дасгал» товчоор ор,
                            тэнд асуулт бүрийг би хамт тайлбарлаж өгнө.
                          </p>
                          <Link href="/library" className="bs-mt-ready-link">
                            Хичээл рүү очих →
                          </Link>
                        </div>
                      </div>
                    ) : null}
                    {levelTests.map((test) => {
                      const meta = describeTestId(test.id);
                      const topik = describeTopikId(test.id);
                      const latest = latestScores[test.id];
                      const skillKeys = skillKeysForTest(test);
                      const href = embedded ? `/test/${test.id}?from=review` : `/test/${test.id}?from=test`;
                      return (
                        <div key={test.id} className="bs-mt-row">
                          <Link href={href} className="bs-mt-row-main">
                            <span className="bs-mt-row-title">
                              {topik
                                ? `Жинхэнэ ${topik.label}${skillKeys.includes("listening") ? "" : " · сонсголгүй"}`
                                : meta?.isSample
                                ? "Албан загвар (样卷)"
                                : meta
                                  ? meta.standard === "HSK 3.0"
                                    ? `Загвар шалгалт №${meta.serial}`
                                    : meta.label
                                  : displayTestTitle(test.id, test.title).replace(/^HSK \d(?:[–-]\d)?\s*·\s*/, "") || test.id}
                            </span>
                            <span className="bs-mt-row-meta">
                              {test.time_limit_min} мин · {test.total_questions} асуулт ·{" "}
                              {skillKeys.map((sk) => (
                                <TablerIcon key={sk} name={SKILL_ICONS[sk] ?? "book"} />
                              ))}
                            </span>
                          </Link>
                          {latest ? (
                            <Link
                              href={`/test/${test.id}/attempt/${latest.attemptId}`}
                              className="bs-mt-row-score"
                            >
                              {Math.round(latest.rawScore)}/{Math.round(latest.maxScore)}
                            </Link>
                          ) : null}
                          <Link href={`/review/practice/${test.id}`} className="bs-mt-row-practice" aria-label="Дасгал горим">
                            Дасгал
                          </Link>
                          <Link href={href} className="bs-mt-play-btn" aria-label={`${test.id} эхлүүлэх`}>
                            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                              <path d="M9 7.5v9l7.5-4.5L9 7.5z" />
                            </svg>
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </>
  );

  if (embedded) {
    return <div className="bs-mt-list">{listBody}</div>;
  }

  return (
    <MobileAppShell
      activeTab="games"
      showBottomNav
      mainClassName=" px-0 pb-8"
    >
      <div className="bs-mt-list px-4">{listBody}</div>
    </MobileAppShell>
  );
}
