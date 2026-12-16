"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { askedThisSession, getStudyLang, homeOf, setStudyLang, type StudyLang } from "./study-lang";
import s from "./language-gate.module.css";

/** Сонголт гарах хуудсууд: аппын хоёр нүүр. Шууд холбоосоор нээсэн хичээл, админ г.м.-д саад болохгүй. */
const GATE_PATHS = new Set(["/", "/home", "/korean"]);

/** Апп нээх бүрд: «Хятад хэл / Солонгос хэл» — сонгосны дараа тухайн хэлний нүүр рүү орно. */
export function LanguageGate() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<StudyLang | null>(null);

  useEffect(() => {
    if (!GATE_PATHS.has(pathname)) return;
    if (askedThisSession()) return;
    setLast(getStudyLang());
    setOpen(true);
    // Зөвхөн апп нээгдэх үед шалгана.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open) return null;

  const choose = (lang: StudyLang) => {
    setStudyLang(lang);
    setOpen(false);
    const target = homeOf(lang);
    if (pathname !== target) router.replace(target);
  };

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-label="Сурах хэлээ сонго">
      <div className={s.sheet}>
        <Image src="/temee/v3/wave.webp" alt="Тэмээ багш даллаж байна" width={132} height={132} priority />
        <h1 className={s.h1}>Өнөөдөр аль хэлээ сурах вэ?</h1>
        <div className={s.cards}>
          <button type="button" className={`${s.card} ${last === "zh" ? s.last : ""}`} onClick={() => choose("zh")}>
            <span className={s.glyph} lang="zh">
              中文
            </span>
            <span className={s.name}>Хятад хэл</span>
            <span className={s.sub}>HSK 1–6 · CSCA</span>
            {last === "zh" && <span className={s.tag}>Сүүлд сурсан</span>}
          </button>
          <button type="button" className={`${s.card} ${last === "ko" ? s.last : ""}`} onClick={() => choose("ko")}>
            <span className={s.glyph} lang="ko">
              한국어
            </span>
            <span className={s.name}>Солонгос хэл</span>
            <span className={s.sub}>Хангыл · 1–6-р ном · TOPIK</span>
            {last === "ko" && <span className={s.tag}>Сүүлд сурсан</span>}
          </button>
        </div>
        <p className={s.note}>Дараа нь Нүүрний дээд талаас хэзээ ч сольж болно.</p>
      </div>
    </div>
  );
}
