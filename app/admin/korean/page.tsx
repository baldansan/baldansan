import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { KoreanAdminTabs } from "@/components/admin/korean-admin-tabs";
import { getKoreanCatalog } from "@/lib/korean/catalog";
import { getKoreanAdminData } from "@/lib/supabase/admin-korean";

export const dynamic = "force-dynamic";

export const metadata = { title: "Солонгос хэл — админ" };

export default async function AdminKoreanPage() {
  const catalog = getKoreanCatalog();
  const data = await getKoreanAdminData();

  const doneBy = new Map<string, Set<string>>();
  for (const c of data.completions) {
    if (!doneBy.has(c.key)) doneBy.set(c.key, new Set());
    doneBy.get(c.key)!.add(c.userId);
  }
  // Сурах тайлан: хичээл бүрийн дундаж од, дундаж алдаа (од/алдаа бичигдсэн мөрөөс).
  const quality = new Map<string, { n: number; stars: number; mistakes: number }>();
  for (const c of data.completions) {
    if (c.stars == null || c.mistakes == null) continue;
    const q = quality.get(c.key) ?? { n: 0, stars: 0, mistakes: 0 };
    q.n += 1;
    q.stars += c.stars;
    q.mistakes += c.mistakes;
    quality.set(c.key, q);
  }
  const rowInfo = new Map<string, { href: string; label: string; title: string }>();
  for (const sec of catalog) {
    for (const r of sec.rows) {
      rowInfo.set(r.key, { href: r.href, label: `${sec.name} · ${r.review ? r.title : `${r.no}-р хичээл`}`, title: r.title });
    }
  }
  const hardest = [...quality.entries()]
    .map(([key, q]) => ({ key, n: q.n, stars: q.stars / q.n, mistakes: q.mistakes / q.n }))
    .filter((x) => rowInfo.has(x.key))
    .sort((a, b) => b.mistakes - a.mistakes || b.n - a.n)
    .slice(0, 8);
  const learners = new Set(data.completions.map((c) => c.userId));
  const weekAgo = data.now - 7 * 24 * 3600 * 1000;
  const weekDone = data.completions.filter((c) => new Date(c.at).getTime() >= weekAgo).length;
  const totalLessons = catalog.reduce((n, s) => n + s.rows.filter((r) => !r.review).length, 0);

  return (
    <div>
      <AdminPageHeader
        title="Солонгос хэл"
        description="Солонгос хэлний бүх ном, хичээл нэг дор: хэдэн хүн үзсэн, аль хичээл дээр зогссон, шалгагчийн тэмдэглэсэн алдаа."
        actions={
          <>
            <Link href="/korean/shalgah" className="admin-btn-primary">
              Хурдан шалгах дэлгэц
            </Link>
            <Link href="/korean" className="admin-btn-secondary">
              Сурагчийн нүүр
            </Link>
            <Link href="/korean/toli" className="admin-btn-secondary">
              Солонгос толь
            </Link>
          </>
        }
      />

      <KoreanAdminTabs active="lessons" openFlags={data.openFlags} />

      {data.warnings.map((w) => (
        <p key={w} className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {w}
        </p>
      ))}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="admin-metric">
          <div className="admin-metric-label">Нийт хичээл</div>
          <div className="admin-metric-value">{totalLessons}</div>
          <p className="mt-1 text-xs text-slate-500">{catalog.length} ном, давтлага ороогүй</p>
        </div>
        <div className="admin-metric">
          <div className="admin-metric-label">Сурч буй хүн</div>
          <div className="admin-metric-value">{learners.size}</div>
          <p className="mt-1 text-xs text-slate-500">дор хаяж 1 хичээл дуусгасан</p>
        </div>
        <div className="admin-metric">
          <div className="admin-metric-label">Сүүлийн 7 хоног</div>
          <div className="admin-metric-value">{weekDone}</div>
          <p className="mt-1 text-xs text-slate-500">дуусгасан хичээл</p>
        </div>
        <div className="admin-metric">
          <div className="admin-metric-label">Засаагүй алдаа</div>
          <div className={`admin-metric-value ${data.openFlags > 0 ? "!text-rose-600" : ""}`}>{data.openFlags}</div>
          <p className="mt-1 text-xs text-slate-500">шалгагчийн тэмдэглэсэн</p>
        </div>
      </div>

      <section className="admin-panel mb-6 px-4 py-4 sm:px-5">
        <h2 className="text-base font-bold text-slate-900">Сурах тайлан — хамгийн их алддаг хичээлүүд</h2>
        <p className="mt-1 text-sm text-slate-600">
          Сурагчид анх дуусгахдаа дунджаар хэдэн удаа алдсанаар эрэмбэлсэн. Олон алддаг хичээлийн тайлбар, дасгалыг эхэлж шалгаарай.
        </p>
        {hardest.length === 0 ? (
          <p className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Одоохондоо өгөгдөл алга. Од, алдааны тоо 2026-12-17-ноос бичигдэж эхэлсэн — сурагчид хичээл дуусгах тусам энд гарч ирнэ.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {hardest.map((h) => {
              const info = rowInfo.get(h.key)!;
              return (
                <li key={h.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                  <Link href={info.href} className="min-w-0 flex-1 text-sm font-semibold text-slate-900 hover:underline">
                    {info.label}
                    <span className="ml-2 font-normal text-slate-500" lang="ko">
                      {info.title}
                    </span>
                  </Link>
                  <span className="text-sm font-semibold text-rose-600">дундаж {h.mistakes.toFixed(1)} алдаа</span>
                  <span className="text-sm text-amber-600">{h.stars.toFixed(1)} ★</span>
                  <span className="text-xs text-slate-500">{h.n} хүн</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="space-y-3">
        {catalog.map((sec) => {
          const lessons = sec.rows.filter((r) => !r.review);
          const started = new Set<string>();
          for (const r of sec.rows) for (const u of doneBy.get(r.key) ?? []) started.add(u);
          return (
            <details key={sec.id} className="admin-panel group">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 sm:px-5">
                <span className="text-base font-bold text-slate-900">{sec.name}</span>
                <span className="text-sm text-slate-500">
                  {lessons.length} хичээл
                  {sec.rows.length > lessons.length ? ` · ${sec.rows.length - lessons.length} давтлага` : ""}
                </span>
                <span className="ml-auto text-sm font-semibold text-slate-700">
                  {started.size > 0 ? `${started.size} хүн үзэж байна` : "Хараахан хэн ч үзээгүй"}
                </span>
                <span className="text-slate-400 transition group-open:rotate-180">▾</span>
              </summary>
              <div className="overflow-x-auto border-t border-slate-100">
                <table className="admin-table w-full">
                  <thead>
                    <tr>
                      <th className="w-10">№</th>
                      <th>Хичээл</th>
                      <th className="w-24 text-right">Дуусгасан</th>
                      <th className="w-20 text-right">Дундаж ★</th>
                      <th className="w-16" />
                    </tr>
                  </thead>
                  <tbody>
                    {sec.rows.map((r) => {
                      const n = doneBy.get(r.key)?.size ?? 0;
                      return (
                        <tr key={r.key}>
                          <td className="text-slate-500">{r.review ? "↻" : r.no}</td>
                          <td>
                            <div className="font-semibold text-slate-900" lang={r.review || sec.id === "hangul" ? undefined : "ko"}>
                              {r.title}
                            </div>
                            {r.mn ? <div className="text-xs text-slate-500">{r.mn}</div> : null}
                          </td>
                          <td className={`text-right font-semibold ${n > 0 ? "text-emerald-700" : "text-slate-400"}`}>{n}</td>
                          <td className="text-right text-sm text-amber-600">
                            {quality.get(r.key) ? (quality.get(r.key)!.stars / quality.get(r.key)!.n).toFixed(1) : "—"}
                          </td>
                          <td className="text-right">
                            <Link href={r.href} className="text-sm font-semibold text-emerald-700 hover:underline">
                              Нээх
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          );
        })}
      </div>

      <p className="mt-6 text-xs leading-5 text-slate-500">
        Тоо нь нэвтэрсэн хүн хичээлээ дуусгахад бичигддэг онооны бүртгэлээс гарна (2026-12-16-наас). Нэвтрээгүй үзсэн хүн энд
        тоологдохгүй. «Жинхэнэ яриа сонсоод угсар» тоглоомыг нийт {data.gameRounds} удаа тоглосон.
      </p>
    </div>
  );
}
