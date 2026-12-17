"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { STUDY_LANG_EVENT, getStudyLang } from "@/components/lang/study-lang";

const DictionaryClient = dynamic(
  () => import("@/components/dictionary/dictionary-client").then((mod) => mod.DictionaryClient),
  { ssr: false, loading: () => <p className="bs-fdict-loading">Толь бичиг нээж байна…</p> }
);

const KoreanDict = dynamic(() => import("@/components/hangul/korean-dict").then((mod) => mod.KoreanDict), {
  ssr: false,
  loading: () => <p className="bs-fdict-loading">Толь бичиг нээж байна…</p>,
});

/**
 * Хаанаас ч нээгддэг толь бичиг: баруун дээд буланд тогтмол «📖 Толь» товч.
 * Хичээл, тест дундуур дарахад цонх нээгдэж, ✕ дарахад хаагдана — үзэж байсан хуудас хэвээрээ.
 * (Өмнө энд хэл солигч байсан; хэлний сонголт одоо Тохиргоо дотор.)
 */
export function FloatingDictionary() {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  // Нэг нээсний дараа хайлт хадгалагдахын тулд цонхыг устгахгүй, нууна.
  const [loaded, setLoaded] = useState(false);
  // Хоёр толь: хятад-монгол, солонгос-монгол. Солонгос хэлний хуудсанд солонгос нь түрүүлж нээгдэнэ;
  // сурагч дээд талын хоёр товчоор хэзээ ч сольж болно.
  const koreanPage = /^\/(korean|hangul)(\/|$)/.test(pathname);
  const [picked, setPicked] = useState<"zh" | "ko" | null>(null);
  // Нэг хүн = нэг хэл: сурах хэлээ сонгосон хүнд зөвхөн тэр хэлний толь (сонгох таб байхгүй).
  const [studyLang, setStudyLangState] = useState<"zh" | "ko" | null>(null);
  useEffect(() => {
    const read = () => setStudyLangState(getStudyLang());
    read();
    window.addEventListener(STUDY_LANG_EVENT, read);
    return () => window.removeEventListener(STUDY_LANG_EVENT, read);
  }, []);
  const korean = studyLang ? studyLang === "ko" : picked ? picked === "ko" : koreanPage;
  const [seen, setSeen] = useState<{ zh: boolean; ko: boolean }>({ zh: false, ko: false });
  useEffect(() => {
    if (open) setSeen((v) => (korean ? (v.ko ? v : { ...v, ko: true }) : v.zh ? v : { ...v, zh: true }));
  }, [open, korean]);
  // Хичээлийн үгийн цонхны «Дэлгэрэнгүй» солонгос толийг тэр үгээр нээнэ.
  useEffect(() => {
    const onKorean = () => setPicked("ko");
    window.addEventListener("bs:korean-dict-query", onKorean);
    return () => window.removeEventListener("bs:korean-dict-query", onKorean);
  }, []);

  // Компьютерийн дээд цэсний «Толь» товч энэ үйл явдлаар цонхыг нээнэ.
  useEffect(() => {
    const onOpen = () => {
      setLoaded(true);
      setOpen(true);
    };
    window.addEventListener("bs:open-dictionary", onOpen);
    return () => window.removeEventListener("bs:open-dictionary", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Админ, багшийн самбар, бүтэн дэлгэцийн тоглуулагч, хүүхдийн хичээл, толь бичгийн өөрийн хуудсанд харуулахгүй.
  if (
    pathname.startsWith("/admin") ||
    pathname === "/tv" ||
    pathname.startsWith("/tv/") ||
    pathname === "/teacher" ||
    pathname.startsWith("/teacher/") ||
    pathname.startsWith("/organization") ||
    pathname.startsWith("/dictionary") ||
    pathname.startsWith("/korean/toli") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    /^\/bichleg\/[^/]+/.test(pathname) ||
    /^\/(kids\/(lesson|review)|courses\/yct-\d)(\/|$)/.test(pathname)
  ) {
    return null;
  }

  return (
    <>
      <div className="bs-desk-hide pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-end px-3 pt-[max(0.5rem,env(safe-area-inset-top))] print:hidden">
        <button
          type="button"
          className="bs-fdict-btn pointer-events-auto"
          onClick={() => {
            setLoaded(true);
            setOpen(true);
          }}
          aria-label="Толь бичиг нээх"
        >
          <span aria-hidden>📖</span> Толь
        </button>
      </div>

      {loaded ? (
        <div className={`bs-fdict${open ? " is-open" : ""}`} aria-hidden={!open}>
          <button type="button" className="bs-fdict-backdrop" aria-label="Хаах" onClick={() => setOpen(false)} />
          <div className="bs-fdict-sheet" role="dialog" aria-modal="true" aria-label="Толь бичиг">
            <div className="bs-fdict-head">
              <p className="bs-fdict-title">📖 Толь бичиг</p>
              <button type="button" className="bs-fdict-close" aria-label="Хаах" onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>
            {studyLang ? null : (
            <div className="bs-fdict-langs" role="tablist" aria-label="Толь сонгох">
              <button type="button" role="tab" aria-selected={!korean} className={`bs-fdict-lang${korean ? "" : " is-on"}`} onClick={() => setPicked("zh")}>
                <span lang="zh">中文</span> Хятад
              </button>
              <button type="button" role="tab" aria-selected={korean} className={`bs-fdict-lang${korean ? " is-on" : ""}`} onClick={() => setPicked("ko")}>
                <span lang="ko">한국어</span> Солонгос
              </button>
            </div>
            )}
            <div className="bs-fdict-body">
              {seen.ko || korean ? (
                <div hidden={!korean}>
                  <KoreanDict embedded />
                </div>
              ) : null}
              {seen.zh || !korean ? (
                <div hidden={korean}>
                  <Suspense fallback={null}>
                    <DictionaryClient embedded />
                  </Suspense>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
