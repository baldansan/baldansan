import { notFound } from "next/navigation";
import { TvSeriesClient } from "@/components/tv/tv-series-client";
import { fetchUserVideoProgressMap } from "@/lib/supabase/video-progress-server";
import { fetchSeriesEpisodes, fetchVideoSeriesById } from "@/lib/supabase/videos-server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ seriesId: string }> };

export default async function TvSeriesPage({ params }: Props) {
  const { seriesId: raw } = await params;
  const seriesId = decodeURIComponent(raw);
  const [episodes, series] = await Promise.all([fetchSeriesEpisodes(seriesId), fetchVideoSeriesById(seriesId)]);
  if (episodes.length === 0) notFound();
  const progressByVideoId = await fetchUserVideoProgressMap(episodes.map((ep) => ep.id));
  return (
    <TvSeriesClient
      seriesId={seriesId}
      title={series?.title_mn ?? series?.title_zh ?? seriesId}
      hskLevel={series?.hsk_level ?? null}
      episodes={episodes}
      progressByVideoId={progressByVideoId}
    />
  );
}
