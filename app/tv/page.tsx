import { TvHomeClient } from "@/components/tv/tv-home-client";
import { fetchSeriesWatchProgressOverview } from "@/lib/supabase/video-progress-server";
import { fetchVideoSeriesCatalogCached } from "@/lib/supabase/videos-server";

export const dynamic = "force-dynamic";

/** /tv: зурагтын хөтчөөр бичлэг үзэх нүүр (алсын удирдлагын сумаар). */
export default async function TvHomePage() {
  const seriesList = await fetchVideoSeriesCatalogCached();
  const totals = Object.fromEntries(seriesList.map((s) => [s.id, s.videoCount]));
  const { loggedIn, bySeriesId } = await fetchSeriesWatchProgressOverview(
    seriesList.map((s) => s.id),
    totals
  );
  return <TvHomeClient seriesList={seriesList} seriesProgress={bySeriesId} loggedIn={loggedIn} />;
}
