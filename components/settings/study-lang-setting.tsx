"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MobileCard } from "@/components/mobile/mobile-card";
import { getStudyLang, homeOf, setStudyLang, syncStudyLangFromAccount, type StudyLang } from "@/components/lang/study-lang";

/** Тохиргоо → «Сурах хэл»: хэл солих цорын ганц газар (нэг хүн = нэг хэл). */
export function StudyLangSetting() {
  const router = useRouter();
  const [lang, setLang] = useState<StudyLang | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLang(getStudyLang());
    void syncStudyLangFromAccount().then((v) => v && setLang(v));
  }, []);

  const choose = async (next: StudyLang) => {
    if (next === lang || busy) return;
    setBusy(true);
    setLang(next);
    await setStudyLang(next);
    setBusy(false);
    router.push(homeOf(next));
  };

  return (
    <MobileCard padding="lg" className="mb-4">
      <h2 className="text-sm font-bold text-[var(--app-text)]">Сурах хэл</h2>
      <p className="mt-1 text-xs text-[var(--app-muted)]">
        Нүүр, ном, давтах, тоглоом, шалгалт — бүгд энэ хэлээр харагдана. Явц чинь хоёр хэлэнд тус тусдаа хадгалагдана.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void choose("zh")}
          aria-pressed={lang === "zh"}
          className={`app-chip justify-center py-3 ${lang === "zh" ? "app-chip-active" : ""}`}
        >
          <span lang="zh" translate="no" className="mr-1 font-bold">中文</span> Хятад хэл
        </button>
        <button
          type="button"
          onClick={() => void choose("ko")}
          aria-pressed={lang === "ko"}
          className={`app-chip justify-center py-3 ${lang === "ko" ? "app-chip-active" : ""}`}
        >
          <span lang="ko" translate="no" className="mr-1 font-bold">한국어</span> Солонгос хэл
        </button>
      </div>
    </MobileCard>
  );
}
