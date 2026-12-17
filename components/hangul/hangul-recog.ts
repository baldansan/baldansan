/**
 * Гараар зурсан солонгос үеийг таних жижиг загвар (өөрсдийн сургасан, ~640KB).
 * Жинхэнэ гар бичмэл (HanDB = PE92 + SERI95, нээлттэй) + нээлттэй 23 фонтоор сургасан; зураг бүрийг
 * аппын зураастай ижил болгож (төв шугам → тогтмол өргөн) бэлтгэсэн. Эхний/дунд/төгсгөл авиаг тус тусад нь
 * таамаглаад нийлүүлнэ. Сургалт: scripts/korean/hw2/ → public/korean-dict/hangul-hw.bin
 */
type Tensor = { w: Float32Array; b: Float32Array };
type Model = { c1: Tensor; c2: Tensor; c3: Tensor; fc: Tensor; h: Tensor };
export type HangulModel = Model;
export type HangulGuess = { ch: string; score: number };

let modelPromise: Promise<Model | null> | null = null;

export function loadHangulModel(): Promise<Model | null> {
  if (modelPromise) return modelPromise;
  modelPromise = (async () => {
    try {
      const res = await fetch("/korean-dict/hangul-hw.bin");
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const headLen = new DataView(buf).getUint32(0, true);
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, headLen))) as {
        layers: { name: keyof Model; wLen: number; bLen: number; scale: number }[];
      };
      let off = 4 + headLen;
      const model = {} as Model;
      for (const layer of head.layers) {
        const q = new Int8Array(buf, off, layer.wLen);
        off += layer.wLen;
        const w = new Float32Array(layer.wLen);
        for (let i = 0; i < w.length; i++) w[i] = q[i] * layer.scale;
        const b = new Float32Array(buf.slice(off, off + layer.bLen * 4));
        off += layer.bLen * 4;
        model[layer.name] = { w, b };
      }
      return model;
    } catch {
      modelPromise = null;
      return null;
    }
  })();
  return modelPromise;
}

/** 3×3 conv (pad 1) → ReLU → 2×2 max pool. Жин: [out][in][3][3]. */
function convPool(x: Float32Array, cin: number, size: number, t: Tensor, cout: number): Float32Array {
  const half = size / 2;
  const out = new Float32Array(cout * half * half);
  const plane = new Float32Array(size * size);
  for (let o = 0; o < cout; o++) {
    plane.fill(t.b[o]);
    for (let i = 0; i < cin; i++) {
      const base = (o * cin + i) * 9;
      const src = i * size * size;
      for (let ky = 0; ky < 3; ky++) {
        for (let kx = 0; kx < 3; kx++) {
          const wv = t.w[base + ky * 3 + kx];
          if (wv === 0) continue;
          const y0 = Math.max(0, 1 - ky);
          const y1 = Math.min(size, size + 1 - ky);
          const x0 = Math.max(0, 1 - kx);
          const x1 = Math.min(size, size + 1 - kx);
          for (let y = y0; y < y1; y++) {
            const row = src + (y + ky - 1) * size + kx - 1;
            const dst = y * size;
            for (let xx = x0; xx < x1; xx++) plane[dst + xx] += wv * x[row + xx];
          }
        }
      }
    }
    for (let y = 0; y < half; y++) {
      for (let xx = 0; xx < half; xx++) {
        const p = y * 2 * size + xx * 2;
        const m = Math.max(plane[p], plane[p + 1], plane[p + size], plane[p + size + 1]);
        out[o * half * half + y * half + xx] = m > 0 ? m : 0;
      }
    }
  }
  return out;
}

function dense(x: Float32Array, t: Tensor, nOut: number, relu: boolean): Float32Array {
  const nIn = x.length;
  const out = new Float32Array(nOut);
  for (let o = 0; o < nOut; o++) {
    let sum = t.b[o];
    const base = o * nIn;
    for (let i = 0; i < nIn; i++) sum += t.w[base + i] * x[i];
    out[o] = relu && sum < 0 ? 0 : sum;
  }
  return out;
}

function logSoftmax(v: Float32Array, from: number, to: number): number[] {
  let max = -Infinity;
  for (let i = from; i < to; i++) max = Math.max(max, v[i]);
  let sum = 0;
  for (let i = from; i < to; i++) sum += Math.exp(v[i] - max);
  const lse = max + Math.log(sum);
  const out: number[] = [];
  for (let i = from; i < to; i++) out.push(v[i] - lse);
  return out;
}

