/**
 * Гараар бичсэн солонгос үгийн зураасуудыг үе (үсгийн блок) болгон хуваана.
 *
 * Хуучин арга зураасуудыг x-ээр эрэмбэлж завсраар нь тасалдаг байсан тул 가-гийн ㅏ-ийн урт хөндлөн зураас
 * тусдаа «үе» болчихдог байв. Шинэ арга:
 *  1. Зураасуудыг БИЧСЭН ДАРААЛЛААР нь авна (хүн үеийг нэг нэгээр нь бичдэг).
 *  2. Дараалсан зураасын бүлэг бүрийг (боломжит «үе») загвараар таниулж, хэр итгэлтэй танигдсаныг авна.
 *  3. Нийт оноо хамгийн өндөр байх хуваалтыг (dynamic programming) сонгоно: итгэлтэй танигдсан, дөрвөлжин
 *     хэлбэртэй, хоорондоо зайтай бүлгүүд ялна; жижиг хэлтэрхий, хэт өргөн бүлэг торгуультай.
 * Тохиргоог (P) жинхэнэ гар бичмэлээр угсарсан 2–4 үетэй 400 үг дээр тааруулсан: scripts/korean/hw2/.
 */
import { rasterizeStrokes, recognizeHangulFull, type HangulGuess, type HangulModel } from "./hangul-recog";

/** Нэг бүлгийн таамаглал + бүтэн үе мөн эсэх. */
export type SegGuess = { guesses: HangulGuess[]; valid: number };

export type SegGroup = { from: number; to: number; strokes: number[][][]; cands: HangulGuess[] };

type Box = { a: number; b: number; t: number; bt: number };

/** Тааруулсан тохиргоо (hw2/sim2.py). */
export const SEG_PARAMS = {
  /** загварын итгэлийн жин */
  k: 0.5,
  /** үе бүрийн суурь зардал (хэт олон хуваахаас сэргийлнэ) */
  c: 0,
  /** жижиг хэлтэрхий (өргөн, өндөр хоёулаа мөрийн өндрийн fragsz-ээс бага) */
  frag: 2,
  fragsz: 0.5,
  /** хэт өргөн бүлэг */
  wide: 12,
  widew: 1.2,
  /** хэт нарийн бүлэг */
  nar: 0,
  narw: 0.4,
  /** тодорхой завсартай зааг дээр урамшуулал, давхцсан зааг дээр торгууль */
  gapb: 0,
  ovl: 1.5,
  /** загварын «бүтэн үе мөн» оноо vth-ээс бага бол торгууль */
  vth: -4,
  vp: 4,
  /** хавтгай (өндөр нь мөрийн өндрийн flath-аас бага) бүлэг: ганц хөндлөн зураас үе биш */
  flat: 2,
  flath: 0.45,
  /** зааг байж болох нөхцөл ба бүлгийн дээд өргөн */
  cut: 0.25,
  maxw: 1.8,
};

const MAX_RUN = 16;

function boxOf(stroke: number[][]): Box {
  let a = Infinity;
  let b = -Infinity;
  let t = Infinity;
  let bt = -Infinity;
  for (const [x, y] of stroke) {
    if (x < a) a = x;
    if (x > b) b = x;
    if (y < t) t = y;
    if (y > bt) bt = y;
  }
  return { a, b, t, bt };
}

/**
 * @param strokes бичсэн дарааллаараа
 * @param cache   `${from}-${to}` → таамаглал. Зураас нэмэгдэхэд өмнөх бүлгүүд дахин тооцогдохгүй;
 *                зураас буцаах / арилгахад дуудагч цэвэрлэнэ.
 */
