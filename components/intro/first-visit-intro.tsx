"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { INTRO_SLIDES, INTRO_THANKS } from "./intro-slides";

// v2: шинэ слайд танилцуулга — өмнөхийг үзсэн хүн ч нэг удаа харна.
const KEY = "buunduu-intro-seen-v2";
const SKIP = /^\/(tanilts|admin|teacher|organization|dashboard|login|signup|auth|forgot-password|reset-password|kids|privacy|terms|account|invite|join|debug|deployment-check|offline|tv|suulgah|umnuh-ug|bagsh-zaavar|hangul|korean)(\/|$)/;

/** Анх удаа орж ирсэн хүнд аппын танилцуулгыг нэг удаа харуулна: хуруугаар гүйлгэдэг 5 слайд. */
export function FirstVisitIntro() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const last = INTRO_SLIDES.length - 1;

  useEffect(() => {
    if (SKIP.test(pathname)) return;
    let seen = true;
    try {
      seen = localStorage.getItem(KEY) === "1";
    } catch {
      seen = true;
    }
    if (seen) return;
    const t = window.setTimeout(() => setOpen(true), 600);
    return () => window.clearTimeout(t);
    // Зөвхөн анхны ачааллаар шалгана.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
  }, []);

  const go = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }, []);

  const onScroll = useCallback(() => {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    setIdx(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  // Солонгос хэл сонгоод /korean руу шилжсэн бол хятад аппын танилцуулгыг үзүүлэхгүй.
  if (!open || SKIP.test(pathname)) return null;

  return (
    <div className="bs-intro-overlay" role="dialog" aria-modal="true" aria-label="Аппын танилцуулга">
      <div className="bs-intro-sheet bs-deck">
        <div className="bs-deck-track" ref={track} onScroll={onScroll}>
          {INTRO_SLIDES.map((s, i) => (
            <section key={s.img} className="bs-deck-slide" aria-hidden={i !== idx}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.img} alt="" width={1024} height={688} className="bs-deck-img" loading={i === 0 ? "eager" : "lazy"} />
              <div className="bs-deck-body">
                <p className="bs-deck-kicker">{s.kicker}</p>
                <h2 className={s.quote ? "bs-deck-title bs-deck-title--quote" : "bs-deck-title"}>{s.quote ? `«${s.title}»` : s.title}</h2>
                <p className="bs-deck-text">{s.text}</p>
                {s.chips ? (
                  <p className="bs-deck-chips">
                    {s.chips.map((c) => (
                      <span key={c}>{c}</span>
                    ))}
                  </p>
                ) : null}
                {i === last ? <p className="bs-deck-thanks">{INTRO_THANKS}</p> : null}
              </div>
            </section>
          ))}
        </div>
        <div className="bs-deck-foot">
          <div className="bs-deck-bar">
            <div className="bs-deck-dots" aria-hidden="true">
              {INTRO_SLIDES.map((s, i) => (
                <button key={s.img} type="button" tabIndex={-1} className={i === idx ? "is-on" : ""} onClick={() => go(i)} />
              ))}
            </div>
            {idx < last ? (
              <button type="button" className="bs-deck-skip" onClick={close}>
                Алгасах
              </button>
            ) : null}
          </div>
          {idx < last ? (
            <button type="button" className="bs-intro-start" onClick={() => go(idx + 1)}>
              Дараах
            </button>
          ) : (
            <div className="bs-deck-ctas">
              <Link href="/home" className="bs-intro-start" onClick={close}>
                Хятад хэлээс эхлэх
              </Link>
              <Link href="/csca" className="bs-intro-start bs-intro-start--alt" onClick={close}>
                CSCA бэлтгэл рүү
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
