import { supabase } from "@/lib/supabase/client";

/** Сургуулийн оюутны дугаар (127-р migration) — МУИС-ийн оюутнууд. */

export type MyStudentId = { school: string; studentNo: string; name: string | null };

export type ClaimStatus =
  | "ok"
  | "not_found" // жагсаалтад байхгүй дугаар
  | "taken" // өөр бүртгэл баталгаажуулсан
  | "already" // энэ бүртгэл өөр дугаартай
  | "invalid"
  | "signin"
  | "unavailable"; // 127 ажиллаагүй / сүлжээний алдаа

const MISSING = /does not exist|schema cache|Could not find|PGRST202|42883/i;

export async function fetchMyStudentId(): Promise<{
  data: MyStudentId | null;
  available: boolean;
}> {
  if (!supabase) return { data: null, available: false };
  const { data, error } = await supabase.rpc("my_student_id");
  if (error) return { data: null, available: !MISSING.test(`${error.code} ${error.message}`) };
  const row = ((data ?? []) as { out_school: string; out_student_no: string; out_name: string | null }[])[0];
  return {
    data: row ? { school: row.out_school, studentNo: row.out_student_no, name: row.out_name } : null,
    available: true,
  };
}

export async function claimStudentId(
  studentNo: string,
  fullName: string
): Promise<{ status: ClaimStatus; mine: MyStudentId | null }> {
  if (!supabase) return { status: "unavailable", mine: null };
  const { data, error } = await supabase.rpc("claim_student_id", {
    p_student_no: studentNo,
    p_full_name: fullName,
  });
  if (error) return { status: "unavailable", mine: null };
  const row = ((data ?? []) as {
    out_status: ClaimStatus;
    out_school: string | null;
    out_student_no: string | null;
    out_name: string | null;
  }[])[0];
  if (!row) return { status: "unavailable", mine: null };
  const mine =
    (row.out_status === "ok" || row.out_status === "already") && row.out_school && row.out_student_no
      ? { school: row.out_school, studentNo: row.out_student_no, name: row.out_name }
      : null;
  return { status: row.out_status, mine };
}

/* ------------------------------ Админ ------------------------------ */

export type AdminStudentIdRow = {
  id: string;
  school: string;
  student_no: string;
  claimed_name: string | null;
  claimed_email: string | null;
  claimed_at: string | null;
  created_at: string;
};

/** Excel-ээс хуулсан бичвэрээс дугааруудыг салгана (мөр, таслал, таб, зай). */
export function parseStudentNumbers(text: string): string[] {
  const seen = new Set<string>();
  for (const raw of text.split(/[\n\r,;\t ]+/)) {
    const no = raw.replace(/[^\p{L}\p{N}]/gu, "").toUpperCase();
    if (no.length >= 3) seen.add(no);
  }
  return [...seen];
}
