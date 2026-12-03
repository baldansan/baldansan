/**
 * «Миний зангын зураг» — хэрэглэгчийн бүх тестийн буруу хариултыг зангын төрлөөр нэгтгэнэ.
 * Асуулт бүрийн ХАМГИЙН СҮҮЛИЙН оролдлого буруу байвал л тоолно (дараа нь зөв бодсон бол хасагдана).
 * Зөвхөн сервер талд.
 */
import "server-only";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadTrapTypes } from "@/lib/mock-test/temee-test-notes";
import { TRAP_TYPES } from "@/lib/mock-test/trap-types";

const ATTEMPT_LIMIT = 3000;
const CHUNK = 200;

export type TrapMapRow = {
  type: string;
  label: string;
  advice: string;
  count: number;
  /** Дахин бодох холбоос: тест бүрээр, асуултын дугаарууд. */
  tests: { testId: string; qNos: number[] }[];
};

/** Бодсон асуултын дүнгээр гаргасан ойролцоо оноо (сонсгол, уншлага тус бүр 100-аас). */
export type ScoreEstimate = {
  level: number;
  parts: { skill: "listening" | "reading"; label: string; answered: number; correct: number; score: number | null }[];
};

/** Хэсэг бүрд дор хаяж ийм олон асуулт бодсон байж оноо таамаглана. */
const MIN_ANSWERED_FOR_SCORE = 15;

export type TrapMap = {
  signedIn: boolean;
  score: ScoreEstimate | null;
  /** Одоо буруу хэвээр байгаа асуултын тоо. */
  wrongCount: number;
  /** Буруу байгаа ч зангын төрөл тэмдэглэгдээгүй асуултын тоо. */
  untypedCount: number;
  /** Нэг удаа буруу бодоод дараа нь зөв бодсон асуултын тоо. */
  fixedCount: number;
  rows: TrapMapRow[];
};

export async function fetchTrapMap(): Promise<TrapMap> {
  const empty: TrapMap = { signedIn: false, score: null, wrongCount: 0, untypedCount: 0, fixedCount: 0, rows: [] };
  const client = await createServerSupabaseClient();
  if (!client) return empty;
  const { data: auth } = await client.auth.getUser();
  const user = auth?.user;
  if (!user) return empty;

  // Supabase нэг хүсэлтэд 1000 мөр л өгдөг тул хуудаслаж уншина.
  const attempts: { question_id: string; is_correct: boolean | null }[] = [];
  for (let from = 0; from < ATTEMPT_LIMIT; from += 1000) {
    const { data } = await client
      .from("question_attempts")
      .select("question_id,is_correct,created_at")
      .eq("user_id", user.id)
      .eq("stage", "mock_exam")
      .like("question_id", "mock:%")
      .order("created_at", { ascending: false })
      .range(from, from + 999);
    attempts.push(...((data ?? []) as { question_id: string; is_correct: boolean | null }[]));
    if ((data?.length ?? 0) < 1000) break;
  }

  // Шинээс хуучин руу: асуулт бүрийн эхний мөр = хамгийн сүүлийн оролдлого.
  const latest = new Map<string, boolean>();
  const everWrong = new Set<string>();
  for (const row of attempts) {
    const id = String(row.question_id).slice(5);
    if (!latest.has(id)) latest.set(id, row.is_correct === true);
    if (row.is_correct === false) everWrong.add(id);
  }
  const wrongSet = new Set([...latest.entries()].filter(([, ok]) => !ok).map(([id]) => id));
  const fixedCount = [...everWrong].filter((id) => latest.get(id) === true).length;
  const allIds = [...latest.keys()];
  if (allIds.length === 0) return { signedIn: true, score: null, wrongCount: 0, untypedCount: 0, fixedCount, rows: [] };

  const located: { testId: string; qNo: number }[] = [];
  // Түвшин → ур чадвар → [бодсон, зөв]
  const tally = new Map<number, Record<string, [number, number]>>();
  for (let i = 0; i < allIds.length; i += CHUNK) {
    const { data } = await client
      .from("mock_test_questions")
      .select("id,test_id,q_no,skill")
      .in("id", allIds.slice(i, i + CHUNK));
    for (const row of data ?? []) {
      const id = String(row.id);
      const testId = String(row.test_id);
      if (wrongSet.has(id)) located.push({ testId, qNo: Number(row.q_no) });
      const level = Number(testId.slice(1, 2));
      const skill = String(row.skill);
      if (!Number.isInteger(level) || (skill !== "listening" && skill !== "reading")) continue;
      const perLevel = tally.get(level) ?? {};
      const cell = perLevel[skill] ?? [0, 0];
      cell[0] += 1;
      if (latest.get(id)) cell[1] += 1;
      perLevel[skill] = cell;
      tally.set(level, perLevel);
    }
  }

  // Хамгийн их асуулт бодсон түвшнээр оноо таамаглана.
  let score: ScoreEstimate | null = null;
  const best = [...tally.entries()].sort(
    (a, b) =>
      Object.values(b[1]).reduce((sum, cell) => sum + cell[0], 0) -
      Object.values(a[1]).reduce((sum, cell) => sum + cell[0], 0)
  )[0];
  if (best) {
    const part = (skill: "listening" | "reading", label: string) => {
      const [answered, correct] = best[1][skill] ?? [0, 0];
      return {
        skill,
        label,
        answered,
        correct,
        score: answered >= MIN_ANSWERED_FOR_SCORE ? Math.round((correct / answered) * 100) : null,
      };
    };
    score = { level: best[0], parts: [part("listening", "Сонсгол"), part("reading", "Уншлага")] };
  }
  const wrongIds = [...wrongSet];
  if (wrongIds.length === 0) return { signedIn: true, score, wrongCount: 0, untypedCount: 0, fixedCount, rows: [] };

  const testIds = [...new Set(located.map((row) => row.testId))];
  const typesByTest = new Map<string, Record<string, string>>();
  await Promise.all(testIds.map(async (id) => typesByTest.set(id, await loadTrapTypes(id))));

  const byType = new Map<string, Map<string, number[]>>();
  for (const { testId, qNo } of located) {
    const type = typesByTest.get(testId)?.[String(qNo)];
    if (!type || !TRAP_TYPES[type]) continue;
    const tests = byType.get(type) ?? new Map<string, number[]>();
    tests.set(testId, [...(tests.get(testId) ?? []), qNo]);
    byType.set(type, tests);
  }

  const rows: TrapMapRow[] = [...byType.entries()]
    .map(([type, tests]) => {
      const list = [...tests.entries()]
        .map(([testId, qNos]) => ({ testId, qNos: qNos.sort((a, b) => a - b) }))
        .sort((a, b) => b.qNos.length - a.qNos.length);
      return {
        type,
        ...TRAP_TYPES[type],
        count: list.reduce((sum, item) => sum + item.qNos.length, 0),
        tests: list,
      };
    })
    .sort((a, b) => b.count - a.count);

  const typed = rows.reduce((sum, row) => sum + row.count, 0);
  return { signedIn: true, score, wrongCount: wrongIds.length, untypedCount: wrongIds.length - typed, fixedCount, rows };
}
