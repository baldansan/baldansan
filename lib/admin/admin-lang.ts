"use client";

import { useSyncExternalStore } from "react";
import { useTeacherPreview, useWorkspaceRole } from "@/components/workspace/workspace-context";

/**
 * Админы самбарын «аль хэлний талыг харж байна» сонголт: Хятад хэл | Солонгос хэл.
 * Дээд мөрний солигчоор солино. Солонгос талд цэс, анги, даалгавар, хичээлийн сан,
 * сурагчид бүгд солонгос хэлнийхээр гарна. Зөвхөн энэ төхөөрөмжид хадгална.
 */
export type AdminLang = "zh" | "ko";

const KEY = "bs:adminLang";
const EVENT = "bs:admin-lang";

export function getAdminLang(): AdminLang {
  if (typeof window === "undefined") return "zh";
  try {
    return window.localStorage.getItem(KEY) === "ko" ? "ko" : "zh";
  } catch {
    return "zh";
  }
}

export function setAdminLang(lang: AdminLang): void {
  try {
    window.localStorage.setItem(KEY, lang);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Админы сонгосон тал. Сервер дээр ба анхны зурагдалтад "zh". */
export function useAdminLang(): AdminLang {
  return useSyncExternalStore(subscribe, getAdminLang, () => "zh" as AdminLang);
}

/**
 * Хуудсууд жагсаалтаа шүүхэд хэрэглэнэ. Зөвхөн админд (эзэмшигчид) шүүлт үйлчилнэ —
 * багш нар солигчгүй тул тэдэнд null (шүүхгүй, бүх анги нь харагдана).
 */
export function useAdminLangFilter(): AdminLang | null {
  const role = useWorkspaceRole();
  const { previewing } = useTeacherPreview();
  const lang = useAdminLang();
  return role === "admin" && !previewing ? lang : null;
}

/** Шинэ солонгос ангийн түвшин (classrooms.level — чөлөөт бичвэр). */
export const KO_CLASS_LEVELS = [
  "Солонгос · Хангыл",
  "TOPIK1",
  "TOPIK2",
  "TOPIK3",
  "TOPIK4",
  "TOPIK5",
  "TOPIK6",
  "Солонгос · Холимог",
] as const;

/** Анги аль хэлнийх вэ: түвшин нь TOPIK / «Солонгос …», эсвэл заавал хөтөлбөр нь солонгос ном. */
export function classLang(c: { level?: string | null; curriculumCourseId?: string | null }): AdminLang {
  if (/^\s*(topik|солонгос)/i.test(c.level ?? "")) return "ko";
  if ((c.curriculumCourseId ?? "").toLowerCase().startsWith("ko-")) return "ko";
  return "zh";
}

/** Жагсаалтыг сонгосон талаар шүүнэ (lang = null бол хэвээр). */
export function filterByAdminLang<T extends { level?: string | null; curriculumCourseId?: string | null }>(
  list: T[],
  lang: AdminLang | null,
): T[] {
  return lang ? list.filter((c) => classLang(c) === lang) : list;
}

/** Хичээлийн id солонгос уу (ko:…). */
export function lessonLang(lessonId: string | null | undefined): AdminLang {
  return (lessonId ?? "").startsWith("ko:") ? "ko" : "zh";
}

/** Солигч дарахад одоогийн хуудасны нөгөө талын дүйх хуудас (байхгүй бол null = хуудсандаа үлдэнэ). */
export function counterpartPath(pathname: string, to: AdminLang): string | null {
  if (to === "ko") {
    if (pathname.startsWith("/admin/korean") || pathname.startsWith("/admin/import/korean")) return null;
    if (pathname.startsWith("/admin/learners")) return "/admin/korean/learners";
    if (pathname.startsWith("/admin/lessons") || pathname.startsWith("/admin/analytics") || pathname.startsWith("/admin/source") || pathname.startsWith("/admin/overview")) return "/admin/korean";
    if (pathname.startsWith("/admin/import")) return "/admin/import/korean";
    if (pathname.startsWith("/admin/dictionary")) return "/admin/korean/dictionary";
    if (pathname.startsWith("/admin/mock-tests")) return "/admin/korean/topik";
    if (pathname.startsWith("/admin/bichleg")) return "/admin/korean/bichleg";
    if (pathname.startsWith("/admin/feedback")) return "/admin/feedback?stage=ko-review";
    if (/^\/teacher\/(classes|assignments)\/[^/]+/.test(pathname) && !/\/new$/.test(pathname)) return pathname.startsWith("/teacher/classes") ? "/teacher/classes" : "/teacher/assignments";
    return null;
  }
  if (pathname.startsWith("/admin/korean/learners")) return "/admin/learners";
  if (pathname.startsWith("/admin/korean/dictionary")) return "/admin/dictionary";
  if (pathname.startsWith("/admin/korean/topik")) return "/admin/mock-tests/tutor-notes";
  if (pathname.startsWith("/admin/korean/bichleg")) return "/admin/bichleg";
  if (pathname.startsWith("/admin/korean")) return "/teacher/library";
  if (pathname.startsWith("/admin/import/korean")) return "/admin/import";
  if (pathname.startsWith("/admin/feedback")) return "/admin/feedback";
  if (/^\/teacher\/(classes|assignments)\/[^/]+/.test(pathname) && !/\/new$/.test(pathname)) return pathname.startsWith("/teacher/classes") ? "/teacher/classes" : "/teacher/assignments";
  return null;
}
