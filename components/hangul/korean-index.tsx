"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readProgress, syncProgress } from "./progress";
import { supabase } from "@/lib/supabase/client";
import { KoreanFontPicker, KoreanFontRoot } from "./korean-font-picker";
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

export function KoreanIndex({ hangul, book1, books = [] }: { hangul: Row[]; book1: Row[]; books?: Book[] }) {
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    setProgress(readProgress());
    void syncProgress().then((merged) => {
      if (alive) setProgress(merged);
    });
    void supabase?.auth.getSession().then(({ data }) => {
      if (alive) setSignedIn(Boolean(data.session));
    });
    return () => {
      alive = false;
    };
  }, []);

  const more = books.flatMap((b) => b.rows.map((r) => ({ key: `k${b.key}-${r.id}`, href: `/korean/${b.key}/${r.id}`, title: r.title })));
  const total = hangul.length + book1.length + more.length;
  const done = [...hangul.map((r) => `h${r.id}`), ...book1.map((r) => `b${r.id}`), ...more.map((r) => r.key)].filter(
    (k) => progress[k]
  ).length;
  const nextMore = more.find((r) => !progress[r.key]);
  const nextHangul = hangul.find((r) => !progress[`h${r.id}`]);
  const nextBook = book1.find((r) => !progress[`b${r.id}`]);
  const next = nextHangul
    ? { href: `/hangul/${nextHangul.id}`, label: nextHangul.title }
    : nextBook
      ? { href: `/korean/1/${nextBook.id}`, label: nextBook.title }
      : nextMore
        ? { href: nextMore.href, label: nextMore.title }
        : null;

  return (
    <main className={s.page}>
      <KoreanFontRoot />
      <div className={s.inner}>
        <Link href="/home" className={s.back}>
          ← Нүүр
        </Link>
        <h1 className={s.h1}>Солонгос хэл</h1>
        <p className={s.lead}>Эхлээд үсгээ сураад, дараа нь номын хичээл рүү ор. Хичээл бүр 10–15 минут.</p>

        <div className={s.summary}>
          <div className={s.bar} aria-hidden>
            <div className={s.barFill} style={{ width: `${Math.round((done / total) * 100)}%` }} />
          </div>
          <span className={s.count}>
            {done}/{total} хичээл
          </span>
        </div>
        {next && (
          <Link href={next.href} className={s.primary}>
            {done ? "Үргэлжлүүлэх" : "Эхлэх"}: <span lang="ko">{next.label}</span>
          </Link>
        )}

        <Link href="/korean/toli" className={s.dict}>
          <span aria-hidden>📖</span>
          <span className={s.text}>
            <span className={s.title}>Солонгос-монгол толь</span>
            <span className={s.mn}>50 000 үг · бичиж эсвэл зурж хай</span>
          </span>
          <span aria-hidden>›</span>
        </Link>
        <KoreanFontPicker sample="한국어" />

        <h2 className={s.h2}>Хангыл: үсэг сурах</h2>
        <ol className={s.list}>
          {hangul.map((row, index) => (
            <li key={row.id}>
              <Link href={`/hangul/${row.id}`} className={s.row}>
                <span className={s.num}>{index + 1}</span>
                <span className={s.text}>
                  <span className={s.title}>{row.title}</span>
                </span>
                <Stars n={progress[`h${row.id}`] ?? 0} />
              </Link>
            </li>
          ))}
        </ol>

        <h2 className={s.h2}>1-р ном: 세종학당 한국어 1</h2>
        <ol className={s.list}>
          {book1.map((row) => {
            const review = row.id.startsWith("r");
            return (
              <li key={row.id}>
                <Link href={`/korean/1/${row.id}`} className={review ? `${s.row} ${s.review}` : s.row}>
                  <span className={s.num}>{review ? "↻" : row.id}</span>
                  <span className={s.text}>
                    <span className={s.title} lang={review ? undefined : "ko"}>
                      {row.title}
                    </span>
                    {row.mn && <span className={s.mn}>{row.mn}</span>}
                  </span>
                  <Stars n={progress[`b${row.id}`] ?? 0} />
                </Link>
              </li>
            );
          })}
        </ol>
        {books.map((book) => (
          <section key={book.key}>
            <h2 className={s.h2}>{book.name}</h2>
            <ol className={s.list}>
              {book.rows.map((row) => {
                const review = row.id.startsWith("r");
                return (
                  <li key={row.id}>
                    <Link href={`/korean/${book.key}/${row.id}`} className={review ? `${s.row} ${s.review}` : s.row}>
                      <span className={s.num}>{review ? "↻" : row.id}</span>
                      <span className={s.text}>
                        <span className={s.title} lang={review ? undefined : "ko"}>
                          {row.title}
                        </span>
                        {row.mn && <span className={s.mn}>{row.mn}</span>}
                      </span>
                      <Stars n={progress[`k${book.key}-${row.id}`] ?? 0} />
                    </Link>
                  </li>
                );
              })}
            </ol>
            {book.rows.filter((r) => !r.id.startsWith("r")).length < book.total && (
              <p className={s.soon}>
                {book.total} хичээлээс {book.rows.filter((r) => !r.id.startsWith("r")).length} нь бэлэн. Үлдсэн нь удахгүй нэмэгдэнэ.
              </p>
            )}
          </section>
        ))}
        <p className={s.note}>
          {signedIn === false ? (
            <>
              Явц одоо зөвхөн энэ төхөөрөмж дээр хадгалагдаж байна. <Link href="/login">Нэвтэрвэл</Link> бүртгэлд чинь
              хадгалагдаж, өөр төхөөрөмжөөс ч үргэлжлүүлж болно.
            </>
          ) : signedIn ? (
            "Явц бүртгэлд чинь хадгалагдана. Өөр төхөөрөмжөөс нэвтрээд үргэлжлүүлж болно."
          ) : null}
        </p>
      </div>
    </main>
  );
}