function top(v: number[], n: number): number[] {
  return v
    .map((score, index) => ({ score, index }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((e) => e.index);
}

/**
 * 32×32 зураг (0..1, цагаан бэх) → хамгийн магадлалтай үеүд оноотойгоо (log магадлал, 0-д ойр = итгэлтэй)
 * + `valid`: энэ зураг бүтэн НЭГ үе мөн эсэх (log магадлал; хэлтэрхий эсвэл наалдсан хоёр үе бол их сөрөг).
 */
export function recognizeHangulFull(model: Model, pixels: Float32Array, limit = 8): { guesses: HangulGuess[]; valid: number } {
  // Давхаргын хэмжээг жингээс нь уншина (загвар солигдоход код өөрчлөхгүй).
  const n1 = model.c1.b.length;
  const n2 = model.c2.b.length;
  const n3 = model.c3.b.length;
  const nf = model.fc.b.length;
  const nh = model.h.b.length;
  let x = convPool(pixels, 1, 32, model.c1, n1);
  x = convPool(x, n1, 16, model.c2, n2);
  x = convPool(x, n2, 8, model.c3, n3);
  const hidden = dense(x, model.fc, nf, true);
  const logits = dense(hidden, model.h, nh, false);
  const cho = logSoftmax(logits, 0, 19);
  const jung = logSoftmax(logits, 19, 40);
  const jong = logSoftmax(logits, 40, 68);
  const combos: HangulGuess[] = [];
  for (const a of top(cho, 4)) {
    for (const b of top(jung, 4)) {
      for (const c of top(jong, 4)) {
        combos.push({ ch: String.fromCharCode(0xac00 + a * 588 + b * 28 + c), score: cho[a] + jung[b] + jong[c] });
      }
    }
  }
  combos.sort((p, q) => q.score - p.score);
  // logσ(z) = −log(1 + e^−z)
  const valid = nh > 68 ? -Math.log1p(Math.exp(-logits[68])) : 0;
  return { guesses: combos.slice(0, limit), valid };
}

export function recognizeHangulScored(model: Model, pixels: Float32Array, limit = 8): HangulGuess[] {
  return recognizeHangulFull(model, pixels, limit).guesses;
}

/** 32×32 зураг → хамгийн магадлалтай үеүд. */
export function recognizeHangul(model: Model, pixels: Float32Array, limit = 8): string[] {
  return recognizeHangulScored(model, pixels, limit).map((c) => c.ch);
}

/** Зурсан зураасуудыг сургалтын зурагтай ижил хэмжээст (32×32, бэх 28 нүдэнд багтсан) болгоно. */
export function rasterizeStrokes(strokes: number[][][]): Float32Array | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const stroke of strokes) {
    for (const [px, py] of stroke) {
      minX = Math.min(minX, px);
      minY = Math.min(minY, py);
      maxX = Math.max(maxX, px);
      maxY = Math.max(maxY, py);
    }
  }
  if (!Number.isFinite(minX)) return null;
  const BIG = 128;
  const LINE = 10;
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const k = (112 - LINE) / span;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const big = document.createElement("canvas");
  big.width = BIG;
  big.height = BIG;
  const ctx = big.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, BIG, BIG);
  ctx.strokeStyle = "#fff";
  ctx.fillStyle = "#fff";
  ctx.lineWidth = LINE;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    ctx.beginPath();
    stroke.forEach(([px, py], i) => {
      const x = (px - cx) * k + BIG / 2;
      const y = (py - cy) * k + BIG / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (stroke.length === 1) ctx.lineTo((stroke[0][0] - cx) * k + BIG / 2 + 0.1, (stroke[0][1] - cy) * k + BIG / 2);
    ctx.stroke();
  }
  // 128 → 32: 4×4 нүдний дундаж (хөтөч бүрд адил гарна).
  const data = ctx.getImageData(0, 0, BIG, BIG).data;
  const out = new Float32Array(32 * 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      let sum = 0;
      for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) sum += data[((y * 4 + dy) * BIG + x * 4 + dx) * 4];
      out[y * 32 + x] = sum / (16 * 255);
    }
  }
  return out;
}
