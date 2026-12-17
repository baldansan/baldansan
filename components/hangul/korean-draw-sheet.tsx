"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadHangulModel } from "./hangul-recog";
import { segmentWord, type SegGuess } from "./hangul-segment";
import { koShard, loadDict, type KRow } from "./korean-lookup";
import s from "./korean-dict.module.css";

const W = 340;
const H = 200;
const CANDS = 5;

type Group = { strokes: number[][][]; cands: string[]; scores: number[]; pick: number };
type Match = { word: string; mn: string; exact: boolean };

/** Толинд яг байгаа үг загварын эхний таамгаас энэ хэмжээнээс илүү хоцроогүй бол түүнийг сонгоно (log магадлал). */
const DICT_MARGIN = 8;

/**
 * Үе бүрийн таамаглалаас үг угсарч толиос хайна (яг таарсан нь эхэнд).
 * `exact` — толинд яг байгаа, оноо нь хамгийн өндөр хослол: «Таасан» мөрөнд түүнийг үзүүлнэ
 * (жнь загвар 효가 гэж харсан ч толинд 휴가 байгаа бол 휴가).
 */
async function findWords(groups: Group[], manual: boolean): Promise<{ matches: Match[]; exact: string | null }> {
  if (groups.length === 0) return { matches: [], exact: null };
  let combos: { w: string; sc: number }[] = [{ w: "", sc: 0 }];
  for (const g of groups) {
    const next: { w: string; sc: number }[] = [];
    // Хэрэглэгч гараар сонгосон үеийг хамгийн итгэлтэй гэж үзнэ.
    const top = g.scores[0] ?? 0;
    for (const c of combos) g.cands.forEach((ch, i) => next.push({ w: c.w + ch, sc: c.sc + (manual && i === g.pick ? top + 1 : (g.scores[i] ?? -20)) }));
    next.sort((a, b) => b.sc - a.sc);
    combos = next.slice(0, 40);
  }
  const shards = [...new Set(combos.map((c) => koShard(c.w)).filter(Boolean))].slice(0, 4) as string[];
  const rowsByShard = new Map<string, KRow[]>();
  await Promise.all(shards.map(async (sh) => rowsByShard.set(sh, (await loadDict<KRow[]>(`k/${sh}`)) ?? [])));
  const out: Match[] = [];
  const seen = new Set<string>();
  const push = (r: KRow, exact: boolean) => {
    if (seen.has(r[1])) return;
    seen.add(r[1]);
    out.push({ word: r[1], mn: r[4], exact });
  };
  // Толинд яг байгаа хослолууд: түгээмэл (анхан, дунд шатны) үгийг илүүд үзнэ — 한국미 биш 한국어.
  const exacts: { r: KRow; sc: number }[] = [];
  for (const c of combos) {
    const rows = rowsByShard.get(koShard(c.w) ?? "") ?? [];
    for (const r of rows) {
      if (r[1] !== c.w) continue;
      const level = r[3];
      exacts.push({ r, sc: c.sc + (level === 1 ? 4 : level === 2 ? 3 : level === 3 ? 1.5 : 0) });
    }
  }
  exacts.sort((a, b) => b.sc - a.sc);
  let exact: string | null = null;
  for (const e of exacts) {
    if (exact === null && e.sc >= combos[0].sc - DICT_MARGIN) exact = e.r[1];
    push(e.r, true);
  }
  for (const c of combos) {
    if (out.length >= 12) break;
    const rows = rowsByShard.get(koShard(c.w) ?? "") ?? [];
    const pre = rows.filter((r) => r[1].startsWith(c.w) && r[1] !== c.w).sort((a, b) => a[1].length - b[1].length || (a[3] || 9) - (b[3] || 9));
    for (const r of pre.slice(0, 4)) push(r, false);
  }
  return { matches: out.slice(0, 12), exact };
}

/** Солонгос үгийг бүтнээр нь (хэдэн үе ч байсан) зураад таасан үгсээс сонгоно. */
export function KoreanDrawSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (word: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokes = useRef<number[][][]>([]);
  const current = useRef<number[][]>([]);
  const drawing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);
  const segSeq = useRef(0);
  // Зураасын бүлэг бүрийн таамаглалын санах ой: зураас нэмэхэд өмнөхийг дахин тооцохгүй.
  const cache = useRef(new Map<string, SegGuess | null>());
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

  const refreshMatches = useCallback((gs: Group[], manual: boolean) => {
    const my = ++seq.current;
    void findWords(gs, manual).then(({ matches: m, exact }) => {
      if (my !== seq.current) return;
      setMatches(m);
      // Толинд яг байгаа үг олдвол «Таасан» мөрийг түүгээр засна (гараар сольсон үед хөндөхгүй).
      if (!manual && exact && exact.length === gs.length) {
        const chars = [...exact];
        setGroups(gs.map((g, i) => ({ ...g, pick: Math.max(0, g.cands.indexOf(chars[i])) })));
      }
    });
  }, []);

  const recognize = useCallback(() => {
    if (strokes.current.length === 0) {
      setGroups([]);
      setMatches([]);
      return;
    }
    const my = ++segSeq.current;
    void loadHangulModel().then(async (model) => {
      if (!model) return;
      const segs = await segmentWord(strokes.current, model, cache.current, CANDS, () => my !== segSeq.current);
      if (!segs || my !== segSeq.current) return;
      const gs: Group[] = segs.map((g) => ({
        strokes: g.strokes,
        cands: g.cands.map((c) => c.ch),
        scores: g.cands.map((c) => c.score),
        pick: 0,
      }));
      setGroups(gs);
      refreshMatches(gs, false);
    });
  }, [refreshMatches]);

  const scheduleRecognize = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(recognize, 120);
  }, [recognize]);

  const clearAll = useCallback(() => {
    strokes.current = [];
    current.current = [];
    cache.current.clear();
    segSeq.current++;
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
    cache.current.clear();
    setCount(strokes.current.length);
    redraw();
    scheduleRecognize();
  };
  const cycle = (i: number) => {
    const gs = groups.map((g, k) => (k === i ? { ...g, pick: (g.pick + 1) % g.cands.length } : g));
    setGroups(gs);
    refreshMatches(gs, true);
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
            Үгээ (жишээ нь 학교) доор зүүнээс баруун тийш, ердийн бичдэгээрээ зур. Таарсан үгс энд гарна.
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
