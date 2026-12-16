/**
 * Хангыл үсгийн зурлагын дараалал — өөрсдийн зурсан өгөгдөл (0–100 тор, y доошоо).
 * Зурлага бүр нэг шугам (цэгүүдийн дараалал = бичих чиглэл). Дараалал нь Солонгосын сургуульд заадаг жишгээр:
 * дээрээс доош, зүүнээс баруун; ㅇ-г дээрээс зүүн тийш нэг тойруулна.
 * HanziWriter-т тохируулж хөрвүүлдэг тул ханз бичихтэй яг адил «үзүүлэх → дагаж бичих» болно.
 */
type P = [number, number];
type Stroke = P[];
type Box = [number, number, number, number];

function circle(cx: number, cy: number, r: number): Stroke {
  const pts: Stroke = [];
  for (let i = 0; i <= 20; i++) {
    const a = -Math.PI / 2 - (i / 20) * Math.PI * 2; // дээрээс эхэлж зүүн тийш
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

const BASE: Record<string, Stroke[]> = {
  ㄱ: [[[18, 22], [80, 22], [80, 86]]],
  ㄴ: [[[22, 14], [22, 80], [84, 80]]],
  ㄷ: [[[18, 20], [82, 20]], [[20, 20], [20, 80], [84, 80]]],
  ㄹ: [[[18, 16], [80, 16], [80, 49]], [[18, 49], [80, 49]], [[20, 49], [20, 83], [84, 83]]],
  ㅁ: [[[20, 18], [20, 82]], [[20, 18], [80, 18], [80, 82]], [[20, 82], [80, 82]]],
  ㅂ: [[[22, 14], [22, 84]], [[78, 14], [78, 84]], [[22, 47], [78, 47]], [[22, 84], [78, 84]]],
  ㅅ: [[[50, 14], [43, 42], [15, 85]], [[49, 38], [62, 62], [86, 85]]],
  ㅇ: [circle(50, 50, 34)],
  ㅈ: [[[18, 20], [80, 20], [52, 54], [15, 87]], [[53, 52], [66, 70], [88, 87]]],
  ㅊ: [[[38, 9], [62, 9]], [[18, 30], [80, 30], [52, 60], [15, 90]], [[53, 58], [66, 74], [88, 90]]],
  ㅋ: [[[18, 20], [80, 20], [80, 87]], [[18, 52], [80, 52]]],
  ㅌ: [[[18, 18], [82, 18]], [[20, 50], [80, 50]], [[20, 18], [20, 82], [84, 82]]],
  ㅍ: [[[14, 18], [86, 18]], [[36, 18], [36, 82]], [[64, 18], [64, 82]], [[12, 82], [88, 82]]],
  ㅎ: [[[38, 8], [62, 8]], [[14, 28], [86, 28]], [circle(50, 65, 23)][0]],
  ㅏ: [[[42, 6], [42, 94]], [[42, 50], [78, 50]]],
  ㅑ: [[[42, 6], [42, 94]], [[42, 36], [78, 36]], [[42, 64], [78, 64]]],
  ㅓ: [[[24, 50], [60, 50]], [[60, 6], [60, 94]]],
  ㅕ: [[[24, 36], [60, 36]], [[24, 64], [60, 64]], [[60, 6], [60, 94]]],
  ㅗ: [[[50, 22], [50, 62]], [[8, 62], [92, 62]]],
  ㅛ: [[[36, 22], [36, 62]], [[64, 22], [64, 62]], [[8, 62], [92, 62]]],
  ㅜ: [[[8, 40], [92, 40]], [[50, 40], [50, 84]]],
  ㅠ: [[[8, 40], [92, 40]], [[36, 40], [36, 84]], [[64, 40], [64, 84]]],
  ㅡ: [[[8, 50], [92, 50]]],
  ㅣ: [[[50, 6], [50, 94]]],
  ㅐ: [[[30, 8], [30, 92]], [[30, 50], [62, 50]], [[62, 6], [62, 94]]],
  ㅒ: [[[30, 8], [30, 92]], [[30, 36], [62, 36]], [[30, 64], [62, 64]], [[62, 6], [62, 94]]],
  ㅔ: [[[14, 50], [42, 50]], [[42, 8], [42, 92]], [[70, 6], [70, 94]]],
  ㅖ: [[[14, 36], [42, 36]], [[14, 64], [42, 64]], [[42, 8], [42, 92]], [[70, 6], [70, 94]]],
};

function place(strokes: Stroke[], [x0, y0, x1, y1]: Box): Stroke[] {
  return strokes.map((stroke) => stroke.map(([x, y]): P => [x0 + (x / 100) * (x1 - x0), y0 + (y / 100) * (y1 - y0)]));
}

const LEFT: Box = [0, 0, 54, 100];
const RIGHT: Box = [46, 0, 100, 100];

const COMPOUND: Record<string, () => Stroke[]> = {
  ㄲ: () => [...place(BASE.ㄱ, LEFT), ...place(BASE.ㄱ, RIGHT)],
  ㄸ: () => [...place(BASE.ㄷ, LEFT), ...place(BASE.ㄷ, RIGHT)],
  ㅃ: () => [...place(BASE.ㅂ, LEFT), ...place(BASE.ㅂ, RIGHT)],
  ㅆ: () => [...place(BASE.ㅅ, LEFT), ...place(BASE.ㅅ, RIGHT)],
  ㅉ: () => [...place(BASE.ㅈ, LEFT), ...place(BASE.ㅈ, RIGHT)],
  ㅘ: () => [...place(BASE.ㅗ, [2, 14, 60, 100]), ...place(BASE.ㅏ, [46, 0, 100, 100])],
  ㅙ: () => [...place(BASE.ㅗ, [0, 14, 52, 100]), ...place(BASE.ㅐ, [40, 0, 100, 100])],
  ㅚ: () => [...place(BASE.ㅗ, [2, 14, 64, 100]), ...place(BASE.ㅣ, [56, 0, 100, 100])],
  ㅝ: () => [...place(BASE.ㅜ, [2, 4, 60, 96]), [[52, 66], [76, 66]], [[76, 6], [76, 94]]],
  ㅞ: () => [...place(BASE.ㅜ, [0, 4, 50, 96]), [[46, 66], [62, 66]], [[62, 8], [62, 92]], [[84, 6], [84, 94]]],
  ㅟ: () => [...place(BASE.ㅜ, [2, 4, 64, 96]), ...place(BASE.ㅣ, [56, 0, 100, 100])],
  ㅢ: () => [...place(BASE.ㅡ, [2, 14, 66, 114]), ...place(BASE.ㅣ, [56, 0, 100, 100])],
};

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
const JONG = ["", "ㄱ", "ㄲ", "", "ㄴ", "", "", "ㄷ", "ㄹ", "", "", "", "", "", "", "", "ㅁ", "ㅂ", "", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const SIDE_VOWELS = "ㅏㅐㅑㅒㅓㅔㅕㅖㅣ";
const UNDER_VOWELS = "ㅗㅛㅜㅠㅡ";

function jamo(ch: string): Stroke[] | null {
  if (BASE[ch]) return BASE[ch];
  if (COMPOUND[ch]) return COMPOUND[ch]();
  return null;
}

/** Үе (가, 돈 …): эхний гийгүүлэгч → эгшиг → дэвсгэр. Хольсон эгшигтэй (과 …) үе одоогоор байхгүй → null. */
function syllable(ch: string): Stroke[] | null {
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return null;
  const cho = jamo(CHO[Math.floor(code / 588)]);
  const vowel = JUNG[Math.floor((code % 588) / 28)];
  const jung = jamo(vowel);
  const tail = JONG[code % 28];
  const jong = tail ? jamo(tail) : [];
  if (!cho || !jung || !jong || (code % 28 !== 0 && !tail)) return null;
  const has = jong.length > 0;
  if (SIDE_VOWELS.includes(vowel)) {
    return [
      ...place(cho, has ? [4, 2, 58, 56] : [2, 10, 60, 90]),
      ...place(jung, has ? [52, 0, 100, 58] : [50, 0, 100, 100]),
      ...place(jong, [14, 56, 90, 100]),
    ];
  }
  if (UNDER_VOWELS.includes(vowel)) {
    return [
      ...place(cho, has ? [20, 0, 80, 34] : [16, 0, 84, 56]),
      ...place(jung, has ? [4, 24, 96, 64] : [4, 30, 96, 100]),
      ...place(jong, [16, 60, 84, 100]),
    ];
  }
  return null;
}

export function hangulStrokes(glyph: string): Stroke[] | null {
  return jamo(glyph) ?? syllable(glyph);
}

// ── HanziWriter-ийн өгөгдөл рүү хөрвүүлэх (1024 тор, y дээшээ) ──────────────────────────────
const HALF_JAMO = 40;
const HALF_SYLLABLE = 27;
const tx = (x: number) => 112 + x * 8;
const ty = (y: number) => 788 - y * 8;

function outline(points: P[], HALF: number): string {
  const n = points.length;
  const closed = n > 3 && Math.hypot(points[0][0] - points[n - 1][0], points[0][1] - points[n - 1][1]) < 1;
  const normal = (i: number): P => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    const p0 = closed && i === 0 ? points[n - 2] : a;
    const p1 = closed && i === n - 1 ? points[1] : b;
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  };
  const left = points.map((p, i): P => [p[0] + normal(i)[0] * HALF, p[1] + normal(i)[1] * HALF]);
  const right = points.map((p, i): P => [p[0] - normal(i)[0] * HALF, p[1] - normal(i)[1] * HALF]);
  const f = (list: P[]) => list.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ");
  if (closed) return `M ${f(left)} Z M ${f([...right].reverse())} Z`;
  // Үзүүрийг бага зэрэг сунгаж дугуйлна.
  const cap = (at: P, from: P): P[] => {
    const dx = at[0] - from[0];
    const dy = at[1] - from[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    return [-60, -30, 0, 30, 60].map((deg): P => {
      const a = (deg * Math.PI) / 180;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      return [at[0] + (ux * c - uy * sn) * HALF, at[1] + (ux * sn + uy * c) * HALF];
    });
  };
  const endCap = cap(points[n - 1], points[n - 2]).reverse();
  const startCap = cap(points[0], points[1]).reverse();
  return `M ${f([...left, ...endCap, ...[...right].reverse(), ...startCap])} Z`;
}

export type HangulCharData = { strokes: string[]; medians: number[][][] };

export function hangulCharData(glyph: string): HangulCharData | null {
  const strokes = hangulStrokes(glyph);
  if (!strokes) return null;
  const medians = strokes.map((stroke) => stroke.map(([x, y]): P => [Math.round(tx(x)), Math.round(ty(y))]));
  const half = glyph >= "가" && glyph <= "힣" ? HALF_SYLLABLE : HALF_JAMO;
  return { strokes: medians.map((m) => outline(m, half)), medians };
}

/** Зурлагын өгөгдөлтэй бүх үсэг (шалгах дэлгэцэд). */
export const HANGUL_STROKE_GLYPHS: string[] = [...Object.keys(BASE), ...Object.keys(COMPOUND)];
