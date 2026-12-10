import Link from "next/link";
import type { TeacherAccess } from "@/lib/teacher/teacher-access";

const COPY: Record<
  Exclude<TeacherAccess, "admin" | "approved">,
  { icon: string; title: string; body: string; tone: string; cta?: string }
> = {
  none: {
    icon: "🧑‍🏫",
    title: "Эхлээд багшийн бүртгэлээ үүсгэнэ",
    body: "Нэр, ажилладаг сургуулиа бичээд хүсэлт илгээнэ. Баталгаажмагц анги нээж, сурагчдаа оруулах боломжтой болно.",
    tone: "bg-white ring-slate-200",
    cta: "Багшийн бүртгэл үүсгэх",
  },
  pending: {
    icon: "⏳",
    title: "Таны хүсэлт илгээгдсэн — батлагдахыг хүлээж байна",
    body: "Бид таны мэдээллийг шалгаад багшийн эрхийг нээнэ. Ихэвчлэн 1 ажлын өдөрт багтана. Батлагдсаны дараа энэ хуудсанд анги нээх хэсэг гарч ирнэ.",
    tone: "bg-amber-50 ring-amber-200",
    cta: "Мэдээллээ засах",
  },
  rejected: {
    icon: "✋",
    title: "Багшийн хүсэлт батлагдаагүй",
    body: "Мэдээллээ (сургууль, утас) гүйцээж бичээд дахин илгээнэ үү, эсвэл бидэнтэй холбогдоно уу.",
    tone: "bg-red-50 ring-red-200",
    cta: "Мэдээллээ засах",
  },
  blocked: {
    icon: "🚫",
    title: "Шинэ анги нээх эрх хаагдсан байна",
    body: "Өмнө нээсэн ангиуд тань хэвээр. Дэлгэрэнгүйг бидэнтэй холбогдож лавлана уу.",
    tone: "bg-red-50 ring-red-200",
  },
};

export function TeacherAccessNotice({
  access,
  showCta = true,
}: {
  access: Exclude<TeacherAccess, "admin" | "approved">;
  showCta?: boolean;
}) {
  const c = COPY[access];
  return (
    <section className={`rounded-2xl p-5 ring-1 sm:p-6 ${c.tone}`}>
      <p className="text-3xl" aria-hidden>
        {c.icon}
      </p>
      <h2 className="mt-2 text-lg font-bold text-slate-900">{c.title}</h2>
      <p className="mt-1.5 text-sm leading-6 text-slate-700">{c.body}</p>
      {showCta && c.cta ? (
        <Link
          href="/teacher/setup"
          className="mt-4 inline-flex rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600"
        >
          {c.cta}
        </Link>
      ) : null}
    </section>
  );
}
