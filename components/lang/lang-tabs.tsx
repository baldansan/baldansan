"use client";

import { useRouter } from "next/navigation";
import { homeOf, setStudyLang, type StudyLang } from "./study-lang";
import s from "./lang-tabs.module.css";

/** Нүүрний дээд талын «Хятад хэл | Солонгос хэл» солигч (хоёр нүүрэнд адил). */
export function LangTabs({ active }: { active: StudyLang }) {
  const router = useRouter();
  const go = (lang: StudyLang) => {
    if (lang === active) return;
    setStudyLang(lang);
    router.push(homeOf(lang));
  };
  return (
    <div className={s.tabs} role="tablist" aria-label="Сурах хэл">
      <button type="button" role="tab" aria-selected={active === "zh"} className={`${s.tab} ${active === "zh" ? s.on : ""}`} onClick={() => go("zh")}>
        <span lang="zh" translate="no">中文</span> Хятад хэл
      </button>
      <button type="button" role="tab" aria-selected={active === "ko"} className={`${s.tab} ${active === "ko" ? s.on : ""}`} onClick={() => go("ko")}>
        <span lang="ko" translate="no">한국어</span> Солонгос хэл
      </button>
    </div>
  );
}
