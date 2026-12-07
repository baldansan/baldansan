"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { formatClockTime } from "@/lib/bichleg/episode-progress";
import { youtubeThumbUrl } from "@/lib/bichleg/youtube-thumb";
import { formatEpisodeLabel, type UserVideoProgress, type VideoRow } from "@/lib/bichleg/types";
import { useTvNav } from "@/lib/tv/use-tv-nav";
import "./tv.css";

type Props = {
  seriesId: string;
  title: string;
  hskLevel: number | null;
  episodes: VideoRow[];
  progressByVideoId: Record<string, UserVideoProgress>;
};

/** Зурагт: нэг цувралын ангиуд том зурагтай тороор. */
export function TvSeriesClient({ seriesId, title, hskLevel, episodes, progressByVideoId }: Props) {
  const router = useRouter();
  const onBack = useCallback(() => router.push("/tv"), [router]);
  useTvNav({ onBack });

  // Үргэлжлүүлэх анги: хагас үзсэн эхнийх, үгүй бол үзээгүй эхнийх.
  const resumeIndex = (() => {
    const partial = episodes.findIndex((ep) => {
      const p = progressByVideoId[ep.id];
      return p && !p.completed && p.watched_sec > 10;
    });
    if (partial >= 0) return partial;
    const fresh = episodes.findIndex((ep) => !progressByVideoId[ep.id]?.completed);
    return fresh >= 0 ? fresh : 0;
  })();

  return (
    <div className="tv tv-series">
      <header className="tv-top">
        <Link href="/tv" className="tv-top-back" data-tv>
          ‹ Бүх цуврал
        </Link>
        <b translate="no">{title}</b>
        <span className="tv-top-tag">
          {episodes.length} анги{hskLevel ? ` · HSK ${hskLevel}` : ""}
        </span>
      </header>

      <div className="tv-grid">
        {episodes.map((ep, index) => {
          const progress = progressByVideoId[ep.id];
          const duration = Number(ep.duration_sec ?? 0);
          const pct =
            progress && duration > 0 ? Math.min(100, Math.round((progress.watched_sec / duration) * 100)) : 0;
          const thumb = youtubeThumbUrl(ep.youtube_id);
          return (
            <Link
              key={ep.id}
              href={`/tv/${encodeURIComponent(seriesId)}/${encodeURIComponent(ep.id)}`}
              className="tv-card tv-card--ep"
              data-tv
              {...(index === resumeIndex ? { "data-tv-default": "" } : {})}
            >
              <span className="tv-card-th">
                {thumb ? <img src={thumb} alt="" loading="lazy" /> : null}
                {duration > 0 ? <em>{formatClockTime(duration)}</em> : null}
                {progress?.completed ? <i className="tv-card-done">✓ Үзсэн</i> : null}
                {!progress?.completed && pct > 2 ? (
                  <span className="tv-card-bar" aria-hidden>
                    <span style={{ width: `${pct}%` }} />
                  </span>
                ) : null}
              </span>
              <b translate="no">
                {formatEpisodeLabel(ep.episode_no) ?? `${index + 1}-р анги`}
              </b>
              <small translate="no">{ep.title_mn ?? ep.title_zh ?? ""}</small>
            </Link>
          );
        })}
      </div>

      <p className="tv-hint">
        <span className="tv-key">◀ ▶ ▲ ▼</span>шилжих<span className="tv-key">OK</span>үзэх
        <span className="tv-key">↩</span>буцах
      </p>
    </div>
  );
}
