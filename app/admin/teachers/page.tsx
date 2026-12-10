import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { TeacherApprovalButtons } from "@/components/admin/teacher-approval-buttons";
import { TeacherBlockButton } from "@/components/admin/teacher-block-button";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Багш нар — Удирдлагын хэсэг",
};

type Status = "pending" | "approved" | "rejected";

type TeacherRow = {
  user_id: string;
  display_name: string | null;
  email: string | null;
  organization: string | null;
  bio: string | null;
  approval_status: Status;
  blocked: boolean;
  requested_at: string | null;
  class_count: number;
  student_count: number;
  assignment_count: number;
};

const ORDER: Record<Status, number> = { pending: 0, approved: 1, rejected: 2 };

function dayText(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
}

export default async function AdminTeachersPage() {
  const client = await createServerSupabaseClient();
  let rows: TeacherRow[] = [];
  let missing = false;
  let errorText: string | null = null;
  if (client) {
    const { data, error } = await client.rpc("admin_teacher_requests");
    if (error) {
      missing = /does not exist|schema cache|Could not find|PGRST202|42883/i.test(
        `${error.code} ${error.message}`
      );
      if (!missing) errorText = error.message;
    } else {
      rows = ((data ?? []) as TeacherRow[]).sort(
        (a, b) =>
          (ORDER[a.approval_status] ?? 9) - (ORDER[b.approval_status] ?? 9) ||
          String(b.requested_at ?? "").localeCompare(String(a.requested_at ?? ""))
      );
    }
  }

  const pending = rows.filter((r) => r.approval_status === "pending").length;

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title="Багш нар"
        description="Багшийн эрх хүссэн болон анги нээсэн бүх хүн. «Батлах» дарсан хүн л анги нээж, сурагч оруулж, даалгавар өгч чадна."
      />

      {missing ? (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Энэ хуудас 126_teacher_approval.sql файлыг Supabase дээр ажиллуулсны дараа ажиллана.
        </p>
      ) : errorText ? (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{errorText}</p>
      ) : rows.length === 0 ? (
        <p className="admin-panel p-5 text-sm text-slate-600">
          Одоогоор багшийн эрх хүссэн хүн алга. Багш нарт энэ холбоосыг өгнө:{" "}
          <b translate="no">surtsgaay.buunduu.mn/teacher/setup</b>
        </p>
      ) : (
        <>
          <p
            className={`rounded-xl px-4 py-3 text-sm ${
              pending > 0 ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"
            }`}
          >
            {pending > 0
              ? `${pending} хүний хүсэлт таны баталгааг хүлээж байна.`
              : "Хүлээгдэж буй хүсэлт алга."}{" "}
            Багш нарт өгөх холбоос: <b translate="no">surtsgaay.buunduu.mn/teacher/setup</b>
          </p>
          <div className="admin-table-wrap overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="px-3 py-2.5 font-semibold">Багш</th>
                  <th className="px-3 py-2.5 font-semibold">Сургууль · утас, анги</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Анги</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Сурагч</th>
                  <th className="px-3 py-2.5 font-semibold">Хүссэн</th>
                  <th className="px-3 py-2.5 font-semibold">Багшийн эрх</th>
                  <th className="px-3 py-2.5 font-semibold">Хаалт</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr
                    key={t.user_id}
                    className={`border-b border-slate-100 align-top last:border-0 ${
                      t.approval_status === "pending" ? "bg-amber-50/40" : ""
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-slate-900" translate="no">
                        {t.display_name?.trim() || t.email || "Нэргүй"}
                      </p>
                      {t.display_name?.trim() && t.email ? (
                        <p className="text-xs text-slate-500">{t.email}</p>
                      ) : null}
                    </td>
                    <td className="max-w-[260px] px-3 py-2.5 text-slate-700">
                      <p translate="no">{t.organization?.trim() || "—"}</p>
                      {t.bio?.trim() ? (
                        <p className="mt-0.5 break-words text-xs text-slate-500" translate="no">
                          {t.bio}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{Number(t.class_count)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {Number(t.student_count)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{dayText(t.requested_at)}</td>
                    <td className="px-3 py-2.5">
                      <TeacherApprovalButtons userId={t.user_id} status={t.approval_status} />
                    </td>
                    <td className="px-3 py-2.5">
                      <TeacherBlockButton userId={t.user_id} blocked={Boolean(t.blocked)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="text-xs leading-5 text-slate-500">
        Дүрэм: багшийн анги нээхэд таны баталгаа хэрэгтэй. Хамт сурах бүлгийг (сурагчид
        өөрсдөө үүсгэдэг) хэн ч нээж болно — тэр энд тоологдохгүй. «Эрхийг буцаах» эсвэл
        «Хаах» дарсан хүн шинэ анги нээж чадахгүй; өмнө нээсэн анги нь хэвээр үлдэнэ.
      </p>
    </div>
  );
}
