import { getCurrentTeacherProfile } from "@/lib/supabase/classrooms";
import { supabase } from "@/lib/supabase/client";

/**
 * Багшийн анги нээх эрх (126-р migration).
 *  - admin     — эзэн/админ, үргэлж нээлттэй
 *  - approved  — админ баталсан багш
 *  - pending   — хүсэлт илгээсэн, хүлээж байна
 *  - rejected  — татгалзсан
 *  - blocked   — админ хаасан
 *  - none      — багшийн бүртгэл огт үүсгээгүй
 */
export type TeacherAccess = "admin" | "approved" | "pending" | "rejected" | "blocked" | "none";

export async function fetchTeacherAccess(): Promise<TeacherAccess> {
  if (!supabase) return "none";
  const [adminRes, profileRes] = await Promise.all([
    supabase.rpc("is_admin"),
    getCurrentTeacherProfile(),
  ]);
  if (adminRes.data === true) return "admin";
  const profile = profileRes.data;
  if (!profile) return "none";
  if (profile.blocked) return "blocked";
  return profile.approvalStatus;
}

export function canOpenClass(access: TeacherAccess): boolean {
  return access === "admin" || access === "approved";
}
