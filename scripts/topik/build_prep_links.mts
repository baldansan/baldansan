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
const HOMONYMS = new Set(["역사", "가사", "달다", "가구", "내리다", "바람", "지방", "떠오르다", "지각", "보수", "호박", "쓰다", "부치다", "걸리다", "알아보다", "깨지다", "전원", "싸다", "시각", "의사", "지원하다", "개봉하다", "올리다", "익히다", "배", "눈", "말", "차", "밤", "다리", "타다", "들다", "맞다", "감다", "짓다", "풀다", "세다", "쌓다", "기사", "사과", "인상", "부정", "연기", "이상", "사고", "수도", "경기", "조사", "대출"]);
const stems = (x: string) => new Set((x.match(/[А-Яа-яӨөҮүЁё]{3,}/g) ?? []).map((w) => w.slice(0, 4).toLowerCase()));
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const refs: Ref[] = [];
const gIndex: { ref: number; keys: string[]; vars: RegExp[]; nfc?: boolean }[] = [];

/** «-을까 / -ㄹ까 봐요», «-은 / -ㄴ 적이 있다» мэт: сүүлийн хувилбарын үлдэгдэл үгсийг өмнөх хувилбаруудад залгана. */
function splitAlts(source: string): string[] {
  const parts = source.split(/\s\/\s|,/).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return parts;
  const last = parts[parts.length - 1].split(/\s+/);
  if (last.length < 2) return parts;
  const tail = last.slice(1).join(" ");
  return parts.map((x, i) => (i < parts.length - 1 && !/\s/.test(x) ? `${x} ${tail}` : x));
}

/** Шошгын хэлбэр номын гарчгаас цаг, төгсгөлөөрөө л зөрдөг тохиолдлыг гараар тулгасан (шошго → номын түлхүүр). */
const TAG_ALIAS: [RegExp, string][] = [
  [/ㄹ 만큼$/, "ㄴ만큼"], // 3B-13 만큼 (хэмжээ)
  [/모양이다/, "ㄴ모양이"], // 4B-15 -는 모양이다
  [/것 같다/, "ㄹ것같"], // 2-20 -을 것 같다
  [/^-?(는|ㄴ)?다면$/, "ㄴ다면"], // 4B-13 -는다면
  [/기 때문이다/, "기때문에"], // 2-14 -기 때문에
  [/에 달려 있다/, "느냐에달려있"], // 6-B3
  [/뿐이다$|ㄹ 뿐$/, "뿐"], // 3A-3 뿐
  [/척하다/, "ㄴ데도ㄴ척하"], // 5B-6
];

/**
 * Эх бичвэрээс хайхад гараар нягталсан засвар (2026-12-17 шалгалт):
 *   null  = эх бичвэрээс огт хайхгүй (өөр утгатай хэлбэртэй андуурагддаг)
 *   RegExp = энгийн (NFC) бичвэр дээр энэ хэлбэрээр хайна
 */
const TEXT_OVERRIDE: Record<string, RegExp | null> = {
  "6-a1#g": /[가-힣]다고 해서[^.?!\n]{0,40}(아니|않|없|못)/, // -는다고 해서 … 아니다 («…гээд заавал … биш»); «…гэж сонсоод» утга биш
  "3a-6#g4": /(한|은|본|낸|된|온|준|진|친|른|운) 결과[ ,]/, // -(으)ㄴ 결과: «이런 결과가», «…하는 결과를» биш
  "6-a10#g": null,
  "6-b4#g": null, // -는 만큼 (шалтгаан): «원하는 만큼» (хэмжээ)-тэй андуурна // -는 한 -을 것이다
  "4b-20#g3": null, // -는 한: «-기는 한데», «…하는 한국» гэх мэттэй андуурна
  "4a-4#g1": /(?<![다라자냐])고 해서/, // «-다고 해서» бол өөр дүрэм
  "4a-4#g2": /(?<![다라자냐])고 해서/,
  "3b-14#g2": null, // -는다고 (шалтгаан): дам ярианы -는다고-оос ялгах боломжгүй
  "4b-14#g1": null, // -을걸(요) таамаг: харамслын «-았을걸»-тай андуурна
  "4a-8#g1": null, // -는 대로 «яг тэгж»: «…-магц» утгатай -는 대로-той андуурна
  "3b-13#g3": null, // -은 다음에: «그건 다음에», «색깔은 다음에»
  "4b-18#g2": null, // -고 보면: «-라고 보장»
  "4b-18#g1": /(?<!려)고 보니/,
  "3b-13#g1": null, // 만큼: «그만큼» гэх мэт маш түгээмэл
  "4b-12#g1": null, // -나요/-은가요: суурь асуух хэлбэр, бараг яриа бүрд
  "3b-11#g1": null, // -기 위해: маш түгээмэл
  "4b-11#g1": null, // 에 따라: маш түгээмэл
};
const wIndex = new Map<string, number>();
const wHint = new Map<string, string>();
const auditWord = new Map<string, string>();

