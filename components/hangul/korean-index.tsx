"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readDaily, readProgress, saveDailyGoal, syncProgress, type KoreanDaily } from "./progress";
import { lessonPatterns, type BookOverview } from "./overview";
import { supabase } from "@/lib/supabase/client";
import { KoreanFontPicker, KoreanFontRoot } from "./korean-font-picker";
import { AppShell } from "@/components/app/app-shell";
import { HomeTopRank } from "@/components/home/home-top-rank";
import { readDailyStreak } from "@/lib/mock-test/daily-streak";
import { dueSavedWords, readSavedWords, syncSavedWords, type SavedWord } from "./practice/saved-words";
import { HomeHelloStatus } from "@/components/home/home-hello-status";
import { KoreanStart } from "./korean-start";
import { readTopikLevel } from "./korean-level";
import { InstallAppGuide } from "@/components/intro/install-app-guide";
import { PushAfterInstallPrompt } from "@/components/pwa/push-after-install-prompt";
import { OpenClassQuizBanner } from "@/components/student/open-class-quiz-banner";
import { TeacherAssignmentBanner } from "@/components/home/teacher-assignment-banner";
import { KoreanCurriculumCard } from "./korean-curriculum-card";
import { fetchMyPointsToday } from "@/lib/points/rank";
import { POINTS_AWARDED_EVENT } from "@/lib/points/award";
import { cacheStudyLang } from "@/components/lang/study-lang";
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

type Book = { key: string; name: string; rows: Row[]; total: number; overview?: BookOverview };

type Section = { id: string; name: string; overview?: BookOverview; prefix: string; base: string; rows: { key: string; href: string; id: string; title: string; mn?: string; review: boolean }[]; total: number };

/**
 * Солонгос хэлний нүүр. Хятад нүүртэй ижил бүтэц: хэл солих таб → өнөөдрийн оноо, явц → «Үргэлжлүүлэх»
 * → долоо хоногийн шилдгүүд (оноо хоёр хэлэнд нэг) → хэрэгсэл (толь, TOPIK) → номууд (дарж задална).
 */
