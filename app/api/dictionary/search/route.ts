import { createClient } from "@supabase/supabase-js";
import { hasServerSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const WORD_SELECT =
  "id, simplified, traditional, pinyin, pos, radical, frequency, hsk_level, hsk_old, meaning_en, meaning_mn, example_zh, example_pinyin, example_mn";

const MAX_RESULTS = 30;

function searchClient() {
  if (!hasServerSupabaseConfig) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

/** PostgREST .or() breaks on commas/parens — strip them plus wildcards. */
function sanitizeQuery(raw: string): string {
  return raw.replace(/[,()%_*\\]/g, " ").replace(/\s+/g, " ").trim();
}

const HAS_CJK = /[㐀-鿿豈-﫿]/;
const HAS_CYRILLIC = /[Ѐ-ӿ]/;

/** Build the .or() filter based on the script of the query. */
function buildOrFilter(q: string): string {
  const like = `%${q}%`;
  if (HAS_CJK.test(q)) {
    return [
      `simplified.ilike.${like}`,
      `traditional.ilike.${like}`,
      `example_zh.ilike.${like}`,
    ].join(",");
  }
  if (HAS_CYRILLIC.test(q)) {
    return [`meaning_mn.ilike.${like}`].join(",");
  }
  // Latin: pinyin (with tone marks), toneless sort key, English meaning
  return [
    `pinyin.ilike.${like}`,
    `pinyin_sort_key.ilike.${like}`,
    `meaning_en.ilike.${like}`,
  ].join(",");
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = sanitizeQuery(searchParams.get("q") ?? "");
    const radical = sanitizeQuery(searchParams.get("radical") ?? "");
    // ?limit=8 — нүүрний хурдан хайлт (dropdown) цөөн мөр авна.
    const limitRaw = Number(searchParams.get("limit"));
    const limit =
      Number.isFinite(limitRaw) && limitRaw > 0
        ? Math.min(MAX_RESULTS, Math.floor(limitRaw))
        : MAX_RESULTS;

    if (q.length < 1 && radical.length < 1) {
      return Response.json({ query: q, results: [] });
    }

    const supabase = searchClient();
    if (!supabase) {
      return Response.json(
        { error: "Supabase тохиргоо байхгүй." },
        { status: 503 }
      );
    }

    // Язгуураар үзэх горим: ?radical=氵 — тухайн язгууртай үгс
    if (radical.length >= 1 && q.length < 1) {
      const { data, error } = await supabase
        .from("hsk_words")
        .select(WORD_SELECT)
        .eq("radical", radical)
        .order("frequency", { ascending: true, nullsFirst: false })
        .limit(60);
      if (error) {
        return Response.json({ error: error.message }, { status: 500 });
      }
      return ok({ query: "", radical, results: data ?? [] });
    }

    const cjk = HAS_CJK.test(q);
    const latin = !cjk && !HAS_CYRILLIC.test(q);
    const cjkCount = cjk ? Array.from(q).filter((c) => HAS_CJK.test(c)).length : 0;

    // Өгүүлбэр буулгасан бол (5+ ханз, тэр чигээрээ толинд байхгүй) үгээр задална.
    if (cjkCount >= 5) {
      const seg = await segmentSentence(supabase, q);
      if (seg && seg.length > 0) return ok({ query: q, results: seg.slice(0, MAX_RESULTS), segmented: true });
    }

    // HSK, лексикон, латинаар бичсэн монгол үгийн хайлтыг зэрэг явуулна (хурд).
    const [hsk, lexAll, mnHsk] = await Promise.all([
      searchHsk(supabase, q, cjk),
      searchLexicon(supabase, q, MAX_RESULTS, new Set()),
      latin ? searchLatinMongolian(supabase, q) : Promise.resolve(null),
    ]);
    if (hsk.error) {
      return Response.json({ error: hsk.error }, { status: 500 });
    }

    const top: Word[] = hsk.rows.slice(0, limit);
    const have = new Set(top.map((w) => w.simplified));
    let lex: Word[] = lexAll.filter((w) => !have.has(w.simplified));

    // Лексиконоос (жишээ нь зайгүй пиньинь «nihao»-гоор) олдсон үг HSK-д байвал HSK бичлэгээр солино.
    if (lex.length > 0) {
      const names = Array.from(new Set(lex.map((w) => w.simplified))).slice(0, 40);
      const { data: up } = await supabase.from("hsk_words").select(WORD_SELECT).in("simplified", names);
      if (up && up.length > 0) {
        const byName = new Map<string, Word>();
        for (const r of up as Word[]) if (!byName.has(r.simplified)) byName.set(r.simplified, r);
        const seen = new Set<string>();
        lex = lex
          .map((w) => byName.get(w.simplified) ?? w)
          .filter((w) => (seen.has(w.simplified + w.id) ? false : (seen.add(w.simplified + w.id), true)));
        lex = [...lex.filter((w) => w.id > 0), ...lex.filter((w) => w.id < 0)];
      }
    }

    let combined: Word[] = [...top, ...lex];

    // Латинаар бичсэн монгол үг («surah» → «сурах»): яг таарсан пиньинь/англи утгын дараа оруулна.
    // Латинаар бичсэн монгол үг («surah» → «сурах»): яг таарсан пиньинь байхгүй бол эхэнд гаргана.
    let translit: string | undefined;
    if (latin) {
      const lq = q.toLowerCase();
      const plain = lq.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zü]/g, "");
      const pinyinExact = combined.filter((w) => {
        const pp = (w.pinyin ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zü]/g, "");
        return pp === plain;
      });
      const enExact = combined.filter((w) => !pinyinExact.includes(w) && matchRank(w.meaning_en, lq, true) === 0);
      const rest = combined.filter((w) => !pinyinExact.includes(w) && !enExact.includes(w));
      let mnWords: Word[] = [];
      if (mnHsk && mnHsk.words.length > 0) {
        translit = mnHsk.cyr;
        mnWords = mnHsk.words;
        if (mnWords.length < 6) {
          const more = await lexiconExactMongolian(supabase, mnHsk.cyr, new Set(mnWords.map((w) => w.simplified)));
          mnWords = [...mnWords, ...more];
        }
      }
      const seen = new Set<number>();
      combined = [...pinyinExact, ...mnWords, ...enExact, ...rest].filter((w) =>
        seen.has(w.id) ? false : (seen.add(w.id), true)
      );
    }

    // Юу ч олдоогүй ханзан хайлтыг (3–4 ханз) үгээр задалж үзнэ.
    if (combined.length === 0 && cjkCount >= 2) {
      const seg = await segmentSentence(supabase, q);
      if (seg && seg.length > 0) return ok({ query: q, results: seg.slice(0, MAX_RESULTS), segmented: true });
    }

    return ok({ query: q, results: combined.slice(0, limit), ...(translit ? { translit } : {}) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Хайлтад алдаа гарлаа";
    return Response.json({ error: message }, { status: 500 });
  }
}

