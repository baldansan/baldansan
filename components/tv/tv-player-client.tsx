"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BichlegYouTubePlayer } from "@/components/bichleg/bichleg-youtube-player";
import { formatClockTime } from "@/lib/bichleg/episode-progress";
import { readResumePosition, writeResumePosition, clearResumePosition } from "@/lib/bichleg/player-prefs";
import { resolveResumeSeekSec } from "@/lib/bichleg/player-seek";
import { findActiveSubtitle, totalSubtitleOffsetSec } from "@/lib/bichleg/subtitle-offset";
import {
  formatEpisodeLabel,
  type SubtitleWord,
  type UserVideoProgress,
  type VideoRow,
  type VideoSubtitleRow,
} from "@/lib/bichleg/types";
import { safePlayerCurrentTime, safePlayerDuration, type YtPlayer } from "@/lib/bichleg/youtube-api";
import { upsertVideoWatchProgress } from "@/lib/supabase/video-progress-client";
import { fetchVideoSubtitlesClient } from "@/lib/supabase/videos-client";
import { isTvBackKey } from "@/lib/tv/use-tv-nav";
import "./tv.css";

type Props = {
  videos: VideoRow[];
  seriesId: string;
  feedTitle: string;
  progressByVideoId: Record<string, UserVideoProgress>;
  initialActiveIndex: number;
};

type SubMode = "all" | "zhmn" | "zh" | "off";
const SUB_MODES: SubMode[] = ["all", "zhmn", "zh", "off"];
const SUB_MODE_LABEL: Record<SubMode, string> = {
  all: "Пиньинь + ханз + монгол",
  zhmn: "Ханз + монгол",
  zh: "Зөвхөн ханз",
  off: "Хадмалгүй",
};
const SUB_MODE_KEY = "bs-tv-submode";
const SAVE_INTERVAL_MS = 5_000;
const UI_HIDE_MS = 4_500;
const NEXT_COUNTDOWN_SEC = 10;
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_ENDED = 0;

function readSubMode(): SubMode {
  try {
    const raw = window.localStorage.getItem(SUB_MODE_KEY) as SubMode | null;
    return raw && SUB_MODES.includes(raw) ? raw : "all";
  } catch {
    return "all";
  }
}

/** Ханзын мөрийг үгээр нь хувааж, түлхүүр үгийг тодруулна. Таарахгүй бол бүтэн мөрөөр. */
function splitByWords(zh: string, words: SubtitleWord[] | null): { text: string; key: boolean }[] {
  if (!words?.length) return [{ text: zh, key: false }];
  const parts: { text: string; key: boolean }[] = [];
  let pos = 0;
  for (const word of words) {
    if (!word.zh) continue;
    const at = zh.indexOf(word.zh, pos);
    if (at < 0) continue;
    if (at > pos) parts.push({ text: zh.slice(pos, at), key: false });
    parts.push({ text: word.zh, key: Boolean(word.key) });
    pos = at + word.zh.length;
  }
  if (pos < zh.length) parts.push({ text: zh.slice(pos), key: false });
  return parts.length ? parts : [{ text: zh, key: false }];
}

/**
 * Зурагтын тоглуулагч: дэлгэц дүүрэн бичлэг, доор том хадмал.
 * OK = зогсоох/үргэлжлүүлэх (зогсоход өгүүлбэрийн үгс гарна), ◀ ▶ = өмнөх/дараагийн өгүүлбэр,
 * ▲ = дахин сонсох, ▼ = хадмалын горим, ↩ = ангиуд руу буцах.
 */
