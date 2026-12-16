import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { fmtKoreanAdminTime, KoreanAdminTabs } from "@/components/admin/korean-admin-tabs";
import { getKoreanCatalog } from "@/lib/korean/catalog";
import { getKoreanAdminData, koreanGrade, type KoreanGrade } from "@/lib/supabase/admin-korean";
import { getLearnerNameMap, learnerDisplayLabel } from "@/lib/supabase/admin-learner-grades";

export const dynamic = "force-dynamic";

export const metadata = { title: "Солонгос хэл — сурагчид" };

const GRADE_STYLE: Record<KoreanGrade, string> = {
  A: "bg-emerald-100 text-emerald-800",
  B: "bg-lime-100 text-lime-800",
  C: "bg-amber-100 text-amber-800",
  D: "bg-orange-100 text-orange-800",
  F: "bg-rose-100 text-rose-800",
};

export default async function AdminKoreanLearnersPage() {
  const catalog = getKoreanCatalog();
  const [data, names] = await Promise.all([getKoreanAdminData(), getLearnerNameMap()]);

  const where = new Map<string, { section: string; label: string }>();
  for (const sec of catalog) {
    for (const r of sec.rows) {
      where.set(r.key, { section: sec.id, label: `${sec.name} · ${r.review ? r.title : `${r.no}-р хичээл`}` });
    }
  }

  type Row = { userId: string; keys: Set<string>; lastAt: string; lastKey: string; times: string[]; starSum: number; starN: number };
  const byUser = new Map<string, Row>();
  // completions нь шинээс хуучин руу эрэмбэлэгдсэн — эхний таарсан нь хамгийн сүүлийнх.
  for (const c of data.completions) {
    let row = byUser.get(c.userId);
    if (!row) {
      row = { userId: c.userId, keys: new Set(), lastAt: c.at, lastKey: c.key, times: [], starSum: 0, starN: 0 };
      byUser.set(c.userId, row);
    }
    row.keys.add(c.key);
    row.times.push(c.at);
    if (c.stars != null) {
      row.starSum += c.stars;
      row.starN += 1;
    }
  }
  const rows = [...byUser.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt));

  return (
    <div>
      <AdminPageHeader
        title="Солонгос хэл — сурагчид"
        description="Солонгос хэл сурч буй хүн бүр: хэдэн хичээл дуусгасан, аль номон дээр яваа, сүүлд хэзээ сурсан."
      />

      <KoreanAdminTabs active="learners" openFlags={data.openFlags} />

      {data.warnings.map((w) => (
        <p key={w} className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {w}
        </p>
      ))}

      {rows.length === 0 ? (
        <div className="admin-panel px-5 py-10 text-center text-sm text-slate-600">
          Хараахан нэвтэрсэн хүн солонгос хичээл дуусгаагүй байна. Хүн хичээлээ дуусгамагц энд нэрээрээ гарч ирнэ.
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table w-full">
            <thead>
              <tr>
                <th>Сурагч</th>
                <th>Үнэлгээ</th>
                <th className="text-right">Дуусгасан</th>
                <th className="text-right">Дундаж ★</th>
                <th>Номоор</th>
                <th>Сүүлд үзсэн</th>
                <th>Хэзээ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const name = names[row.userId];
                const perBook = catalog
                  .map((sec) => ({
                    name: sec.name,
                    done: sec.rows.filter((r) => row.keys.has(r.key)).length,
                    total: sec.rows.length,
                  }))
                  .filter((b) => b.done > 0);
                return (
                  <tr key={row.userId}>
                    <td>
                      <Link href={`/admin/learner?user=${row.userId}`} className="font-semibold text-emerald-700 hover:underline">
                        {learnerDisplayLabel(row.userId, name?.displayName, name?.email)}
                      </Link>
                    </td>
                    <td>
                      <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${GRADE_STYLE[koreanGrade(row.times, data.now)]}`}>
                        {koreanGrade(row.times, data.now)}
                      </span>
                    </td>
                    <td className="text-right font-semibold text-slate-900">{row.keys.size}</td>
                    <td className="text-right text-sm text-amber-600">{row.starN > 0 ? (row.starSum / row.starN).toFixed(1) : "—"}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {perBook.map((b) => (
                          <span key={b.name} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            {b.name} {b.done}/{b.total}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="text-sm text-slate-700">{where.get(row.lastKey)?.label ?? row.lastKey}</td>
                    <td className="whitespace-nowrap text-sm text-slate-500">{fmtKoreanAdminTime(row.lastAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-6 text-xs leading-5 text-slate-500">
        Үнэлгээ = идэвх: сүүлийн 7 хоногт 5-аас дээш хичээл дуусгасан бол A, 3–4 бол B, 1–2 бол C; 8–14 хоног завсарласан бол D, 14
        хоногоос дээш бол F. Дундаж ★ нь хичээлээ анх дуусгахдаа авсан одны дундаж (2026-12-17-ноос бичигдэнэ).
      </p>
      <p className="mt-2 text-xs leading-5 text-slate-500">
        Нэр дээр дарвал тухайн хүний бүх ахиц (хятад хэлнийхтэй хамт) нээгдэнэ. Нэвтрээгүй үзсэн хүн энд гарахгүй.
      </p>
    </div>
  );
}
