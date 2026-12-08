"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readLocalSnapshot } from "@/lib/cache/local-snapshot";
import { CourseCover } from "@/components/courses/course-cover";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { MobilePageHeader } from "@/components/mobile/mobile-page-header";
import { getLessonProgressMapSmart } from "@/lib/progress";

export type BooksTabEntry = {
  key: string;
  chipId: string;
  series: "standard" | "fazhan" | "yct";
  label: string;
  title: string;
  coverUrl: string | null;
  available: boolean;
  lessonCount: number;
  lessonIds: string[];
  href: string;
};

type Props = {
  standard: BooksTabEntry[];
  fazhan: BooksTabEntry[];
  yct: BooksTabEntry[];
};

type SectionKey = "xinhsk" | "standard" | "fazhan" | "yct";

/** Шинэ HSK 3.0-ийн ном (新HSK教程) нь каталогт 发展汉语-тай нэг цуваанд ирдэг тул энд салгана. */
const isXinHsk = (entry: BooksTabEntry) => entry.href.includes("/xinhsk") || entry.chipId.startsWith("xinhsk");

const SECTIONS: { key: SectionKey; title: string; sub: string }[] = [
  { key: "xinhsk", title: "HSK 3.0 · шинэ ном", sub: "2026 оны 12-р сараас авах шинэ HSK шалгалтын сурах бичиг (新HSK教程)" },
  { key: "standard", title: "HSK 标准教程", sub: "Өмнөх HSK 2.0 шалгалтын стандарт сурах бичиг, 1–6-р түвшин" },
  { key: "fazhan", title: "发展汉语", sub: "Хятадын их сургуулийн бэлтгэл ангид үздэг ном" },
  { key: "yct", title: "YCT · хүүхдэд", sub: "Бага насны хүүхдэд зориулсан хятад хэл" },
];

/** CSCA бэлтгэл — ном биш, шалгалтын сан; бусад номтой адил хавтсаар харагдана. */
function CscaBookSection() {
  return (
    <div className="mb-6">
      <h2 className="text-base font-extrabold text-[var(--app-text)]" translate="no">
        CSCA · Хятадад элсэх шалгалт
      </h2>
      <p className="mb-3 mt-0.5 text-xs text-[var(--app-muted)]">
        Математик, физик, хими, 理科/文科中文 — Тэмээ багшийн хичээл, жинхэнэ шалгалтын сан, цагтай шалгалт
      </p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        <Link href="/csca" className="flex flex-col items-stretch text-left transition-transform active:scale-[0.97]">
          <span
            className="relative block w-full overflow-hidden rounded-[14px] shadow-[0_6px_16px_rgba(15,27,20,0.14)]"
            style={{ aspectRatio: "300 / 420" }}
          >
            <CourseCover src="/covers/csca.jpg" alt="CSCA бэлтгэл" label="CSCA" className="h-full w-full object-cover" />
          </span>
          <span className="truncate px-0.5 pt-2 text-[12px] font-extrabold leading-tight text-[var(--app-text)]" translate="no">
            CSCA
          </span>
          <span className="px-0.5 pt-0.5 text-[11px] font-semibold text-[var(--app-muted)]">26 хичээл · 26 шалгалт</span>
        </Link>
      </div>
    </div>
  );
}

