import Link from "next/link";

const TABS = [
  { id: "lessons", href: "/admin/korean", label: "Хичээлүүд" },
  { id: "learners", href: "/admin/korean/learners", label: "Сурагчид" },
  { id: "flags", href: "/admin/feedback?stage=ko-review", label: "Алдааны жагсаалт" },
] as const;

/** «Солонгос хэл» хэсгийн дотоод цэс: Хичээлүүд · Сурагчид · Алдааны жагсаалт. */
export function KoreanAdminTabs({ active, openFlags }: { active: "lessons" | "learners"; openFlags: number }) {
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {TABS.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          className={
            t.id === active
              ? "rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white"
              : "rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          }
        >
          {t.label}
          {t.id === "flags" && openFlags > 0 ? (
            <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700">{openFlags}</span>
          ) : null}
        </Link>
      ))}
    </div>
  );
}

export function fmtKoreanAdminTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("mn-MN", {
      timeZone: "Asia/Ulaanbaatar",
      hour12: false,
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
