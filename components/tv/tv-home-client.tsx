"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import {
  episodeWatchHref,
  pickGlobalContinueSeries,
  sortSeriesByContinue,
  type SeriesWatchProgressDetail,
} from "@/lib/bichleg/episode-progress";
import { resolveSeriesThumbnailUrl } from "@/lib/bichleg/series-thumbnail";
import { youtubeThumbUrl } from "@/lib/bichleg/youtube-thumb";
import { formatEpisodeLabel, type VideoSeriesCard } from "@/lib/bichleg/types";
import { useTvNav } from "@/lib/tv/use-tv-nav";
import "./tv.css";

type Props = {
  seriesList: VideoSeriesCard[];
  seriesProgress: Record<string, SeriesWatchProgressDetail>;
  loggedIn: boolean;
};

function tvHref(href: string): string {
  return href.replace(/^\/bichleg\//, "/tv/");
}

/** Зурагтын нүүр: том «үргэлжлүүлэх» хэсэг + цувралуудын эгнээ. Сумаар шилжиж, OK-оор сонгоно. */
export function TvHomeClient({ seriesList, seriesProgress, loggedIn }: Props) {
  const router = useRouter();
  const onBack = useCallback(() => router.push("/bichleg"), [router]);
  useTvNav({ onBack });

  const ordered = loggedIn ? sortSeriesByContinue(seriesList, seriesProgress) : seriesList;
  const globalContinue = loggedIn ? pickGlobalContinueSeries(seriesProgress) : null;
  const heroSeries =
    (globalContinue ? seriesList.find((s) => s.id === globalContinue.seriesId) : null) ?? ordered[0] ?? null;
  const target = globalContinue?.target ?? null;

  const heroThumb = target
    ? youtubeThumbUrl(target.youtube_id)
    : heroSeries
      ? resolveSeriesThumbnailUrl(heroSeries)
      : null;
  const heroHref = heroSeries
    ? target
      ? tvHref(episodeWatchHref(heroSeries.id, target.videoId, target.kind === "resume" ? target.watchedSec : 0))
      : `/tv/${encodeURIComponent(heroSeries.id)}`
    : "/tv";
  const heroPct =
    target && target.kind === "resume" && target.duration_sec
      ? Math.min(99, Math.max(1, Math.round((target.watchedSec / target.duration_sec) * 100)))
      : 0;
  const minutesLeft =
    target && target.kind === "resume" && target.duration_sec
      ? Math.max(1, Math.round((target.duration_sec - target.watchedSec) / 60))
      : 0;
  const kicker = target
    ? target.kind === "resume"
      ? "ҮРГЭЛЖЛҮҮЛЖ ҮЗЭХ"
      : target.kind === "next"
        ? "ДАРААГИЙН АНГИ"
        : "ҮЗЭЖ ЭХЛЭХ"
    : "ӨНӨӨДӨР ҮЗЭХ";
  const heroSub = target
    ? [formatEpisodeLabel(target.episode_no), minutesLeft ? `${minutesLeft} минут үлдсэн` : null]
        .filter(Boolean)
        .join(" · ")
    : heroSeries
      ? `${heroSeries.videoCount} анги`
      : "";

  return (
    <div className="tv tv-home">
      <header className="tv-top">
        <span className="tv-logo" aria-hidden>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/brand/baldan-logo.webp" alt="" width={40} height={40} className="bs-brand-img" /></span>
        <b>Бөөндөө Сурцгаая</b>
        <span className="tv-top-tag">📺 Зурагтын горим</span>
        <Link href="/bichleg" className="tv-top-exit" data-tv>
          Энгийн горим
        </Link>
      </header>

      {heroSeries ? (
        <section className="tv-hero">
          <div className="tv-hero-art">
            {heroThumb ? <img src={heroThumb} alt="" /> : null}
            {heroSeries.hsk_level ? <em>HSK {heroSeries.hsk_level}</em> : null}
          </div>
          <div className="tv-hero-body">
            <small>{kicker}</small>
            <h1 translate="no">{heroSeries.title_mn ?? heroSeries.title_zh ?? heroSeries.id}</h1>
            <p>
              {heroSub ? `${heroSub}. ` : ""}Пиньинь, ханз, монгол хадмалтай.
            </p>
            {heroPct > 0 ? (
              <div className="tv-bar" aria-hidden>
                <i style={{ width: `${heroPct}%` }} />
              </div>
            ) : null}
            <div className="tv-btns">
              <Link href={heroHref} className="tv-btn tv-btn--main" data-tv data-tv-default>
                ▶ {target?.kind === "resume" ? "Үргэлжлүүлэх" : "Үзэх"}
              </Link>
              <Link href={`/tv/${encodeURIComponent(heroSeries.id)}`} className="tv-btn" data-tv>
                Ангиуд
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <p className="tv-empty">Одоогоор бичлэг алга.</p>
      )}

      <h2 className="tv-row-title">Бүх цуврал</h2>
      <div className="tv-row">
        {ordered.map((series) => {
          const thumb = resolveSeriesThumbnailUrl(series);
          const progress = seriesProgress[series.id];
          const watched = loggedIn && progress ? progress.watchedCount : 0;
          return (
            <Link key={series.id} href={`/tv/${encodeURIComponent(series.id)}`} className="tv-card" data-tv>
              <span className="tv-card-th">
                {thumb ? <img src={thumb} alt="" loading="lazy" /> : null}
                <em>{series.videoCount} анги</em>
              </span>
              <b translate="no">{series.title_mn ?? series.title_zh ?? series.id}</b>
              <small>
                {series.hsk_level ? `HSK ${series.hsk_level}` : "Бичлэг"}
                {watched > 0 ? ` · ${watched}/${series.videoCount} үзсэн` : ""}
              </small>
            </Link>
          );
        })}
      </div>

      <p className="tv-hint">
        <span className="tv-key">◀ ▶ ▲ ▼</span>шилжих<span className="tv-key">OK</span>сонгох
        <span className="tv-key">↩</span>буцах
      </p>
    </div>
  );
}
