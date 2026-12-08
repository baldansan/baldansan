import Link from "next/link";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { CscaConceptPct } from "@/components/csca/csca-concept-map";
import { cscaExamDates, cscaLessonSummaries, cscaSubjects, loadCscaConcepts } from "@/lib/csca/load";
import "@/components/csca/csca.css";

export const metadata = {
  title: "CSCA бэлтгэл — Бөөндөө Сурцгаая",
  description:
    "Хятадын их сургуулийн бакалаврт элсэх CSCA шалгалт: математик, физик, хими, мэргэжлийн хятад хэлний асуултыг хятадаар уншиж сурах.",
};

function daysUntil(iso: string, now: Date): number {
  const d = new Date(`${iso}T00:00:00+08:00`);
  return Math.ceil((d.getTime() - now.getTime()) / 86400000);
}

export default async function CscaHomePage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string }>;
}) {
  const { draft } = await searchParams;
  const includeDraft = draft === "1";
  const q = includeDraft ? "?draft=1" : "";
  const now = new Date();
  const upcoming = cscaExamDates()
    .map((d) => ({ d, days: daysUntil(d, now) }))
    .filter((x) => x.days >= 0)
    .slice(0, 2);
  const subjects = await Promise.all(
    cscaSubjects().map(async (s) => ({
      meta: s,
      lessons: await cscaLessonSummaries(s.id, { includeDraft }),
      conceptIds: (await loadCscaConcepts(s.id))?.concepts.map((c) => c.id) ?? [],
    }))
  );
  const withMap = subjects.filter((x) => x.conceptIds.length > 0);

  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <div className="csca-wrap">
        <p className="csca-eyebrow">来华留学本科入学学业水平测试</p>
        <h1 className="csca-h1">
          CSCA бэлтгэл
          <small>Хятадын их сургуульд элсэх шалгалт</small>
        </h1>
        <p className="csca-lead">
          2026 оноос Хятадын засгийн газрын тэтгэлэгт сургуулийн бакалаврт орох бүх хүн энэ шалгалтыг
          өгдөг. Математик нь монгол сургуулийн 10–12-р ангийнх. Хэцүү нь асуултыг хятадаар унших.
          Энд яг түүнийг заана.
        </p>

        {upcoming.length ? (
          <div className="csca-count">
            <p>Дараагийн шалгалт</p>
            <strong>
              {upcoming[0].d} · {upcoming[0].days} хоног
            </strong>
            {upcoming[1] ? <p>Дараа нь: {upcoming[1].d}</p> : null}
          </div>
        ) : null}

        {withMap.length ? (
          <div className="csca-card">
            <p className="csca-card-t">Хаанаас эхлэх вэ?</p>
            <p className="csca-card-s">
              Хичээлээ сонгоод ойлголтын газрын зургаас эхэл. Суурь ойлголтоос дарааллаар явж, хэдэн хувийг сурснаа өөрөө харна.
            </p>
            <p className="csca-start">
              {withMap.map(({ meta }) => (
                <Link key={meta.id} href={`/csca/${meta.id}/map`} className="csca-chip">
                  {meta.title_mn.replace(/^Мэргэжлийн хятад хэл \((.+)\)$/, "Хятад хэл · $1")} →
                </Link>
              ))}
            </p>
          </div>
        ) : null}

        <Link href={`/csca/daily${q}`} className="csca-card">
          <p className="csca-card-t">
            Өдрийн 5 томьёо
            <span className="csca-badge">2 мин</span>
          </p>
          <p className="csca-card-s">Бүх хичээлээс өдөр бүр өөр 5 асуулт · тасралтгүй өдрөө хадгал</p>
        </Link>

        {upcoming.length ? (
          <Link href="/csca/plan" className="csca-card">
            <p className="csca-card-t">
              {upcoming[0].days} хоногийн төлөвлөгөө
              <small>备考计划</small>
            </p>
            <p className="csca-card-s">Өдөр бүр аль хичээлийг үзэх, хэзээ цагтай шалгалт өгөх — шалгалтын өдрийн заавар</p>
          </Link>
        ) : null}

        <Link href={`/csca/terms${q}`} className="csca-card">
          <p className="csca-card-t">
            Нэр томьёоны толь
            <small>术语表</small>
          </p>
          <p className="csca-card-s">
            Номноос танихгүй үг гарвал энд хай — ханз, пиньинь, монгол, англиар · 500+ үг
          </p>
        </Link>

        {subjects.map(({ meta, lessons, conceptIds }) => {
          const bankCount = meta.bank?.length ?? 0;
          const on = lessons.length > 0 || bankCount > 0 || conceptIds.length > 0;
          return (
            <Link
              key={meta.id}
              href={on ? `/csca/${meta.id}${q}` : "/csca"}
              className={`csca-card csca-card--cover${on ? "" : " is-off"}`}
              aria-disabled={!on}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- статик зураг */}
              <img src={`/csca/covers/${meta.id}.webp`} alt="" className="csca-cover" loading="lazy" />
              <p className="csca-card-t">
                {meta.title_mn}
                <small>{meta.title_zh}</small>
                {!on ? <span className="csca-badge">удахгүй</span> : null}
              </p>
              <p className="csca-card-s">{meta.exam_mn}</p>
              {on ? (
                <p className="csca-card-s">
                  {lessons.length > 0 ? `${lessons.length} хичээл` : `${bankCount} шалгалтын сан`}
                  {conceptIds.length ? (
                    <>
                      {" · "}
                      <span className="csca-pct-inline">
                        <CscaConceptPct subject={meta.id} ids={conceptIds} prefix="ойлголт " />
                      </span>
                    </>
                  ) : null}
                </p>
              ) : null}
            </Link>
          );
        })}

        <p className="csca-note">
          Албан ёсны хөтөлбөр, жишээ тестийг{" "}
          <a href="https://csca.cn/about/testprep" target="_blank" rel="noopener noreferrer">
            csca.cn
          </a>{" "}
          сайтаас үнэгүй татаж болно. Энд байгаа асуултууд нь тэдгээрийн хэв маягийг дагасан өөрийн
          асуултууд.
        </p>
      </div>
    </MobileAppShell>
  );
}
