import { supabase } from "@/lib/supabase/client";
import type { SetItem, TeacherSet } from "@/lib/teacher-sets/types";

const MISSING = /does not exist|schema cache|Could not find|PGRST205|42P01/i;

type Result<T> = { data: T | null; error: string | null; missing?: boolean };

function mapSet(r: Record<string, unknown>): TeacherSet {
  return {
    id: String(r.id),
    teacherUserId: String(r.teacher_user_id),
    title: String(r.title ?? ""),
    note: r.note ? String(r.note) : null,
    items: Array.isArray(r.items) ? (r.items as SetItem[]) : [],
    shared: r.shared === true,
    createdAt: String(r.created_at ?? ""),
    updatedAt: String(r.updated_at ?? ""),
  };
}

function fail<T>(error: { code?: string; message: string }): Result<T> {
  return {
    data: null,
    error: error.message,
    missing: MISSING.test(`${error.code ?? ""} ${error.message}`),
  };
}

export async function listMySets(): Promise<Result<TeacherSet[]>> {
  if (!supabase) return { data: [], error: null };
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { data: [], error: null };
  const { data, error } = await supabase
    .from("teacher_sets")
    .select("*")
    .eq("teacher_user_id", auth.user.id)
    .order("updated_at", { ascending: false });
  if (error) return fail(error);
  return { data: (data ?? []).map(mapSet), error: null };
}

export async function getSet(id: string): Promise<Result<TeacherSet>> {
  if (!supabase) return { data: null, error: "Тохиргоо алга." };
  const { data, error } = await supabase.from("teacher_sets").select("*").eq("id", id).maybeSingle();
  if (error) return fail(error);
  return { data: data ? mapSet(data) : null, error: null };
}

/** Олон багцын нэр, асуултууд (багшийн самбарт бичвэр харуулахад). */
export async function getSetsByIds(ids: string[]): Promise<TeacherSet[]> {
  if (!supabase || ids.length === 0) return [];
  const { data, error } = await supabase.from("teacher_sets").select("*").in("id", [...new Set(ids)]);
  if (error) return [];
  return (data ?? []).map(mapSet);
}

export async function saveSet(input: {
  id?: string;
  title: string;
  note?: string | null;
  items: SetItem[];
  /** undefined бол хөндөхгүй (132 ажиллаагүй үед багана байхгүй байж болно). */
  shared?: boolean;
}): Promise<Result<TeacherSet>> {
  if (!supabase) return { data: null, error: "Тохиргоо алга." };
  const payload: Record<string, unknown> = {
    title: input.title.trim(),
    note: input.note?.trim() || null,
    items: input.items,
    updated_at: new Date().toISOString(),
  };
  if (input.shared !== undefined) payload.shared = input.shared;
  const q = input.id
    ? supabase.from("teacher_sets").update(payload).eq("id", input.id).select("*").single()
    : supabase.from("teacher_sets").insert(payload).select("*").single();
  const { data, error } = await q;
  if (error) return fail(error);
  return { data: mapSet(data), error: null };
}

export async function deleteSet(id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: "Тохиргоо алга." };
  const { error } = await supabase.from("teacher_sets").delete().eq("id", id);
  return { error: error?.message ?? null };
}

/* ---------------- Номын хичээлээс үг сонгох ---------------- */

export type LessonOption = { id: string; title: string; courseId: string };
export type LessonWord = { chinese: string; pinyin: string | null; mongolian: string | null };

/** Солонгос хичээлүүд (кодод байдаг) — /api/korean/catalog. */
async function listKoreanLessonsForPicker(): Promise<LessonOption[]> {
  try {
    const res = await fetch("/api/korean/catalog");
    if (!res.ok) return [];
    const json = (await res.json()) as { lessons?: { id: string; title: string; courseId: string; courseTitle: string | null }[] };
    return (json.lessons ?? []).map((l) => ({
      id: l.id,
      title: l.courseTitle ? `${l.courseTitle} · ${l.title}` : l.title,
      courseId: l.courseId,
    }));
  } catch {
    return [];
  }
}

