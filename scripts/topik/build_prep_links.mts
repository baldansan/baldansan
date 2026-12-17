/**
 * «TOPIK-т бэлдэх»: TOPIK II асуулт бүрийг номын (세종학당 1–6) дүрэм, үгийн хэсэгтэй холбоно.
 *   npx tsx scripts/topik/build_prep_links.mts <асуултын JSON хавтас>   (mock_test_questions-ийн K2*.json)
 * Гаралт: content/topik-prep/links.json  { refs:[…], tests:{ K20102:{ "56":[refIdx,…] } } }
 * Холбох арга:
 *   1) Тэмээ багшийн тайлбарын `words` дотор дүрмийн хэлбэр (-아/어 가다 …) → номын дүрмийн гарчигтай тулгана (жинтэй 3)
 *   2) Асуултын эх, сонголт, сонсголын бичвэр дотор өвөрмөц дүрмийн хэлбэр (jamo-гоор) → (жин 1)
 *   3) `words` дахь үг → тэр үгийг заадаг хичээлийн «Шинэ үгс» хэсэг (жин 2)
 * Агуулга зохиохгүй — зөвхөн байгаа өгөгдлийг тулгана.
 */
import fs from "node:fs";
import path from "node:path";
import { BOOK1_INDEX, BOOK1_LESSONS } from "../../components/hangul/book1";
import { BOOK2 } from "../../components/hangul/book2";
import { BOOK3A } from "../../components/hangul/book3a";
import { BOOK3B } from "../../components/hangul/book3b";
import { BOOK4A } from "../../components/hangul/book4a";
import { BOOK4B } from "../../components/hangul/book4b";
import { BOOK5_INDEX, BOOK5_LESSONS } from "../../components/hangul/book5";
import { BOOK6_INDEX, BOOK6_LESSONS } from "../../components/hangul/book6";

type AnyLesson = { parts?: { key: string; kind: string }[]; stages: any[] };
type Ref = { t: "g" | "w"; book: string; lesson: string; part: string; glyph: string; title: string; href: string; key: string };

const BOOKS: { key: string; base: string; prefix: string; lessons: Record<string, AnyLesson>; order: { id: string; title?: string }[] }[] = [
  { key: "1", base: "/korean/1/", prefix: "b", lessons: BOOK1_LESSONS as any, order: BOOK1_INDEX as any },
  { key: "2", base: "/korean/2/", prefix: "k2-", lessons: BOOK2.lessons as any, order: BOOK2.index as any },
  { key: "3a", base: "/korean/3a/", prefix: "k3a-", lessons: BOOK3A.lessons as any, order: BOOK3A.index as any },
  { key: "3b", base: "/korean/3b/", prefix: "k3b-", lessons: BOOK3B.lessons as any, order: BOOK3B.index as any },
  { key: "4a", base: "/korean/4a/", prefix: "k4a-", lessons: BOOK4A.lessons as any, order: BOOK4A.index as any },
  { key: "4b", base: "/korean/4b/", prefix: "k4b-", lessons: BOOK4B.lessons as any, order: BOOK4B.index as any },
  { key: "5a", base: "/korean/5a/", prefix: "k5a-", lessons: (BOOK5_LESSONS as any)["5a"], order: (BOOK5_INDEX as any)["5a"] },
  { key: "5b", base: "/korean/5b/", prefix: "k5b-", lessons: (BOOK5_LESSONS as any)["5b"], order: (BOOK5_INDEX as any)["5b"] },
  { key: "6", base: "/korean/6/", prefix: "k6-", lessons: BOOK6_LESSONS as any, order: BOOK6_INDEX as any },
];

