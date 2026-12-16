"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readProgress, syncProgress } from "./progress";
import { supabase } from "@/lib/supabase/client";
import { KoreanFontPicker, KoreanFontRoot } from "./korean-font-picker";
import { AppShell } from "@/components/app/app-shell";
import { HomeTopRank } from "@/components/home/home-top-rank";
import { fetchMyPointsToday } from "@/lib/points/rank";
import { POINTS_AWARDED_EVENT } from "@/lib/points/award";
import { setStudyLang } from "@/components/lang/study-lang";
import { LangTabs } from "@/components/lang/lang-tabs";
import { ZEROTH_SETS } from "./zeroth-dictation";
import { readPlacement, type PlacementResult } from "./placement/placement-store";
import s from "./korean-index.module.css";

type Row = { id: string; title: string; mn?: string };

function Stars({ n }: { n: number }) {
  if (!n) return <span className={s.todo}>Үзээгүй</span>;
  return (
    <span className={s.stars} aria-label={`${n} од`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? s.on : s.off}>
          ★
        </span>
      ))}
    </span>
  );
}

type Book = { key: string; name: string; rows: Row[]; total: number };

type Section = { id: string; name: string; rows: { key: string; href: string; id: string; title: string; mn?: string; review: boolean }[]; total: number };

/**
 * Солонгос хэлний нүүр. Хятад нүүртэй ижил бүтэц: хэл солих таб → өнөөдрийн оноо, явц → «Үргэлжлүүлэх»
 * → долоо хоногийн шилдгүүд (оноо хоёр хэлэнд нэг) → хэрэгсэл (толь, TOPIK) → номууд (дарж задална).
 */
