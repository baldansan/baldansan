"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getStudyLang, homeOf, KOREAN_NAV, setStudyLang, syncStudyLangFromAccount, type StudyLang } from "./study-lang";
import s from "./language-gate.module.css";

/** Сонголт гарах хуудсууд: аппын хоёр нүүр. Шууд холбоосоор нээсэн хичээл, админ г.м.-д саад болохгүй. */
const GATE_PATHS = new Set(["/", "/home", "/korean"]);

/**
 * «Нэг хүн = нэг хэл»: сурах хэлээ анх нэг л удаа сонгоно (бүртгэлд хадгалагдана), дараа нь дахиж асуухгүй —
 * солих бол Тохиргоо → «Сурах хэл». Нэвтэрсэн хүн буруу нүүрэнд орвол өөрийнх нь хэлний нүүр рүү шилжүүлнэ.
 */
export function LanguageGate() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Солонгос хэл сурч буй хүн хятад үгийн тоглоом (/games…) руу хаанаас ч орсон солонгос тоглоом руу шилжинэ.
    if ((pathname === "/games" || pathname.startsWith("/games/")) && getStudyLang() === "ko") {
      router.replace(KOREAN_NAV.games);
      return;
    }
    if (!GATE_PATHS.has(pathname)) return;
    let alive = true;
    void syncStudyLangFromAccount().then((lang) => {
      if (!alive) return;
      if (!lang) {
        setOpen(true);
        return;
      }
      const target = homeOf(lang);
      if (pathname !== target) router.replace(target);
    });
    return () => {
      alive = false;
    };
    // Зөвхөн нүүр нээгдэх үед шалгана.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (!open) return null;

  const choose = (lang: StudyLang) => {
    void setStudyLang(lang);
    setOpen(false);
    const target = homeOf(lang);
    if (pathname !== target) router.replace(target);
  };

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-label="Сурах хэлээ сонго">
      <div className={s.sheet}>
        <Image src="/temee/v3/wave.webp" alt="Тэмээ багш даллаж байна" width={132} height={132} priority />
        <h1 className={s.h1}>Аль хэлийг сурах вэ?</h1>
        <div className={s.cards}>
          <button type="button" className={s.card} onClick={() => choose("zh")}>
            <span className={s.glyph} lang="zh">
              中文
            </span>
            <span className={s.name}>Хятад хэл</span>
            <span className={s.sub}>HSK 1–6 · CSCA</span>
          </button>
          <button type="button" className={s.card} onClick={() => choose("ko")}>
            <span className={s.glyph} lang="ko">
              한국어
            </span>
            <span className={s.name}>Солонгос хэл</span>
            <span className={s.sub}>Хангыл · 1–6-р ном · TOPIK</span>
          </button>
        </div>
        <p className={s.note}>Нэг л удаа сонгоно. Дараа нь Тохиргоо → «Сурах хэл»-ээс сольж болно.</p>
      </div>
    </div>
  );
}