/** Солонгос хичээлийн үгс: номын өгөгдлөөс (үг + монгол утга). */
async function getKoreanLessonWords(lessonId: string): Promise<LessonWord[]> {
  const key = lessonId.slice(3).split("#")[0];
  const m = /^(?:h(.+)|b(.+)|k([0-9]+[ab]?)-(.+))$/.exec(key);
  if (!m) return [];
  const book = m[1] ? "hangul" : m[2] ? "1" : m[3];
  const id = m[1] ?? m[2] ?? m[4];
  const { REVIEW_BOOKS } = await import("@/components/hangul/review/extract");
  const loader = REVIEW_BOOKS.find((b) => b.key === book);
  if (!loader) return [];
  const data = await loader.load();
  const seen = new Set<string>();
  const out: LessonWord[] = [];
  for (const item of data.items) {
    if (item.lesson !== id || item.kind !== "Үг, өгүүлбэр" || !item.ko || !item.mn) continue;
    const ko = item.ko.split("  (")[0].trim();
    const mn = item.mn.split("\n")[0].trim();
    if (!/^[가-힣]{1,8}$/.test(ko) || !mn || mn.length > 40 || seen.has(ko)) continue;
    seen.add(ko);
    out.push({ chinese: ko, pinyin: null, mongolian: mn });
  }
  return out;
}

/** lang: "zh" = зөвхөн хятад, "ko" = зөвхөн солонгос, null = хоёулаа (хятад эхэндээ). */
export async function listLessonsForPicker(lang: "zh" | "ko" | null = null): Promise<LessonOption[]> {
  if (lang === "ko") return listKoreanLessonsForPicker();
  const zh = await listChineseLessonsForPicker();
  return lang === "zh" ? zh : [...zh, ...(await listKoreanLessonsForPicker())];
}

async function listChineseLessonsForPicker(): Promise<LessonOption[]> {
  const { getSupabaseAssignableLessons } = await import("@/lib/supabase/content");
  const res = await getSupabaseAssignableLessons();
  const list = (Array.isArray(res) ? res : ((res as { data?: unknown }).data ?? [])) as {
    id: string;
    title: string;
    courseId: string;
    courseTitle: string | null;
  }[];
  return list.map((l) => ({
    id: l.id,
    title: l.courseTitle ? `${l.courseTitle} · ${l.title}` : l.title,
    courseId: l.courseId,
  }));
}

export async function getLessonWords(lessonId: string): Promise<LessonWord[]> {
  if (lessonId.startsWith("ko:")) return getKoreanLessonWords(lessonId);
  if (!supabase) return [];
  const { data } = await supabase
    .from("vocabulary_words")
    .select("chinese, pinyin, mongolian, order_index")
    .eq("lesson_id", lessonId)
    .order("order_index", { ascending: true })
    .limit(300);
  return ((data ?? []) as Record<string, unknown>[])
    .map((r) => ({
      chinese: String(r.chinese ?? "").trim(),
      pinyin: r.pinyin ? String(r.pinyin) : null,
      mongolian: r.mongolian ? String(r.mongolian) : null,
    }))
    .filter((w) => w.chinese);
}

/* ---------------- Багш нарын сан (хуваалцсан дасгал) ---------------- */

export type SharedSet = TeacherSet & { teacherName: string };

/** Бусад багшийн хуваалцсан дасгалууд. 132 ажиллаагүй бол missing. */
export async function listSharedSets(): Promise<Result<SharedSet[]>> {
  if (!supabase) return { data: [], error: null };
  const { data, error } = await supabase.rpc("shared_teacher_sets");
  if (error) return fail(error);
  return {
    data: ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      ...mapSet({ ...r, shared: true }),
      teacherName: String(r.teacher_name ?? "Багш"),
    })),
    error: null,
  };
}

/** Бусдын дасгалыг өөрийн болгож хуулна (эх хувь хэвээр). */
export async function copySet(source: TeacherSet): Promise<Result<TeacherSet>> {
  return saveSet({ title: `${source.title} (хуулбар)`, note: source.note, items: source.items });
}

/* ---------------- Дүн ---------------- */

export type SetAttemptRow = {
  user_id: string;
  question_id: string;
  is_correct: boolean;
  selected_answer: string | null;
  created_at: string;
};

/** Энэ дасгалын хариултууд — зөвхөн өгөгдсөн сурагчдынх (багшийн RLS-ээр хязгаарлагдана). */
export async function getSetAttempts(setId: string, userIds: string[]): Promise<SetAttemptRow[]> {
  if (!supabase || userIds.length === 0) return [];
  const out: SetAttemptRow[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase
      .from("question_attempts")
      .select("user_id, question_id, is_correct, selected_answer, created_at")
      .eq("lesson_id", `set:${setId}`)
      .in("user_id", userIds)
      .order("created_at", { ascending: true })
      .range(from, from + 999);
    if (error || !data) break;
    out.push(...(data as SetAttemptRow[]));
    if (data.length < 1000) break;
  }
  return out;
}
