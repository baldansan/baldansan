import { redirect } from "next/navigation";
import { ReviewSubScreen } from "@/components/review/review-sub-screen";
import { HskDailyPicker } from "@/components/mock-test/hsk-daily-picker";
import { pickDailyQuestions } from "@/lib/mock-test/temee-test-notes";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Өдрийн 5 асуулт — Бөөндөө Сурцгаая",
};

/** Улаанбаатарын цагаар өнөөдрийн дугаар (өдөр бүр өөр асуулт). */
function ulaanbaatarDayIndex(): number {
  return Math.floor((Date.now() + 8 * 3600 * 1000) / 86400000);
}

/** «Өдрийн 5 асуулт» — түвшнээ сонгоход өнөөдрийн 5 жинхэнэ HSK асуулт руу шилжинэ. */
export default async function HskDailyPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string }>;
}) {
  const { level: raw } = await searchParams;
  const level = Number(raw);
  if (Number.isInteger(level) && level >= 1 && level <= 7) {
    const pick = await pickDailyQuestions(level, ulaanbaatarDayIndex());
    if (pick) redirect(`/review/practice/${pick.testId}?q=${pick.qNos.join(",")}&daily=1`);
  }
  return (
    <ReviewSubScreen>
      <HskDailyPicker />
    </ReviewSubScreen>
  );
}
