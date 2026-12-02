import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { fetchMissedReport } from "@/lib/mock-test/admin-missed";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Хамгийн их алддаг асуултууд — Удирдлагын хэсэг",
};

const SKILL: Record<string, string> = { listening: "Сонсгол", reading: "Уншлага", writing: "Бичих" };

/** Admin-guarded: app/admin/layout.tsx → AdminLayoutShell → AdminGuard. */
export default async function AdminMissedQuestionsPage() {
  const report = await fetchMissedReport();
  const percent = (wrong: number, attempts: number) => Math.round((wrong / Math.max(1, attempts)) * 100);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title="Хамгийн их алддаг асуултууд"
        description="Сурагчид HSK тестийн аль асуулт, аль урхинд хамгийн их унаж байгааг харуулна. Алдаа өндөр асуултыг нээж, Тэмээ багшийн тайлбар нь ойлгомжтой эсэхийг шалгаарай."
      />

      {!report.ok ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Өгөгдөл уншиж чадсангүй: {report.error ?? "тодорхойгүй алдаа"}
        </p>
      ) : report.totalAttempts === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
          Одоохондоо тестийн хариулт бүртгэгдээгүй байна.
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            Сүүлийн {report.totalAttempts} хариулт · {report.totalUsers} сурагч
            {report.since ? ` · ${report.since}-наас хойш` : ""}
          </p>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-base font-bold text-slate-900">Урхины төрлөөр</h2>
            <div className="flex flex-col gap-2">
              {report.traps.map((trap) => (
                <div key={trap.label} className="flex items-center gap-3 text-sm">
                  <span className="w-44 shrink-0 font-semibold text-slate-800">{trap.label}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span
                      className="block h-full rounded-full bg-rose-500"
                      style={{ width: `${percent(trap.wrong, trap.attempts)}%` }}
                    />
                  </span>
                  <span className="w-32 shrink-0 text-right text-slate-600">
                    {percent(trap.wrong, trap.attempts)}% буруу ({trap.wrong}/{trap.attempts})
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="mb-1 text-base font-bold text-slate-900">Алдаа хамгийн өндөр {report.questions.length} асуулт</h2>
            <p className="mb-3 text-xs text-slate-500">Дор хаяж 3 удаа хариулагдсан асуултууд. Мөр дээр дарвал асуулт тайлбартайгаа нээгдэнэ.</p>
            <div className="flex flex-col divide-y divide-slate-100">
              {report.questions.map((q) => (
                <Link
                  key={`${q.testId}-${q.qNo}`}
                  href={`/review/practice/${q.testId}?q=${q.qNo}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm hover:bg-slate-50"
                >
                  <span className="w-28 shrink-0 font-bold text-slate-900" translate="no">
                    {q.testId} №{q.qNo}
                  </span>
                  <span className="w-20 shrink-0 text-slate-600">{SKILL[q.skill] ?? q.skill}</span>
                  <span className="w-36 shrink-0 font-semibold text-rose-700">
                    {percent(q.wrong, q.attempts)}% буруу ({q.wrong}/{q.attempts})
                  </span>
                  <span className="w-20 shrink-0 text-slate-600">{q.users} сурагч</span>
                  <span className="text-slate-600">{q.trapLabel ? `🪤 ${q.trapLabel}` : ""}</span>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
