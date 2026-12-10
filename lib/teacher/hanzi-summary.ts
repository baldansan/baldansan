import { supabase } from "@/lib/supabase/client";
import { getDemoStudents, isDemoClassroomId } from "@/lib/teacher/demo-class";

/** Багшид харагдах ханзны товч тоо (128-р migration). */
export type HanziSummary = {
  userId: string;
  /** Дор хаяж нэг удаа бичсэн ханз. */
  charsWritten: number;
  /** Хамгийн сүүлд харахгүйгээр санаж зөв бичсэн ханз. */
  memorized: number;
  totalWrites: number;
  /** Хамгийн олон зураас алдсан ханзнууд (дээд тал нь 5). */
  hardest: { ch: string; mistakes: number; meaning: string | null }[];
  lastAt: string | null;
};

type Row = {
  student_user_id: string;
  chars_written: number;
  memorized: number;
  total_writes: number;
  hardest: unknown;
  last_at: string | null;
};

function mapRow(r: Row): HanziSummary {
  const hardest = Array.isArray(r.hardest)
    ? (r.hardest as { ch?: unknown; mistakes?: unknown; meaning?: unknown }[])
        .filter((h) => typeof h?.ch === "string")
        .map((h) => ({
          ch: String(h.ch),
          mistakes: Number(h.mistakes) || 0,
          meaning: typeof h.meaning === "string" && h.meaning.trim() ? h.meaning : null,
        }))
    : [];
  return {
    userId: String(r.student_user_id),
    charsWritten: Number(r.chars_written) || 0,
    memorized: Number(r.memorized) || 0,
    totalWrites: Number(r.total_writes) || 0,
    hardest,
    lastAt: r.last_at,
  };
}

/**
 * Ангийн (эсвэл нэг сурагчийн) ханзны тоо. `available: false` бол 128 ажиллаагүй —
 * дэлгэц ханзны хэсгийг нууна.
 */
export async function fetchClassHanziSummary(
  classroomId: string,
  studentUserId?: string
): Promise<{ available: boolean; byUser: Map<string, HanziSummary> }> {
  const byUser = new Map<string, HanziSummary>();
  if (!supabase) return { available: false, byUser };
  // Жишээ анги: ангийн мөргүй тул админы функцээр, сурагчдын id-аар.
  const demo = isDemoClassroomId(classroomId);
  const { data, error } = demo
    ? await supabase.rpc("admin_hanzi_summary", {
        p_users: studentUserId
          ? [studentUserId]
          : (await getDemoStudents(classroomId)).map((s) => s.studentUserId),
      })
    : await supabase.rpc("teacher_hanzi_summary", {
        p_classroom: classroomId,
        p_student: studentUserId ?? null,
      });
  if (error) return { available: false, byUser };
  for (const r of (data ?? []) as Row[]) {
    const s = mapRow(r);
    byUser.set(s.userId, s);
  }
  return { available: true, byUser };
}
