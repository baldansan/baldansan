import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { MockTestsActiveClient } from "@/components/admin/mock-tests-active-client";
import { fetchMockTests } from "@/lib/supabase/mock-tests-server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = { title: "TOPIK шалгалт — админ" };

/** Солонгос тал: «Загвар шалгалт (TOPIK)» — хятадын /admin/mock-tests-тэй дүйх хуудас. */
export default async function AdminKoreanTopikPage() {
  const tests = (await fetchMockTests(undefined, { includeInactive: true })).filter((t) => t.language === "ko");
  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title="Загвар шалгалт (TOPIK)"
        description="Аппад оруулсан TOPIK-ийн жинхэнэ шалгалтууд. Сурагчид харуулах эсвэл нуух; сурагчид эдгээрээс «TOPIK II материал», «Өдрийн 5 асуулт»-аар дасгал хийдэг."
        actions={
          <>
            <Link href="/korean/topik" className="admin-btn-primary">
              TOPIK II материал нээх
            </Link>
            <Link href="/korean/topik/daily" className="admin-btn-secondary">
              Өдрийн 5 асуулт
            </Link>
          </>
        }
      />
      {tests.length === 0 ? (
        <p className="rounded-2xl bg-white px-4 py-6 text-sm text-slate-600 ring-1 ring-slate-200">
          Одоогоор TOPIK шалгалт оруулаагүй байна. Шалгалтын файлаа бэлдээд Claude-д өгч оруулуулна.
        </p>
      ) : (
        <MockTestsActiveClient
          exam="TOPIK"
          tests={tests.map((t) => ({
            id: t.id,
            title: t.title,
            hsk_level: t.hsk_level,
            total_questions: t.total_questions,
            is_active: t.is_active,
          }))}
        />
      )}
    </div>
  );
}
