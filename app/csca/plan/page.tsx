import Link from "next/link";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { cscaExamDates, cscaLessonSummaries, cscaSubjects } from "@/lib/csca/load";
import type { CscaLessonSummary, CscaSubject } from "@/types/csca";
import "@/components/csca/csca.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "CSCA бэлтгэлийн төлөвлөгөө — Бөөндөө Сурцгаая",
};

const PRESETS: { key: string; label: string; subjects: CscaSubject[] }[] = [
  { key: "all", label: "Бүгд", subjects: ["math", "physics", "chemistry", "likezhongwen", "wenke"] },
  { key: "wk", label: "Математик + 文科中文", subjects: ["math", "wenke"] },
  { key: "li", label: "Математик + физик + хими", subjects: ["math", "physics", "chemistry"] },
  { key: "mz", label: "Математик + 理科中文", subjects: ["math", "likezhongwen"] },
  { key: "m", label: "Зөвхөн математик", subjects: ["math"] },
];

function ubToday(): string {
  // Улаанбаатарын өнөөдөр (UTC+8), YYYY-MM-DD
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}
const WD = ["Ня", "Да", "Мя", "Лх", "Пү", "Ба", "Бя"];
function label(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${WD[d.getUTCDay()]}`;
}

export default async function CscaPlanPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const preset = PRESETS.find((p) => p.key === s) ?? PRESETS[0];
  const today = ubToday();
  const exam = cscaExamDates().find((d) => daysBetween(today, d) >= 0) ?? cscaExamDates()[0];
  const D = daysBetween(today, exam); // хоног

  const lessons: CscaLessonSummary[] = [];
  for (const subj of cscaSubjects()) {
    if (!preset.subjects.includes(subj.id)) continue;
    lessons.push(...(await cscaLessonSummaries(subj.id)));
  }
  const titleOf = (id: CscaSubject) => (id === "likezhongwen" ? "理科中文" : id === "wenke" ? "文科中文" : cscaSubjects().find((x) => x.id === id)?.title_mn ?? id);

  // Хуваарилалт: сүүлийн өдөр (шалгалтын өмнөх) зөвхөн давтлага; өмнөх өдрүүдэд хичээл.
  const studyDays = Math.max(1, Math.min(D - 1, lessons.length));
  const perDay = Math.ceil(lessons.length / studyDays);
  const days: { date: string; items: CscaLessonSummary[]; review?: string[] }[] = [];
  let i = 0;
  for (let k = 0; k < studyDays; k++) {
    days.push({ date: addDays(today, k), items: lessons.slice(i, i + perDay) });
    i += perDay;
  }
  // Үлдсэн өдрүүд (хичээл дууссаны дараа) — давтлага
  for (let k = studyDays; k < D; k++) {
    const last = k === D - 1;
    days.push({
      date: addDays(today, k),
      items: [],
      review: last
        ? ["Өдрийн 5 томьёо", "Буруу хариулсан асуултаа дахин үз", "Эрт унт — шалгалт маргааш"]
        : preset.subjects.map((x) => `${titleOf(x)}: цагтай шалгалт`).concat(["Өдрийн 5 томьёо"]),
    });
  }

  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <div className="csca-wrap">
        <Link href="/csca" className="csca-back">
          ← CSCA
        </Link>
        <p className="csca-eyebrow">备考计划</p>
        <h1 className="csca-h1">
          {D} хоногийн төлөвлөгөө
          <small>Шалгалт {exam} · өдөрт {perDay} хичээл + өдрийн 5</small>
        </h1>

        <div className="csca-chips">
          {PRESETS.map((p) => (
            <Link key={p.key} href={`/csca/plan?s=${p.key}`} className={`csca-chip${p.key === preset.key ? " is-on" : ""}`}>
              {p.label}
            </Link>
          ))}
        </div>

        <div className="csca-card is-static">
          <p className="csca-card-t">Өдөр бүр эхлээд: ойлголтын газрын зураг</p>
          <p className="csca-card-s">Хичээлийн өмнө 2–3 ойлголт сур (5–8 мин тус бүр). Газрын зураг дээрх «Дараагийн алхам» чамд юу сурахыг хэлнэ.</p>
          <div className="csca-row">
            {preset.subjects.map((x) => (
              <Link key={x} href={`/csca/${x}/map`} className="csca-chip">
                {titleOf(x)}
              </Link>
            ))}
          </div>
        </div>

        {days.map((d, k) => {
          const isToday = k === 0;
          return (
            <div key={d.date} className={`csca-card is-static${isToday ? " is-today" : ""}`}>
              <p className="csca-card-t">
                {label(d.date)}
                {isToday ? <span className="csca-badge">өнөөдөр</span> : null}
                {k === D - 1 ? <span className="csca-badge">шалгалтын өмнөх өдөр</span> : null}
              </p>
              {d.items.map((l) => (
                <Link key={l.id} href={`/csca/${l.subject}/${l.id}`} className="csca-plan-item">
                  <span>{titleOf(l.subject)}</span> {l.title_mn} <small>{l.minutes} мин</small>
                </Link>
              ))}
              {d.items.length ? (
                <Link href="/csca/daily" className="csca-plan-item">
                  <span>Давтлага</span> Өдрийн 5 томьёо <small>2 мин</small>
                </Link>
              ) : null}
              {d.review?.map((r) => (
                <p key={r} className="csca-plan-item is-text">
                  {r}
                </p>
              ))}
            </div>
          );
        })}

        <div className="csca-card is-static">
          <p className="csca-card-t">Шалгалтын өдөр</p>
          <ul className="csca-tips">
            <li>Математик/физик/хими: 48 асуулт, 60 мин → нэг асуултад 75 сек. 理科中文: 80 асуулт, 90 мин.</li>
            <li>Бүгд сонгох асуулт, буруу хариултад оноо хасахгүй → хоосон орхихгүй, таа.</li>
            <li>Эхний уншилтад ойлгохгүй бол алгас, тэмдэглээд сүүлд буц. Нэг асуултад 2 минутаас илүү зарцуулахгүй.</li>
            <li>Асуултын төгсгөлийг эхлээд унш: 正确的是 (зөв нь) / 错误的是 (буруу нь) / 不正确 / 一定 (заавал) / 可能 (байж болох).</li>
            <li>Тоон өгөгдөл (原子量, g = 10, 标准状况) асуултын эхэнд эсвэл хуудасны дээд талд бичигддэг — хайж ол.</li>
            <li>Хятад эсвэл англиар өгч болно (理科中文-оос бусад). Нэр томьёог хятадаар мэддэг бол хятадаар өг — англи орчуулга заримдаа хэцүү.</li>
          </ul>
        </div>
      </div>
    </MobileAppShell>
  );
}
