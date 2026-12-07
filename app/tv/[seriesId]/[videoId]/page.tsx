import { notFound } from "next/navigation";
import { TvPlayerClient } from "@/components/tv/tv-player-client";
import { fetchUserVideoProgressMap } from "@/lib/supabase/video-progress-server";
import { fetchSeriesEpisodes, fetchVideoSeriesById } from "@/lib/supabase/videos-server";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ seriesId: string; videoId: string }> };

export default async function TvPlayerPage({ params }: Props) {
  const { seriesId: rawSeries, videoId: rawVideo } = await params;
  const seriesId = decodeURIComponent(rawSeries);
  const videoId = decodeURIComponent(rawVideo);
  const episodes = await fetchSeriesEpisodes(seriesId);
  const activeIndex = episodes.findIndex((ep) => ep.id === videoId);
  if (activeIndex < 0) notFound();
  const [progressByVideoId, series] = await Promise.all([
    fetchUserVideoProgressMap(episodes.map((ep) => ep.id)),
    fetchVideoSeriesById(seriesId),
  ]);
  return (
    <TvPlayerClient
      videos={episodes}
      seriesId={seriesId}
      feedTitle={series?.title_mn ?? series?.title_zh ?? seriesId}
      progressByVideoId={progressByVideoId}
      initialActiveIndex={activeIndex}
    />
  );
}
