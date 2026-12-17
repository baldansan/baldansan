/**
 * TOPIK 1–6 түвшний үгийн сан (тоглоомд) үүсгэнэ → public/korean-dict/levels/t<N>.json
 *   npx tsx scripts/korean/build_level_words.mts [давтамжийн жагсаалт: "үг тоо" мөрүүд]
 * Эх сурвалж: 1) Сэжун номын үгс (утга, дуутай)  2) public/korean-dict (국립국어원 толийн 초급/중급/고급 зэрэглэл).
 * Зэрэглэл бүрийг хоёр түвшинд хуваана: номд гарсан үг → тэр номын түвшин; бусад нь давтамжаар (түгээмэл нь доод түвшинд).
 * t<N>.json: { w: [ko, mn, audio?][], s: [ko, mn, audio][] (өгүүлбэр) } · pairs.json: нэг авиагаар ялгаатай дуутай хос үгс · counts.json
 */
import fs from "node:fs";
import path from "node:path";
import { REVIEW_BOOKS } from "../../components/hangul/review/extract";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "public/korean-dict/levels");
const BOOK_LEVEL: Record<string, number> = { hangul: 1, "1": 1, "2": 2, "3a": 3, "3b": 3, "4a": 4, "4b": 4, "5a": 5, "5b": 5, "6": 6 };
const isWord = (ko: string) => /^[가-힣]{2,7}$/.test(ko);
const isSentence = (ko: string) => {
  const t = ko.trim().split(/\s+/);
  return t.length >= 3 && t.length <= 7 && /^[가-힣\s.,?!~]+$/.test(ko) && ko.length <= 40;
};

type W = { ko: string; mn: string; audio?: string; level: number; order: number };
const words = new Map<string, W>();
const sentences: { ko: string; mn: string; audio?: string; level: number }[] = [];
const seenS = new Set<string>();
let order = 0;

for (const b of REVIEW_BOOKS) {
  const level = BOOK_LEVEL[b.key];
  if (!level) continue;
  const data = await b.load();
  for (const item of data.items) {
    if (item.kind !== "Үг, өгүүлбэр" || !item.ko || !item.mn) continue;
    const ko = item.ko.split("  (")[0].trim();
    const mn = item.mn.split("\n")[0].trim();
    if (!mn || mn.length > 60) continue;
    if (isWord(ko)) {
      if (mn.length > 40 || words.has(ko)) continue;
      words.set(ko, { ko, mn, audio: item.audio, level, order: order++ });
    } else if (isSentence(ko) && item.audio && !seenS.has(ko) && b.key !== "hangul") {
      seenS.add(ko);
      sentences.push({ ko, mn, audio: item.audio, level });
    }
  }
}
const fromBooks = words.size;

// ── давтамж (зөвхөн эрэмбэлэхэд) ──
const freq = new Map<string, number>();
const freqFile = process.argv[2];
if (freqFile && fs.existsSync(freqFile)) {
  for (const line of fs.readFileSync(freqFile, "utf8").split("\n")) {
    const [w, n] = line.split(" ");
    if (w && n) freq.set(w, Number(n));
  }
}
const prefixSum = new Map<string, number>();
for (const [w, n] of freq) for (let i = 1; i <= Math.min(w.length, 5); i++) prefixSum.set(w.slice(0, i), (prefixSum.get(w.slice(0, i)) ?? 0) + n);
const freqOf = (ko: string) => {
  const stem = /다$/.test(ko) && ko.length > 2 ? ko.slice(0, -1) : ko;
  return stem.length >= 2 ? (prefixSum.get(stem.slice(0, 5)) ?? 0) : (freq.get(stem) ?? 0);
};