export function KoreanIndex({ hangul, book1, books = [] }: { hangul: Row[]; book1: Row[]; books?: Book[] }) {
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [today, setToday] = useState<number | null>(null);
  const [placement, setPlacement] = useState<PlacementResult | null>(null);
  useEffect(() => {
    let alive = true;
    setStudyLang("ko");
    setProgress(readProgress());
    setPlacement(readPlacement());
    void syncProgress().then((merged) => {
      if (alive) setProgress(merged);
    });
    void supabase?.auth.getSession().then(({ data }) => {
      if (alive) setSignedIn(Boolean(data.session));
    });
    const loadToday = () =>
      void fetchMyPointsToday().then((n) => {
        if (alive) setToday(n);
      });
    loadToday();
    window.addEventListener(POINTS_AWARDED_EVENT, loadToday);
    return () => {
      alive = false;
      window.removeEventListener(POINTS_AWARDED_EVENT, loadToday);
    };
  }, []);

  const sections: Section[] = [
    {
      id: "hangul",
      name: "Хангыл: үсэг сурах",
      total: hangul.length,
      rows: hangul.map((r, i) => ({ key: `h${r.id}`, href: `/hangul/${r.id}`, id: String(i + 1), title: r.title, review: false })),
    },
    {
      id: "1",
      name: "1-р ном: 세종학당 한국어 1",
      total: book1.filter((r) => !r.id.startsWith("r")).length,
      rows: book1.map((r) => ({ key: `b${r.id}`, href: `/korean/1/${r.id}`, id: r.id, title: r.title, mn: r.mn, review: r.id.startsWith("r") })),
    },
    ...books.map((b) => ({
      id: b.key,
      name: b.name,
      total: b.total,
      rows: b.rows.map((r) => ({
        key: `k${b.key}-${r.id}`,
        href: `/korean/${b.key}/${r.id}`,
        id: r.id,
        title: r.title,
        mn: r.mn,
        review: r.id.startsWith("r"),
      })),
    })),
  ];
  const all = sections.flatMap((sec) => sec.rows.map((r) => ({ ...r, section: sec.id })));
  const total = all.length;
  const done = all.filter((r) => progress[r.key]).length;
  const starSum = all.reduce((n, r) => n + (progress[r.key] ?? 0), 0);
  // Үргэлжлүүлэх: хамгийн сүүлд дуусгасан хичээлийн дараагийнх (дээд түвшний номоос шууд эхэлсэн хүн Хангыл руу буцахгүй).
  let lastDone = -1;
  all.forEach((r, i) => {
    if (progress[r.key]) lastDone = i;
  });
  const next = all.slice(lastDone + 1).find((r) => !progress[r.key]) ?? all.find((r) => !progress[r.key]) ?? null;
  // Сонсголын нэмэлт хэсэг зөвхөн ахисан шатныханд (4-р номоос дээш хичээл үзсэн, эсвэл дараагийн хичээл нь тэнд байгаа).
  const levelOf = (section: string) => (section.startsWith("6") ? 6 : section.startsWith("5") ? 5 : section.startsWith("4") ? 4 : 0);
  const listenLevel = Math.max(levelOf(next?.section ?? ""), ...all.filter((r) => progress[r.key]).map((r) => levelOf(r.section)), 0);
  // «Үргэлжлүүлж үзэх»: үзсэн хичээлтэй бол дараагийнх нь; үгүй ч түвшин тогтоосон бол зөвлөсөн хичээл.
  const resume = done && next ? { href: next.href, label: next.title } : placement ? { href: placement.href, label: placement.lessonLabel } : null;
  const [openId, setOpenId] = useState<string | null>(null);
  const shownOpen = openId ?? next?.section ?? "hangul";

  return (
    <AppShell activeTab="home">
      <KoreanFontRoot />
      <div className={s.home}>
        <LangTabs active="ko" />

        <div className={s.stats}>
          <div className={s.stat}>
            <span className={s.statNum}>{today ?? (signedIn === false ? "–" : 0)}</span>
            <span className={s.statLabel}>өнөөдрийн оноо</span>
          </div>
          <div className={s.stat}>
            <span className={s.statNum}>
              {done}
              <small>/{total}</small>
            </span>
            <span className={s.statLabel}>хичээл</span>
          </div>
          <div className={s.stat}>
            <span className={s.statNum}>
              <span className={s.on}>★</span> {starSum}
            </span>
            <span className={s.statLabel}>од</span>
          </div>
        </div>

        {/* Орох гурван зам: эхнээс нь · үргэлжлүүлэх · түвшин тогтоох */}
        <div className={s.paths}>
          <Link href="/hangul/1" className={done ? s.path : `${s.path} ${s.pathMain}`}>
            <span className={s.pathIcon} aria-hidden>
              🌱
            </span>
            <span className={s.pathText}>
              <span className={s.pathTitle}>Эхнээс нь эхлэх</span>
              <span className={s.pathSub}>Хангыл үсгээс, юу ч мэдэхгүй байсан болно</span>
            </span>
            <span aria-hidden>›</span>
          </Link>
          {resume ? (
            <Link href={resume.href} className={done ? `${s.path} ${s.pathMain}` : s.path}>
              <span className={s.pathIcon} aria-hidden>
                ▶️
              </span>
              <span className={s.pathText}>
                <span className={s.pathTitle}>Үргэлжлүүлж үзэх</span>
                <span className={s.pathSub} lang="ko">
                  {resume.label}
                </span>
              </span>
              <span aria-hidden>›</span>
            </Link>
          ) : (
            <div className={`${s.path} ${s.pathOff}`} aria-disabled>
              <span className={s.pathIcon} aria-hidden>
                ▶️
              </span>
              <span className={s.pathText}>
                <span className={s.pathTitle}>Үргэлжлүүлж үзэх</span>
                <span className={s.pathSub}>Нэг хичээл үзсэний дараа зогссон газраас чинь эндээс үргэлжилнэ</span>
              </span>
            </div>
          )}
          <Link href="/korean/tuvshin" className={s.path}>
            <span className={s.pathIcon} aria-hidden>
              🎯
            </span>
            <span className={s.pathText}>
              <span className={s.pathTitle}>Түвшин тогтоох</span>
              <span className={s.pathSub}>
                {placement ? `Таны түвшин: ${placement.level}. Дахин өгч болно` : "20 асуулт · 5 минут · аль хичээлээс эхлэхийг хэлж өгнө"}
              </span>
            </span>
            <span aria-hidden>›</span>
          </Link>
        </div>
        {signedIn === false && (
          <p className={s.loginNote}>
            <Link href="/login">Нэвтэрвэл</Link> хичээл бүрд 50 оноо авч, шилдгүүдийн жагсаалтад орно. Явц чинь бүртгэлд хадгалагдана.
          </p>
        )}

        <HomeTopRank loggedIn={Boolean(signedIn)} />

        <div className={s.tools}>
          <Link href="/korean/toli" className={s.tool}>
            <span aria-hidden className={s.toolIcon}>
              📖
            </span>
            <span className={s.toolTitle}>Толь</span>
            <span className={s.toolSub}>50 000 үг, зурж хайна</span>
          </Link>
          <Link href="/mock-tests" className={s.tool}>
            <span aria-hidden className={s.toolIcon}>
              📝
            </span>
            <span className={s.toolTitle}>TOPIK</span>
            <span className={s.toolSub}>Загвар шалгалт</span>
          </Link>
          <Link href="/hangul/1" className={s.tool}>
            <span aria-hidden className={s.toolIcon}>
              ✍️
            </span>
            <span className={s.toolTitle}>Хангыл</span>
            <span className={s.toolSub}>Үсгээс эхлэх</span>
          </Link>
        </div>

        {listenLevel > 0 && (
          <section className={s.listen}>
            <h2 className={s.h2}>
              Сонсголоо сайжруулах <span className={s.optional}>сонголтоор</span>
            </h2>
            <p className={s.listenLead}>
              Солонгос хүмүүсийн жинхэнэ яриа. Чиний одоогийн түвшинд ({listenLevel}-р ном) тохирох багцууд:
            </p>
            <div className={s.listenSets}>
              {ZEROTH_SETS.filter((z) => z.level === listenLevel).map((z) => (
                <Link key={z.n} href={`/korean/sonsgol?set=${z.n}`} className={s.listenSet}>
                  <span aria-hidden className={s.toolIcon}>
                    🎧
                  </span>
                  <span className={s.toolTitle}>{z.n}-р багц</span>
                  <span className={s.toolSub}>
                    {z.count} өгүүлбэр · {z.maxWords} хүртэл үг
                  </span>
                  <Stars n={progress[`kz-${z.n}`] ?? 0} />
                </Link>
              ))}
            </div>
            <Link href="/korean/sonsgol" className={s.listenAll}>
              Бүх багцыг харах ›
            </Link>
          </section>
        )}

        <h2 className={s.h2}>Миний номууд</h2>
        <div className={s.books}>
          {sections.map((sec) => {
            const lessons = sec.rows.filter((r) => !r.review);
            const secDone = lessons.filter((r) => progress[r.key]).length;
            const open = shownOpen === sec.id;
            return (
              <section key={sec.id} className={`${s.book} ${open ? s.bookOpen : ""}`}>
                <button
                  type="button"
                  className={s.bookHead}
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? "" : sec.id)}
                >
                  <span className={s.bookText}>
                    <span className={s.bookName}>{sec.name}</span>
                    <span className={s.bookBar} aria-hidden>
                      <span className={s.bookBarFill} style={{ width: `${lessons.length ? Math.round((secDone / lessons.length) * 100) : 0}%` }} />
                    </span>
                  </span>
                  <span className={s.bookCount}>
                    {secDone}/{lessons.length}
                  </span>
                  <span className={s.chev} aria-hidden>
                    {open ? "▾" : "›"}
                  </span>
                </button>
                {open && (
                  <>
                    <ol className={s.list}>
                      {sec.rows.map((row) => (
                        <li key={row.key}>
                          <Link href={row.href} className={row.review ? `${s.row} ${s.review}` : s.row}>
                            <span className={s.num}>{row.review ? "↻" : row.id}</span>
                            <span className={s.text}>
                              <span className={s.title} lang={row.review || sec.id === "hangul" ? undefined : "ko"}>
                                {row.title}
                              </span>
                              {row.mn && <span className={s.mn}>{row.mn}</span>}
                            </span>
                            <Stars n={progress[row.key] ?? 0} />
                          </Link>
                        </li>
                      ))}
                    </ol>
                    {lessons.length < sec.total && (
                      <p className={s.soon}>
                        {sec.total} хичээлээс {lessons.length} нь бэлэн. Үлдсэн нь удахгүй нэмэгдэнэ.
                      </p>
                    )}
                  </>
                )}
              </section>
            );
          })}
        </div>

        <KoreanFontPicker sample="한국어" />
        <p className={s.note}>
          {signedIn === false
            ? "Явц одоо зөвхөн энэ төхөөрөмж дээр хадгалагдаж байна."
            : signedIn
              ? "Явц бүртгэлд чинь хадгалагдана. Өөр төхөөрөмжөөс нэвтрээд үргэлжлүүлж болно."
              : null}
        </p>
      </div>
    </AppShell>
  );
}
