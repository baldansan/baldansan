/**
 * Админ: «Хамгийн их алддаг асуулт, урхи» — бүх хэрэглэгчийн сүүлийн тестийн оролдлогоос.
 * Аль асуулт, аль урхинд хүмүүс хамгийн их унаж байгааг, аль тайлбар сул байж болохыг харуулна.
 */
import "server-only";
import { getAdminServiceRoleSupabaseClient } from "@/lib/supabase/admin-service-role-client";
import { loadTrapTypes } from "@/lib/mock-test/temee-test-notes";
import { TRAP_TYPES } from "@/lib/mock-test/trap-types";

const ATTEMPT_LIMIT = 8000;
const MIN_ATTEMPTS = 3;
const TOP = 40;
const CHUNK = 200;

export type MissedQuestion = {
  testId: string;
  qNo: number;
  skill: string;
  attempts: number;
  wrong: number;
  users: number;
  trapLabel: string | null;
};

export type MissedReport = {
  ok: boolean;
  error?: string;
  totalAttempts: number;
  totalUsers: number;
  since: string | null;
  questions: MissedQuestion[];
  traps: { label: string; attempts: number; wrong: number }[];
};

export async function fetchMissedReport(): Promise<MissedReport> {
  const empty: MissedReport = { ok: false, totalAttempts: 0, totalUsers: 0, since: null, questions: [], traps: [] };
  const admin = await getAdminServiceRoleSupabaseClient();
  if (!admin.ok) return { ...empty, error: admin.error };

  const { data: attempts, error } = await admin.client
    .from("question_attempts")
    .select("question_id,is_correct,user_id,created_at")
    .eq("stage", "mock_exam")
    .like("question_id", "mock:%")
    .order("created_at", { ascending: false })
    .limit(ATTEMPT_LIMIT);
  if (error) return { ...empty, error: error.message };

  const stats = new Map<string, { attempts: number; wrong: number; users: Set<string> }>();
  const allUsers = new Set<string>();
  for (const row of attempts ?? []) {
    const id = String(row.question_id).slice(5);
    const cell = stats.get(id) ?? { attempts: 0, wrong: 0, users: new Set<string>() };
    cell.attempts += 1;
    if (row.is_correct === false) cell.wrong += 1;
    if (row.user_id) {
      cell.users.add(String(row.user_id));
      allUsers.add(String(row.user_id));
    }
    stats.set(id, cell);
  }

  const ids = [...stats.keys()];
  const meta = new Map<string, { testId: string; qNo: number; skill: string }>();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { data } = await admin.client
      .from("mock_test_questions")
      .select("id,test_id,q_no,skill")
      .in("id", ids.slice(i, i + CHUNK));
    for (const row of data ?? []) {
      meta.set(String(row.id), { testId: String(row.test_id), qNo: Number(row.q_no), skill: String(row.skill) });
    }
  }

  const testIds = [...new Set([...meta.values()].map((item) => item.testId))];
  const typesByTest = new Map<string, Record<string, string>>();
  await Promise.all(testIds.map(async (id) => typesByTest.set(id, await loadTrapTypes(id))));

  const trapTotals = new Map<string, { attempts: number; wrong: number }>();
  const questions: MissedQuestion[] = [];
  for (const [id, cell] of stats) {
    const info = meta.get(id);
    if (!info) continue;
    const type = typesByTest.get(info.testId)?.[String(info.qNo)];
    const label = type ? (TRAP_TYPES[type]?.label ?? null) : null;
    if (label) {
      const total = trapTotals.get(label) ?? { attempts: 0, wrong: 0 };
      total.attempts += cell.attempts;
      total.wrong += cell.wrong;
      trapTotals.set(label, total);
    }
    if (cell.attempts >= MIN_ATTEMPTS && cell.wrong > 0) {
      questions.push({ ...info, attempts: cell.attempts, wrong: cell.wrong, users: cell.users.size, trapLabel: label });
    }
  }
  questions.sort((a, b) => b.wrong / b.attempts - a.wrong / a.attempts || b.wrong - a.wrong);

  const rows = attempts ?? [];
  return {
    ok: true,
    totalAttempts: rows.length,
    totalUsers: allUsers.size,
    since: rows.length ? String(rows[rows.length - 1].created_at).slice(0, 10) : null,
    questions: questions.slice(0, TOP),
    traps: [...trapTotals.entries()]
      .map(([label, total]) => ({ label, ...total }))
      .sort((a, b) => b.wrong / Math.max(1, b.attempts) - a.wrong / Math.max(1, a.attempts)),
  };
}
