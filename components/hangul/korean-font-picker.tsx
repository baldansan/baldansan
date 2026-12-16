"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { KOREAN_FONT_OPTIONS, applyKoreanFont, getKoreanFont, setKoreanFont, type KoreanFontId } from "./korean-font";
import s from "./korean-font.module.css";

const KoreanFontsOptional = dynamic(() => import("./korean-fonts-optional"), { ssr: false });

/** Солонгос хуудас бүрд нэг удаа тавина: хадгалсан донжийг хэрэгжүүлж, нэмэлт фонтыг татна. */
export function KoreanFontRoot() {
  useEffect(() => {
    applyKoreanFont(getKoreanFont());
  }, []);
  return <KoreanFontsOptional />;
}

/** Үсгийн донж сонгох гурван товч. */
export function KoreanFontPicker({ sample = "한글", compact = false }: { sample?: string; compact?: boolean }) {
  const [font, setFont] = useState<KoreanFontId>("sans");
  useEffect(() => {
    setFont(getKoreanFont());
  }, []);
  return (
    <div className={compact ? `${s.picker} ${s.compact}` : s.picker} role="radiogroup" aria-label="Солонгос үсгийн хэлбэр">
      {!compact && <p className={s.caption}>Үсгийн хэлбэр</p>}
      <div className={s.row}>
        {KOREAN_FONT_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={font === opt.id}
            className={font === opt.id ? `${s.opt} ${s.on}` : s.opt}
            onClick={() => {
              setFont(opt.id);
              setKoreanFont(opt.id);
            }}
          >
            <span className={s.sample} lang="ko" style={opt.cssVar ? { fontFamily: `var(${opt.cssVar}), sans-serif` } : { fontFamily: "system-ui, sans-serif" }}>
              {sample}
            </span>
            <span className={s.label}>{opt.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
