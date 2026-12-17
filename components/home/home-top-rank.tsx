"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RankAvatar, formatPoints, gapToTopTen } from "@/components/points/rank-avatar";
import { fetchRankGlobal, type RankRow } from "@/lib/points/rank";

const HIDE_KEY = "bs-home-rank-hidden";
const SNAPSHOT_KEY = "bs-home-rank.v1";
const snapshotKey = (lang: "zh" | "ko") => (lang === "ko" ? "bs-home-rank-ko.v1" : SNAPSHOT_KEY);

function readHidden(): boolean {
  try {
    return window.localStorage.getItem(HIDE_KEY) === "1";
  } catch {
    return false;
  }
}

function readSnapshot(lang: "zh" | "ko"): RankRow[] {
  try {
    const raw = window.localStorage.getItem(snapshotKey(lang));
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return Array.isArray(parsed) ? (parsed as RankRow[]) : [];
  } catch {
    return [];
  }
}

/**
 * Нүүрийн «Долоо хоногийн шилдгүүд»: сүүлийн 7 хоногийн оноогоор эхний 3 индэр дээр,
 * доор нь миний байр. Дарвал /rank/top (шилдэг 10). «Нуух» дарвал нэг мөр болж хураагдана.
 */
export function HomeTopRank({ loggedIn, lang = "zh" }: { loggedIn: boolean; /** Аль хэлний жагсаалт вэ (хэл тус бүр тусдаа). */ lang?: "zh" | "ko" }) {
  const [rows, setRows] = useState<RankRow[]>([]);
  const [hidden, setHidden] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setHidden(readHidden());
    setRows(readSnapshot(lang));
    setReady(true);
  }, [lang]);

  // Оноо амьд тоологддог ч энэ карт өмнө нь зөвхөн апп шинээр нээгдэхэд л татдаг байсан:
  // утсанд суулгасан апп цаанаа нээлттэй үлддэг тул хэдэн өдөр хуучин тоо харагддаг байв.
  // Одоо апп руу буцаж орох бүрд (минутад нэгээс ихгүй) дахин татна.
  useEffect(() => {
    if (!loggedIn || !ready || hidden) return;
    let alive = true;
    let lastAt = 0;
    let busy = false;
    const load = () => {
      if (busy || document.visibilityState === "hidden") return;
      if (Date.now() - lastAt < 60_000) return;
      busy = true;
      void fetchRankGlobal("7d", 10, false, lang)
        .then((list) => {
          if (!alive || list.length === 0) return;
          lastAt = Date.now();
          setRows(list);
          try {
            window.localStorage.setItem(snapshotKey(lang), JSON.stringify(list));
          } catch {
            // хадгалж чадаагүй ч зүгээр
          }
        })
        .finally(() => {
          busy = false;
        });
    };
    load();
    document.addEventListener("visibilitychange", load);
    window.addEventListener("focus", load);
    window.addEventListener("pageshow", load);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", load);
      window.removeEventListener("focus", load);
      window.removeEventListener("pageshow", load);
    };
  }, [loggedIn, ready, hidden, lang]);

  const setHide = (next: boolean) => {
    setHidden(next);
    try {
      if (next) window.localStorage.setItem(HIDE_KEY, "1");
      else window.localStorage.removeItem(HIDE_KEY);
    } catch {
      // хадгалж чадаагүй ч зүгээр
    }
  };

  if (!loggedIn || !ready) return null;

  if (hidden) {
    return (
      <button type="button" className="bs-htr-show" onClick={() => setHide(false)}>
        <span aria-hidden>🏆</span>
        <span className="bs-htr-show-t">Долоо хоногийн шилдгүүд</span>
        <span className="bs-htr-show-a">Харуулах</span>
      </button>
    );
  }

  const top = rows.filter((row) => row.rank <= 3).slice(0, 3);
  if (top.length === 0) return null;

  const me = rows.find((row) => row.isMe) ?? null;
  const gap = gapToTopTen(rows);
  const tenth = rows.filter((row) => row.rank <= 10).slice(-1)[0];
  const progress = me && tenth && gap > 0 ? Math.min(Math.max(me.points / Math.max(tenth.points, 1), 0.04), 0.97) : 1;

  // Индэр: 2 · 1 · 3 дарааллаар.
  const order = [top[1], top[0], top[2]].filter(Boolean) as RankRow[];
  const place = (row: RankRow) => (row === top[0] ? 1 : row === top[1] ? 2 : 3);

  let meTitle = "Чи жагсаалтад хараахан ороогүй";
  let meSub = "Нэг хичээл үзээд энэ 7 хоногийн оноогоо нээгээрэй";
  if (me) {
    if (me.rank === 1) {
      meTitle = "Чи тэргүүлж байна 👑";
      meSub = "Байраа хадгалаарай";
    } else if (me.rank <= 10) {
      meTitle = `Чи ${me.rank}-р байранд 🎉`;
      meSub = "Эхний 10-т орсон байна";
    } else {
      meTitle = `Чи ${me.rank}-р байранд`;
      meSub = gap > 0 ? `Эхний 10-т ороход ${formatPoints(gap)} оноо дутуу` : "Оноо цуглуулаад дээшлээрэй";
    }
  }

  return (
    <section className="bs-htr" aria-label="Долоо хоногийн шилдгүүд">
      <span className="bs-htr-sp" style={{ left: "42%", top: 20 }} aria-hidden>✦</span>
      <span className="bs-htr-sp" style={{ left: "9%", top: 104, fontSize: 9 }} aria-hidden>✦</span>
      <span className="bs-htr-sp" style={{ right: "30%", top: 132, fontSize: 10 }} aria-hidden>✦</span>
      <Image className="bs-htr-cam" src="/temee/v3/trophy.webp" alt="" width={112} height={112} />
      <h2 className="bs-htr-h">Долоо хоногийн шилдгүүд</h2>
      <span className="bs-htr-tm">⭐ {lang === "ko" ? "Солонгос хэл · сүүлийн 7 хоногийн оноогоор" : "Сүүлийн 7 хоногийн оноогоор"}</span>

      <div className="bs-htr-pod">
        {order.map((row) => {
          const n = place(row);
          return (
            <div key={row.userId} className={`bs-htr-p bs-htr-p--${n}`}>
              <span className="bs-htr-avwrap">
                {n === 1 ? <span className="bs-htr-crown" aria-hidden>👑</span> : null}
                <RankAvatar id={row.userId} name={row.displayName} className="bs-htr-av" />
              </span>
              <span className="bs-htr-nm" translate="no">{row.isMe ? "Чи" : row.displayName}</span>
              <span className="bs-htr-pts">{formatPoints(row.points)} оноо</span>
              <span className="bs-htr-st">{n}</span>
            </div>
          );
        })}
      </div>

      <Link href={lang === "ko" ? "/rank/top?lang=ko" : "/rank/top"} className="bs-htr-me">
        <span className="bs-htr-rn">{me ? me.rank : "?"}</span>
        <span className="bs-htr-me-body">
          <span className="bs-htr-me-top">
            <b>{meTitle}</b>
            {me ? <em>{formatPoints(me.points)} оноо</em> : null}
          </span>
          {me && me.rank > 10 && gap > 0 ? (
            <span className="bs-htr-bar" aria-hidden>
              <i style={{ width: `${Math.round(progress * 100)}%` }} />
            </span>
          ) : null}
          <small>{meSub}</small>
        </span>
      </Link>

      <div className="bs-htr-foot">
        <Link href={lang === "ko" ? "/rank/top?lang=ko" : "/rank/top"}>Шилдэг 10-ыг харах</Link>
        <button type="button" onClick={() => setHide(true)}>Нуух</button>
      </div>
    </section>
  );
}
