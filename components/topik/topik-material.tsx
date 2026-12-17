"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app/app-shell";
import { cacheStudyLang } from "@/components/lang/study-lang";
import {
  TOPIK2_TYPES,
  TOPIK_COUNT_KEY,
  TOPIK_SKILLS,
  allSets,
  buildPlan,
  chunkHref,
  readTopikDone,
  syncTopikDone,
  saveTopikPlan,
  setId,
  type TopikSkill,
  type TopikTestLite,
  type TopikType,
} from "@/lib/topik/material";
import { TopikPrepPanel } from "./topik-prep-panel";
import s from "./topik-material.module.css";

const COUNTS = [5, 10, 20];

function questionCount(type: TopikType, tests: TopikTestLite[]): number {
  return allSets(type, tests).reduce((n, x) => n + x.set[1] - x.set[0] + 1, 0);
}

/** «TOPIK II материал»: ур чадвараа сонгоод, асуултын төрлөөр шууд ажиллана. */
export function TopikMaterial({ tests }: { tests: TopikTestLite[] }) {
  const [skill, setSkill] = useState<TopikSkill>("reading");
  const [count, setCount] = useState(10);
  const [done, setDone] = useState<Record<string, string[]>>({});

  useEffect(() => {
    cacheStudyLang("ko");
    setDone(readTopikDone());
    void syncTopikDone().then(setDone);
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get("s");
      if (fromUrl === "listening" || fromUrl === "reading" || fromUrl === "writing") setSkill(fromUrl);
      const saved = Number(window.localStorage.getItem(TOPIK_COUNT_KEY));
      if (COUNTS.includes(saved)) setCount(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const pickCount = (n: number) => {
    setCount(n);
    try {
      window.localStorage.setItem(TOPIK_COUNT_KEY, String(n));
    } catch {
      /* ignore */
    }
  };

  const types = useMemo(() => TOPIK2_TYPES.filter((t) => t.skill === skill), [skill]);
  const withSkill = tests.filter((t) => t.skills.includes(skill));

  const start = (type: TopikType) => {
    const plan = buildPlan(type, tests, done[type.key] ?? [], count);
    if (!plan || plan.chunks.length === 0) return;
    saveTopikPlan(plan);
    window.location.href = chunkHref(plan.chunks[0]);
  };

  return (
    <AppShell activeTab="books">
      <div className={s.wrap}>
        <Link href="/korean/nom" className={s.back}>
          ‹ Ном
        </Link>
        <h1 className={s.h1}>TOPIK-т бэлдэх</h1>
        <p className={s.lead}>
          Жинхэнэ TOPIK II шалгалтын асуултаар өдөр бүр ажиллана. Алдсан зүйл дээр чинь тулгуурлан даалгаврыг тааруулж, хэрэгтэй дүрэм, үгийн хичээлийг л түүж өгнө.
        </p>

        <TopikPrepPanel tests={tests} done={done} />

        <h2 className={s.h2}>Төрлөөр нь сонгож ажиллах</h2>

        <div className={s.skills} role="tablist" aria-label="Ур чадвар">
          {TOPIK_SKILLS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={skill === item.key}
              className={skill === item.key ? `${s.skill} ${s.skillOn}` : s.skill}
              onClick={() => setSkill(item.key)}
            >
              <span className={s.skillKo} lang="ko">
                {item.ko}
              </span>
              <span className={s.skillMn}>{item.mn}</span>
              <span className={s.skillSub}>{item.sub}</span>
            </button>
          ))}
        </div>

        {skill !== "writing" && (
          <div className={s.countRow}>
            <span className={s.countLabel}>Нэг удаад хэдэн асуулт?</span>
            <span className={s.counts}>
              {COUNTS.map((n) => (
                <button key={n} type="button" className={count === n ? `${s.count} ${s.countOn}` : s.count} aria-pressed={count === n} onClick={() => pickCount(n)}>
                  {n}
                </button>
              ))}
            </span>
          </div>
        )}

        {withSkill.length === 0 ? (
          <p className={s.empty}>Энэ хэсгийн шалгалтын материал хараахан ороогүй байна.</p>
        ) : (
          <ol className={s.list}>
            {types.map((type) => {
              const sets = allSets(type, tests);
              const total = questionCount(type, tests);
              const doneIds = new Set(done[type.key] ?? []);
              const doneQs = sets.filter((x) => doneIds.has(setId(x.testId, x.set))).reduce((n, x) => n + x.set[1] - x.set[0] + 1, 0);
              const finished = total > 0 && doneQs >= total;
              return (
                <li key={type.key}>
                  <button type="button" className={s.row} onClick={() => start(type)} disabled={total === 0}>
                    <span className={s.no}>{type.nos}</span>
                    <span className={s.text}>
                      <span className={s.title}>{type.title}</span>
                      <span className={s.ko} lang="ko">
                        {type.ko}
                      </span>
                      <span className={s.hint}>{type.hint}</span>
                      <span className={s.bar} aria-hidden>
                        <i style={{ width: `${total ? Math.round((doneQs / total) * 100) : 0}%` }} />
                      </span>
                      <span className={s.meta}>
                        {finished ? "Бүгдийг хийсэн · дахин эхлэх" : `${doneQs}/${total} асуулт хийсэн`}
                      </span>
                    </span>
                    <span className={s.go} aria-hidden>
                      ▶
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        {withSkill.length > 0 && (
          <p className={s.note}>
            Одоогоор {withSkill.length} шалгалтын асуулт орсон: {withSkill.map((t) => `${t.round}-р`).join(", ")}. Шалгалт нэмэгдэх бүрд асуулт автоматаар нэмэгдэнэ.
          </p>
        )}
        <Link href="/test?lang=ko" className={s.full}>
          Бүтэн шалгалтыг цагтай өгөх ›
        </Link>
      </div>
    </AppShell>
  );
}
