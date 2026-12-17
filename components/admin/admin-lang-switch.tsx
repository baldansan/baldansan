"use client";

import { usePathname, useRouter } from "next/navigation";
import { counterpartPath, setAdminLang, useAdminLang, type AdminLang } from "@/lib/admin/admin-lang";

const OPTIONS: Array<{ id: AdminLang; flag: string; label: string }> = [
  { id: "zh", flag: "🇨🇳", label: "Хятад хэл" },
  { id: "ko", flag: "🇰🇷", label: "Солонгос хэл" },
];

/**
 * Админы самбарын дээд талын солигч: Хятад хэл | Солонгос хэл.
 * Дарахад цэс, анги, даалгавар, хичээлийн сан, сурагчид бүгд тэр хэлнийхээр солигдоно;
 * зөвхөн нэг талд байдаг хуудсан дээр байвал нөгөө талын дүйх хуудас руу аваачна.
 */
export function AdminLangSwitch({ tone = "light" }: { tone?: "light" | "dark" }) {
  const lang = useAdminLang();
  const pathname = usePathname() ?? "";
  const router = useRouter();

  const pick = (next: AdminLang) => {
    if (next === lang) return;
    setAdminLang(next);
    const to = counterpartPath(pathname, next);
    if (to) router.push(to);
  };

  const wrap =
    tone === "dark"
      ? "flex w-full rounded-xl bg-white/10 p-1"
      : "inline-flex rounded-xl bg-slate-100 p-1 ring-1 ring-slate-200";
  return (
    <div role="group" aria-label="Аль хэлний самбар" className={wrap}>
      {OPTIONS.map((o) => {
        const on = o.id === lang;
        const cls =
          tone === "dark"
            ? on
              ? "bg-emerald-500 text-white shadow"
              : "text-slate-300 hover:bg-white/10"
            : on
              ? "bg-emerald-600 text-white shadow"
              : "text-slate-500 hover:text-slate-800";
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => pick(o.id)}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-bold transition ${cls}`}
          >
            <span aria-hidden className="mr-1.5">
              {o.flag}
            </span>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
