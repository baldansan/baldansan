import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";

/** Солонгос хичээл дуусгасан нэг бүртгэл (user_points_ledger, ref `ko:<түлхүүр>`). */
export type KoreanCompletion = {
  userId: string;
  key: string;
  at: string;
  /** Анх дуусгахдаа авсан од (1–3) ба алдааны тоо — 2026-12-17-ноос бичигддэг, өмнөх мөрд null. */
  stars: number | null;
  mistakes: number | null;
};

export type KoreanGrade = "A" | "B" | "C" | "D" | "F";

/**
 * Солонгос сурагчийн идэвхийн үнэлгээ (хятадын A–F-тэй ижил үсэг, энгийн дүрэм):
 * сүүлийн 7 хоногт 5+ хичээл = A, 3–4 = B, 1–2 = C; 8–14 хоног завсарласан = D; 14-өөс дээш = F.
 */
export function koreanGrade(completionTimes: string[], now = Date.now()): KoreanGrade {
  const day = 24 * 3600 * 1000;
  const times = completionTimes.map((t) => new Date(t).getTime()).filter((t) => Number.isFinite(t));
  if (times.length === 0) return "F";
  const week = times.filter((t) => now - t <= 7 * day).length;
  if (week >= 5) return "A";
  if (week >= 3) return "B";
  if (week >= 1) return "C";
  return now - Math.max(...times) <= 14 * day ? "D" : "F";
}

export type KoreanAdminData = {
  completions: KoreanCompletion[];
  /** «Жинхэнэ яриа сонсоод угсар» тоглоомын оноо авсан удаа (ref `ko-zeroth:`). */
  gameRounds: number;
  /** Засагдаагүй «шалгах дэлгэц»-ийн алдаа (feedback, stage = ko-review). */
  openFlags: number;
  warnings: string[];
  /** Өгөгдөл уншсан мөч (ms) — «сүүлийн 7 хоног»-ийг тооцоход. */
  now: number;
};

/**
 * Админы «Солонгос хэл» хэсгийн өгөгдөл. Солонгос хичээл DB-д биш кодод байдаг тул
 * сурагчийн ахицыг онооны бүртгэлээс уншина: хичээл дуусгахад `ko:<түлхүүр>` мөр нэг удаа бичигддэг
 * (2026-12-16-наас; түүнээс өмнөх болон нэвтрээгүй хүний явц энд байхгүй).
 */
export async function getKoreanAdminData(): Promise<KoreanAdminData> {
  const out: KoreanAdminData = { completions: [], gameRounds: 0, openFlags: 0, warnings: [], now: Date.now() };
  const client = await createServerSupabaseClient();
  if (!client) {
    out.warnings.push("Supabase тохиргоо байхгүй.");
    return out;
  }

  try {
    const { data, error } = await client
      .from("user_points_ledger")
      .select("user_id, ref_id, created_at, meta")
      .like("ref_id", "ko%")
      .order("created_at", { ascending: false })
      .limit(10000);
    if (error) {
      out.warnings.push(`Онооны бүртгэл уншигдсангүй: ${error.message}`);
    } else {
      for (const row of (data ?? []) as Record<string, unknown>[]) {
        const ref = String(row.ref_id ?? "");
        if (ref.startsWith("ko:")) {
          const meta = (row.meta ?? {}) as Record<string, unknown>;
          const stars = typeof meta.stars === "number" ? meta.stars : null;
          const mistakes = typeof meta.mistakes === "number" ? meta.mistakes : null;
          out.completions.push({
            userId: String(row.user_id),
            key: ref.slice(3),
            at: String(row.created_at),
            stars,
            mistakes,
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
