import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import zeroth from "@/components/hangul/zeroth-items.json";

export const metadata = { title: "Солонгос бичлэг, сонсгол — админ" };

/** Солонгос тал: «Бичлэг» — хятадын /admin/bichleg-тэй дүйх хуудас. */
export default function AdminKoreanVideoPage() {
  const count = Array.isArray(zeroth) ? zeroth.length : 0;
  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="Солонгос бичлэг, сонсгол"
        description="Солонгос хүний жинхэнэ яриагаар хийсэн сонсголын дасгал, цаашид хадмалтай бичлэг энд байрлана."
      />
      <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
        <p className="text-base font-bold text-slate-900">🎧 Жинхэнэ яриа сонсоод угсрах</p>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Солонгос хүний жинхэнэ дуу хоолойг сонсоод өгүүлбэрийг үгээр нь угсардаг дасгал. Ахисан шатны сурагчдад «сонсголоо сайжруулах» нэмэлт хэсэг болж харагдана.
        </p>
        {count > 0 ? <p className="mt-1 text-sm font-semibold text-slate-800">{`Одоо ${count} өгүүлбэртэй.`}</p> : null}
        <Link href="/korean/sonsgol" className="admin-btn-primary mt-3 inline-flex">
          Нээж шалгах
        </Link>
      </div>
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
        <p className="text-base font-bold text-slate-900">▶ Хадмалтай бичлэг</p>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Солонгос хадмалтай бичлэг хараахан оруулаагүй. Хятад талын «Бичлэг» хэсэгтэй яг адил системээр (хадмал, үг дээр
          дарах, үгээр урсах) орно — ямар бичлэг оруулахаа хэлэхэд бэлэн болгоно.
        </p>
      </div>
    </div>
  );
}
