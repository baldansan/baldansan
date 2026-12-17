"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { RankAvatar, formatPoints, gapToTopTen } from "@/components/points/rank-avatar";
import type { PointsPeriod } from "@/lib/points/points-config";
import { fetchMyRanks, fetchRankGlobal, type RankRow } from "@/lib/points/rank";
import { getStudyLang } from "@/components/lang/study-lang";

const PERIODS: { id: PointsPeriod; label: string }[] = [
  { id: "7d", label: "7 хоног" },
  { id: "30d", label: "30 хоног" },
  { id: "all", label: "Нийт" },
];

/** «Шилдэг 10»: нийт сурагчдын оноогоор эхний 10 + миний байр. */
export function TopTenView() {
  const [period, setPeriod] = useState<PointsPeriod>("7d");
  const [rows, setRows] = useState<RankRow[]>([]);
  const [participants, setParticipants] = useState(0);
  const [state, setState] = useState<"loading" | "ready">("loading");
  // Хэл тус бүр тусдаа жагсаалт: ?lang=ko эсвэл суралцаж буй хэл.
  const [lang, setLang] = useState<"zh" | "ko" | null>(null);
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    setLang(fromUrl === "ko" || (fromUrl !== "zh" && getStudyLang() === "ko") ? "ko" : "zh");
  }, []);

  useEffect(() => {
    if (!lang) return;
    let alive = true;
    setState("loading");
    void Promise.all([fetchRankGlobal(period, 10, false, lang), fetchMyRanks(period)]).then(([list, mine]) => {
      if (!alive) return;
      setRows(list);
      setParticipants(lang === "ko" ? 0 : (mine.find((r) => r.scope === "global")?.participants ?? 0));
      setState("ready");
    });
    return () => {
      alive = false;
    };
  }, [period, lang]);

  const top = rows.filter((row) => row.rank <= 10).slice(0, 10);
  const me = rows.find((row) => row.isMe) ?? null;
  const gap = gapToTopTen(rows);

  let meSub = "Нэг хичээл үзээд жагсаалтад ороорой";
  if (me) {
    if (me.rank === 1) meSub = "Чи тэргүүлж байна 👑";
    else if (me.rank <= 10) meSub = "Эхний 10-т орсон байна 🎉";
    else meSub = gap > 0 ? `Эхний 10-т ороход ${formatPoints(gap)} оноо дутуу` : "Оноо цуглуулаад дээшлээрэй";
  }

  return (
    <MobileAppShell activeTab="home">
      <div className="bs-top10">
        <header className="bs-top10-head">
          <span className="bs-htr-sp" style={{ left: "52%", top: 28 }} aria-hidden>✦</span>
          <span className="bs-htr-sp" style={{ left: "64%", top: 96, fontSize: 9 }} aria-hidden>✦</span>
          <Link href={lang === "ko" ? "/korean" : "/home"} className="bs-top10-back">‹ Нүүр</Link>
          <Image className="bs-top10-cam" src="/temee/v3/trophy.webp" alt="" width={120} height={120} />
          <h1>Шилдэг 10</h1>
          <p>
            {lang === "ko" ? "Солонгос хэл · " : lang === "zh" ? "Хятад хэл · " : ""}
            {participants > 0 ? `нийт ${formatPoints(participants)} сурагчаас` : "оноогоороо тэргүүлж буй сурагчид"}
          </p>
          <div className="bs-top10-seg" role="tablist">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={period === p.id}
                className={period === p.id ? "is-on" : undefined}
                onClick={() => setPeriod(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </header>

        <div className="bs-top10-list">
          {state === "loading" && top.length === 0 ? (
            <p className="bs-top10-empty">Ачаалж байна…</p>
          ) : top.length === 0 ? (
            <p className="bs-top10-empty">
              Энэ хугацаанд оноо авсан хүн алга. Зэрэглэлийг харахын тулд нэвтэрсэн байх хэрэгтэй.
            </p>
          ) : (
            top.map((row, index) => (
              <div
                key={row.userId}
                className={`bs-top10-row${row.rank === 1 ? " is-first" : ""}${row.isMe ? " is-me" : ""}`}
              >
                <span className={`bs-top10-n bs-top10-n--${row.rank <= 3 ? row.rank : "x"}`}>{row.rank || index + 1}</span>
                <RankAvatar id={row.userId} name={row.displayName} className="bs-top10-av" />
                <span className="bs-top10-nm" translate="no">
                  {row.displayName}
                  {row.isMe ? " (чи)" : ""}
                  {row.rank === 1 ? " 👑" : ""}
                </span>
                <span className="bs-top10-pt">
                  {formatPoints(row.points)}
                  <small>оноо</small>
                </span>
              </div>
            ))
          )}
        </div>

        <p className="bs-top10-more">
          <Link href="/rank">Анги, сургуулийн зэрэглэл ›</Link>
        </p>

        {state === "ready" && top.length > 0 ? (
          <div className="bs-top10-me">
            <span className="bs-top10-me-rn">{me ? me.rank : "?"}</span>
            <span className="bs-top10-me-body">
              <b>{me ? `Чи · ${formatPoints(me.points)} оноо` : "Чи хараахан ороогүй"}</b>
              <small>{meSub}</small>
            </span>
            <Link href={lang === "ko" ? "/korean/togloom" : "/games/learn"} className="bs-top10-me-go">Оноо цуглуулах</Link>
          </div>
        ) : null}
      </div>
    </MobileAppShell>
  );
}
