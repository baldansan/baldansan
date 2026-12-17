/**
 * Суралцаж буй хэл (хятад / солонгос) — «нэг хүн = нэг хэл».
 * Бүртгэлийн user_metadata.study_lang-д хадгална (бүх төхөөрөмжид адил), localStorage нь зөвхөн хурдан кэш.
 * Анх бүртгүүлэх/нэвтрэх үед нэг л удаа асууна (LanguageGate); дараа нь зөвхөн Тохиргоо → «Сурах хэл»-ээс солино.
 * Хуучин `selectedLanguage` (lib/learner-onboarding — үргэлж "zh")-ээс тусдаа.
 */
import { supabase } from "@/lib/supabase/client";

export type StudyLang = "zh" | "ko";

const KEY = "bs:studyLang";
export const STUDY_LANG_EVENT = "bs:study-lang";

export function isStudyLang(v: unknown): v is StudyLang {
  return v === "zh" || v === "ko";
}

/** Кэшлэгдсэн сонголт (бүртгэлийнх нь нэвтрэхэд syncStudyLangFromAccount-оор энд орно). */
export function getStudyLang(): StudyLang | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return isStudyLang(v) ? v : null;
  } catch {
    return null;
  }
}

/** Зөвхөн энэ төхөөрөмжийн кэш — солонгос хуудас нээхэд цэсийг солонгос болгоход; бүртгэлийн сонголтыг хөндөхгүй. */
export function cacheStudyLang(lang: StudyLang): void {
  cache(lang);
}

function cache(lang: StudyLang): void {
  try {
    window.localStorage.setItem(KEY, lang);
  } catch {
    /* хувийн горим */
  }
  window.dispatchEvent(new Event(STUDY_LANG_EVENT));
}

/** Сонголтыг кэш + бүртгэлд хадгална (нэвтрээгүй бол зөвхөн кэш). */
export async function setStudyLang(lang: StudyLang): Promise<void> {
  cache(lang);
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getUser();
    if (data.user && data.user.user_metadata?.study_lang !== lang) {
      await supabase.auth.updateUser({ data: { study_lang: lang } });
    }
  } catch {
    /* сүлжээгүй бол дараа нь дахин хадгална */
  }
}

/**
 * Бүртгэлд хадгалсан хэлийг кэштэй нийцүүлнэ. Буцаах: хэл (эсвэл null = анх удаа, асуух хэрэгтэй).
 * Бүртгэлд байхгүй ч кэшид байвал (хуучин хэрэглэгч) бүртгэлд бичнэ.
 */
export async function syncStudyLangFromAccount(): Promise<StudyLang | null> {
  const cached = getStudyLang();
  if (!supabase) return cached;
  try {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) return cached;
    const remote = user.user_metadata?.study_lang;
    if (isStudyLang(remote)) {
      if (remote !== cached) cache(remote);
      return remote;
    }
    if (cached) {
      await supabase.auth.updateUser({ data: { study_lang: cached } });
      return cached;
    }
    return null;
  } catch {
    return cached;
  }
}

export function homeOf(lang: StudyLang): string {
  return lang === "ko" ? "/korean" : "/home";
}

/** Доод/дээд цэсийн таб бүр солонгос хэл сонгосон хүнд хаашаа очих вэ. */
export const KOREAN_NAV: Record<"home" | "books" | "review" | "games" | "profile", string> = {
  home: "/korean",
  books: "/korean/nom",
  review: "/korean/davtah",
  games: "/korean/togloom",
  profile: "/korean/profail",
};