export async function segmentWord(
  strokes: number[][][],
  model: HangulModel,
  cache: Map<string, SegGuess | null>,
  limit = 5,
  /** Шинэ зураас нэмэгдэж энэ тооцоо хуучирсан эсэх: хуучирвал зогсоно (тооцсон нь cache-д үлдэнэ). */
  isStale: () => boolean = () => false,
  P = SEG_PARAMS
): Promise<SegGroup[] | null> {
  const N = strokes.length;
  if (N === 0) return [];
  let sinceYield = 0;
  const boxes = strokes.map(boxOf);
  let top = Infinity;
  let bottom = -Infinity;
  for (const bx of boxes) {
    if (bx.t < top) top = bx.t;
    if (bx.bt > bottom) bottom = bx.bt;
  }
  const H = Math.max(20, bottom - top);

  // Зааг байж болох газрууд: дараагийн зураас өмнөх бүгдийн баруун захаас нэг их зүүн тийш ороогүй бол.
  const ok = new Array<boolean>(N + 1).fill(false);
  const gapv = new Array<number>(N + 1).fill(0);
  ok[0] = true;
  ok[N] = true;
  let right = -Infinity;
  for (let k = 0; k < N - 1; k++) {
    if (boxes[k].b > right) right = boxes[k].b;
    const nx = boxes[k + 1];
    if ((nx.a + nx.b) / 2 > right - P.cut * H) {
      ok[k + 1] = true;
      gapv[k + 1] = (nx.a - right) / H;
    }
  }

  // Боломжит бүлэг бүрийн оноо
  const score = new Map<string, { s: number; cands: HangulGuess[] }>();
  for (let i = 0; i < N; i++) {
    if (!ok[i]) continue;
    let a = Infinity;
    let b = -Infinity;
    let t = Infinity;
    let bt = -Infinity;
    for (let j = i + 1; j <= Math.min(N, i + MAX_RUN); j++) {
      const bx = boxes[j - 1];
      if (bx.a < a) a = bx.a;
      if (bx.b > b) b = bx.b;
      if (bx.t < t) t = bx.t;
      if (bx.bt > bt) bt = bx.bt;
      if (!ok[j]) continue;
      const w = (b - a) / H;
      const h = (bt - t) / H;
      if (w > P.maxw && j > i + 1) break;
      const key = `${i}-${j}`;
      // Илт хэлтэрхий эсвэл хэт өргөн бүлгийг загвараар таниулахгүй (удаан): зөвхөн өөр зам байхгүй үед л сонгогдоно.
      if (Math.max(w, h) < 0.3 || w > 1.55) {
        score.set(key, { s: -40, cands: [] });
        continue;
      }
      let hit = cache.get(key);
      if (hit === undefined) {
        const pixels = rasterizeStrokes(strokes.slice(i, j));
        hit = pixels ? recognizeHangulFull(model, pixels, limit) : null;
        cache.set(key, hit);
        // Дэлгэц гацахгүйн тулд хоёр таних тутамд хөтчид эргэж өгнө.
        if (++sinceYield >= 2) {
          sinceYield = 0;
          await new Promise((resolve) => setTimeout(resolve, 0));
          if (isStale()) return null;
        }
      }
      const cands = hit?.guesses;
      if (!hit || !cands || cands.length === 0) continue;
      let s = cands[0].score * P.k - P.c;
      // Загвар «бүтэн үе биш» гэж итгэлтэй хэлсэн бүлэг (ㅏ ганцаараа, хагас үе г.м.)
      if (hit.valid < P.vth) s -= P.vp;
      if (Math.max(w, h) < P.fragsz) s -= P.frag;
      if (w > P.widew) s -= P.wide * (w - P.widew);
      if (w < P.narw) s -= P.nar * (P.narw - w);
      if (h < P.flath) s -= P.flat;
      // Ганц хөндлөн эсвэл ганц босоо зураас хэзээ ч бүтэн үе биш (ㅏ-ийн салаа, ㅣ-ийн гол зураас).
      if (h < 0.25 || w < 0.12) s -= 12;
      if (i > 0) s += gapv[i] > 0.12 ? P.gapb : gapv[i] < -0.1 ? -P.ovl : 0;
      score.set(key, { s, cands });
    }
  }

  // Хамгийн өндөр оноотой хуваалт
  const best = new Array<number>(N + 1).fill(-Infinity);
  const prev = new Array<number>(N + 1).fill(-1);
  best[0] = 0;
  for (let j = 1; j <= N; j++) {
    if (!ok[j]) continue;
    for (let i = Math.max(0, j - MAX_RUN); i < j; i++) {
      const r = score.get(`${i}-${j}`);
      if (!r || best[i] === -Infinity) continue;
      const v = best[i] + r.s;
      if (v > best[j]) {
        best[j] = v;
        prev[j] = i;
      }
    }
  }
  const out: SegGroup[] = [];
  for (let j = N; j > 0 && prev[j] >= 0; j = prev[j]) {
    const i = prev[j];
    let cands = score.get(`${i}-${j}`)!.cands;
    if (cands.length === 0) {
      // Таниулаагүй үлдсэн бүлэг эцсийн замд орсон бол одоо таниулна.
      const pixels = rasterizeStrokes(strokes.slice(i, j));
      cands = pixels ? recognizeHangulFull(model, pixels, limit).guesses : [];
      if (cands.length === 0) continue;
    }
    out.push({ from: i, to: j, strokes: strokes.slice(i, j), cands });
  }
  out.reverse();
  return out;
}
