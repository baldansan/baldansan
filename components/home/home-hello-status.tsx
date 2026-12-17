"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getOwnProfile } from "@/lib/social/profile";
import { getCurrentUser, hasSupabaseConfig } from "@/lib/supabase/auth";
import { fetchMyClassRank, fetchMyPoints, fetchMyPointsToday, type MyRank } from "@/lib/points/rank";
import { getStreakUnified } from "@/lib/retention/retention-service";

/**
 * Нүүрний мэндчилгээ («Сайн уу 👋 нэр») ба статус мөр (🔥 дараалсан өдөр · ⭐ өнөөдрийн оноо · 🏆 ангийн байр).
 * Хятад нүүрнийхтэй (components/mobile/home-app-view) ижил харагдац, ижил эх сурвалж — солонгос нүүрэнд хэрэглэнэ.
 */
/** lang="ko": ангийн (хятад ангиуд) байрыг харуулахгүй. */
export function HomeHelloStatus({ lang = "zh" }: { lang?: "zh" | "ko" } = {}) {
  const [name, setName] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [streak, setStreak] = useState(0);
  const [points, setPoints] = useState<number | null>(null);
  const [pointsToday, setPointsToday] = useState<number | null>(null);
  const [classRank, setClassRank] = useState<MyRank | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      let isLoggedIn = false;
      let display = "Суралцагч";
      if (hasSupabaseConfig) {
        const { data } = await getCurrentUser();
        if (!alive) return;
        isLoggedIn = Boolean(data);
        display = data?.email?.split("@")[0] ?? "Суралцагч";
        if (data?.id) {
          const own = await getOwnProfile(data.id).catch(() => null);
          if (!alive) return;
          const chosen = own?.data?.display_name?.trim();
          if (chosen) display = chosen;
        }
      }
      setLoggedIn(isLoggedIn);
      setName(display);
      const [retention, pts, today, rank] = await Promise.all([
        getStreakUnified().catch(() => null),
        isLoggedIn ? fetchMyPoints().catch(() => null) : Promise.resolve(null),
        isLoggedIn ? fetchMyPointsToday().catch(() => null) : Promise.resolve(null),
        isLoggedIn && lang === "zh" ? fetchMyClassRank().catch(() => null) : Promise.resolve(null),
      ]);
      if (!alive) return;
      setStreak(retention?.currentStreak ?? 0);
      setPoints(pts ? pts.total : null);
      setPointsToday(today);
      setClassRank(rank);
    })();
    return () => {
      alive = false;
    };
  }, [lang]);

  return (
    <>
      <p className="bs-home-hello">
        Сайн уу 👋 <strong>{name ?? "…"}</strong>
      </p>
      <ul className="bs-home-status" aria-label="Миний статус">
        <li>
          <span aria-hidden>🔥</span>
          {streak}
          <span className="bs-home-status-sub">өдөр дараалан</span>
        </li>
        {loggedIn ? (
          <Link href="/progress">
            <span aria-hidden>⭐</span>
            {pointsToday ?? 0}
            <span className="bs-home-status-sub">өнөөдөр{points !== null ? ` · ${points}` : ""}</span>
          </Link>
        ) : (
          <Link href="/login">
            <span aria-hidden>⭐</span>
            Оноо цуглуулах
          </Link>
        )}
        {classRank ? (
          <Link href="/rank">
            <span aria-hidden>🏆</span>#{classRank.rank}
            <span className="bs-home-status-sub">/{classRank.participants} ангидаа</span>
          </Link>
        ) : null}
      </ul>
    </>
  );
}
