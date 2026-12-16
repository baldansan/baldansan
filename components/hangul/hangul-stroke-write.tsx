"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import { hangulCharData, hangulStrokes } from "./hangul-strokes";
import s from "./hangul-play.module.css";

/**
 * Хангыл үсгийг зурлагын дарааллаар нь бичих дасгал — ханз бичихтэй адил (HanziWriter):
 * 1) эхлээд зурлага бүрийг дарааллаар нь зурж үзүүлнэ, 2) дараа нь сурагч зурлага зурлагаар дагаж бичнэ.
 * Буруу зурвал тэр зурлага тоологдохгүй; хоёр удаа алдвал зөв зурлагыг гэрэлтүүлж заана.
 */
type Phase = "watch" | "write" | "done";

export function HangulStrokeWrite({
  glyphs,
  onDone,
  onMistake,
}: {
  glyphs: string[];
  onDone: () => void;
  onMistake: () => void;
}) {
  const mountId = useId().replace(/:/g, "");
  const writerRef = useRef<HanziWriter | null>(null);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("watch");
  const [strokeAt, setStrokeAt] = useState(0);
  const glyph = glyphs[index];
  const last = index === glyphs.length - 1;
  const total = hangulCharData(glyph)?.strokes.length ?? 0;
  const mistakeRef = useRef(onMistake);
  mistakeRef.current = onMistake;

  const startQuiz = useCallback(async (writer: HanziWriter) => {
    writer.cancelQuiz();
    await writer.hideCharacter({ duration: 0 });
    await writer.showOutline({ duration: 0 });
    setStrokeAt(0);
    setPhase("write");
    void writer.quiz({
      leniency: 1.6,
      showHintAfterMisses: 2,
      markStrokeCorrectAfterMisses: 6,
      highlightOnComplete: true,
      onMistake: () => mistakeRef.current(),
      onCorrectStroke: (data: { strokeNum: number }) => setStrokeAt(data.strokeNum + 1),
      onComplete: () => setPhase("done"),
    });
  }, []);

  const watch = useCallback(
    async (writer: HanziWriter) => {
      writer.cancelQuiz();
      setPhase("watch");
      await writer.hideCharacter({ duration: 0 });
      await writer.animateCharacter({
        onComplete: (result?: { canceled?: boolean }) => {
          if (result?.canceled || writerRef.current !== writer) return;
          window.setTimeout(() => {
            if (writerRef.current === writer) void startQuiz(writer);
          }, 700);
        },
      });
    },
    [startQuiz]
  );

  useEffect(() => {
    const mount = document.getElementById(mountId);
    const data = hangulCharData(glyph);
    if (!mount || !data) return;
    mount.innerHTML = "";
    // Өнгийг аппын загвараас авна (харанхуй горимд ч харагдана).
    const css = getComputedStyle(mount);
    const ink = css.getPropertyValue("--app-text").trim() || "#2b2350";
    const faint = css.getPropertyValue("--app-border").trim() || "#ddd6f3";
    const writer = HanziWriter.create(mount, glyph, {
      width: 300,
      height: 300,
      padding: 6,
      showOutline: true,
      showCharacter: false,
      strokeAnimationSpeed: 0.7,
      delayBetweenStrokes: 350,
      strokeColor: ink,
      drawingColor: "#7C4DDB",
      drawingWidth: 14,
      outlineColor: faint,
      highlightColor: "#8B5FE3",
      charDataLoader: (_char: string, onLoad: (d: { strokes: string[]; medians: number[][][] }) => void) => onLoad(data),
    });
    writerRef.current = writer;
    void watch(writer);
    return () => {
      writer.cancelQuiz();
      if (writerRef.current === writer) writerRef.current = null;
    };
  }, [glyph, mountId, watch]);

  const next = () => {
    if (last) {
      onDone();
      return;
    }
    setIndex((n) => n + 1);
  };

  return (
    <div className={s.write}>
      <div className={s.writeDots} aria-hidden>
        {glyphs.map((g, i) => (
          <span key={`${g}-${i}`} lang="ko" className={i < index ? s.writeDotDone : i === index ? s.writeDotOn : s.writeDot}>
            {g}
          </span>
        ))}
      </div>
      <div
        id={mountId}
        data-strokes={JSON.stringify(hangulStrokes(glyph))}
        className={`${s.writeCanvas} ${s.strokeBox} ${phase === "done" ? s.writeRight : ""}`}
        aria-label={`${glyph} үсгийг зурлагын дарааллаар бич`}
      />
      <p className={s.feedback} aria-live="polite">
        {phase === "watch"
          ? `Эхлээд хар: ${total} зурлага, энэ дарааллаар`
          : phase === "write"
            ? `Одоо чи бич: ${Math.min(strokeAt + 1, total)}-р зурлага (нийт ${total})`
            : "Сайн бичлээ!"}
      </p>
      {phase === "done" ? (
        <button type="button" className={s.primary} onClick={next}>
          {last ? "Цааш" : "Дараагийн үсэг"}
        </button>
      ) : (
        <div className={s.writeRow}>
          <button
            type="button"
            className={s.secondary}
            onClick={() => writerRef.current && void watch(writerRef.current)}
          >
            Дахин харах
          </button>
          {phase === "watch" && (
            <button
              type="button"
              className={s.secondary}
              onClick={() => writerRef.current && void startQuiz(writerRef.current)}
            >
              Би бичье
            </button>
          )}
        </div>
      )}
    </div>
  );
}