const HANGUL = /[\uAC00-\uD7A3\u3131-\u318E]/;
/** Дүрмийн хэлбэрийг харьцуулах нэг хэлбэрт оруулна: «-(으)ㄹ 뻔하다», «-을 뻔했다» → «ㄹ뻔하». */
function canon(raw: string): string[] {
  let s = raw.replace(/\(으\)|\(이\)|\(요\)|\(으\)/g, "").replace(/[-~\s·.,()«»"']/g, (m) => (m === "/" ? "/" : ""));
  s = s.replace(/[^\uAC00-\uD7A3\u3131-\u318E/]/g, "");
  if (!s) return [];
  // «아/어», «았/었», «을/ㄹ», «은/ㄴ», «는/은/ㄴ» мэт дотоод хувилбарыг нэгтгэнэ
  s = s.replace(/았\/었|았\/었\/였/g, "었").replace(/아\/어\/여|아\/어|어\/아/g, "어").replace(/을\/ㄹ|ㄹ\/을/g, "ㄹ").replace(/는\/은\/ㄴ|은\/는\/ㄴ|는\/ㄴ|은\/ㄴ|ㄴ\/은|ㄴ\/는/g, "ㄴ").replace(/이\/가|가\/이/g, "가").replace(/을\/를|를\/을/g, "를").replace(/은\/는|는\/은/g, "는");
  const out = new Set<string>();
  for (let part of s.split("/")) {
    part = part.replace(/았|였/g, "었").replace(/아(?=[가-힣ㄱ-ㅎ]|$)/g, "어").replace(/을/g, "ㄹ").replace(/은|는/g, "ㄴ").replace(/으/g, "").replace(/했/g, "하").replace(/됐/g, "되");
    part = part.replace(/(습니다|ㅂ니다|어요|요)$/g, "").replace(/다$/g, "");
    if (part) out.add(part);
  }
  return [...out];
}

const FINALS: Record<string, string> = { "ㄹ": "\u11AF", "ㄴ": "\u11AB", "ㅂ": "\u11B8", "ㅁ": "\u11B7" };
/** Эх бичвэрт хайх хувилбарууд (NFD). Хэт богино, нийтлэг хэлбэрийг хайхгүй. */
function textVariants(raw: string): string[] {
  let s = raw.replace(/\(이\)/g, "").replace(/[~«»"'.,]/g, "").trim();
  if (!HANGUL.test(s) || /[А-Яа-яӨөҮүЁё]/.test(s)) return [];
  s = s.replace(/^-/, "").replace(/다$/, "");
  const alts: string[][] = [[]];
  const push = (opts: string[]) => {
    const next: string[][] = [];
    for (const a of alts) for (const o of opts) next.push([...a, o]);
    alts.length = 0;
    alts.push(...next);
  };
  const tokens = s.split(/(\(으\)ㄹ|\(으\)ㄴ|을\/ㄹ|은\/ㄴ|는\/은\/ㄴ|는\/ㄴ|\(으\)|\s+)/).filter((x) => x !== undefined && x !== "");
  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) push([" "]);
    else if (tok === "(으)ㄹ" || tok === "을/ㄹ") push(["을", FINALS["ㄹ"]]);
    else if (tok === "(으)ㄴ" || tok === "은/ㄴ") push(["은", FINALS["ㄴ"]]);
    else if (tok === "는/은/ㄴ" || tok === "는/ㄴ") push(["는", "은", FINALS["ㄴ"]]);
    else if (tok === "(으)") push(["으", ""]);
    else if (/[\/()]/.test(tok)) return [];
    else push([tok.replace(/^[ㄹㄴㅂㅁ]/, (m) => FINALS[m])]);
    if (alts.length > 12) return [];
  }
  const out: string[] = [];
  for (const a of alts) {
    let v = a.join("");
    // эхний «을/은/는» мөн дэвсгэр үсэг болж залгагддаг
    const m = /^(을|은)(.*)$/.exec(v);
    const list = m ? [v, (m[1] === "을" ? FINALS["ㄹ"] : FINALS["ㄴ"]) + m[2]] : [v];
    for (const one of list) {
      const nfd = one.normalize("NFD");
      const core = nfd.replace(/\s/g, "");
      if (core.length >= 6 && !/^[\u110B][\u1161\u1165]/.test(core)) out.push(nfd);
    }
  }
  return [...new Set(out)];
}
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const refs: Ref[] = [];
const gIndex: { ref: number; keys: string[]; vars: RegExp[] }[] = [];
const wIndex = new Map<string, number>();

for (const book of BOOKS) {
  for (const row of book.order) {
    if (/^r\d/.test(row.id)) continue;
    const lesson = book.lessons[row.id];
    if (!lesson) continue;
    const kindOf = (key?: string) => lesson.parts?.find((p) => p.key === key)?.kind;
    const seenPart = new Map<string, number>();
    for (const st of lesson.stages) {
      if (st.kind === "story" && (lesson.parts ? kindOf(st.part) === "grammar" : /дүрэм/i.test(st.title ?? ""))) {
        for (const p of st.panels ?? []) {
          const title = String(p.title ?? "");
          const glyph = String(p.glyph ?? "");
          // гарчгийн солонгос хэсэг: «-는다고 해서 бол …» → «-는다고 해서»; «Утга: …» мэт бол glyph
          const head = title.split(/\sбол\s|:|—|\(|гэж|-г сана|-ийг/)[0];
          const sources = [HANGUL.test(head) ? head : "", /^[-…]|^명사|[-]/.test(glyph) && !/[·]/.test(glyph) ? glyph.replace(/^…[은는이가]?\s*/, "") : ""].filter(Boolean);
          const keys = [...new Set(sources.flatMap((x) => x.split(/\s\/\s|,/).flatMap(canon)))].filter((k) => k.length >= 1);
          if (keys.length === 0) continue;
          const part = lesson.parts ? (st.part ?? "") : "";
          const key = `${book.prefix}${row.id}#${part || "g"}`;
          let idx = seenPart.get(key + "|" + keys.join(","));
          if (idx === undefined) {
            idx = refs.length;
            refs.push({ t: "g", book: book.key, lesson: row.id, part, glyph, title, href: `${book.base}${row.id}${part ? `?p=${part}` : ""}`, key });
            seenPart.set(key + "|" + keys.join(","), idx);
          }
          const vars = sources.flatMap((x) => x.split(/\s\/\s|,/).flatMap(textVariants)).map((v) => new RegExp(esc(v).replace(/ /g, "\\s*")));
          gIndex.push({ ref: idx, keys, vars });
        }
      }
      if (st.kind === "cards" && (lesson.parts ? kindOf(st.part) === "words" : true)) {
        const part = lesson.parts ? (st.part ?? "") : "";
        let idx = -1;
        for (const item of st.items ?? []) {
          const big = String(item.big ?? "").trim();
          if (!big || big.length < 2 || !/[\uAC00-\uD7A3]/.test(big) || wIndex.has(big)) continue;
          if (idx < 0) {
            idx = refs.length;
            refs.push({ t: "w", book: book.key, lesson: row.id, part, glyph: "", title: String(st.title ?? "Шинэ үгс"), href: `${book.base}${row.id}${part ? `?p=${part}` : ""}`, key: `${book.prefix}${row.id}#${part || "w"}` });
          }
          wIndex.set(big, idx);
        }
      }
    }
  }
}

const dir = process.argv[2];
if (!dir) throw new Error("асуултын JSON хавтас өг");
const tests: Record<string, Record<string, number[]>> = {};
const stat = { q: 0, linked: 0, tag: 0, text: 0, word: 0 };
const used = new Set<number>();
const textHits = new Map<number, number>();
const pending: { tid: string; qNo: string; score: Map<number, number> }[] = [];
for (const file of fs.readdirSync(dir).filter((f) => /^K2\d{4}\.json$/.test(f)).sort()) {
  const rows = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as any[];
  for (const q of rows) {
    if (q.skill === "writing") continue;
    stat.q += 1;
    const note = q.tutor_note ?? {};
    const score = new Map<number, number>();
    const add = (i: number, w: number) => score.set(i, (score.get(i) ?? 0) + w);
    const words: string[] = (note.words ?? []).map((w: any) => String(w.zh ?? "").trim()).filter(Boolean);
    for (const w of words) {
      const isG = /^-|\/|^\(/.test(w);
      if (isG) {
        const keys = canon(w);
        for (const g of gIndex) {
          if (g.keys.some((k) => keys.some((x) => x === k || (Math.min(x.length, k.length) >= 3 && Math.abs(x.length - k.length) <= 1 && (x.startsWith(k) || k.startsWith(x)))))) {
            add(g.ref, 3);
            stat.tag += 1;
          }
        }
      } else if (wIndex.has(w)) {
        add(wIndex.get(w)!, 2);
        stat.word += 1;
      }
    }
    // Эх бичвэрт: зөвхөн зөв хариулт, эх, бичвэр (буруу сонголтын дүрмийг тооцохгүй)
    const right = (q.options ?? []).find((o: any) => o.key === q.correct_answer)?.text ?? "";
    const text = [q.stem ?? "", right, ...(note.transcript ?? []).map((l: any) => l.zh ?? "")].join("\n").normalize("NFD");
    for (const g of gIndex) {
      if (score.has(g.ref)) continue;
      // 1–2-р номын суурь дүрэм (-는 것, -십시오 …) бараг асуулт бүрд байдаг тул эх бичвэрээс хайхгүй
      if (refs[g.ref].book === "1" || refs[g.ref].book === "2") continue;
      if (g.vars.some((re) => re.test(text))) {
        add(g.ref, 1);
        textHits.set(g.ref, (textHits.get(g.ref) ?? 0) + 1);
      }
    }
    pending.push({ tid: file.replace(".json", ""), qNo: String(q.q_no), score });
  }
}
// Хэт олон асуултад таардаг (ялгах чадваргүй) хэлбэрийг эх бичвэрийн тулгалтаас хасна
const NOISY = 45;
for (const { tid, qNo, score } of pending) {
  for (const [i, w] of [...score.entries()]) {
    if (w === 1 && (textHits.get(i) ?? 0) > NOISY) score.delete(i);
    else if (w === 1) stat.text += 1;
  }
  const top = [...score.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 5).map(([i]) => i);
  if (top.length) {
    (tests[tid] ??= {})[qNo] = top;
    stat.linked += 1;
    top.forEach((i) => used.add(i));
  }
}
// хэрэглэгдсэн ref-үүдийг л үлдээж дугаарыг шахна
const remap = new Map<number, number>();
const kept: Ref[] = [];
[...used].sort((a, b) => a - b).forEach((i) => {
  remap.set(i, kept.length);
  kept.push(refs[i]);
});
for (const t of Object.values(tests)) for (const k of Object.keys(t)) t[k] = t[k].map((i) => remap.get(i)!);
fs.writeFileSync("content/topik-prep/links.json", JSON.stringify({ refs: kept, tests }));
if (process.env.AUDIT) fs.writeFileSync("/tmp/audit.json", JSON.stringify({ refs: kept, tests }));
console.log(stat, "refs", kept.length, "grammar parts", gIndex.length, "words", wIndex.size);
if (process.argv[3]) {
  const [tid, qn] = process.argv[3].split(":");
  console.log((tests[tid]?.[qn] ?? []).map((i) => kept[i]));
}
