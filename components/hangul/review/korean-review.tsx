"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { REVIEW_BOOKS, type ReviewBook, type ReviewItem } from "./extract";
import { hangulStrokes } from "../hangul-strokes";
import s from "./korean-review.module.css";

const INK = ["#7c3aed", "#ea580c", "#0891b2", "#16a34a", "#db2777", "#ca8a04", "#4f46e5", "#dc2626"];

/** Зурлага бүрийг өөр өнгөөр, эхлэх цэгт дугаартай, төгсгөлд сумтай зурна. */
function StrokeDiagram({ glyph }: { glyph: string }) {
  const strokes = hangulStrokes(glyph) ?? [];
  return (
    <svg viewBox="-6 -6 112 112" className={s.strokeSvg} role="img" aria-label={`${glyph} үсгийн зурлагын дараалал`}>
      <defs>
        {strokes.map((_, i) => (
          <marker key={i} id={`arr${i}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="2.4" markerHeight="2.4" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={INK[i % INK.length]} />
          </marker>
        ))}
      </defs>
      {strokes.map((st, i) => (
        <polyline
          key={i}
          points={st.map(([x, y]) => `${x},${y}`).join(" ")}
          fill="none"
          stroke={INK[i % INK.length]}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          markerEnd={`url(#arr${i})`}
        />
      ))}
      {strokes.map((st, i) => (
        <g key={`n${i}`}>
          <circle cx={st[0][0]} cy={st[0][1]} r={6.5} fill={INK[i % INK.length]} />
          <text x={st[0][0]} y={st[0][1] + 3} textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#fff">
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

const STORE = "bs:ko-review:v1";
const TYPES = ["Солонгос бичвэр", "Дуу", "Монгол орчуулга", "Бусад"] as const;

type Flag = { book: string; lesson: string; kind: string; ko: string; mn: string; types: string[]; note: string; at: string };
type Store = { pos: Record<string, number>; flags: Record<string, Flag>; autoplay: boolean };

const EMPTY: Store = { pos: {}, flags: {}, autoplay: true };

function load(): Store {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Store) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function flagText(key: string, f: Flag) {
  return [`[${f.book} · ${f.lesson}] ${f.types.join(", ")}`, `  ${f.ko}`, `  ${f.mn.replace(/\n/g, " / ")}`, f.note ? `  → ${f.note}` : "", `  (${key})`]
    .filter(Boolean)
    .join("\n");
}

export function KoreanReview() {
  const [store, setStore] = useState<Store>(EMPTY);
  const [ready, setReady] = useState(false);
  const [book, setBook] = useState<ReviewBook | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [flagging, setFlagging] = useState(false);
  const [types, setTypes] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setStore(load());
    setReady(true);
  }, []);

  const save = useCallback((next: Store) => {
    setStore(next);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      /* хадгалах зай байхгүй бол зөвхөн энэ удаад санана */
    }
  }, []);

  const play = useCallback((src?: string) => {
    if (!src) return;
    if (!audioRef.current) audioRef.current = new Audio();
    const el = audioRef.current;
    el.src = src;
    el.play().catch(() => {});
  }, []);

  const item: ReviewItem | undefined = book?.items[i];
  const total = book?.items.length ?? 0;

  useEffect(() => {
    if (item && store.autoplay && !flagging) play(item.audio);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.key]);

  const open = async (key: string) => {
    const entry = REVIEW_BOOKS.find((b) => b.key === key);
    if (!entry) return;
    setLoading(key);
    const loaded = await entry.load();
    setBook(loaded);
    setI(Math.min(store.pos[key] ?? 0, Math.max(0, loaded.items.length - 1)));
    setLoading(null);
  };

  const go = useCallback(
    (to: number) => {
      if (!book) return;
      const clamped = Math.max(0, Math.min(book.items.length, to));
      setFlagging(false);
      setI(clamped);
      save({ ...store, pos: { ...store.pos, [book.key]: clamped } });
    },
    [book, save, store]
  );

  const startFlag = () => {
    if (!item) return;
    const old = store.flags[`${book!.key}/${item.key}`];
    setTypes(old?.types ?? []);
    setNote(old?.note ?? "");
    setFlagging(true);
    audioRef.current?.pause();
  };

  const submitFlag = () => {
    if (!book || !item) return;
    const key = `${book.key}/${item.key}`;
    const flag: Flag = {
      book: book.name,
      lesson: item.lesson,
      kind: item.kind,
      ko: item.ko ?? "",
      mn: [item.mn, item.options?.map((o) => (o.right ? `✓ ${o.text}` : `✗ ${o.text}`)).join(" | ")].filter(Boolean).join("\n"),
      types: types.length ? types : ["Бусад"],
      note: note.trim(),
      at: new Date().toISOString(),
    };
    const next = { ...store, flags: { ...store.flags, [key]: flag }, pos: { ...store.pos, [book.key]: i + 1 } };
    save(next);
    // Админы «Санал хүсэлт» хэсэгт мөн очно (амжилтгүй болсон ч энэ төхөөрөмж дээрх жагсаалтад үлдэнэ).
    void supabase
      ?.from("feedback")
      .insert({
        stage: "ko-review",
        lesson_id: `ko:${book.key}:${item.lesson}`,
        question_id: item.key.slice(0, 200),
        rating: flag.types.join(","),
        note: flagText(key, flag).slice(0, 1800),
        page_path: "/korean/shalgah",
      })
      .then(() => {});
    setFlagging(false);
    setI(i + 1);
  };

  const unflag = (key: string) => {
    const flags = { ...store.flags };
    delete flags[key];
    save({ ...store, flags });
  };

  // Гараар хурдан гүйлгэх: → / Enter дараагийнх, ← өмнөх, Space дахин сонсох, X алдаатай.
  useEffect(() => {
    if (!book) return;
    const onKey = (e: KeyboardEvent) => {
      if (flagging || (e.target as HTMLElement)?.tagName === "TEXTAREA" || (e.target as HTMLElement)?.tagName === "SELECT") return;
      if (e.key === "ArrowRight" || e.key === "Enter") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
      else if (e.key === " ") {
        e.preventDefault();
        play(item?.audio);
      } else if (e.key.toLowerCase() === "x") startFlag();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, flagging, go, i, item?.audio, play]);

  const flagList = useMemo(() => Object.entries(store.flags).sort((a, b) => a[1].at.localeCompare(b[1].at)), [store.flags]);

  const copyAll = async () => {
    const text = flagList.map(([k, f]) => flagText(k, f)).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* хуулах эрхгүй бол доорх жагсаалтаас гараар хуулна */
    }
  };

  if (!ready) return <main className={s.page} />;

  // ——— Ном сонгох
  if (!book) {
    return (
      <main className={s.page}>
        <div className={s.inner}>
          <Link href="/korean" className={s.back}>
            ← Солонгос хэл
          </Link>
          <h1 className={s.h1}>Хичээл шалгах</h1>
          <p className={s.lead}>
            Нэг дэлгэцэд нэг зүйл гарна: солонгос бичвэр, дуу, монгол орчуулга. Зөв бол «Зөв, дараагийнх», буруу бол «Алдаатай» дар.
            Хаана зогссоноо санадаг тул хэдийд ч үргэлжлүүлж болно.
          </p>
          <ul className={s.books}>
            {REVIEW_BOOKS.map((b) => {
              const at = store.pos[b.key] ?? 0;
              const flagged = flagList.filter(([k]) => k.startsWith(`${b.key}/`)).length;
              return (
                <li key={b.key}>
                  <button type="button" className={s.book} onClick={() => open(b.key)} disabled={loading !== null}>
                    <span className={s.bookName}>{b.name}</span>
                    <span className={s.bookMeta}>
                      {loading === b.key ? "Ачаалж байна…" : at > 0 ? `${at} зүйл үзсэн` : "Эхлээгүй"}
                      {flagged > 0 ? ` · ${flagged} алдаа` : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <h2 className={s.h2}>Тэмдэглэсэн алдаа: {flagList.length}</h2>
          {flagList.length > 0 && (
            <>
              <button type="button" className={s.copy} onClick={copyAll}>
                {copied ? "Хууллаа ✓" : "Жагсаалтыг бүгдийг хуулах"}
              </button>
              <ul className={s.flags}>
                {flagList.map(([k, f]) => (
                  <li key={k} className={s.flag}>
                    <p className={s.flagHead}>
                      {f.book} · {f.lesson} · {f.types.join(", ")}
                    </p>
                    <p className={s.flagKo}>{f.ko}</p>
                    <p className={s.flagMn}>{f.mn}</p>
                    {f.note && <p className={s.flagNote}>→ {f.note}</p>}
                    <button type="button" className={s.unflag} onClick={() => unflag(k)}>
                      Хасах
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </main>
    );
  }

  // ——— Номын төгсгөл
  if (!item) {
    return (
      <main className={s.page}>
        <div className={s.inner}>
          <h1 className={s.h1}>{book.name} дууслаа 🎉</h1>
          <p className={s.lead}>
            {total} зүйл үзлээ. Энэ номоос {flagList.filter(([k]) => k.startsWith(`${book.key}/`)).length} алдаа тэмдэглэсэн.
          </p>
          <button type="button" className={s.ok} onClick={() => setBook(null)}>
            Номын жагсаалт руу
          </button>
          <button type="button" className={s.ghost} onClick={() => go(0)}>
            Эхнээс нь дахин үзэх
          </button>
        </div>
      </main>
    );
  }

  const lessonAt = [...book.lessons].reverse().find((l) => l.start <= i);
  const flagged = store.flags[`${book.key}/${item.key}`];

  return (
    <main className={s.page}>
      <div className={s.inner}>
        <div className={s.top}>
          <button type="button" className={s.close} onClick={() => setBook(null)} aria-label="Номын жагсаалт руу">
            ✕
          </button>
          <div className={s.bar}>
            <div className={s.fill} style={{ width: `${(i / total) * 100}%` }} />
          </div>
          <span className={s.count}>
            {i + 1}/{total}
          </span>
        </div>

        <div className={s.where}>
          <select
            className={s.select}
            value={lessonAt?.id ?? ""}
            onChange={(e) => go(book.lessons.find((l) => l.id === e.target.value)?.start ?? 0)}
            aria-label="Хичээл сонгох"
          >
            {book.lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {book.name} · {l.label}
              </option>
            ))}
          </select>
          <label className={s.auto}>
            <input type="checkbox" checked={store.autoplay} onChange={(e) => save({ ...store, autoplay: e.target.checked })} />
            Дуу өөрөө тоглоно
          </label>
        </div>

        <section className={s.card}>
          <p className={s.kind}>
            {item.kind}
            {flagged ? " · алдаатай гэж тэмдэглэсэн" : ""}
          </p>
          {item.ko && <p className={item.ko.length > 26 ? s.koLong : s.ko}>{item.ko}</p>}
          {item.strokes && <StrokeDiagram glyph={item.strokes} />}
          {item.audio && (
            <button type="button" className={s.listen} onClick={() => play(item.audio)}>
              🔊 Дахин сонсох
            </button>
          )}
          {item.mn && <p className={s.mn}>{item.mn}</p>}
          {item.options && (
            <ul className={s.options}>
              {item.options.map((o, oi) => (
                <li key={oi} className={o.right ? s.right : s.wrong}>
                  {o.right ? "✓" : "✗"} {o.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        {flagging ? (
          <section className={s.sheet}>
            <p className={s.sheetTitle}>Юу нь буруу байна?</p>
            <div className={s.chips}>
              {TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={types.includes(t) ? s.chipOn : s.chip}
                  onClick={() => setTypes(types.includes(t) ? types.filter((x) => x !== t) : [...types, t])}
                >
                  {t}
                </button>
              ))}
            </div>
            <textarea
              className={s.note}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Зөв нь юу вэ? (бичихгүй байж болно)"
              rows={2}
            />
            <div className={s.actions}>
              <button type="button" className={s.ghost} onClick={() => setFlagging(false)}>
                Болих
              </button>
              <button type="button" className={s.bad} onClick={submitFlag}>
                Хадгалаад цааш
              </button>
            </div>
          </section>
        ) : (
          <div className={s.dock}>
            <div className={s.dockInner}>
              <button type="button" className={s.back1} onClick={() => go(i - 1)} disabled={i === 0} aria-label="Өмнөх">
                ←
              </button>
              <button type="button" className={s.bad} onClick={startFlag}>
                Алдаатай
              </button>
              <button type="button" className={s.ok} onClick={() => go(i + 1)}>
                Зөв, дараагийнх
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
