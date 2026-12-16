"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ITEMS from "./zeroth-items.json";
import { KoreanFontRoot } from "./korean-font-picker";
import { readProgress, saveStars } from "./progress";
import s from "./zeroth-dictation.module.css";

/**
 * «Жинхэнэ яриа»: Zeroth-Korean (CC BY 4.0) сангийн жинхэнэ хүний бичлэгийг сонсоод өгүүлбэрийг үгээр нь угсарна.
 * Өгүүлбэрүүд мэдээ, нийтлэлийн хэлээр тул ахисан шатных. Монгол орчуулга өөрсдийнх.
 * Дуу: public/korean-zeroth/z<N>.mp3 (эхийг нь тайрч, чангаруулснаас өөр өөрчлөлтгүй).
 */
type Item = { id: string; ko: string; mn: string; sec: number };
const ALL = ITEMS as Item[];
const PER_ROUND = 8;
const ROUNDS = Array.from({ length: Math.ceil(ALL.length / PER_ROUND) }, (_, i) => ALL.slice(i * PER_ROUND, (i + 1) * PER_ROUND));

/** Багц бүр аль номын түвшинд тохирохыг заана (өгүүлбэрийн урт, үгийн хүндээр): 1–2 → 4-р ном, 3–4 → 5-р ном, 5–6 → 6-р ном. */
export const ZEROTH_SETS = ROUNDS.map((r, i) => ({
  n: i + 1,
  level: (i < 2 ? 4 : i < 4 ? 5 : 6) as 4 | 5 | 6,
  count: r.length,
  maxWords: Math.max(...r.map((it) => it.ko.split(" ").length)),
}));

type Tile = { key: number; word: string };

