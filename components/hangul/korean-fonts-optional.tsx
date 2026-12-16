"use client";

import { Gamja_Flower, Noto_Serif_KR } from "next/font/google";
import { useEffect } from "react";
import { KOREAN_FONT_EVENT } from "./korean-font";

/** «Сурах бичиг» / «Гар бичлэг» солонгос фонт — зөвхөн солонгос хуудсанд, динамикаар ачаалагдана. */
const serif = Noto_Serif_KR({ variable: "--font-ko-serif", subsets: ["latin"], weight: ["400", "700"], display: "swap", preload: false });
const hand = Gamja_Flower({ variable: "--font-ko-hand", subsets: ["latin"], weight: "400", display: "swap", preload: false });

export default function KoreanFontsOptional() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add(serif.variable, hand.variable);
    // Хувьсагч тавигдсаныг зурдаг хэсгүүдэд (бичих дасгал) мэдэгдэнэ.
    window.dispatchEvent(new Event(KOREAN_FONT_EVENT));
    return () => {
      root.classList.remove(serif.variable, hand.variable);
    };
  }, []);
  return null;
}