for (const book of BOOKS) {
  for (const row of book.order) {
    if (/^r\d/.test(row.id)) continue;
    const lesson = book.lessons[row.id];
    if (!lesson) continue;
    const kindOf = (key?: string) => lesson.parts?.find((p) => p.key === key)?.kind;
    const seenPart = new Map<string, number>();
    for (const st of lesson.stages) {
      if (st.kind === "story" && (lesson.parts ? kindOf(st.part) === "grammar" : /дүрэм/i.test(st.title ?? ""))) {
        // 5–6-р ном: хичээл бүр нэг гол хэлбэртэй, эхний самбар нь тэр. Дараагийн самбарууд (залгах арга, өөр дүрэмтэй жиших) холбоос болохгүй.
        const mainOnly = book.key === "5a" || book.key === "5b" || book.key === "6";
        for (const p of mainOnly ? (st.panels ?? []).slice(0, 1) : (st.panels ?? [])) {
          const title = String(p.title ?? "");
          const glyph = String(p.glyph ?? "");
          // гарчгийн солонгос хэсэг: «-는다고 해서 бол …» → «-는다고 해서»; «Утга: …» мэт бол glyph
          // Өөр хичээлийн дүрэмтэй харьцуулсан, анхааруулсан самбар нь тэр дүрмийг заадаг хэсэг биш — холбохгүй.
          if (/харьцуул|ялгаа|ялгах|юугаараа өөр|Анхаарах|хориг|≠|Андуурч/.test(title) || /≠|↔|→|받침/.test(glyph)) continue;
          const head = title.split(/\sбол\s|:|—|\s\(|гэж|-г сана|-ийг/)[0];
          const sources = [HANGUL.test(head) ? head : "", /^[-…]/.test(glyph) && !/[·]/.test(glyph) ? glyph.replace(/^…[은는이가]?\s*/, "") : ""].filter(Boolean);
          const alts = sources.flatMap((x) => splitAlts(x));
          const keys = [...new Set(alts.flatMap(canon))].filter((k) => k.length >= 1);
          if (keys.length === 0) continue;
          const part = lesson.parts ? (st.part ?? "") : "";
          const key = `${book.prefix}${row.id}#${part || "g"}`;
          let idx = seenPart.get(key + "|" + keys.join(","));
          if (idx === undefined) {
            idx = refs.length;
            refs.push({ t: "g", book: book.key, lesson: row.id, part, glyph, title, href: `${book.base}${row.id}${part ? `?p=${part}` : ""}`, key });
            seenPart.set(key + "|" + keys.join(","), idx);
          }
          const override = TEXT_OVERRIDE[`${book.key}-${row.id}#${part}`];
          const vars = override === null ? [] : override ? [override] : alts.flatMap(textVariants).map((v) => new RegExp(esc(v).replace(/ /g, "\\s*")));
          gIndex.push({ ref: idx, keys, vars, nfc: Boolean(override) });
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
          wHint.set(big, String(item.hint ?? ""));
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
const auditTag = new Map<string, number>();
const unmatched = new Map<string, number>();
const auditText = new Map<number, string[]>();
const pending: { tid: string; qNo: string; score: Map<number, number> }[] = [];
for (const file of fs.readdirSync(dir).filter((f) => /^K2\d{4}\.json$/.test(f)).sort()) {
  const rows = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as any[];
  for (const q of rows) {
    if (q.skill === "writing") continue;
    stat.q += 1;
    const note = q.tutor_note ?? {};
    const score = new Map<number, number>();
    const add = (i: number, w: number) => score.set(i, (score.get(i) ?? 0) + w);
    const rightText = (q.options ?? []).find((o: any) => o.key === q.correct_answer)?.text ?? "";
    const mainText = [q.stem ?? "", rightText, ...(note.transcript ?? []).map((l: any) => l.zh ?? "")].join("\n").normalize("NFD");
    const wrongText = (q.options ?? []).filter((o: any) => o.key !== q.correct_answer).map((o: any) => o.text ?? "").join("\n").normalize("NFD");
    const words: string[] = (note.words ?? []).map((w: any) => String(w.zh ?? "").trim()).filter(Boolean);
    for (const w of words) {
      const isG = /^-|\/|^\(/.test(w);
      if (isG) {
        const keys = [...canon(w).map((k) => (k === "고나서" ? "고나" : k)), ...TAG_ALIAS.filter(([re]) => re.test(w)).map(([, key]) => key)];
        const gloss = String((note.words ?? []).find((x: any) => String(x.zh ?? "").trim() === w)?.mn ?? "");
        let matched = false;
        // Шошго нь зөвхөн БУРУУ сонголтод байгаа дүрэм бол (зөв хариулт, эхэд байхгүй) холбохгүй.
        const tagVars = textVariants(w).map((v) => new RegExp(esc(v).replace(/ /g, "\\s*")));
        const lit = w.replace(/^-|\(으\)|\(이\)/g, "").trim();
        const litOnlyWrong = /^[\uAC00-\uD7A3]{2,}$/.test(lit) && wrongText.includes(lit.normalize("NFD")) && !mainText.includes(lit.normalize("NFD"));
        if (litOnlyWrong || (tagVars.length > 0 && !tagVars.some((re) => re.test(mainText)) && tagVars.some((re) => re.test(wrongText)))) {
          auditTag.set(`(буруу сонголтын дүрэм, алгассан) ${w}`, (auditTag.get(`(буруу сонголтын дүрэм, алгассан) ${w}`) ?? 0) + 1);
          continue;
        }
        for (const g of gIndex) {
          const where = `${refs[g.ref].book}-${refs[g.ref].lesson}`;
          // Ижил бичлэгтэй, өөр утгатай дүрмийг Тэмээ багшийн монгол тайлбараар ялгана (гараар нягталсан).
          if (/거든/.test(w) && (/бол|вал|вэл/.test(gloss) ? where !== "3b-11" : where !== "3a-9")) continue;
          if (/^-?(\(으\))?[ㄴ은] 지$/.test(w) && where !== "2-18") continue; // «…-аас хойш»; -는지 (асуулт) биш
          if (/^-?(는|ㄴ|은)지$/.test(w) && where !== "4a-2") continue;
          if (/대로/.test(w) && /даруй|магц/.test(gloss)) continue; // «…-магц» утгыг номын 4A-8 заадаггүй
          if (/^-?(\(으\))?ㄹ까$/.test(w) && where !== "1-10") continue;
          if (/^-?(는|ㄴ)?다면$/.test(w) && where !== "4b-13") continue; // -는다면서 (4A-1) биш
          if (g.keys.some((k) => keys.some((x) => x === k || (Math.min(x.length, k.length) >= 3 && Math.abs(x.length - k.length) <= 1 && (x.startsWith(k) || k.startsWith(x)))))) {
            score.set(g.ref, 10);
            matched = true;
            stat.tag += 1;
            const k = `${w}  =>  ${refs[g.ref].book}-${refs[g.ref].lesson} ${refs[g.ref].title}`;
            auditTag.set(k, (auditTag.get(k) ?? 0) + 1);
          }
        }
        if (!matched) unmatched.set(w, (unmatched.get(w) ?? 0) + 1);
      } else if (wIndex.has(w)) {
        // Олон утгатай үг: Тэмээ багшийн тайлбарын утга номын хичээлийн утгатай таарахгүй бол холбохгүй (гараар нягталсан жагсаалт).
        if (HOMONYMS.has(w)) {
          const gl0 = String((note.words ?? []).find((x: any) => String(x.zh ?? "").trim() === w)?.mn ?? "");
          const a0 = stems(gl0);
          if (![...stems(wHint.get(w) ?? "")].some((x) => a0.has(x))) continue;
        }
        add(wIndex.get(w)!, 2);
        const gl = String((note.words ?? []).find((x: any) => String(x.zh ?? "").trim() === w)?.mn ?? "");
        auditWord.set(`${w}|${gl}`, `${gl}  <>  ${wHint.get(w)}`);
        stat.word += 1;
      }
    }
    // Эх бичвэрт: зөвхөн зөв хариулт, эх, бичвэр (буруу сонголтын дүрмийг тооцохгүй)
    const right = (q.options ?? []).find((o: any) => o.key === q.correct_answer)?.text ?? "";
    const textNfc = [q.stem ?? "", right, ...(note.transcript ?? []).map((l: any) => l.zh ?? "")].join("\n");
    const text = textNfc.normalize("NFD");
    for (const g of gIndex) {
      if (score.has(g.ref)) continue;
      // 1–2-р номын суурь дүрэм (-는 것, -십시오 …) бараг асуулт бүрд байдаг тул эх бичвэрээс хайхгүй
      if (refs[g.ref].book === "1" || refs[g.ref].book === "2") continue;
      const hay = g.nfc ? textNfc : text;
      if (g.vars.some((re) => re.test(hay))) {
        add(g.ref, 1);
        textHits.set(g.ref, (textHits.get(g.ref) ?? 0) + 1);
        const re = g.vars.find((x) => x.test(hay))!;
        const m = re.exec(hay)!;
        const list = auditText.get(g.ref) ?? [];
        if (list.length < 6) list.push(hay.slice(Math.max(0, m.index - 14), m.index + m[0].length + 8).normalize("NFC").replace(/\n/g, " "));
        auditText.set(g.ref, list);
      }
    }
    pending.push({ tid: file.replace(".json", ""), qNo: String(q.q_no), score });
  }
}
// Хэт олон асуултад таардаг (ялгах чадваргүй) хэлбэрийг эх бичвэрийн тулгалтаас хасна
const NOISY = 45;
for (const { tid, qNo, score } of pending) {
  for (const [i, w] of [...score.entries()]) {
    if (w === 1 && refs[i].t === "g" && (textHits.get(i) ?? 0) > NOISY) score.delete(i);
    else if (w === 1) stat.text += 1;
  }
  const top = [...score.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 5);
  if (top.length) {
    // [ref, хүч]: 1 = эх бичвэрээс таньсан (сул), 2 = үг, 3 = Тэмээ багшийн шошго (баттай)
    (tests[tid] ??= {})[qNo] = top.flatMap(([i, w]) => [i, w >= 10 ? 3 : w >= 2 ? 2 : 1]);
    stat.linked += 1;
    top.forEach(([i]) => used.add(i));
  }
}
// хэрэглэгдсэн ref-үүдийг л үлдээж дугаарыг шахна
const remap = new Map<number, number>();
const kept: Ref[] = [];
[...used].sort((a, b) => a - b).forEach((i) => {
  remap.set(i, kept.length);
  kept.push(refs[i]);
});
for (const t of Object.values(tests)) for (const k of Object.keys(t)) t[k] = t[k].map((v, n) => (n % 2 === 0 ? remap.get(v)! : v));
fs.writeFileSync("content/topik-prep/links.json", JSON.stringify({ refs: kept, tests }));
if (process.env.AUDIT) {
  const lines = ["== TAG"];
  for (const [k, n] of [...auditTag.entries()].sort()) lines.push(`${n}  ${k}`);
  lines.push("== WORDS");
  for (const [k, v] of auditWord) lines.push(`${k}: ${v}`);
  lines.push("== UNMATCHED TAGS");
  for (const [k, n] of [...unmatched.entries()].sort((a, b) => b[1] - a[1])) lines.push(`${n}  ${k}`);
  lines.push("== TEXT");
  for (const [i, list] of auditText) lines.push(`${textHits.get(i)}  [${refs[i].book}-${refs[i].lesson} ${refs[i].part}] ${refs[i].title} | ${refs[i].glyph}\n      ${list.join("\n      ")}`);
  fs.writeFileSync("/tmp/audit.txt", lines.join("\n"));
}
console.log(stat, "refs", kept.length, "grammar parts", gIndex.length, "words", wIndex.size);
if (process.argv[3]) {
  const [tid, qn] = process.argv[3].split(":");
  console.log((tests[tid]?.[qn] ?? []).filter((_, n) => n % 2 === 0).map((i) => kept[i]));
}
