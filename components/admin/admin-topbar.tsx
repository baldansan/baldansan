"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { AdminNavBody } from "@/components/admin/admin-sidebar";
import { resolveAdminPageTitle } from "@/lib/admin/admin-nav";
import { LocaleToggle } from "@/components/i18n/locale-toggle";
import { AdminLangSwitch } from "@/components/admin/admin-lang-switch";
import { useAdminLang } from "@/lib/admin/admin-lang";
import {
  setTeacherPreview,
  useTeacherPreview,
  useWorkspaceRole,
} from "@/components/workspace/workspace-context";

export function AdminTopbar() {
  const pathname = usePathname();
  const title = resolveAdminPageTitle(pathname);
  const router = useRouter();
  const role = useWorkspaceRole();
  const { canPreview, previewing } = useTeacherPreview();
  const isAdmin = role === "admin" || (role === "unknown" && pathname.startsWith("/admin"));
  const adminLang = useAdminLang();

  const togglePreview = () => {
    const next = !previewing;
    setTeacherPreview(next);
    // Багшид /admin хуудас байхгүй — багшийн нүүр рүү аваачна.
    if (next && pathname.startsWith("/admin")) router.push("/teacher/today");
  };

  // Held as "which route is the drawer open for", so navigating away closes it
  // without an effect that re-renders on every route change.
  const [openForRoute, setOpenForRoute] = useState<string | null>(null);
  const menuOpen = openForRoute === pathname;
  const setMenuOpen = (open: boolean) => setOpenForRoute(open ? pathname : null);

  return (
    <header className="admin-topbar sticky top-0 z-30 shrink-0">
      <div className="flex items-center gap-3 px-4 py-3 lg:px-6">
        <button
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-controls="admin-mobile-nav"
          className="admin-btn-ghost shrink-0 px-3 lg:hidden"
        >
          <span aria-hidden>☰</span>
          <span className="sr-only">Цэс нээх</span>
        </button>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-slate-900 lg:text-base">
            {title}
          </p>
          <p className="hidden text-[10px] font-medium uppercase tracking-wider text-slate-500 sm:block">
            Бөөндөө Сурцгаая · Багшийн ажлын талбар
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <LocaleToggle />
          {canPreview ? (
            <button
              type="button"
              onClick={togglePreview}
              aria-pressed={previewing}
              title={
                previewing
                  ? "Админы харагдац руу буцах"
                  : "Батлагдсан багшид яг юу харагдахыг үзэх (таны эрх өөрчлөгдөхгүй)"
              }
              className={`hidden rounded-full px-3 py-1 text-xs font-semibold ring-1 sm:inline-flex ${
                previewing
                  ? "bg-amber-100 text-amber-900 ring-amber-300"
                  : "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100"
              }`}
            >
              {previewing ? "👁 Багшийн харагдац · буцах" : "Админ · багшийн нүдээр харах"}
            </button>
          ) : (
            <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 sm:inline">
              {isAdmin ? "Админ" : "Багш"}
            </span>
          )}
          <Link href="/" className="admin-btn-ghost text-xs sm:text-sm">
            Сурагчийн апп →
          </Link>
        </div>
      </div>

      {isAdmin ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200/70 px-4 py-2 lg:px-6">
          <AdminLangSwitch />
          <p className="text-xs text-slate-500">
            {adminLang === "ko"
              ? "Анги, даалгавар, хичээл, сурагчид бүгд солонгос хэлнийхээр харагдаж байна."
              : "Анги, даалгавар, хичээл, сурагчид бүгд хятад хэлнийхээр харагдаж байна."}
          </p>
        </div>
      ) : null}

      {menuOpen ? (
        <nav
          id="admin-mobile-nav"
          aria-label="Ажлын талбарын цэс"
          className="admin-sidebar max-h-[70vh] overflow-y-auto px-3 pb-5 pt-2 lg:hidden"
        >
          <AdminNavBody
            pathname={pathname}
            onNavigate={() => setMenuOpen(false)}
          />
        </nav>
      ) : null}
    </header>
  );
}
