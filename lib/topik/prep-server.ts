import "server-only";
import { unstable_cache } from "next/cache";
import links from "@/content/topik-prep/links.json";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { TOPIK2_TYPES } from "./material";
import { PREP_PASS, PREP_STAGES, type PrepData, type PrepRec, type TypeStat } from "./prep";

type LinkRef = { t: "g" | "w"; book: string; lesson: string; part: string; glyph: string; title: string; href: string; key: string };
const LINKS = links as unknown as { refs: LinkRef[]; tests: Record<string, Record<string, number[]>> };

type QMeta = { testId: string; qNo: number };

/** TOPIK II-ийн асуултын id → (шалгалт, дугаар). Нийтийн өгөгдөл тул 10 минут хадгална. */
const loadQuestionIndex = unstable_cache(
  async (): Promise<Record<string, [string, number]>> => {
    const client = await createAnon();
    if (!client) return {};
    const out: Record<string, [string, number]> = {};
    for (let from = 0; from < 6000; from += 1000) {
      const { data } = await client
        .from("mock_test_questions")
        .select("id,test_id,q_no")
        .like("test_id", "K2%")
        .order("id")
        .range(from, from + 999);
      for (const row of (data ?? []) as { id: string; test_id: string; q_no: number }[]) out[row.id] = [row.test_id, row.q_no];
      if ((data?.length ?? 0) < 1000) break;
    }
    return out;
  },
  ["topik-prep-question-index-v1"],
  { revalidate: 600, tags: ["catalog:mock-tests"] }
);

async function createAnon() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(url, key, { auth: { persistSession: false } });
}

function typeKeyOf(qNo: number): string | null {
  for (const type of TOPIK2_TYPES) {
    if (type.sets.some(([from, to]) => qNo >= from && qNo <= to)) return type.key;
  }
  return null;
}

const EMPTY: PrepData = { signedIn: false, answered: 0, stage: 1, stageStat: { n: 0, right: 0 }, stats: {}, recs: [] };

/** Сурагчийн TOPIK II-ийн хариултуудаас: төрөл бүрийн гүйцэтгэл, одоогийн шат, хэрэгтэй хичээлийн хэсгүүд. */
export async function loadPrepData(): Promise<PrepData> {
  const client = await createServerSupabaseClient();
  if (!client) return EMPTY;
  const { data: auth } = await client.auth.getUser();
  const user = auth?.user;
  if (!user) return EMPTY;

  const attempts: { question_id: string; is_correct: boolean | null; created_at: string }[] = [];
  for (let from = 0; from < 4000; from += 1000) {
    const { data } = await client
      .from("question_attempts")
      .select("question_id,is_correct,created_at")
      .eq("user_id", user.id)
      .eq("stage", "mock_exam")
      .like("lesson_id", "K2%")
      .order("created_at", { ascending: false })
      .range(from, from + 999);
    attempts.push(...((data ?? []) as typeof attempts));
    if ((data?.length ?? 0) < 1000) break;
  }
  if (attempts.length === 0) return { ...EMPTY, signedIn: true };

  const index = await loadQuestionIndex();
  // Шинээс хуучин руу: асуулт бүрийн эхний мөр = хамгийн сүүлийн оролдлого.
  const latest: { meta: QMeta; ok: boolean; at: string; type: string }[] = [];
  const seen = new Set<string>();
  for (const row of attempts) {
    const id = String(row.question_id).replace(/^mock:/, "");
    if (seen.has(id)) continue;
    seen.add(id);
    const hit = index[id];
    if (!hit) continue;
    const type = typeKeyOf(hit[1]);
    if (!type || type.startsWith("w")) continue;
    latest.push({ meta: { testId: hit[0], qNo: hit[1] }, ok: row.is_correct === true, at: row.created_at, type });
  }

  // Төрөл бүрийн сүүлийн 20 хариулт.
  const stats: Record<string, TypeStat> = {};
  for (const row of latest) {
    const stat = (stats[row.type] ??= { n: 0, right: 0 });
    if (stat.n >= 20) continue;
    stat.n += 1;
    if (row.ok) stat.right += 1;
  }

  // Шат: доод шатуудаа давсан бол дээшилнэ.
  let stage: 1 | 2 | 3 = 1;
  let stageStat: TypeStat = { n: 0, right: 0 };
  for (const def of PREP_STAGES) {
    const rows = latest.filter((row) => def.types.includes(row.type)).slice(0, PREP_PASS.window);
    const stat = { n: rows.length, right: rows.filter((row) => row.ok).length };
    stage = def.n;
    stageStat = stat;
    const passed = stat.n >= PREP_PASS.minAnswered && stat.right / stat.n >= PREP_PASS.accuracy;
    if (!passed) break;
  }

  // Алдсан асуулт → номын дүрэм, үгийн хэсэг.
  const score = new Map<number, { count: number; strong: number; last: string }>();
  for (const row of latest) {
    if (row.ok) continue;
    const pairs = LINKS.tests[row.meta.testId]?.[String(row.meta.qNo)] ?? [];
    for (let n = 0; n + 1 < pairs.length; n += 2) {
      const ref = pairs[n];
      // хүч 3 = Тэмээ багшийн шошго (баттай), 2 = үг, 1 = эх бичвэрээс таньсан (сул)
      const strong = pairs[n + 1] >= 3 ? 1 : 0;
      const cur = score.get(ref);
      if (!cur) score.set(ref, { count: 1, strong, last: row.at });
      else {
        cur.count += 1;
        cur.strong += strong;
        if (row.at > cur.last) cur.last = row.at;
      }
    }
  }
  const byKey = new Map<string, PrepRec>();
  for (const [ref, value] of score) {
    const meta = LINKS.refs[ref];
    if (!meta) continue;
    const cur = byKey.get(meta.key);
    if (cur) {
      cur.count += value.count;
      cur.strong += value.strong;
      if (value.last > cur.last) cur.last = value.last;
      if (meta.glyph && !cur.glyph.includes(meta.glyph)) cur.glyph = cur.glyph ? `${cur.glyph} · ${meta.glyph}` : meta.glyph;
    } else {
      byKey.set(meta.key, { key: meta.key, t: meta.t, book: meta.book, lesson: meta.lesson, part: meta.part, glyph: meta.glyph, title: meta.title, href: meta.href, count: value.count, strong: value.strong, last: value.last });
    }
  }
  const recs = [...byKey.values()]
    // дүрэм эхэнд (ижил тоотой бол), дараа нь олон алдсан нь
    .sort((a, b) => b.strong - a.strong || b.count - a.count || (a.t === b.t ? 0 : a.t === "g" ? -1 : 1) || b.last.localeCompare(a.last))
    .slice(0, 40);

  return { signedIn: true, answered: latest.length, stage, stageStat, stats, recs };
}