export function KoreanIndex({
  hangul,
  book1,
  book1Overview,
  books = [],
  view = "home",
}: {
  /** "books" — доод цэсийн «Ном»: зөвхөн номын тавиур. */
  view?: "home" | "books";
  hangul: Row[];
  book1: Row[];
  book1Overview?: BookOverview;
  books?: Book[];
}) {
  const [daily, setDaily] = useState<KoreanDaily | null>(null);
  const [grammarOpen, setGrammarOpen] = useState<string | null>(null);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [today, setToday] = useState<number | null>(null);
  const [placement, setPlacement] = useState<PlacementResult | null>(null);
  /** Бүртгэл дээрх явцыг татаж дууссан эсэх — эхлэх тохиргоог хуучин хэрэглэгчид андуурч харуулахгүй. */
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    let alive = true;
    cacheStudyLang("ko");
    setProgress(readProgress());
    setPlacement(readPlacement());
    setDaily(readDaily());
    void syncProgress()
      .then((merged) => {
        if (alive) setProgress(merged);
      })
      .finally(() => {
        if (alive) setSynced(true);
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
      prefix: "h",
      base: "/hangul/",
      name: "Хангыл: үсэг сурах",
      total: hangul.length,
      rows: hangul.map((r, i) => ({ key: `h${r.id}`, href: `/hangul/${r.id}`, id: String(i + 1), title: r.title, review: false })),
    },
    {
      id: "1",
      prefix: "b",
      base: "/korean/1/",
      overview: book1Overview,
      name: "1-р ном: 세종학당 한국어 1",
      total: book1.filter((r) => !r.id.startsWith("r")).length,
      rows: book1.map((r) => ({ key: `b${r.id}`, href: `/korean/1/${r.id}`, id: r.id, title: r.title, mn: r.mn, review: r.id.startsWith("r") })),
    },
    ...books.map((b) => ({
      id: b.key,
      prefix: `k${b.key}-`,
      base: `/korean/${b.key}/`,
      overview: b.overview,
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
  // Дүрмийн алхмууд дарааллаараа: өдрийн зорилгод дараагийн үзээгүй дүрмүүдийг эндээс авна.
  const grammarSteps = sections.flatMap((sec) => {
    const seen = new Set<string>();
    return (sec.overview?.grammar ?? []).flatMap((g) => {
      const id = `${sec.prefix}${g.lesson}#${g.part}`;
      if (!g.part || seen.has(id)) return [];
      seen.add(id);
      const same = (sec.overview?.grammar ?? []).filter((x) => x.lesson === g.lesson && x.part === g.part);
      const wordsDone = Boolean(progress[`${sec.prefix}${g.lesson}#w`]);
      return [
        {
          id,
          section: sec.id,
          lessonKey: `${sec.prefix}${g.lesson}`,
          glyph: same.map((x) => x.glyph).join(" · "),
          title: same.length === 1 ? g.title : `${g.lesson}-р хичээлийн ${same.length} дүрэм`,
          href: wordsDone ? `${sec.base}${g.lesson}?p=${g.part}` : `${sec.base}${g.lesson}`,
          wordsDone,
        },
      ];
    });
  });
  const atLesson = grammarSteps.findIndex((g) => g.lessonKey === next?.key);
  const startAt = Math.max(0, atLesson >= 0 ? atLesson : grammarSteps.findIndex((g) => g.section === (next?.section ?? "")));
  const todo = [...grammarSteps.slice(startAt), ...grammarSteps.slice(0, startAt)].filter((g) => !progress[g.id]);
  // Өнөөдрийн төлөвлөгөөнд: давтах хугацаа болсон үгс, өдрийн 5 TOPIK асуулт хийсэн эсэх.
  const [topikLevel, setTopikLevel] = useState<number | null>(null);
  const [wordsDue, setWordsDue] = useState(0);
  const [wordsTotal, setWordsTotal] = useState(0);
  const [topikDaily, setTopikDaily] = useState<{ count: number; doneToday: boolean }>({ count: 0, doneToday: false });
  useEffect(() => {
    let alive = true;
    const apply = (words: SavedWord[]) => {
      if (!alive) return;
      setWordsTotal(words.length);
      setWordsDue(dueSavedWords(words, 999).length);
    };
    apply(readSavedWords());
    void syncSavedWords().then(apply);
    setTopikDaily(readDailyStreak("ko"));
    setTopikLevel(readTopikLevel());
    return () => {
      alive = false;
    };
  }, []);
  const freshStart = synced && view === "home" && Object.keys(progress).length === 0 && !placement;
  const doneToday = daily?.done.length ?? 0;
  const goal = daily?.goal ?? 0;
  const showGoal = next?.section !== "hangul" && todo.length > 0;
  const pickGoal = (n: number) => {
    saveDailyGoal(n);
    setDaily(readDaily());
  };
  const [openId, setOpenId] = useState<string | null>(null);
  const shownOpen = openId ?? next?.section ?? "hangul";

  const sectionBody = (sec: Section) => {
    const lessons = sec.rows.filter((r) => !r.review);
    return (
      <>
                    {sec.overview && sec.overview.grammar.length > 0 && (
                      <div className={s.over}>
                        <p className={s.overLine}>
                          Энэ номоор <b>{sec.overview.grammar.length} дүрэм</b>, <b>{sec.overview.words} шинэ үг</b> сурна.
                        </p>
                        <button
                          type="button"
                          className={s.overBtn}
                          aria-expanded={grammarOpen === sec.id}
                          onClick={() => setGrammarOpen(grammarOpen === sec.id ? null : sec.id)}
                        >
                          {grammarOpen === sec.id ? "Дүрмүүдийг хураах ▴" : `Ямар дүрмүүд вэ? (${sec.overview.grammar.length}) ▾`}
                        </button>
                        {grammarOpen === sec.id && (
                          <ol className={s.overList}>
                            {sec.overview.grammar.map((g, gi) => {
                              const ok = Boolean(g.part && progress[`${sec.prefix}${g.lesson}#${g.part}`]) || Boolean(progress[`${sec.prefix}${g.lesson}`]);
                              return (
                                <li key={`${g.lesson}-${gi}`}>
                                  <Link href={`${sec.base}${g.lesson}`} className={s.overRow}>
                                    <span className={ok ? s.overOk : s.overNum}>{ok ? "✓" : g.lesson}</span>
                                    <span className={s.overText}>
                                      <span className={s.overGlyph} lang="ko">
                                        {g.glyph}
                                      </span>
                                      <span className={s.overMn}>{g.title}</span>
                                    </span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ol>
                        )}
                      </div>
                    )}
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
                              {!row.review && (() => {
                                const pats = lessonPatterns(sec.overview, row.id, sec.id);
                                return pats.length ? (
                                  <span className={s.pats} lang="ko">
                                    ({pats.join(" · ")})
                                  </span>
                                ) : null;
                              })()}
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
    );
  };
  // «Ном» таб: хятад номын тавиур шиг хавтастай. Хавтас дээр дарахад тэр номын хичээлүүд доор нээгдэнэ.
  const coverOf = (sec: Section) => {
    const lessons = sec.rows.filter((r) => !r.review);
    const secDone = lessons.filter((r) => progress[r.key]).length;
    const big = sec.id === "hangul" ? "한글" : sec.id.toUpperCase();
    const on = view === "books" && shownOpen === sec.id;
    return (
      <button
        key={sec.id}
        type="button"
        className={on ? `${s.cover} ${s.coverOn}` : s.cover}
        aria-pressed={on}
        onClick={() => {
          setOpenId(sec.id);
          window.setTimeout(() => document.getElementById("ko-book-panel")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
        }}
      >
        <span className={`${s.coverArt} ${s[`tone${sec.id === "hangul" ? "0" : sec.id.charAt(0)}`] ?? ""}`}>
          <span className={s.coverBrand} lang="ko">
            {sec.id === "hangul" ? "한국어 첫걸음" : "세종학당 한국어"}
          </span>
          <span className={sec.id === "hangul" ? `${s.coverBig} ${s.coverBigKo}` : s.coverBig} lang={sec.id === "hangul" ? "ko" : undefined}>
            {big}
          </span>
          <span className={s.coverFoot}>{sec.id === "hangul" ? "Үсэг" : sec.id === "6" ? "6A · 6B" : `${lessons.length} хичээл`}</span>
        </span>
        <span className={s.coverName}>{sec.id === "hangul" ? "Хангыл" : `${sec.id.toUpperCase()}${/^\d+$/.test(sec.id) ? "-р" : ""} ном`}</span>
        <span className={s.coverBar} aria-hidden>
          <i style={{ width: `${lessons.length ? Math.round((secDone / lessons.length) * 100) : 0}%` }} />
        </span>
        <span className={s.coverCount}>
          {secDone}/{lessons.length}
        </span>
      </button>
    );
  };
  const basics = sections.filter((sec) => ["hangul", "1", "2"].includes(sec.id));
  const upper = sections.filter((sec) => !["hangul", "1", "2"].includes(sec.id));
  const openSec = sections.find((sec) => sec.id === shownOpen) ?? null;

  return (
    <AppShell activeTab={view === "books" ? "books" : "home"}>
      <KoreanFontRoot />
      <div className={s.home}>
        {/* Багшийн өгсөн солонгос даалгавар — хятад нүүрнийхтэй адил (хятад даалгавар энд гарахгүй). */}
        <TeacherAssignmentBanner loggedIn={Boolean(signedIn)} lang="ko" />
        {/* Ангийн заавал хөтөлбөр (багш солонгос ном сонгосон бол). */}
        <KoreanCurriculumCard loggedIn={Boolean(signedIn)} />

        {view === "home" && (
          <>
        {/* Хятад нүүртэй адил: мэндчилгээ, 🔥 дараалсан өдөр · ⭐ оноо · 🏆 ангийн байр */}
        {/* Анх удаа: мэдлэгээ сонгох эхлэх тохиргоо (хятадын StartWizard-тай адил) */}
        <KoreanStart fresh={freshStart} />
        <HomeHelloStatus lang="ko" />
        <InstallAppGuide />

        {showGoal && goal === 0 && (
          <section className={s.goal}>
            <h2 className={s.goalTitle}>Өнөөдөр хэдэн дүрэм үзэх вэ?</h2>
            <p className={s.goalLead}>Нэг дүрмийг сайн нухаад л дараагийнх руу орно. Өөртөө тохирохыг сонго.</p>
            <div className={s.goalPick}>
              {[1, 2, 3].map((n) => (
                <button key={n} type="button" className={s.goalBtn} onClick={() => pickGoal(n)}>
                  <b>{n}</b> дүрэм
                </button>
              ))}
            </div>
          </section>
        )}
        {showGoal && goal > 0 && (
          <section className={s.goal}>
            <div className={s.goalHead}>
              <h2 className={s.goalTitle}>
                {doneToday >= goal ? "Өнөөдрийн зорилго биеллээ 🎉" : `Өнөөдөр: ${doneToday}/${goal} дүрэм`}
              </h2>
              <button type="button" className={s.goalChange} onClick={() => pickGoal(0)}>
                Солих
              </button>
            </div>
            <ol className={s.goalList}>
              {todo.slice(0, Math.max(1, goal - doneToday)).map((g, i) => (
                <li key={g.id}>
                  <Link href={g.href} className={s.goalRow}>
                    <span className={s.goalNum}>{doneToday >= goal ? "+" : doneToday + i + 1}</span>
                    <span className={s.goalText}>
                      <span className={s.goalGlyph} lang="ko">
                        {g.glyph}
                      </span>
                      <span className={s.goalMn}>{g.wordsDone ? g.title : `${g.title} · эхлээд шинэ үгсээ үзнэ`}</span>
                    </span>
                    <span className={s.goalGo}>→</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        )}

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

        {/* 3-р түвшнээс: жинхэнэ шалгалтын материал гол зүйл (эзний шийдвэр 2026-12-17) */}
        {topikLevel !== null && topikLevel >= 3 && (
          <Link href="/korean/topik" className={`${s.path} ${s.pathMain}`} style={{ marginTop: 10 }}>
            <span className={s.pathIcon} aria-hidden>
              📝
            </span>
            <span className={s.pathText}>
              <span className={s.pathTitle}>TOPIK-т бэлдэх</span>
              <span className={s.pathSub}>Өнөөдрийн даалгавар · алдаан дээр чинь тулгуурласан хичээл</span>
            </span>
            <span aria-hidden>›</span>
          </Link>
        )}
        {/* Хятад нүүрний «Өнөөдрийн үг · Ном солих · Өдрийн 5 асуулт · Өнөөдрийн бүтэн төлөвлөгөө»-тэй адил мөрүүд */}
        <div className={s.quickRow}>
          <Link href="/korean/davtah" className={s.dailyBtn}>
            <span aria-hidden>🧠</span> Өнөөдрийн үг{wordsDue > 0 ? ` (${wordsDue})` : ""}
          </Link>
          <Link href="/korean/nom" className={s.dailyBtn}>
            <span aria-hidden>📚</span> Ном солих
          </Link>
        </div>
        <Link href="/korean/topik/daily" className={s.dailyBtn}>
          <span aria-hidden>🎯</span> Өдрийн 5 TOPIK асуулт
        </Link>
        <details className={s.plan}>
          <summary className={s.planHead}>
            Өнөөдрийн бүтэн төлөвлөгөө
            <span aria-hidden>▾</span>
          </summary>
          <ul className={s.planList}>
            {showGoal && (
              <li className={goal > 0 && doneToday >= goal ? s.planDone : undefined}>
                <span aria-hidden>{goal > 0 && doneToday >= goal ? "✓" : "1"}</span>
                <Link href={resume?.href ?? "/korean/nom"}>
                  <b>Шинэ дүрэм үзэх</b>
                  <small>{goal > 0 ? `${Math.min(doneToday, goal)}/${goal} дүрэм` : "Дээрээс өдрийн зорилгоо сонго"}</small>
                </Link>
              </li>
            )}
            <li className={wordsTotal > 0 && wordsDue === 0 ? s.planDone : undefined}>
              <span aria-hidden>{wordsTotal > 0 && wordsDue === 0 ? "✓" : showGoal ? "2" : "1"}</span>
              <Link href="/korean/davtah">
                <b>Үгээ давтах</b>
                <small>
                  {wordsTotal === 0 ? "Хичээлээс үг нэмбэл энд давтана" : wordsDue > 0 ? `${wordsDue} үг давтах хугацаа болсон` : "Өнөөдрийн үгээ давтсан"}
                </small>
              </Link>
            </li>
            <li className={topikDaily.doneToday ? s.planDone : undefined}>
              <span aria-hidden>{topikDaily.doneToday ? "✓" : showGoal ? "3" : "2"}</span>
              <Link href="/korean/topik/daily">
                <b>Өдрийн 5 TOPIK асуулт</b>
                <small>{topikDaily.doneToday ? `Хийсэн · 🔥 ${topikDaily.count} өдөр дараалан` : "5 минут · жинхэнэ шалгалтын асуулт"}</small>
              </Link>
            </li>
          </ul>
        </details>
        <Link href="/join" className={s.joinRow}>
          <span aria-hidden>👥</span>
          <span className={s.joinText}>
            <b>Хамт сурах бүлэг</b>
            <small>Найзуудтайгаа зорилго тавиад хамт сур</small>
          </span>
          <span aria-hidden>›</span>
        </Link>
        <OpenClassQuizBanner />

        <HomeTopRank loggedIn={Boolean(signedIn)} lang="ko" />
        <PushAfterInstallPrompt loggedIn={Boolean(signedIn)} />

        <div className={s.tools}>
          <Link href="/korean/toli" className={s.tool}>
            <span aria-hidden className={s.toolIcon}>
              📖
            </span>
            <span className={s.toolTitle}>Толь</span>
            <span className={s.toolSub}>50 000 үг, зурж хайна</span>
          </Link>
          <Link href="/test?lang=ko" className={s.tool}>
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

          </>
        )}

        {view === "books" ? (
          <>
            <h1 className={s.shelfH1}>Ном</h1>
            {resume && (
              <Link href={resume.href} className={s.shelfResume}>
                <span className={s.shelfResumeText}>
                  <span className={s.shelfResumeKicker}>Үргэлжлүүлэх</span>
                  <span className={s.shelfResumeTitle} lang="ko">
                    {resume.label}
                  </span>
                </span>
                <span className={s.shelfResumeGo} aria-hidden>
                  ▶
                </span>
              </Link>
            )}

            <div className={s.shelfHead}>
              <h2 className={s.shelfTitle}>Суурь</h2>
              <p className={s.shelfSub}>Үсгээс эхлээд 1, 2-р түвшин</p>
            </div>
            <div className={s.shelfGrid}>{basics.map(coverOf)}</div>

            <div className={s.shelfHead}>
              <h2 className={s.shelfTitle}>TOPIK-т бэлдэх</h2>
              <p className={s.shelfSub}>3-р түвшнээс: жинхэнэ шалгалтын асуултаар өдөр бүр, алдаан дээрээ тулгуурлан</p>
            </div>
            <div className={s.topik}>
              <Link href="/korean/topik" className={s.topikDaily}>
                Өнөөдрийн даалгавар ›
              </Link>
              <p className={s.topikLead}>Эсвэл юун дээрээ ажиллахаа өөрөө сонго:</p>
              <div className={s.topikSkills}>
                <Link href="/korean/topik?s=reading" className={s.topikSkill}>
                  <span className={s.topikKo} lang="ko">
                    읽기
                  </span>
                  <span className={s.topikMn}>Унших</span>
                </Link>
                <Link href="/korean/topik?s=listening" className={s.topikSkill}>
                  <span className={s.topikKo} lang="ko">
                    듣기
                  </span>
                  <span className={s.topikMn}>Сонсох</span>
                </Link>
                <Link href="/korean/topik?s=writing" className={s.topikSkill}>
                  <span className={s.topikKo} lang="ko">
                    쓰기
                  </span>
                  <span className={s.topikMn}>Бичих</span>
                </Link>
              </div>
            </div>

            <div className={s.shelfHead}>
              <h2 className={s.shelfTitle}>Нэмэлт: Сэжун ном</h2>
              <p className={s.shelfSub}>3A–6: дүрэм, үгээ бататгахад</p>
            </div>
            <div className={s.shelfGrid}>{upper.map(coverOf)}</div>

            {openSec && (
              <section id="ko-book-panel" className={s.panel}>
                <h2 className={s.panelTitle}>{openSec.name}</h2>
                {sectionBody(openSec)}
              </section>
            )}
          </>
        ) : (
          <>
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
                  {open && sectionBody(sec)}
                </section>
              );
            })}
          </div>
          </>
        )}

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
