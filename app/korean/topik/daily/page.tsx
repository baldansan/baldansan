import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TopikDailyPicker } from "@/components/topik/topik-daily-picker";
import { describeTopikId } from "@/lib/mock-test/test-lang";
import { fetchMockTestQuestions, fetchMockTestsCached } from "@/lib/supabase/mock-tests-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Өдрийн 5 TOPIK асуулт — Бөөндөө Сурцгаая" };

/** Улаанбаатарын цагаар өнөөдрийн дугаар (өдөр бүр өөр асуулт). */
function ulaanbaatarDayIndex(): number {
  return Math.floor((Date.now() + 8 * 3600 * 1000) / 86400000);
}

/** Жагсаалтаас `count` ширхгийг эхнээс төгсгөл хүртэл тарааж, өдөр бүр өөрөөр сонгоно. */
function spread(all: number[], count: number, round: number): number[] {
  const n = Math.min(count, all.length);
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const from = Math.floor((all.length * i) / n);
    const size = Math.max(1, Math.floor(all.length / n));
    out.push(all[from + ((round * 7 + i * 3) % size)]);
  }
  return [...new Set(out)];
}

/** Өнөөдрийн 5 жинхэнэ TOPIK асуулт: 2 сонсгол + 3 уншлага (бичих даалгавар орохгүй). */
async function pickDaily(level: 1 | 2, dayIndex: number): Promise<{ testId: string; qNos: number[] } | null> {
  const tests = (await fetchMockTestsCached())
    .filter((t) => t.language === "ko" && t.is_active !== false && describeTopikId(t.id)?.level === level)
    .map((t) => t.id)
    .sort();
  if (tests.length === 0) return null;
  const testId = tests[dayIndex % tests.length];
  const round = Math.floor(dayIndex / tests.length);
  const questions = (await fetchMockTestQuestions(testId)).filter(
    (q) => Array.isArray(q.options) && q.options.length > 0 && q.correct_answer != null && q.skill !== "writing"
  );
  const nos = (skill: string) => questions.filter((q) => q.skill === skill).map((q) => q.q_no).sort((a, b) => a - b);
  const listening = spread(nos("listening"), 2, round);
  const reading = spread(nos("reading"), 5 - listening.length, round);
  const qNos = [...listening, ...reading];
  return qNos.length > 0 ? { testId, qNos } : null;
}

/** «Өдрийн 5 TOPIK асуулт» — хятад талын «Өдрийн 5 HSK асуулт»-тай адил. */
export default async function TopikDailyPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level: raw } = await searchParams;
  const level = Number(raw);
  let empty = false;
  if (level === 1 || level === 2) {
    const pick = await pickDaily(level, ulaanbaatarDayIndex());
    if (pick) redirect(`/review/practice/${pick.testId}?q=${pick.qNos.join(",")}&daily=ko`);
    empty = true;
  }
  return <TopikDailyPicker emptyLevel={empty ? level : null} />;
}