type Word = {
  id: number; simplified: string; traditional: string | null; pinyin: string | null;
  pos: unknown; radical: string | null; frequency: number | null; hsk_level: unknown; hsk_old: unknown;
  meaning_en: string | null; meaning_mn: string | null;
  example_zh: string | null; example_pinyin: string | null; example_mn: string | null;
  lexicon?: boolean;
};

type Db = NonNullable<ReturnType<typeof searchClient>>;

/** Толины өгөгдөл ховор өөрчлөгддөг тул ижил хайлтыг CDN дээр 1 цаг хадгална. */
function ok(body: unknown) {
  return Response.json(body, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}

/** HSK үгс: ханзан хайлтад үгэнд нь орсон нь жишээ өгүүлбэрт орсноос дээр гарна. */
async function searchHsk(supabase: Db, q: string, cjk: boolean): Promise<{ rows: Word[]; error: string | null }> {
  const base = () =>
    supabase.from("hsk_words").select(WORD_SELECT).order("frequency", { ascending: true, nullsFirst: false });
  if (!cjk) {
    const { data, error } = await base().or(buildOrFilter(q)).limit(MAX_RESULTS);
    if (error) return { rows: [], error: error.message };
    const rows = (data ?? []) as Word[];
    const lower = q.toLowerCase();
    rows.sort((a, b) => {
      const ea = a.simplified === q || (a.pinyin ?? "").toLowerCase() === lower ? 0 : 1;
      const eb = b.simplified === q || (b.pinyin ?? "").toLowerCase() === lower ? 0 : 1;
      if (ea !== eb) return ea - eb;
      return (a.frequency ?? 999999) - (b.frequency ?? 999999);
    });
    return { rows, error: null };
  }
  const like = `%${q}%`;
  const [inWord, inExample] = await Promise.all([
    base().or(`simplified.ilike.${like},traditional.ilike.${like}`).limit(MAX_RESULTS),
    base().ilike("example_zh", like).limit(10),
  ]);
  if (inWord.error) return { rows: [], error: inWord.error.message };
  const seen = new Set<number>();
  const rows: Word[] = [];
  for (const r of [...((inWord.data ?? []) as Word[]), ...((inExample.data ?? []) as Word[])]) {
    if (!seen.has(r.id)) { seen.add(r.id); rows.push(r); }
  }
  const rank = (w: Word) =>
    w.simplified === q ? 0 : w.simplified.startsWith(q) ? 1 : w.simplified.includes(q) || (w.traditional ?? "").includes(q) ? 2 : 3;
  rows.sort((a, b) => rank(a) - rank(b) || (a.frequency ?? 999999) - (b.frequency ?? 999999));
  return { rows, error: null };
}

/** Латин үсгээр бичсэн монгол үгийг кирилл рүү буулгана: «surah» → сурах, «uzeh» → үзэх. */
function latinToCyrillic(raw: string): string[] {
  const s = raw.toLowerCase().trim();
  if (s.length < 2 || /[^a-zöü' -]/.test(s)) return [];
  const build = (front: boolean) => {
    let t = s.replace(/ö/g, "ө").replace(/ü/g, "ү").replace(/'/g, "ь");
    const pairs: [RegExp, string][] = [
      [/sh/g, "ш"], [/ch/g, "ч"], [/ts/g, "ц"], [/kh/g, "х"], [/ya/g, "я"], [/yo/g, "ё"], [/yu/g, front ? "ю" : "ю"],
      [/ye/g, "е"], [/ii/g, "ий"], [/([aeou])i/g, "$1й"], [/a/g, "а"], [/b/g, "б"], [/v/g, "в"], [/w/g, "в"],
      [/g/g, "г"], [/d/g, "д"], [/e/g, "э"], [/j/g, "ж"], [/z/g, "з"], [/i/g, "и"], [/y/g, "ы"], [/k/g, "к"],
      [/l/g, "л"], [/m/g, "м"], [/n/g, "н"], [/o/g, front ? "ө" : "о"], [/p/g, "п"], [/r/g, "р"], [/s/g, "с"],
      [/t/g, "т"], [/u/g, front ? "ү" : "у"], [/f/g, "ф"], [/h/g, "х"], [/x/g, "х"], [/c/g, "ц"], [/q/g, "к"],
    ];
    for (const [re, to] of pairs) t = t.replace(re, to);
    return t.replace(/([аоуэөүи])э/g, "$1э");
  };
  // Эгшиг зохицох ёс: «a» орсон бол эр үг (у, о), «e» орсон бол эм үг (ү, ө); эс бөгөөс хоёуланг нь үзнэ.
  const forms = /a/.test(s) ? [build(false)] : /e/.test(s) ? [build(true)] : [build(false), build(true)];
  return Array.from(new Set(forms)).filter((v) => !/[a-z]/.test(v));
}

function mnSegRank(text: string | null, v: string): number {
  if (!text) return 9;
  const t = text.toLowerCase();
  const segs = t.split(/\s*[;,/]\s*/).map((x) => x.trim()).filter(Boolean);
  if (segs[0] === v) return 0;
  if (segs.includes(v)) return 1;
  const fine = t.split(/\s*[;,/()]\s*/).map((x) => x.trim()).filter(Boolean);
  if (fine.includes(v)) return 2;
  if (segs.some((x) => x.startsWith(v + " "))) return 3;
  return 9;
}

async function searchLatinMongolian(supabase: Db, q: string): Promise<{ words: Word[]; cyr: string } | null> {
  const variants = latinToCyrillic(q);
  if (variants.length === 0) return null;
  const runs = await Promise.all(
    variants.map(async (v) => {
      const { data } = await supabase.from("hsk_words").select(WORD_SELECT).ilike("meaning_mn", `%${v}%`)
        .order("frequency", { ascending: true, nullsFirst: false }).limit(60);
      const words = ((data ?? []) as Word[])
        .filter((w) => mnSegRank(w.meaning_mn, v) <= 3)
        .sort((a, b) => mnSegRank(a.meaning_mn, v) - mnSegRank(b.meaning_mn, v));
      return { words: words.slice(0, 12), cyr: v };
    })
  );
  runs.sort((a, b) => b.words.length - a.words.length);
  return runs[0] && runs[0].words.length > 0 ? runs[0] : null;
}

/** Лексиконоос утга нь яг энэ монгол үгээр эхэлсэн/тэнцсэн бичлэгүүд (цөөн загвар — хурдан). */
async function lexiconExactMongolian(supabase: Db, v: string, skip: Set<string>): Promise<Word[]> {
  try {
    const filter = [`${v}`, `${v}; %`].map((pat) => `meaning_mn.ilike."${pat}"`).join(",");
    const { data } = await supabase.from("dictionary_lexicon").select(LEX_SELECT).or(filter).limit(20);
    return ((data ?? []) as unknown as LexRow[])
      .sort((a, b) => (a.kind === "word" ? 0 : 1) - (b.kind === "word" ? 0 : 1) || a.simplified.length - b.simplified.length)
      .map(lexToWord)
      .filter((w) => !skip.has(w.simplified))
      .slice(0, 8);
  } catch {
    return [];
  }
}

function lexToWord(r: LexRow): Word {
  return {
    id: -r.id, simplified: r.simplified, traditional: r.traditional, pinyin: r.pinyin,
    pos: null, radical: null, frequency: null, hsk_level: null, hsk_old: null,
    meaning_en: r.english, meaning_mn: r.meaning_mn,
    example_zh: null, example_pinyin: null, example_mn: null, lexicon: true,
  };
}

/** Өгүүлбэрийг толинд байгаа хамгийн урт үгээр нь зүүнээс баруун тийш задална. */
async function segmentSentence(supabase: Db, q: string): Promise<Word[] | null> {
  const chars = Array.from(q).slice(0, 40);
  const MAXW = 4;
  const subs = new Set<string>();
  for (let i = 0; i < chars.length; i++) {
    for (let n = 1; n <= MAXW && i + n <= chars.length; n++) {
      const sub = chars.slice(i, i + n).join("");
      if (Array.from(sub).every((c) => HAS_CJK.test(c))) subs.add(sub);
    }
  }
  const whole = chars.join("");
  if (chars.length <= 8) subs.add(whole);
  const list = Array.from(subs);
  if (list.length === 0) return null;
  const chunks: string[][] = [];
  for (let i = 0; i < list.length; i += 80) chunks.push(list.slice(i, i + 80));
  try {
    const parts = await Promise.all(
      chunks.flatMap((c) => [
        supabase.from("hsk_words").select(WORD_SELECT).in("simplified", c).limit(400),
        supabase.from("dictionary_lexicon").select(LEX_SELECT).in("simplified", c).limit(800),
      ])
    );
    const dict = new Map<string, Word>();
    parts.forEach((part, idx) => {
      if (idx % 2 === 0) {
        for (const r of (part.data ?? []) as unknown as Word[]) if (!dict.has(r.simplified) || (dict.get(r.simplified)!.id < 0)) dict.set(r.simplified, r);
      }
    });
    parts.forEach((part, idx) => {
      if (idx % 2 === 1) {
        const rows = ((part.data ?? []) as unknown as LexRow[]).slice().sort(
          (a, b) => (a.kind === "word" ? 0 : 1) - (b.kind === "word" ? 0 : 1) || (a.meaning_mn ? 0 : 1) - (b.meaning_mn ? 0 : 1)
        );
        for (const r of rows) if (!dict.has(r.simplified)) dict.set(r.simplified, lexToWord(r));
      }
    });
    // Тэр чигээрээ үг бол задлахгүй — энгийн хайлт руу буцна.
    if (dict.has(whole) && Array.from(whole).every((c) => HAS_CJK.test(c))) return null;
    const out: Word[] = [];
    const seen = new Set<string>();
    let i = 0;
    while (i < chars.length) {
      let hit: Word | null = null;
      let len = 1;
      for (let n = Math.min(MAXW, chars.length - i); n >= 1; n--) {
        const w = dict.get(chars.slice(i, i + n).join(""));
        if (w) { hit = w; len = n; break; }
      }
      if (hit && !seen.has(hit.simplified)) { seen.add(hit.simplified); out.push(hit); }
      i += len;
    }
    return out.length >= 2 ? out : null;
  } catch {
    return null;
  }
}

type LexRow = {
  id: number; simplified: string; traditional: string | null; pinyin: string;
  english: string; kind: string; meaning_mn: string | null; mn_status: string;
};

const LEX_SELECT = "id, simplified, traditional, pinyin, english, kind, meaning_mn, mn_status";

/** «a; b / c» маягийн утгыг хэсэг болгож, хайлттай яг таарч буйг эхэнд гаргана. */
function matchRank(text: string | null, q: string, plainEn: boolean): number {
  if (!text) return 3;
  const t = text.toLowerCase();
  const segs = t.split(/\s*[;/]\s*/);
  for (const sg of segs) {
    const x = plainEn ? sg.replace(/^(to|a|an|the)\s+/, "").replace(/\s*\(.*?\)\s*/g, "") : sg;
    if (x === q || sg === q) return 0;
  }
  if (segs.some((sg) => sg.startsWith(q))) return 1;
  if (new RegExp(`(^|[^\\p{L}])${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(t)) return 2;
  return 3;
}

async function searchLexicon(supabase: Db, q: string, room: number, skip: Set<string>): Promise<Word[]> {
  try {
    const lq = q.toLowerCase();
    const col = () => supabase.from("dictionary_lexicon").select(LEX_SELECT);
    const tasks: PromiseLike<{ data: LexRow[] | null }>[] = [];
    let rankOf: (r: LexRow) => number;

    if (HAS_CJK.test(q)) {
      tasks.push(col().eq("simplified", q).limit(10));
      tasks.push(col().ilike("simplified", `${q}%`).limit(60));
      tasks.push(col().ilike("simplified", `%${q}%`).limit(60));
      rankOf = (r) => (r.simplified === q ? 0 : r.simplified.startsWith(q) ? 1 : 2);
    } else if (HAS_CYRILLIC.test(q)) {
      tasks.push(col().ilike("meaning_mn", q).limit(30));
      tasks.push(col().ilike("meaning_mn", `${q}; %`).limit(30));
      tasks.push(col().ilike("meaning_mn", `%; ${q}`).limit(30));
      tasks.push(col().ilike("meaning_mn", `%; ${q}; %`).limit(30));
      tasks.push(col().ilike("meaning_mn", `${q}%`).limit(40));
      tasks.push(col().ilike("meaning_mn", `%${q}%`).limit(60));
      rankOf = (r) => matchRank(r.meaning_mn, lq, false);
    } else {
      // Латин: англи утга ЭСВЭЛ пиньинь (тон тэмдэгтэй / тоотой / тоногүй)
      const plain = lq
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9üv]/g, "");
      const hasTone = /[1-5]/.test(plain);
      const pq = plain.replace(/v/g, "ü");
      if (plain) {
        if (hasTone) {
          const spaced = lq.replace(/(\d)(?=[a-z])/g, "$1 ").trim();
          tasks.push(col().ilike("pinyin_num", `${spaced}%`).limit(40));
        } else {
          tasks.push(col().eq("pinyin_plain", plain).limit(30));
          if (pq !== plain) tasks.push(col().eq("pinyin_plain", pq).limit(30));
          tasks.push(col().ilike("pinyin_plain", `${plain}%`).limit(40));
        }
      }
      tasks.push(col().ilike("pinyin", `${lq}%`).limit(30));
      tasks.push(col().ilike("english", q).limit(30));
      tasks.push(col().ilike("english", `to ${q}`).limit(30));
      tasks.push(col().ilike("english", `${q} / %`).limit(30));
      tasks.push(col().ilike("english", `to ${q} / %`).limit(30));
      tasks.push(col().ilike("english", `% / ${q}`).limit(30));
      tasks.push(col().ilike("english", `% / ${q} / %`).limit(30));
      tasks.push(col().ilike("english", `%${q}%`).limit(60));
      rankOf = (r) => {
        const py = (r.pinyin ?? "").toLowerCase();
        const pp = py.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zü]/g, "");
        if (plain && !hasTone && (pp === plain || pp === pq)) return 0;
        if (py === lq) return 0;
        return matchRank(r.english, lq, true);
      };
    }

    const parts = await Promise.all(tasks);
    const seen = new Set<number>();
    const rows: LexRow[] = [];
    for (const part of parts) for (const r of part.data ?? []) if (!seen.has(r.id)) { seen.add(r.id); rows.push(r); }
    const score = (r: LexRow) =>
      rankOf(r) * 10 + (r.kind === "word" ? 0 : 5) + Math.min(r.simplified.length, 9) / 10;
    rows.sort((a, b) => score(a) - score(b));
    return rows
      .filter((r) => !skip.has(r.simplified))
      .slice(0, room)
      .map(lexToWord);
  } catch {
    return [];
  }
}
