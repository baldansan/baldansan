import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { KoreanDict } from "@/components/hangul/korean-dict";

export const metadata = { title: "Солонгос толь бичиг — админ" };

/** Солонгос тал: «Толь бичиг» — хятадын /admin/dictionary-тэй дүйх хуудас. */
export default function AdminKoreanDictionaryPage() {
  return (
    <div>
      <AdminPageHeader
        title="Солонгос–монгол толь бичиг"
        description="Сурагчид хичээл дотор үг дээр дарахад, мөн «Толь» товчоор яг энэ толь нээгддэг. Эндээс үг хайж утгыг нь шалгана."
        actions={
          <>
            <Link href="/korean/toli" className="admin-btn-secondary">
              Сурагчид харагдах байдал
            </Link>
            <Link href="/admin/feedback?stage=ko-review" className="admin-btn-secondary">
              Алдааны жагсаалт
            </Link>
          </>
        }
      />
      <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
        <b>Яаж засах вэ?</b> Энэ толь 50,000 гаруй үгтэй, аппын дотор бэлэн файл хэлбэрээр байдаг тул хятад толь шиг
        үг бүрийг эндээс гараар засах боломжгүй. Буруу утга олбол үгийг нь тэмдэглэж аваад Claude-д жагсаалтаар өгч
        засуулна. Хичээлийн доторх үгийн утга толиос зөрвөл хичээлийнхийг баримтална.
      </div>
      <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:p-6">
        <KoreanDict embedded />
      </div>
    </div>
  );
}