const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };
// ── толийн зэрэглэлтэй үгс ──
const SKIP_POS = new Set(["접사", "조사", "어미", "품사 없음", "의존 명사", "보조 동사", "보조 형용사"]);
const shortMn = (gloss: string) => {
  const parts = gloss.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
  let out = parts[0] ?? "";
  if (parts[1] && (out + ", " + parts[1]).length <= 30) out += ", " + parts[1];
  return out;
};
type D = { ko: string; grade: number; mns: string[] };
const dict = new Map<string, D>();
const dir = path.join(ROOT, "public/korean-dict/d");
for (const f of fs.readdirSync(dir)) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as Record<string, [string, string, number, string, string, [string, string, string[]][]]>;
  for (const v of Object.values(data)) {
    const [ko, pos, grade, , kind, senses] = v;
    if (!grade || kind !== "단어" || SKIP_POS.has(pos) || !isWord(ko)) continue;
    const mn = shortMn(senses?.[0]?.[0] ?? "");
    if (!mn || mn.length > 40 || /[가-힣]/.test(mn)) continue;
    const cur = dict.get(ko);
    if (!cur) dict.set(ko, { ko, grade, mns: [mn] });
    else {
      if (grade < cur.grade) cur.grade = grade;
      if (cur.mns.length < 2 && !cur.mns.includes(mn)) cur.mns.push(mn);
    }
  }
}
for (const grade of [1, 2, 3]) {
  const lo = grade * 2 - 1;
  const rest = [...dict.values()].filter((d) => d.grade === grade && !words.has(d.ko)).sort((a, b) => freqOf(b.ko) - freqOf(a.ko) || hash(a.ko) - hash(b.ko));
  const total = [...dict.values()].filter((d) => d.grade === grade).length;
  const inLo = [...words.values()].filter((w) => w.level === lo && dict.get(w.ko)?.grade === grade).length;
  const need = Math.max(0, Math.min(rest.length, Math.round(total * 0.45) - inLo));
  rest.forEach((d, i) => {
    words.set(d.ko, { ko: d.ko, mn: d.mns.join("; "), level: i < need ? lo : lo + 1, order: order++ });
  });
}

// ── нэг авиагаар ялгаатай хос (дуутай үгсээс) ──
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
const split = (ko: string) => [...ko].flatMap((ch) => {
  const c = ch.charCodeAt(0) - 0xac00;
  return [CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)], String(c % 28)];
});
const GROUPS = ["ㄱㅋㄲ", "ㄷㅌㄸ", "ㅂㅍㅃ", "ㅈㅊㅉ", "ㅅㅆ", "ㅓㅗ", "ㅜㅡ", "ㅕㅛ", "ㅓㅏ", "ㅗㅜ"];
const confusable = (a: string, b: string) => GROUPS.some((g) => g.includes(a) && g.includes(b)) || (a === "4" && b === "21") || (a === "21" && b === "4");
const audioWords = [...words.values()].filter((w) => w.audio && w.ko.length <= 4);
const pairs: { a: W; b: W; level: number }[] = [];
const byLen = new Map<number, W[]>();
for (const w of audioWords) byLen.set(w.ko.length, [...(byLen.get(w.ko.length) ?? []), w]);
for (const list of byLen.values()) {
  const jamo = list.map((w) => split(w.ko));
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      let diff = -1, n = 0;
      for (let k = 0; k < jamo[i].length && n < 2; k++) if (jamo[i][k] !== jamo[j][k]) { diff = k; n++; }
      if (n === 1 && confusable(jamo[i][diff], jamo[j][diff])) pairs.push({ a: list[i], b: list[j], level: Math.max(list[i].level, list[j].level) });
    }
}

fs.mkdirSync(OUT, { recursive: true });
const pack = (x: { ko: string; mn: string; audio?: string }) => (x.audio ? [x.ko, x.mn, x.audio] : [x.ko, x.mn]);
const counts: Record<string, number> = {};
for (let level = 1; level <= 6; level++) {
  const w = [...words.values()].filter((x) => x.level === level).sort((a, b) => a.order - b.order);
  const s = sentences.filter((x) => x.level === level).slice(0, 400);
  counts[level] = w.length;
  fs.writeFileSync(path.join(OUT, `t${level}.json`), JSON.stringify({ w: w.map(pack), s: s.map(pack) }));
  console.log(`TOPIK ${level}: ${w.length} үг (дуутай ${w.filter((x) => x.audio).length}), ${s.length} өгүүлбэр`);
}
fs.writeFileSync(path.join(OUT, "counts.json"), JSON.stringify(counts));
fs.writeFileSync(path.join(OUT, "pairs.json"), JSON.stringify(pairs.sort((x, y) => x.level - y.level).map((x) => [[x.a.ko, x.a.mn, x.a.audio], [x.b.ko, x.b.mn, x.b.audio]])));
console.log("номоос", fromBooks, "нийт", words.size, "хос", pairs.length, pairs.slice(0, 25).map((x) => `${x.a.ko}/${x.b.ko}`).join(" "));
