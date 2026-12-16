import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";

/** Солонгос хичээл дуусгасан нэг бүртгэл (user_points_ledger, ref `ko:<түлхүүр>`). */
export type KoreanCompletion = { userId: string; key: string; at: string };

export type KoreanAdminData = {
  completions: KoreanCompletion[];
  /** «Жинхэнэ яриа сонсоод угсар» тоглоомын оноо авсан удаа (ref `ko-zeroth:`). */
  gameRounds: number;
  /** Засагдаагүй «шалгах дэлгэц»-ийн алдаа (feedback, stage = ko-review). */
  openFlags: number;
  warnings: string[];
};

/**
 * Админы «Солонгос хэл» хэсгийн өгөгдөл. Солонгос хичээл DB-д биш кодод байдаг тул
 * сурагчийн ахицыг онооны бүртгэлээс уншина: хичээл дуусгахад `ko:<түлхүүр>` мөр нэг удаа бичигддэг
 * (2026-12-16-наас; түүнээс өмнөх болон нэвтрээгүй хүний явц энд байхгүй).
 */
export async function getKoreanAdminData(): Promise<KoreanAdminData> {
  const out: KoreanAdminData = { completions: [], gameRounds: 0, openFlags: 0, warnings: [] };
  const client = await createServerSupabaseClient();
  if (!client) {
    out.warnings.push("Supabase тохиргоо байхгүй.");
    return out;
  }

  try {
    const { data, error } = await client
      .from("user_points_ledger")
      .select("user_id, ref_id, created_at")
      .like("ref_id", "ko%")
      .order("created_at", { ascending: false })
      .limit(10000);
    if (error) {
      out.warnings.push(`Онооны бүртгэл уншигдсангүй: ${error.message}`);
    } else {
      for (const row of (data ?? []) as Record<string, unknown>[]) {
        const ref = String(row.ref_id ?? "");
        if (ref.startsWith("ko:")) {
          out.completions.push({
            userId: String(row.user_id),
            key: ref.slice(3),
            at: String(row.created_at),
          });
        } else if (ref.startsWith("ko-zeroth:")) {
          out.gameRounds += 1;
        }
      }
    }
  } catch {
    out.warnings.push("Онооны бүртгэл уншигдсангүй.");
  }

  try {
    const { count, error } = await client
      .from("feedback")
      .select("id", { count: "exact", head: true })
      .eq("stage", "ko-review")
      .is("resolved_at", null);
    if (!error) out.openFlags = count ?? 0;
  } catch {
    /* алдааны тоо гарахгүй ч хуудас ажиллана */
  }

  return out;
}
