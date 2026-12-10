"use client";

/**
 * CSCA-д «сүүлд хаана байсан» — Нүүрээс 1 товшилтоор үргэлжлүүлэхэд.
 * Зөвхөн утсан дээр (localStorage). Ахицыг (bs:csca:concepts:*) хөндөхгүй, зөвхөн уншина.
 */

export const CSCA_LAST_KEY = "bs:csca:last";
const CSCA_CHECKED_KEY = "bs:csca:checked";
const HOME_FOCUS_KEY = "bs:homeFocus";
const SUBJECT_IDS = ["math", "physics", "chemistry", "likezhongwen", "wenke"] as const;

const SUBJECT_TITLE: Record<string, string> = {
  math: "Математик",
  physics: "Физик",
  chemistry: "Хими",
  likezhongwen: "Хятад хэл · байгалийн ухаан",
  wenke: "Хятад хэл · хүмүүнлэг",
};

export function cscaSubjectShort(subject: string): string {
  return SUBJECT_TITLE[subject] ?? "CSCA";
}

export type CscaLast = {
  subject: string;
  /** Одоо байгаа газар. */
  href: string;
  title: string;
  /** Ойлголт бол: дуусгасны дараа Нүүр дараагийнхыг санал болгоно. */
  conceptId?: string | null;
  nextHref?: string | null;
  nextTitle?: string | null;
  at: number;
};

export type CscaContinue = { subject: string; subjectTitle: string; href: string; title: string };

type ProgressEntry = { status?: string; at?: number };

function readProgress(subject: string): Record<string, ProgressEntry> {
  try {
    const raw = window.localStorage.getItem(`bs:csca:concepts:${subject}`);
    return raw ? (JSON.parse(raw) as Record<string, ProgressEntry>) : {};
  } catch {
    return {};
  }
}

function readLast(): CscaLast | null {
  try {
    const raw = window.localStorage.getItem(CSCA_LAST_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as CscaLast;
    return v && typeof v.href === "string" && v.href.startsWith("/csca/") ? v : null;
  } catch {
    return null;
  }
}

/** CSCA-ийн хичээл/ойлголт нээх бүрд дуудна. Анх удаа тэмдэглэхэд Нүүрийг CSCA тал руу эргүүлнэ (дараа нь хүн өөрөө сэлгэнэ). */
export function recordCscaVisit(visit: Omit<CscaLast, "at">) {
  try {
    const first = !window.localStorage.getItem(CSCA_LAST_KEY);
    window.localStorage.setItem(CSCA_LAST_KEY, JSON.stringify({ ...visit, at: Date.now() }));
    if (first) window.localStorage.setItem(HOME_FOCUS_KEY, "csca");
  } catch {
    /* ignore */
  }
}

/** Энэ өөрчлөлтөөс өмнө CSCA үзэж байсан хүн: ахицаас нь сүүлд үзсэн хичээлийг олно. */
function resolveFromProgress(): CscaContinue | null {
  let best: { subject: string; at: number } | null = null;
  for (const subject of SUBJECT_IDS) {
    for (const entry of Object.values(readProgress(subject))) {
      const at = typeof entry?.at === "number" ? entry.at : 0;
      if (!best || at > best.at) best = { subject, at };
    }
  }
  if (!best) return null;
  return {
    subject: best.subject,
    subjectTitle: cscaSubjectShort(best.subject),
    href: `/csca/${best.subject}/map`,
    title: "Ойлголтын газрын зураг",
  };
}

/** Нүүрт үзүүлэх «CSCA-г үргэлжлүүлэх» зорилт. CSCA үзээгүй хүнд null. */
export function resolveCscaContinue(): CscaContinue | null {
  const last = readLast();
  if (!last) return resolveFromProgress();
  const subjectTitle = cscaSubjectShort(last.subject);
  if (last.conceptId && last.nextHref) {
    const status = readProgress(last.subject)[last.conceptId]?.status;
    if (status === "learned" || status === "shaky") {
      return { subject: last.subject, subjectTitle, href: last.nextHref, title: last.nextTitle || "Дараагийн ойлголт" };
    }
  }
  return { subject: last.subject, subjectTitle, href: last.href, title: last.title };
}

/**
 * Өөр утсан дээр CSCA үзэж байсан (нэвтэрсэн) хүн: серверийн ахицаас нэг удаа шалгана.
 * Утас бүрд ганц удаа; хүснэгт байхгүй/офлайн бол чимээгүй алгасна.
 */
export async function checkCscaOnServerOnce(): Promise<CscaContinue | null> {
  try {
    if (window.localStorage.getItem(CSCA_CHECKED_KEY)) return null;
    const { hasSupabaseConfig, supabase } = await import("@/lib/supabase/client");
    if (!hasSupabaseConfig || !supabase) return null;
    const { getAuthenticatedUserId } = await import("@/lib/supabase/auth");
    const { userId } = await getAuthenticatedUserId();
    if (!userId) return null;
    const { data, error } = await supabase
      .from("user_csca_concepts")
      .select("subject, at")
      .eq("user_id", userId)
      .order("at", { ascending: false })
      .limit(1);
    window.localStorage.setItem(CSCA_CHECKED_KEY, "1");
    const row = (data ?? [])[0] as { subject?: string } | undefined;
    if (error || !row?.subject || !(row.subject in SUBJECT_TITLE)) return null;
    const found: CscaLast = {
      subject: row.subject,
      href: `/csca/${row.subject}/map`,
      title: "Ойлголтын газрын зураг",
      at: Date.now(),
    };
    window.localStorage.setItem(CSCA_LAST_KEY, JSON.stringify(found));
    return { subject: found.subject, subjectTitle: cscaSubjectShort(found.subject), href: found.href, title: found.title };
  } catch {
    return null;
  }
}

/** Хамгийн ойрын шалгалт хүртэл хэдэн хоног (УБ цагаар). Өнгөрсөн бол null. */
export function cscaDaysLeft(examDates: string[], now: number): number | null {
  for (const iso of examDates) {
    const days = Math.ceil((new Date(`${iso}T00:00:00+08:00`).getTime() - now) / 86400000);
    if (days >= 0) return days;
  }
  return null;
}
