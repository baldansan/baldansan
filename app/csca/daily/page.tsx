import { CscaDailyClient } from "@/components/csca/csca-daily-client";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_NARROW } from "@/lib/app-shell-classes";
import { cscaExamDates, pickCscaDaily } from "@/lib/csca/load";

export const dynamic = "force-dynamic";

export const metadata = { title: "Өдрийн 5 томьёо — CSCA" };

/** Улаанбаатарын цагаар өнөөдрийн дугаар. */
function ulaanbaatarDayIndex(): number {
  return Math.floor((Date.now() + 8 * 3600 * 1000) / 86400000);
}

export default async function CscaDailyPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string }>;
}) {
  const { draft } = await searchParams;
  const day = ulaanbaatarDayIndex();
  const pick = await pickCscaDaily(day, { includeDraft: draft === "1" });
  const next = cscaExamDates().find((d) => new Date(`${d}T00:00:00+08:00`).getTime() >= Date.now()) ?? null;
  const daysLeft = next ? Math.ceil((new Date(`${next}T00:00:00+08:00`).getTime() - Date.now()) / 86400000) : null;
  return (
    <MobileAppShell activeTab="books" mainClassName={SHELL_MAIN_NARROW}>
      <CscaDailyClient day={day} items={pick.items} terms={pick.terms} examDate={next} daysLeft={daysLeft} />
    </MobileAppShell>
  );
}