export function TvPlayerClient({ videos, seriesId, feedTitle, progressByVideoId, initialActiveIndex }: Props) {
  const router = useRouter();
  const [index, setIndex] = useState(initialActiveIndex);
  const video = videos[index] ?? videos[0]!;
  const nextVideo = videos[index + 1] ?? null;

  const playerRef = useRef<YtPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(Number(video.duration_sec ?? 0));
  const [subtitles, setSubtitles] = useState<VideoSubtitleRow[]>([]);
  const [subMode, setSubMode] = useState<SubMode>("all");
  const [uiVisible, setUiVisible] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(NEXT_COUNTDOWN_SEC);

  const timeRef = useRef(0);
  const peakRef = useRef(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resumedRef = useRef(false);
  /** «started»-ийн шууд хувилбар: YouTube-ийн төлөвийн үйл явдал render-ээс өмнө ирж болно. */
  const startedRef = useRef(false);

  const offset = totalSubtitleOffsetSec(video, 0);
  const listHref = `/tv/${encodeURIComponent(seriesId)}`;

  useEffect(() => setSubMode(readSubMode()), []);

  // Анги солигдоход төлөвийг шинэчилнэ.
  useEffect(() => {
    let cancelled = false;
    setSubtitles([]);
    setEnded(false);
    setTime(0);
    setReady(false);
    setCountdown(NEXT_COUNTDOWN_SEC);
    timeRef.current = 0;
    resumedRef.current = false;
    peakRef.current = progressByVideoId[video.id]?.watched_sec ?? 0;
    setDuration(Number(video.duration_sec ?? 0));
    void fetchVideoSubtitlesClient(video.id).then((rows) => {
      if (!cancelled) setSubtitles(rows);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id]);

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 1800);
  }, []);

  const wakeUi = useCallback(() => {
    setUiVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setUiVisible(false), UI_HIDE_MS);
  }, []);

  useEffect(() => {
    wakeUi();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [wakeUi]);

  const withPlayer = useCallback((fn: (player: YtPlayer) => void) => {
    const player = playerRef.current;
    if (!player) return;
    try {
      fn(player);
    } catch {
      /* тоглуулагч устсан */
    }
  }, []);

  // Цаг унших, хадмал, явц.
  useEffect(() => {
    if (!ready) return;
    const tick = setInterval(() => {
      const player = playerRef.current;
      if (!player) return;
      const t = safePlayerCurrentTime(player);
      if (t == null) return;
      timeRef.current = t;
      setTime(t);
      if (t > peakRef.current) peakRef.current = t;
      const d = safePlayerDuration(player);
      if (d != null && d > 0) setDuration(d);
    }, 200);
    return () => clearInterval(tick);
  }, [ready]);

  useEffect(() => {
    if (!ready || !started) return;
    const flush = () => {
      const d = duration || Number(video.duration_sec ?? 0);
      if (timeRef.current > 0) writeResumePosition(video.id, timeRef.current, d);
      void upsertVideoWatchProgress({ videoId: video.id, watchedSec: peakRef.current, durationSec: d });
    };
    const interval = setInterval(flush, SAVE_INTERVAL_MS);
    return () => {
      clearInterval(interval);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, started, video.id]);

  const activeSub = useMemo(
    () => findActiveSubtitle(subtitles, time, offset),
    [subtitles, time, offset]
  );
  // Зогссон үед идэвхтэй мөр байхгүй бол хамгийн сүүлд эхэлсэн мөрийг үлдээнэ.
  const lastStartedSub = useMemo(() => {
    let found: VideoSubtitleRow | null = null;
    for (const sub of subtitles) {
      if (sub.start_sec + offset <= time + 0.05) found = sub;
      else break;
    }
    return found;
  }, [subtitles, time, offset]);
  const shownSub = activeSub ?? (!playing && started ? lastStartedSub : null);

  const pausedWords = useMemo(() => {
    if (playing || !started || !shownSub?.words) return [];
    const seen = new Set<string>();
    return shownSub.words
      .filter((word) => {
        if (!word.zh || seen.has(word.zh) || !word.mn) return false;
        seen.add(word.zh);
        return true;
      })
      .slice(0, 6);
  }, [playing, started, shownSub]);

  const start = useCallback(() => {
    startedRef.current = true;
    withPlayer((player) => {
      if (!resumedRef.current) {
        resumedRef.current = true;
        const local = readResumePosition(video.id);
        const seek =
          resolveResumeSeekSec(local?.sec ?? progressByVideoId[video.id]?.watched_sec, duration) ?? 0;
        if (seek > 0) player.seekTo(seek, true);
      }
      player.unMute();
      player.playVideo();
    });
    setStarted(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withPlayer, video.id, duration]);

  const togglePlay = useCallback(() => {
    if (!started) {
      start();
      return;
    }
    withPlayer((player) => (playing ? player.pauseVideo() : player.playVideo()));
  }, [started, start, withPlayer, playing]);

  const seekToSub = useCallback(
    (sub: VideoSubtitleRow | undefined | null) => {
      if (!sub) return;
      withPlayer((player) => {
        player.seekTo(Math.max(0, sub.start_sec + offset), true);
        player.playVideo();
      });
    },
    [withPlayer, offset]
  );

  const jumpSentence = useCallback(
    (delta: -1 | 1) => {
      if (subtitles.length === 0) {
        withPlayer((player) => player.seekTo(Math.max(0, timeRef.current + delta * 10), true));
        showToast(delta > 0 ? "+10 секунд" : "−10 секунд");
        return;
      }
      const t = timeRef.current - offset;
      let currentIdx = -1;
      for (let i = 0; i < subtitles.length; i += 1) {
        if (subtitles[i]!.start_sec <= t + 0.05) currentIdx = i;
        else break;
      }
      let target = currentIdx + delta;
      // «Өмнөх»: өгүүлбэр дөнгөж эхэлсэн биш бол эхлээд энэ өгүүлбэрийн эхэнд очно.
      if (delta < 0 && currentIdx >= 0 && t - subtitles[currentIdx]!.start_sec > 1.5) target = currentIdx;
      target = Math.min(Math.max(target, 0), subtitles.length - 1);
      seekToSub(subtitles[target]);
      showToast(delta > 0 ? "Дараагийн өгүүлбэр" : "Өмнөх өгүүлбэр");
    },
    [subtitles, offset, withPlayer, seekToSub, showToast]
  );

  const replaySentence = useCallback(() => {
    const sub = activeSub ?? lastStartedSub;
    if (!sub) return;
    seekToSub(sub);
    showToast("Дахин сонсож байна");
  }, [activeSub, lastStartedSub, seekToSub, showToast]);

  const cycleSubMode = useCallback(() => {
    setSubMode((mode) => {
      const next = SUB_MODES[(SUB_MODES.indexOf(mode) + 1) % SUB_MODES.length]!;
      try {
        window.localStorage.setItem(SUB_MODE_KEY, next);
      } catch {
        /* хадгалж чадаагүй ч зүгээр */
      }
      showToast(`Хадмал: ${SUB_MODE_LABEL[next]}`);
      return next;
    });
  }, [showToast]);

  const goNext = useCallback(() => {
    if (!nextVideo) {
      router.push(listHref);
      return;
    }
    startedRef.current = true;
    setIndex((i) => i + 1);
    setStarted(true);
    window.history.replaceState(null, "", `${listHref}/${encodeURIComponent(nextVideo.id)}`);
  }, [nextVideo, router, listHref]);

  const exit = useCallback(() => router.push(listHref), [router, listHref]);

  // Алсын удирдлага.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      wakeUi();
      // Хулганаар дарсан товч фокустой үлдвэл OK давхар ажиллахаас сэргийлнэ.
      const focused = document.activeElement as HTMLElement | null;
      if (focused && focused !== document.body) focused.blur();
      if (isTvBackKey(event)) {
        event.preventDefault();
        exit();
        return;
      }
      if (ended) {
        if (event.key === "Enter" || event.key === " " || event.key === "ArrowRight") {
          event.preventDefault();
          goNext();
        }
        return;
      }
      switch (event.key) {
        case "Enter":
        case " ":
        case "MediaPlayPause":
          event.preventDefault();
          togglePlay();
          break;
        case "MediaPlay":
          withPlayer((player) => player.playVideo());
          break;
        case "MediaPause":
        case "MediaStop":
          withPlayer((player) => player.pauseVideo());
          break;
        case "ArrowLeft":
        case "MediaRewind":
        case "MediaTrackPrevious":
          event.preventDefault();
          if (started) jumpSentence(-1);
          break;
        case "ArrowRight":
        case "MediaFastForward":
        case "MediaTrackNext":
          event.preventDefault();
          if (started) jumpSentence(1);
          break;
        case "ArrowUp":
          event.preventDefault();
          if (started) replaySentence();
          break;
        case "ArrowDown":
          event.preventDefault();
          cycleSubMode();
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [wakeUi, exit, ended, goNext, togglePlay, withPlayer, started, jumpSentence, replaySentence, cycleSubMode]);

  // Анги дуусахад дараагийнх руу тоолно.
  useEffect(() => {
    if (!ended || !nextVideo) return;
    if (countdown <= 0) {
      goNext();
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [ended, nextVideo, countdown, goNext]);

  const onStateChange = useCallback(
    (state: number) => {
      if (state === YT_PLAYING && !startedRef.current) {
        // Автоматаар (дуугүй) эхэлсэн бол зогсооно: хэрэглэгч OK дарж дуутай эхлүүлнэ.
        try {
          playerRef.current?.pauseVideo();
        } catch {
          /* тоглуулагч устсан */
        }
        return;
      }
      if (state === YT_PLAYING) {
        setPlaying(true);
        setEnded(false);
      } else if (state === YT_PAUSED) {
        setPlaying(false);
        setUiVisible(true);
      } else if (state === YT_ENDED) {
        setPlaying(false);
        setEnded(true);
        setCountdown(NEXT_COUNTDOWN_SEC);
        clearResumePosition(video.id);
      }
    },
    [video.id]
  );

  // Тоглуулагч бэлэн болоход (player объект ирэхэд) дуу, тоглолтыг тохируулна.
  const onPlayerChange = useCallback((player: YtPlayer | null) => {
    playerRef.current = player;
    if (!player) return;
    setReady(true);
    try {
      if (startedRef.current) {
        // Анги автоматаар солигдсон: хэрэглэгч аль хэдийн эхлүүлсэн тул дуутай үргэлжилнэ.
        resumedRef.current = true;
        player.unMute();
        player.playVideo();
      } else {
        // «OK дарж эхлүүл» хүртэл дуугүй урьдчилж тоглохгүй.
        player.pauseVideo();
      }
    } catch {
      /* тоглуулагч устсан */
    }
  }, []);

  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
  const paused = started && !playing && !ended;
  const zhParts = shownSub?.zh ? splitByWords(shownSub.zh, shownSub.words) : [];
  const zhLength = shownSub?.zh?.length ?? 0;
  const sizeClass = zhLength > 28 ? " is-long is-xlong" : zhLength > 16 ? " is-long" : "";
  const chromeOn = uiVisible || paused || !started || ended;

  return (
    <div className={`tv tv-player${chromeOn ? " is-ui" : ""}${paused ? " is-paused" : ""}`} onMouseMove={wakeUi}>
      <div className="tv-player-video">
        <BichlegYouTubePlayer
          key={video.id}
          youtubeId={video.youtube_id}
          onPlayerChange={onPlayerChange}
          onStateChange={onStateChange}
        />
      </div>
      {/* iframe фокус авч товчлуурыг залгихаас сэргийлнэ; дарвал зогсооно/үргэлжлүүлнэ */}
      <button type="button" className="tv-player-cover" tabIndex={-1} aria-label="Зогсоох эсвэл үргэлжлүүлэх" onClick={togglePlay} />
      <div className="tv-player-shade" aria-hidden />

      <div className="tv-player-top">
        <button type="button" className="tv-player-back" tabIndex={-1} onClick={exit}>
          ‹ Ангиуд
        </button>
        <div className="tv-player-title">
          <b translate="no">{feedTitle}</b>
          <small translate="no">
            {[formatEpisodeLabel(video.episode_no), video.title_mn].filter(Boolean).join(" · ")}
          </small>
        </div>
        {video.hsk_level ? <span className="tv-player-tag">HSK {video.hsk_level}</span> : null}
      </div>

      {pausedWords.length > 0 ? (
        <aside className="tv-words" aria-label="Энэ өгүүлбэрийн үгс">
          <small>ЭНЭ ӨГҮҮЛБЭРИЙН ҮГС</small>
          <ul>
            {pausedWords.map((word) => (
              <li key={word.zh} className={word.key ? "is-key" : undefined}>
                <b translate="no">{word.zh}</b>
                {word.pinyin ? <i translate="no">{word.pinyin}</i> : null}
                <span>{word.mn}</span>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}

      {started && shownSub && subMode !== "off" ? (
        <div className={`tv-subs${sizeClass}`}>
          {subMode === "all" && shownSub.pinyin ? (
            <p className="tv-subs-py" translate="no">{shownSub.pinyin}</p>
          ) : null}
          {shownSub.zh ? (
            <p className="tv-subs-zh" translate="no">
              {zhParts.map((part, i) => (part.key ? <u key={i}>{part.text}</u> : <span key={i}>{part.text}</span>))}
            </p>
          ) : null}
          {subMode !== "zh" && shownSub.mn ? <p className="tv-subs-mn">{shownSub.mn}</p> : null}
        </div>
      ) : null}

      {toast ? <div className="tv-toast">{toast}</div> : null}

      {!started ? (
        <div className="tv-start">
          <img src="/temee/v3/wave.webp" alt="" />
          <button type="button" className="tv-btn tv-btn--main" onClick={start} tabIndex={-1}>
            ▶ {ready ? "OK дарж эхлүүл" : "Ачаалж байна…"}
          </button>
          <p>Дуутай эхлүүлэхийн тулд OK товчийг нэг дарна</p>
        </div>
      ) : null}

      {ended ? (
        <div className="tv-start">
          <img src="/temee/v3/thumbsup.webp" alt="" />
          <button type="button" className="tv-btn tv-btn--main" onClick={goNext} tabIndex={-1}>
            {nextVideo
              ? `▶ ${formatEpisodeLabel(nextVideo.episode_no) ?? "Дараагийн анги"} · ${countdown}`
              : "Ангиуд руу буцах"}
          </button>
          <p>{nextVideo ? "Дараагийн анги автоматаар эхэлнэ. ↩ дарвал ангиуд руу буцна." : "Энэ цувралыг үзэж дууслаа 🎉"}</p>
        </div>
      ) : null}

      <div className="tv-ctl">
        <div className="tv-seek" aria-hidden>
          <i style={{ width: `${pct}%` }} />
          <s style={{ left: `${pct}%` }} />
        </div>
        <div className="tv-ctl-time">
          <span>{formatClockTime(time)}</span>
          <span>{duration > 0 ? formatClockTime(duration) : ""}</span>
        </div>
        <div className="tv-keys">
          <button type="button" tabIndex={-1} onClick={() => started && jumpSentence(-1)}>◀ өмнөх өгүүлбэр</button>
          <button type="button" tabIndex={-1} className="is-main" onClick={togglePlay}>
            OK {paused ? "үргэлжлүүлэх" : "зогсох · үг харах"}
          </button>
          <button type="button" tabIndex={-1} onClick={() => started && jumpSentence(1)}>▶ дараагийн өгүүлбэр</button>
          <button type="button" tabIndex={-1} onClick={() => started && replaySentence()}>▲ дахин сонсох</button>
          <button type="button" tabIndex={-1} onClick={cycleSubMode}>▼ хадмал солих</button>
        </div>
      </div>
    </div>
  );
}