function shuffled<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function ZerothDictation() {
  const [round, setRound] = useState<number | null>(null);
  const [idx, setIdx] = useState(0);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [used, setUsed] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [slow, setSlow] = useState(false);
  const [finished, setFinished] = useState(false);
  const [stars, setStars] = useState<Record<string, number>>({});
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setStars(readProgress());
  }, [finished]);

  // Нүүрнээс «?set=3» гэж ирвэл тэр багцыг шууд эхлүүлнэ.
  useEffect(() => {
    const n = Number(new URLSearchParams(window.location.search).get("set"));
    if (n >= 1 && n <= ROUNDS.length) setRound(n - 1);
  }, []);

  const items = round === null ? [] : ROUNDS[round];
  const item = items[idx];
  const words = useMemo(() => (item ? item.ko.split(" ") : []), [item]);
  const done = item ? used.length === words.length : false;

  const play = useCallback(
    (rate?: number) => {
      if (!item) return;
      if (!audio.current) audio.current = new Audio();
      const el = audio.current;
      el.src = `/korean-zeroth/${item.id}.mp3`;
      el.playbackRate = rate ?? (slow ? 0.75 : 1);
      void el.play().catch(() => {});
    },
    [item, slow]
  );

  // Шинэ өгүүлбэр: үгсийг хольж (зөвхөн хөтөч дээр), дууг тоглуулна.
  useEffect(() => {
    if (!item) return;
    setTiles(shuffled(item.ko.split(" ").map((word, key) => ({ key, word }))));
    setUsed([]);
    setWrong(null);
    play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  useEffect(() => () => audio.current?.pause(), []);

  const tap = (tile: Tile) => {
    if (done || used.includes(tile.key)) return;
    if (tile.word !== words[used.length]) {
      setWrong(tile.key);
      setMistakes((m) => m + 1);
      return;
    }
    setWrong(null);
    setUsed((u) => [...u, tile.key]);
  };

  const start = (r: number) => {
    setRound(r);
    setIdx(0);
    setMistakes(0);
    setFinished(false);
  };

  const next = () => {
    if (idx + 1 < items.length) {
      setIdx(idx + 1);
      return;
    }
    const total = items.reduce((n, it) => n + it.ko.split(" ").length, 0);
    const accuracy = Math.round((total / (total + mistakes)) * 100);
    const got = mistakes <= 4 ? 3 : mistakes <= 12 ? 2 : 1;
    saveStars(`kz-${(round ?? 0) + 1}`, got);
    void Promise.all([import("@/lib/points/award"), import("@/lib/points/points-config")]).then(([{ awardPoints }, { gamePoints }]) =>
      awardPoints("game", `ko-zeroth:${(round ?? 0) + 1}:${new Date().toISOString().slice(0, 10)}`, gamePoints(accuracy), {
        label: `Солонгос: жинхэнэ яриа ${(round ?? 0) + 1}`,
      })
    );
    audio.current?.pause();
    setFinished(true);
  };

  if (round === null || finished) {
    return (
      <main className={s.page}>
        <KoreanFontRoot />
        <div className={s.inner}>
          <Link href="/korean" className={s.back}>
            ← Солонгос хэл
          </Link>
          <h1 className={s.h1}>Жинхэнэ яриа сонсоод угсар</h1>
          <p className={s.lead}>
            Солонгос хүмүүсийн жинхэнэ дуу хоолой. Сонсоод үгсийг дарааллаар нь дарж өгүүлбэрээ угсар. Мэдээ, нийтлэлийн
            хэлээр тул <b>ахисан шатных</b> (4-р номоос дээш).
          </p>
          {finished && round !== null && (
            <p className={s.result}>
              {round + 1}-р багц дууслаа: {mistakes} алдаа. {mistakes <= 4 ? "Маш сайн!" : "Дахин сонсоод алдаагаа цөөлөөд үз."}
            </p>
          )}
          <ol className={s.rounds}>
            {ROUNDS.map((r, i) => {
              const n = stars[`kz-${i + 1}`] ?? 0;
              return (
                <li key={i}>
                  <button type="button" className={s.round} onClick={() => start(i)}>
                    <span className={s.num}>{i + 1}</span>
                    <span className={s.roundText}>
                      <span className={s.roundTitle}>
                        {i + 1}-р багц <span className={s.level}>{ZEROTH_SETS[i].level}-р номын түвшин</span>
                      </span>
                      <span className={s.roundSub}>
                        {r.length} өгүүлбэр · {Math.max(...r.map((it) => it.ko.split(" ").length))} хүртэл үгтэй
                      </span>
                    </span>
                    <span className={s.stars}>{n ? "★".repeat(n) + "☆".repeat(3 - n) : "Үзээгүй"}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className={s.credit}>
            Дуу: Zeroth-Korean (Lucas Jo, Wonkyum Lee),{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>
            ,{" "}
            <a href="https://www.openslr.org/40/" target="_blank" rel="noreferrer">
              openslr.org/40
            </a>
            . Эхний, эцсийн чимээгүйг тайрч, чанга сулыг тэгшилсэн.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className={s.page}>
      <KoreanFontRoot />
      <div className={s.inner}>
        <header className={s.top}>
          <button type="button" className={s.close} aria-label="Багцын жагсаалт руу гарах" onClick={() => setRound(null)}>
            ✕
          </button>
          <div className={s.bar} aria-hidden>
            <div className={s.barFill} style={{ width: `${Math.round(((idx + (done ? 1 : 0)) / items.length) * 100)}%` }} />
          </div>
          <span className={s.count}>
            {idx + 1}/{items.length}
          </span>
        </header>

        <h1 className={s.ask}>Сонсоод өгүүлбэрийг угсар</h1>
        <div className={s.players}>
          <button type="button" className={s.speaker} onClick={() => play()}>
            🔊<span>Дахин сонсох</span>
          </button>
          <button type="button" className={`${s.slow} ${slow ? s.slowOn : ""}`} aria-pressed={slow} onClick={() => { setSlow(!slow); play(slow ? 1 : 0.75); }}>
            🐢 Удаан
          </button>
        </div>

        <div className={s.answer} lang="ko" aria-live="polite">
          {used.length === 0 ? <span className={s.placeholder}>Доорх үгсийг дарааллаар нь дар</span> : used.map((k) => <span key={k} className={s.placed}>{words[tiles.find((t) => t.key === k)!.key]}</span>)}
        </div>

        {!done ? (
          <>
            <div className={s.tiles} lang="ko">
              {tiles.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`${s.tile} ${used.includes(t.key) ? s.tileUsed : ""} ${wrong === t.key ? s.tileWrong : ""}`}
                  disabled={used.includes(t.key)}
                  onClick={() => tap(t)}
                >
                  {t.word}
                </button>
              ))}
            </div>
            <p className={s.feedback} aria-live="polite">
              {wrong !== null ? "Энэ биш. Дахин сонсоод үз." : " "}
            </p>
          </>
        ) : (
          <div className={s.reveal}>
            <p className={s.right}>Зөв!</p>
            <p className={s.mn}>{item.mn}</p>
            <button type="button" className={s.primary} onClick={next}>
              {idx + 1 < items.length ? "Дараах" : "Дуусгах"}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
