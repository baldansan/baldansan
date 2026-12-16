"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KOREAN_FONT_EVENT, koreanCanvasFamily } from "./korean-font";
import { KoreanFontPicker } from "./korean-font-picker";
import s from "./hangul-play.module.css";

/**
 * Үсгийг хуруугаараа дагаж бичих дасгал.
 * Бүдэг загвар дээр зурна; «Шалгах» дарахад зурсан нь загвараа хэр бүрхсэн, хэр гадуур гарсныг тооцно.
 * Гурав оролдоод болохгүй бол цааш явуулна — гацаахгүй.
 */
const SIZE = 600; // дотоод цэг (дэлгэц дээр 300px)
const GRID = 60;
/** Сонгосон донжоор (Энгийн / Сурах бичиг / Гар бичлэг) загвар үсгийг зурна. */
const canvasFont = () => `700 380px ${koreanCanvasFamily()}`;

type Point = { x: number; y: number };

function drawGlyph(ctx: CanvasRenderingContext2D, glyph: string, color: string) {
  ctx.font = canvasFont();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(glyph, SIZE / 2, SIZE / 2 + 20);
}

function cells(ctx: CanvasRenderingContext2D): boolean[] {
  const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const step = SIZE / GRID;
  const out = new Array<boolean>(GRID * GRID).fill(false);
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const px = Math.floor(gx * step + step / 2);
      const py = Math.floor(gy * step + step / 2);
      out[gy * GRID + gx] = data[(py * SIZE + px) * 4 + 3] > 60;
    }
  }
  return out;
}

function dilate(src: boolean[], radius: number): boolean[] {
  const out = new Array<boolean>(src.length).fill(false);
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (!src[y * GRID + x]) continue;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < GRID && ny < GRID) out[ny * GRID + nx] = true;
        }
      }
    }
  }
  return out;
}

function strokePaths(ctx: CanvasRenderingContext2D, strokes: Point[][], color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    if (stroke.length === 1) {
      ctx.beginPath();
      ctx.arc(stroke[0].x, stroke[0].y, width / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(stroke[0].x, stroke[0].y);
    for (const p of stroke.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

/** Зурсан нь загвартай хэр таарч байгааг шалгана. */
function judge(glyph: string, strokes: Point[][]): boolean {
  const off = document.createElement("canvas");
  off.width = SIZE;
  off.height = SIZE;
  const ctx = off.getContext("2d", { willReadFrequently: true });
  if (!ctx) return true;
  drawGlyph(ctx, glyph, "#000");
  const mask = cells(ctx);
  ctx.clearRect(0, 0, SIZE, SIZE);
  strokePaths(ctx, strokes, "#000", 30);
  const drawn = cells(ctx);
  const maskCount = mask.filter(Boolean).length;
  const drawnCount = drawn.filter(Boolean).length;
  if (maskCount === 0) return true; // үсгийн фонт байхгүй төхөөрөмж — гацаахгүй
  if (drawnCount === 0) return false;
  const nearDrawn = dilate(drawn, 3);
  const nearMask = dilate(mask, 4);
  let covered = 0;
  let stray = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] && nearDrawn[i]) covered += 1;
    if (drawn[i] && !nearMask[i]) stray += 1;
  }
  return covered / maskCount >= 0.65 && stray / drawnCount <= 0.3;
}

export function HangulWrite({
  glyphs,
  onDone,
  onMistake,
}: {
  glyphs: string[];
  onDone: () => void;
  onMistake: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokes = useRef<Point[][]>([]);
  const drawing = useRef(false);
  const [index, setIndex] = useState(0);
  const [tries, setTries] = useState(0);
  const [state, setState] = useState<"draw" | "right" | "wrong">("draw");
  const [hasInk, setHasInk] = useState(false);

  const glyph = glyphs[index];
  const last = index >= glyphs.length - 1;

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const style = getComputedStyle(canvas);
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.strokeStyle = style.getPropertyValue("--app-border") || "#ddd";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(SIZE / 2, 0);
    ctx.lineTo(SIZE / 2, SIZE);
    ctx.moveTo(0, SIZE / 2);
    ctx.lineTo(SIZE, SIZE / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.22;
    drawGlyph(ctx, glyph, style.color || "#888");
    ctx.globalAlpha = 1;
    strokePaths(ctx, strokes.current, style.getPropertyValue("--app-primary") || "#7c4ddb", 26);
  }, [glyph]);

  useEffect(() => {
    strokes.current = [];
    paint();
  }, [paint]);

  // Донж солигдох, эсвэл нэмэлт фонт татагдаж дуусахад загварыг дахин зурна.
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      const done = () => {
        if (alive) paint();
      };
      if (document.fonts?.load) void document.fonts.load(canvasFont(), glyph).then(done, done);
      else done();
    };
    refresh();
    window.addEventListener(KOREAN_FONT_EVENT, refresh);
    return () => {
      alive = false;
      window.removeEventListener(KOREAN_FONT_EVENT, refresh);
    };
  }, [paint, glyph]);

  const point = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * SIZE,
      y: ((event.clientY - rect.top) / rect.height) * SIZE,
    };
  };

  const down = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (state === "right") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    strokes.current.push([point(event)]);
    setHasInk(true);
    if (state === "wrong") setState("draw");
    paint();
  };
  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    strokes.current[strokes.current.length - 1].push(point(event));
    paint();
  };
  const up = () => {
    drawing.current = false;
  };

  const clear = () => {
    strokes.current = [];
    setHasInk(false);
    setState("draw");
    paint();
  };

  const next = () => {
    if (last) {
      onDone();
      return;
    }
    strokes.current = [];
    setHasInk(false);
    setTries(0);
    setState("draw");
    setIndex((n) => n + 1);
  };

  const check = () => {
    if (judge(glyph, strokes.current)) {
      setState("right");
      return;
    }
    onMistake();
    setTries((n) => n + 1);
    setState("wrong");
  };

  return (
    <div className={s.write}>
      <KoreanFontPicker compact sample={glyph} />
      <div className={s.writeDots} aria-hidden>
        {glyphs.map((g, i) => (
          <span key={`${g}-${i}`} lang="ko" className={i < index ? s.writeDotDone : i === index ? s.writeDotOn : s.writeDot}>
            {g}
          </span>
        ))}
      </div>
      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        className={`${s.writeCanvas} ${state === "right" ? s.writeRight : ""} ${state === "wrong" ? s.wrong : ""}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        aria-label={`${glyph} үсгийг дагаж бич`}
      />
      <p className={s.feedback} aria-live="polite">
        {state === "right"
          ? "Сайн бичлээ!"
          : state === "wrong"
            ? "Бүдэг үсгийг бүтнээр нь дагаж бич"
            : " "}
      </p>
      {state === "right" ? (
        <button type="button" className={s.primary} onClick={next}>
          {last ? "Цааш" : "Дараагийн үсэг"}
        </button>
      ) : (
        <>
          <button type="button" className={s.primary} disabled={!hasInk} onClick={check}>
            Шалгах
          </button>
          <div className={s.writeRow}>
            <button type="button" className={s.secondary} onClick={clear}>
              Арилгах
            </button>
            {tries >= 3 && (
              <button type="button" className={s.secondary} onClick={next}>
                Алгасах
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
