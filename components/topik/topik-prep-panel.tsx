"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { readProgress } from "@/components/hangul/progress";
import { mirrorLocalState } from "@/lib/resume/local-state-sync";
import { chunkHref, saveTopikPlan, type TopikTestLite } from "@/lib/topik/material";
import {
  PREP_DAY_KEY,
  PREP_PASS,
  PREP_SEEN_KEY,
  PREP_STAGES,
  buildDailyPlan,
  dailyTypes,
  todayKey,
  type PrepData,
  type PrepRec,
} from "@/lib/topik/prep";
import s from "./topik-material.module.css";

const BOOK_NAME: Record<string, string> = { "1": "1-р ном", "2": "2-р ном", "3a": "3A", "3b": "3B", "4a": "4A", "4b": "4B", "5a": "5A", "5b": "5B", "6": "6-р ном" };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * «TOPIK-т бэлдэх»-ийн дээд хэсэг: одоогийн шат, өнөөдрийн даалгавар (систем өөрөө бүрдүүлнэ),
 * алдаан дээр тулгуурласан «чамд хэрэгтэй хичээлүүд» (зөвхөн хэрэгтэй дүрэм, үгийн хэсэг).
 */
export function TopikPrepPanel({ tests, done }: { tests: TopikTestLite[]; done: Record<string, string[]> }) {
  const [data, setData] = useState<PrepData | null>(null);
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState<{ date: string; count: number } | null>(null);
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    setDay(readJson<{ date: string; count: number } | null>(PREP_DAY_KEY, null));
    setSeen(readJson<{ items?: Record<string, string> }>(PREP_SEEN_KEY, {}).items ?? {});
    setProgress(readProgress());
    void fetch("/api/topik/prep", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<PrepData>) : Promise.reject(new Error("bad"))))
      .then((json) => {
        if (alive) setData(json);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const base: Pick<PrepData, "stage" | "stats"> = data ?? { stage: 1, stats: {} };
  const stageDef = PREP_STAGES[base.stage - 1];
  const doneToday = day?.date === todayKey();
  const focus = useMemo(() => dailyTypes(base).filter((t) => t.weight >= 2.2).slice(0, 3), [base]);

  // Хэрэгтэй хичээл: нээж үзсэнээс хойш дахин алдаагүй бол нуух; дуусгасан хэсгийг ганц алдаагаар гаргахгүй.
  const recs = useMemo(() => {
    const list = (data?.recs ?? []).filter((rec) => {
      if (seen[rec.key] && seen[rec.key] >= rec.last) return false;
      if (progress[rec.key] && rec.count < 2) return false;
      // 1–2-р номын суурь дүрэм, үгийн хэсгийг ганц алдаагаар гаргахгүй (3-р түвшнээс дээш сурагчид)
      // Дүрэм: Тэмээ багшийн шошгоор баттай холбогдсон бол 1 алдаагаар; эх бичвэрээс таньсан (сул) бол 2+ алдаагаар.
      if (rec.t === "g" && rec.strong >= 1 && rec.book !== "1" && rec.book !== "2") return true;
      return rec.count >= 2;
    });
    return list;
  }, [data, seen, progress]);

  const start = () => {
    const plan = buildDailyPlan(base, tests, done);
    if (!plan || plan.chunks.length === 0) return;
    saveTopikPlan(plan);
    window.location.href = chunkHref(plan.chunks[0]);
  };

  const openRec = (rec: PrepRec) => {
    const items = { ...seen, [rec.key]: new Date().toISOString() };
    setSeen(items);
    try {
      const raw = JSON.stringify({ updatedAt: new Date().toISOString(), items });
      window.localStorage.setItem(PREP_SEEN_KEY, raw);
      mirrorLocalState(PREP_SEEN_KEY, raw);
    } catch {
      /* ignore */
    }
  };

  const stat = data?.stageStat ?? { n: 0, right: 0 };
  const percent = stat.n > 0 ? Math.round((stat.right / stat.n) * 100) : 0;
  const need = Math.round(PREP_PASS.accuracy * 100);

  return (
    <section className={s.prep}>
      <div className={s.stage}>
        <div className={s.stageTop}>
          <span className={s.stageNo}>{base.stage}/3 шат</span>
          <span className={s.stageLabel}>{stageDef.label}</span>
        </div>
        <span className={s.bar} aria-hidden>
          <i style={{ width: `${Math.min(100, percent)}%` }} />
        </span>
        <p className={s.stageNote}>
          {stat.n === 0
            ? "Эхний даалгавраа хийхэд чиний түвшинг харж, дараагийнхыг тааруулна."
            : base.stage < 3
              ? `Сүүлийн ${stat.n} хариултын ${percent}% зөв. ${PREP_PASS.minAnswered}+ хариултын ${need}% хүрвэл дараагийн шат нээгдэнэ.`
              : `Сүүлийн ${stat.n} хариултын ${percent}% зөв. Хамгийн дээд шатанд ажиллаж байна.`}
        </p>
      </div>

      <button type="button" className={s.dailyCta} onClick={start} disabled={tests.length === 0}>
        <span className={s.dailyTitle}>{doneToday ? "Өнөөдрийн даалгавраа хийсэн ✓" : "Өнөөдрийн даалгавар"}</span>
        <span className={s.dailySub}>
          {doneToday
            ? "Дахин нэг багц хийх ›"
            : focus.length > 0
              ? `30 асуулт · түлхүү: ${focus.map((f) => f.type.title).join(", ")}`
              : "30 асуулт · сонсох, унших холимог"}
        </span>
      </button>
      {failed && <p className={s.prepNote}>Гүйцэтгэлийг уншиж чадсангүй. Даалгавар ерөнхий байдлаар бүрдэнэ.</p>}

      <h2 className={s.h2}>Чамд хэрэгтэй хичээлүүд</h2>
      {recs.length === 0 ? (
        <p className={s.prepNote}>
          {data && data.answered > 0
            ? "Одоогоор заавал үзэх хичээл алга. Даалгавраа үргэлжлүүл — алдсан асуултаас чинь хэрэгтэй дүрэм, үгийг түүж энд гаргана."
            : "Даалгавраа хийж эхлэхээр алдсан асуултаас чинь хэрэгтэй дүрэм, үгийн хичээлийг л түүж энд гаргана. Мэддэг хичээлийг чинь дахин үзүүлэхгүй."}
        </p>
      ) : (
        <>
          <ul className={s.recs}>
            {(showAll ? recs : recs.slice(0, 5)).map((rec) => (
              <li key={rec.key}>
                <Link href={rec.href} className={s.rec} onClick={() => openRec(rec)}>
                  <span className={s.recIcon} aria-hidden>
                    {rec.t === "g" ? "🧩" : "🔤"}
                  </span>
                  <span className={s.recText}>
                    <span className={s.recTitle} lang={rec.t === "g" && rec.glyph ? "ko" : undefined}>
                      {rec.t === "g" ? rec.glyph || rec.title : rec.title}
                    </span>
                    <span className={s.recSub}>
                      {rec.t === "g" ? rec.title : "Шинэ үгс"} · {BOOK_NAME[rec.book] ?? rec.book} · {rec.lesson}-р хичээл
                    </span>
                    <span className={s.recWhy}>Алдсан {rec.count} асуултад чинь гарсан</span>
                  </span>
                  <span aria-hidden>›</span>
                </Link>
              </li>
            ))}
          </ul>
          {recs.length > 5 && (
            <button type="button" className={s.more} onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Хураах" : `Бүгдийг харах (${recs.length})`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