/** «Ном» таб: бүх ном хавтастайгаа нэг дор. Дарахад тэр номын хичээлийн жагсаалт нээгдэнэ. */
export function BooksTabClient(props: Props) {
  const router = useRouter();
  // Нүүр хуудасны хадгалсан төлөв: одоо үзэж буй ном, үргэлжлүүлэх хичээл.
  const [current, setCurrent] = useState<{ key: string; href: string; title: string } | null>(null);
  useEffect(() => {
    try {
      const series = window.localStorage.getItem("bs:homeSeries") ?? "standard";
      const chip = window.localStorage.getItem("bs:homeChip");
      const snap = readLocalSnapshot<{ continueHref?: string; continueTitle?: string }>("home:v1");
      if (chip && snap?.continueHref && snap.continueTitle) {
        setCurrent({ key: `${series}:${chip}`, href: snap.continueHref, title: snap.continueTitle });
      } else if (chip) {
        setCurrent({ key: `${series}:${chip}`, href: "", title: "" });
      }
    } catch {
      /* ignore */
    }
  }, []);
  const all = [...props.standard, ...props.fazhan, ...props.yct];
  // Ном бүрийн дууссан хичээлийн тоо — хавтасны доорх ахицын зураас.
  const [doneByBook, setDoneByBook] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    const books = [...props.standard, ...props.fazhan, ...props.yct].filter((b) => b.available);
    const ids = Array.from(new Set(books.flatMap((b) => b.lessonIds)));
    if (ids.length === 0) return;
    void getLessonProgressMapSmart(ids)
      .then(({ byLesson }) => {
        if (!alive) return;
        const next: Record<string, number> = {};
        for (const b of books) {
          next[b.key] = b.lessonIds.filter((id) => byLesson[id] === "completed").length;
        }
        setDoneByBook(next);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [props.standard, props.fazhan, props.yct]);
  const currentBook = current ? all.find((entry) => entry.key === current.key) : null;

  const open = (entry: BooksTabEntry) => {
    if (!entry.available) return;
    // Нүүр хуудас ч мөн энэ номыг «миний ном» болгож харуулна.
    try {
      window.localStorage.setItem("bs:homeSeries", entry.series);
      window.localStorage.setItem("bs:homeChip", entry.chipId);
    } catch {
      /* ignore */
    }
    router.push(entry.href);
  };

  return (
    <MobileAppShell activeTab="books" desktopWidth="wide">
      <MobilePageHeader title="Ном" subtitle="Сурах номоо сонго." />
      {currentBook && current?.href ? (
        <Link href={current.href} className="bs-tm-continue bs-tm-continue--main">
          <span className="bs-tm-continue-ic" aria-hidden>
            ▶
          </span>
          <span className="min-w-0 flex-1">
            <p className="bs-tm-continue-kicker">
              {currentBook.label} · Үргэлжлүүлэх
            </p>
            <p className="bs-tm-continue-title" translate="no">
              {current.title}
            </p>
          </span>
          <span className="bs-tm-card-chev" aria-hidden>
            ›
          </span>
        </Link>
      ) : null}
      {SECTIONS.map((section) => {
        const source =
          section.key === "xinhsk"
            ? props.fazhan.filter(isXinHsk)
            : section.key === "fazhan"
              ? props.fazhan.filter((entry) => !isXinHsk(entry))
              : props[section.key];
        const entries = [...source].sort(
          (a, b) => Number(b.available) - Number(a.available)
        );
        if (entries.length === 0) return null;
        return (
          <section key={section.key} className="mb-6">
            <h2 className="text-base font-extrabold text-[var(--app-text)]" translate="no">
              {section.title}
            </h2>
            <p className="mb-3 mt-0.5 text-xs text-[var(--app-muted)]">{section.sub}</p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {entries.map((entry) => (
                <button
                  key={entry.key}
                  type="button"
                  disabled={!entry.available}
                  onClick={() => open(entry)}
                  className={`flex flex-col items-stretch text-left transition-transform ${
                    entry.available ? "active:scale-[0.97]" : "opacity-45 saturate-50"
                  }`}
                >
                  <span
                    className="relative block w-full overflow-hidden rounded-[14px] shadow-[0_6px_16px_rgba(15,27,20,0.14)]"
                    style={{ aspectRatio: "300 / 420" }}
                  >
                    <CourseCover
                      src={entry.coverUrl ?? ""}
                      alt={entry.title}
                      label={entry.label}
                      className="h-full w-full object-cover"
                    />
                    {current?.key === entry.key ? (
                      <span className="absolute left-1.5 top-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 shadow-sm">
                        ✓ Миний ном
                      </span>
                    ) : null}
                  </span>
                  <span
                    className="truncate px-0.5 pt-2 text-[12px] font-extrabold leading-tight text-[var(--app-text)]"
                    translate="no"
                  >
                    {entry.label}
                  </span>
                  {entry.available && (doneByBook[entry.key] ?? 0) > 0 ? (
                    <span className="mx-0.5 mt-1 block h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--app-muted)_22%,transparent)]">
                      <i
                        className="block h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.max(6, Math.round((doneByBook[entry.key] / Math.max(1, entry.lessonCount)) * 100))}%` }}
                      />
                    </span>
                  ) : null}
                  <span className="px-0.5 pt-0.5 text-[11px] font-semibold text-[var(--app-muted)]">
                    {!entry.available
                      ? "Удахгүй"
                      : (doneByBook[entry.key] ?? 0) > 0
                        ? `${doneByBook[entry.key]}/${entry.lessonCount} хичээл`
                        : `${entry.lessonCount} хичээл`}
                  </span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <CscaBookSection />
    </MobileAppShell>
  );
}
