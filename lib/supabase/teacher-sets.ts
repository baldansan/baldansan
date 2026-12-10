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
}): Promise<Result<TeacherSet>> {
  if (!supabase) return { data: null, error: "Тохиргоо алга." };
  const payload = {
    title: input.title.trim(),
    note: input.note?.trim() || null,
    items: input.items,
    updated_at: new Date().toISOString(),
  };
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

export async function listLessonsForPicker(): Promise<LessonOption[]> {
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
