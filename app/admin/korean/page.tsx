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
  const learners = new Set(data.completions.map((c) => c.userId));
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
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
