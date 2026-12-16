"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadHangulModel, rasterizeStrokes, recognizeHangul } from "./hangul-recog";
import { koShard, loadDict, type KRow } from "./korean-lookup";
import s from "./korean-dict.module.css";

const W = 340;
const H = 200;
const CANDS = 5;

type Group = { strokes: number[][][]; cands: string[]; pick: number };
type Match = { word: string; mn: string; exact: boolean };

/**
 * Зураасуудыг үе (үсгийн блок) болгон хуваана: баруун тийш бичдэг тул x-ээр эрэмбэлж, завсар нь бичсэн
 * үсгийн өндрийн ~¼-ээс их бол шинэ үе. Нэг үеийн дотоод (ㅎ ба ㅏ хоорондох) завсар үүнээс бага байдаг.
 */
function splitSyllables(strokes: number[][][]): number[][][][] {
  if (strokes.length === 0) return [];
  let minY = Infinity;
  let maxY = -Infinity;
  const boxes = strokes.map((st) => {
    let a = Infinity;
    let b = -Infinity;
    for (const [x, y] of st) {
      a = Math.min(a, x);
      b = Math.max(b, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    return { st, a, b };
  });
  const height = Math.max(20, maxY - minY);
  // 1) Тодорхой завсраар хуваана (үеийн доторх ㅎ–ㅏ завсар өндрийн ~5–8%, үе хоорондох нь ихэвчлэн 10%+)
  const gap = Math.max(6, height * 0.08);
  boxes.sort((p, q) => p.a - q.a);
  const groups: { st: number[][][]; a: number; b: number }[] = [];
  for (const bx of boxes) {
    const g = groups[groups.length - 1];
    if (g && bx.a <= g.b + gap) {
      g.st.push(bx.st);
      g.b = Math.max(g.b, bx.b);
    } else groups.push({ st: [bx.st], a: bx.a, b: bx.b });
  }
  // 2) Нэг үе ойролцоогоор дөрвөлжин (өргөн ≈ өндөр). Хэт өргөн бүлэг = наалдсан хэд хэдэн үе →
  //    бэхний баганын нягт хамгийн бага газраар (ойролцоо тэнцүү хэсгүүдэд) хуваана.
  const out: number[][][][] = [];
  for (const g of groups) {
    const width = g.b - g.a;
    const n = Math.round(width / (height * 0.9));
    if (n < 2 || width < height * 1.3) {
      out.push(g.st);
      continue;
    }
    const cols = new Float32Array(Math.ceil(width) + 1);
    for (const st of g.st) {
      for (let i = 1; i < st.length; i++) {
        const [x1] = st[i - 1];
        const [x2] = st[i];
        const lo = Math.floor(Math.min(x1, x2) - g.a);
        const hi = Math.ceil(Math.max(x1, x2) - g.a);
        for (let c = Math.max(0, lo); c <= Math.min(cols.length - 1, hi); c++) cols[c] += 1;
      }
    }
    const cuts: number[] = [];
    const seg = width / n;
    for (let k = 1; k < n; k++) {
      const center = k * seg;
      let best = center;
      let bestV = Infinity;
      for (let c = Math.floor(center - seg * 0.3); c <= Math.ceil(center + seg * 0.3); c++) {
        if (c < 0 || c >= cols.length) continue;
        const v = cols[c] + Math.abs(c - center) / seg; // нягт бага, төвд ойр
        if (v < bestV) {
          bestV = v;
          best = c;
        }
      }
      cuts.push(g.a + best);
    }
    const parts: number[][][][] = Array.from({ length: n }, () => []);
    for (const st of g.st) {
      let a = Infinity;
      let b = -Infinity;
      for (const [x] of st) {
        a = Math.min(a, x);
        b = Math.max(b, x);
      }
      const cx = (a + b) / 2;
      let idx = cuts.findIndex((c) => cx < c);
      if (idx < 0) idx = n - 1;
      parts[idx].push(st);
    }
    for (const p of parts) if (p.length) out.push(p);
  }
  return out;
}

/** Үе бүрийн таамаглалаас үг угсарч толиос хайна (яг таарсан нь эхэнд). */
async function findWords(groups: Group[]): Promise<Match[]> {
  if (groups.length === 0) return [];
  // Хослолууд: сонгосон үеийг эхэнд, бусад таамаглалыг жингээр нь
  let combos: { w: string; sc: number }[] = [{ w: "", sc: 1 }];
  for (const g of groups) {
    const next: { w: string; sc: number }[] = [];
    const order = [g.cands[g.pick], ...g.cands.filter((_, i) => i !== g.pick)];
    for (const c of combos) order.forEach((ch, i) => next.push({ w: c.w + ch, sc: c.sc * (i === 0 ? 1 : 0.45 / (i + 1)) }));
    next.sort((a, b) => b.sc - a.sc);
    combos = next.slice(0, 14);
  }
  const shards = [...new Set(combos.map((c) => koShard(c.w)).filter(Boolean))].slice(0, 3) as string[];
  const rowsByShard = new Map<string, KRow[]>();
  await Promise.all(shards.map(async (sh) => rowsByShard.set(sh, (await loadDict<KRow[]>(`k/${sh}`)) ?? [])));
  const out: Match[] = [];
  const seen = new Set<string>();
  const push = (r: KRow, exact: boolean) => {
    if (seen.has(r[1])) return;
    seen.add(r[1]);
    out.push({ word: r[1], mn: r[4], exact });
  };
  for (const c of combos) {
    const rows = rowsByShard.get(koShard(c.w) ?? "") ?? [];
    for (const r of rows) if (r[1] === c.w) push(r, true);
  }
  for (const c of combos) {
    if (out.length >= 12) break;
    const rows = rowsByShard.get(koShard(c.w) ?? "") ?? [];
    const pre = rows.filter((r) => r[1].startsWith(c.w) && r[1] !== c.w).sort((a, b) => a[1].length - b[1].length || (a[3] || 9) - (b[3] || 9));
    for (const r of pre.slice(0, 4)) push(r, false);
  }
  return out.slice(0, 12);
}

/** Солонгос үгийг бүтнээр нь (хэдэн үе ч байсан) зураад таасан үгсээс сонгоно. */
export function KoreanDrawSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (word: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokes = useRef<number[][][]>([]);
  const current = useRef<number[][]>([]);
  const drawing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);
  const [ready, setReady] = useState<"loading" | "ready" | "failed">("loading");
  const [groups, setGroups] = useState<Group[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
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
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, H / 2);
    ctx.lineTo(W, H / 2);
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

  const refreshMatches = useCallback((gs: Group[]) => {
    const my = ++seq.current;
    void findWords(gs).then((m) => {
      if (my === seq.current) setMatches(m);
    });
  }, []);

  const recognize = useCallback(() => {
    if (strokes.current.length === 0) {
      setGroups([]);
      setMatches([]);
      return;
    }
    void loadHangulModel().then((model) => {
      if (!model) return;
      const gs: Group[] = [];
      for (const st of splitSyllables(strokes.current)) {
        const pixels = rasterizeStrokes(st);
        if (!pixels) continue;
        const cands = recognizeHangul(model, pixels, CANDS);
        if (cands.length) gs.push({ strokes: st, cands, pick: 0 });
      }
      setGroups(gs);
      refreshMatches(gs);
    });
  }, [refreshMatches]);

  const scheduleRecognize = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(recognize, 350);
  }, [recognize]);

  const clearAll = useCallback(() => {
    strokes.current = [];
    current.current = [];
    setGroups([]);
    setMatches([]);
    setCount(0);
    redraw();
  }, [redraw]);

  useEffect(() => {
    if (open) clearAll();
  }, [open, clearAll]);

  if (!open) return null;

  const point = (e: React.PointerEvent<HTMLCanvasElement>): number[] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - rect.left) / rect.width) * W, ((e.clientY - rect.top) / rect.height) * H];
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
    scheduleRecognize();
  };
  const undo = () => {
    strokes.current = strokes.current.slice(0, -1);
    setCount(strokes.current.length);
    redraw();
    scheduleRecognize();
  };
  const cycle = (i: number) => {
    const gs = groups.map((g, k) => (k === i ? { ...g, pick: (g.pick + 1) % g.cands.length } : g));
    setGroups(gs);
    refreshMatches(gs);
  };
  const typed = groups.map((g) => g.cands[g.pick]).join("");
  const choose = (word: string) => {
    onPick(word);
    clearAll();
    onClose();
  };

  return (
    <div className={s.sheetWrap} role="dialog" aria-modal="true" aria-label="Зурж хайх">
      <div className={s.sheet}>
        <div className={s.sheetHead}>
          <p className={s.sheetTitle}>✍️ Үгээ бүтнээр нь зур</p>
          <button type="button" className={s.sheetClose} onClick={onClose}>
            Хаах
          </button>
        </div>

        {ready === "failed" ? (
          <p className={s.hint}>Таних хэсэг ачаалагдсангүй. Сүлжээгээ шалгаад дахин нээнэ үү.</p>
        ) : ready === "loading" ? (
          <p className={s.hint}>Ачаалж байна…</p>
        ) : groups.length === 0 ? (
          <p className={s.hint}>
            Үгээ (жишээ нь 학교) доор зүүнээс баруун тийш зур — үе бүрийн хооронд бага зэрэг зай үлдээ. Таарсан үгс энд гарна.
          </p>
        ) : (
          <>
            <div className={s.typedRow}>
              <span className={s.typedLabel}>Таасан:</span>
              {groups.map((g, i) => (
                <button key={i} type="button" lang="ko" className={s.cand} onClick={() => cycle(i)} title="Дарвал өөр таамаглал">
                  {g.cands[g.pick]}
                </button>
              ))}
              <button type="button" className={s.typedGo} onClick={() => choose(typed)}>
                Хайх →
              </button>
            </div>
            <p className={s.typedTip}>Үе буруу танигдсан бол дээр нь дарж солино.</p>
            {matches.length > 0 && (
              <ul className={s.matchList}>
                {matches.map((m) => (
                  <li key={m.word}>
                    <button type="button" className={m.exact ? `${s.match} ${s.matchExact}` : s.match} onClick={() => choose(m.word)}>
                      <span lang="ko" className={s.matchWord}>
                        {m.word}
                      </span>
                      <span className={s.matchMn}>{m.mn}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className={s.canvasWide}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-label="Үгээ энд зур"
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
