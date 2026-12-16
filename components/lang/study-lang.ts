/**
 * Суралцаж буй хэл (хятад / солонгос). Апп нээх бүрд асуудаг сонголтын (LanguageGate) хадгалалт.
 * Хуучин `selectedLanguage` (lib/learner-onboarding — үргэлж "zh")-ээс тусдаа: тэр нь хятад талын
 * хуудсуудын шүүлтүүр, энэ нь зөвхөн «аль нүүр рүү орох вэ» гэдгийг шийднэ.
 */
export type StudyLang = "zh" | "ko";

const KEY = "bs:studyLang";
/** Энэ нээлтэд (session) аль хэдийн сонгосон эсэх. */
const SESSION_KEY = "bs:studyLang:asked";

export function getStudyLang(): StudyLang | null {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "zh" || v === "ko" ? v : null;
  } catch {
    return null;
  }
}

export function setStudyLang(lang: StudyLang): void {
  try {
    window.localStorage.setItem(KEY, lang);
    window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    /* хувийн горим */
  }
}

export function askedThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return true;
  }
}

export function homeOf(lang: StudyLang): string {
  return lang === "ko" ? "/korean" : "/home";
}
