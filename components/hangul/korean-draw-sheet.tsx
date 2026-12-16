"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadHangulModel, rasterizeStrokes, recognizeHangul } from "./hangul-recog";
import s from "./korean-dict.module.css";

const SIZE = 280;

/** Солонгос үеийг хуруугаараа зураад таамаглалаас сонгоно (толь бичгийн «Зурж хайх»). */
export function KoreanDrawSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (ch: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokes = useRef<number[][][]>([]);
  const current = useRef<number[][]>([]);
  const drawing = useRef(false);
  const [ready, setReady] = useState<"loading" | "ready" | "failed">("loading");
  const [candidates, setCandidates] = useState<string[]>([]);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void loadHangulModel().then((m) => {
      if (alive) setReady(m ? "ready" : "failed");
    });
    return () => {
      alive = false;
    };
  }, [open]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(SIZE / 2, 0);
    ctx.lineTo(SIZE / 2, SIZE);
    ctx.moveTo(0, SIZE / 2);
    ctx.lineTo(SIZE, SIZE / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#1f1a3a";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const all = current.current.length ? [...strokes.current, current.current] : strokes.current;
    for (const stroke of all) {
      ctx.beginPath();
      stroke.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
  }, []);

  const lookup = useCallback(() => {
    if (strokes.current.length === 0) {
      setCandidates([]);
      return;
    }
    void loadHangulModel().then((model) => {
      const pixels = rasterizeStrokes(strokes.current);
      if (!model || !pixels) return;
      setCandidates(recognizeHangul(model, pixels, 8));
    });
  }, []);

  const clearAll = useCallback(() => {
    strokes.current = [];
    current.current = [];
    setCandidates([]);
    setCount(0);
    redraw();
  }, [redraw]);

  useEffect(() => {
    if (open) clearAll();
  }, [open, clearAll]);

  if (!open) return null;

  const point = (e: React.PointerEvent<HTMLCanvasElement>): number[] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - rect.left) / rect.width) * SIZE, ((e.clientY - rect.top) / rect.height) * SIZE];
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    drawing.current = true;
    current.current = [point(e)];
    e.currentTarget.setPointerCapture(e.pointerId);
    redraw();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    e.preventDefault();
    current.current.push(point(e));
    redraw();
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (current.current.length > 0) strokes.current = [...strokes.current, current.current];
    current.current = [];
    setCount(strokes.current.length);
    redraw();
    lookup();
  };
  const undo = () => {
    strokes.current = strokes.current.slice(0, -1);
    setCount(strokes.current.length);
    redraw();
    lookup();
  };

  return (
    <div className={s.sheetWrap} role="dialog" aria-modal="true" aria-label="Зурж хайх">
      <div className={s.sheet}>
        <div className={s.sheetHead}>
          <p className={s.sheetTitle}>✍️ Зурж хайх</p>
          <button type="button" className={s.sheetClose} onClick={onClose}>
            Болсон
          </button>
        </div>
        <div className={s.cands}>
          {ready === "failed" ? (
            <span className={s.hint}>Таних хэсэг ачаалагдсангүй. Сүлжээгээ шалгаад дахин нээнэ үү.</span>
          ) : ready === "loading" ? (
            <span className={s.hint}>Ачаалж байна…</span>
          ) : candidates.length ? (
            candidates.map((c) => (
              <button
                key={c}
                type="button"
                lang="ko"
                className={s.cand}
                onClick={() => {
                  onPick(c);
                  clearAll();
                }}
              >
                {c}
              </button>
            ))
          ) : (
            <span className={s.hint}>Нэг үеийг (жишээ нь 학) доор зур. Таамаглал энд гарна, зөвийг нь дар.</span>
          )}
        </div>
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          className={s.canvas}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-label="Үсгээ энд зур"
        />
        <div className={s.sheetRow}>
          <button type="button" className={s.ghost} disabled={count === 0} onClick={undo}>
            ↩️ Зураас буцаах
          </button>
          <button type="button" className={s.ghost} disabled={count === 0} onClick={clearAll}>
            🗑 Арилгах
          </button>
        </div>
      </div>
    </div>
  );
}
