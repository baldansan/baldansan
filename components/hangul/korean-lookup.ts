/**
 * Солонгос-монгол толины өгөгдөл унших + өгүүлбэр доторх үгийн (нөхцөл, хувирал авсан)
 * толь дахь үндсэн хэлбэрийг олох. Өгөгдөл: public/korean-dict (scripts/korean/build_dict.py).
 */
export type KRow = [id: number, word: string, pos: number, level: number, mn: string];

const cache = new Map<string, Promise<unknown>>();
export function loadDict<T>(path: string): Promise<T | null> {
  let p = cache.get(path);
  if (!p) {
    p = fetch(`/korean-dict/${path}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => {
        cache.delete(path);
        return null;
      });
    cache.set(path, p);
  }
  return p as Promise<T | null>;
}

export function koShard(q: string): string | null {
  for (const ch of q) {
    const c = ch.charCodeAt(0);
    if (c >= 0xac00 && c <= 0xd7a3) return String(Math.floor((c - 0xac00) / 588));
    if (c >= 0x3131 && c <= 0x318e) return "x";
  }
  return null;
}

/** Хөвдөг толийг тодорхой үгээр нээхэд: толь ачаалагдахаас өмнө ирсэн хайлтыг хадгална. */
let pendingQuery: string | null = null;
export const KOREAN_DICT_QUERY_EVENT = "bs:korean-dict-query";
export function openKoreanDictWith(word: string): void {
  pendingQuery = word;
  window.dispatchEvent(new Event("bs:open-dictionary"));
  window.dispatchEvent(new CustomEvent(KOREAN_DICT_QUERY_EVENT, { detail: word }));
}
export function takePendingKoreanQuery(): string | null {
  const q = pendingQuery;
  pendingQuery = null;
  return q;
}

export function naverUrl(word: string): string {
  return `https://dict.naver.com/mnkodict/#/search?query=${encodeURIComponent(word)}`;
}

const isSyl = (ch: string) => ch >= "가" && ch <= "힣";
const parts = (ch: string) => {
  const c = ch.charCodeAt(0) - 0xac00;
  return { cho: Math.floor(c / 588), jung: Math.floor((c % 588) / 28), jong: c % 28 };
};
const make = (cho: number, jung: number, jong = 0) => String.fromCharCode(0xac00 + cho * 588 + jung * 28 + jong);

// Урт нь түрүүлж шалгагдана.
const PARTICLES = [
  "에서부터", "으로부터", "에게서", "한테서", "이라고", "입니다", "이에요", "이었어요", "였어요", "입니까", "이세요", "으로", "에서", "에게", "한테", "까지", "부터", "처럼", "보다", "하고", "이랑", "마다", "밖에", "이나", "예요", "이요", "께서", "은", "는", "이", "가", "을", "를", "에", "의", "도", "로", "와", "과", "만", "랑", "나", "요", "께", "야",
];
const ENDINGS = [
  "고 싶습니다", "으십니까", "으십니다", "십니까", "십니다", "고싶어요", "았습니다", "었습니다", "였습니다", "겠습니다", "으십시오", "았어요", "었어요", "였어요", "으세요", "습니다", "습니까", "으려고", "으니까", "으면서", "는데요", "아요", "어요", "여요", "에요", "세요", "지만", "으면", "아서", "어서", "여서", "니까", "려고", "면서", "는데", "은데", "네요", "지요", "군요", "을까요", "ㄹ까요", "읍시다", "을게요", "으러", "기", "고", "는", "은", "을", "면", "러", "죠", "자", "게", "지", "서", "요", "아", "어",
];
// Нийлж агшсан эгшиг: 마셔 → 마시, 봐 → 보, 배워 → 배우, 해 → 하, 써 → 쓰, 돼 → 되
const UNCONTRACT: Record<number, number[]> = { 6: [20], 9: [8], 14: [13], 1: [0], 4: [18], 0: [18], 10: [11] };

/**
 * Толинд хайх үндсэн хэлбэрүүд. `strong` — дүрмээр гарсан (нөхцөл авах, хувирлыг буцаах),
 * `weak` — зөвхөн эхний хэсгээр нь таамагласан (яг таарах нь баталгаагүй).
 */
export function lemmaTiers(raw: string): { strong: string[]; weak: string[] } {
  const token = Array.from(raw).filter(isSyl).join("");
  const strong: string[] = [];
  const weak: string[] = [];
  const add = (w: string) => {
    if (w && !strong.includes(w)) strong.push(w);
  };
  if (!token) return { strong, weak };
  add(token);
  const stems: string[] = [];
  const stem = (w: string) => {
    if (w && !stems.includes(w)) stems.push(w);
  };
  // 갑니다 / 갑니까 / 갈까요: өмнөх үеийн дэвсгэр ㅂ, ㄹ-г авна
  const m = token.match(/^(.*)(.)(니다|니까|까요|게요|시다)$/);
  if (m && isSyl(m[2])) {
    const p = parts(m[2]);
    if (p.jong === 17 || p.jong === 8) stem(m[1] + make(p.cho, p.jung));
  }
  // «으…» төгсгөл ㄹ дэвсгэртэй үндэст залгадаггүй (들다 → 드세요). Тиймээс 들으세요 бол заавал ㄷ хувирал (듣다).
  const onlyIrregular: string[] = [];
  for (const end of ENDINGS) {
    const e = end.replace(/ /g, "");
    if (token.length <= e.length || !token.endsWith(e)) continue;
    const st = token.slice(0, -e.length);
    const last = isSyl(st[st.length - 1]) ? parts(st[st.length - 1]) : null;
    if (e.startsWith("으") && last && last.jong === 8) onlyIrregular.push(st.slice(0, -1) + make(last.cho, last.jung, 7));
    else stem(st);
  }
  // Өнгөрсөн цаг: дэвсгэр ㅆ-тэй үе (갔어요, 마셨어요, 했습니다)
  for (let i = 0; i < token.length - 1; i++) {
    const p = parts(token[i]);
    if (p.jong === 20) stem(token.slice(0, i) + make(p.cho, p.jung));
  }
  // «요»-г авсан хэлбэр (가요 → 가, 마셔요 → 마셔)
  if (token.endsWith("요") && token.length > 1) stem(token.slice(0, -1));
  const regular = [...stems];
  const irregular: string[] = [];
  const irr = (w: string) => {
    if (w && !stems.includes(w) && !irregular.includes(w)) irregular.push(w);
  };
  for (const st of regular) {
    const last = parts(st[st.length - 1]);
    const head = st.slice(0, -1);
    // Нийлж агшсан эгшиг: 마셔 → 마시, 봐 → 보, 배워 → 배우, 해 → 하, 써 → 쓰
    if (last.jong === 0) for (const j of UNCONTRACT[last.jung] ?? []) irr(head + make(last.cho, j));
    // ㅂ хувирал: 더워 → 덥, 고마워 → 고맙, 도와 → 돕
    if (st.length > 1 && (st.endsWith("워") || st.endsWith("와") || st.endsWith("우"))) {
      const prev = parts(st[st.length - 2]);
      if (prev.jong === 0) irr(st.slice(0, -2) + make(prev.cho, prev.jung, 17));
    }
    // ㄷ хувирал: 들(어요) → 듣, 걸(어요) → 걷, 물(어요) → 묻
    if (last.jong === 8) irr(head + make(last.cho, last.jung, 7));
    // 르 хувирал: 몰라 → 모르, 불러 → 부르, 빨라 → 빠르
    if (st.length > 1 && (st.endsWith("라") || st.endsWith("러"))) {
      const prev = parts(st[st.length - 2]);
      if (prev.jong === 8) irr(`${st.slice(0, -2)}${make(prev.cho, prev.jung)}르`);
    }
    if (last.jong === 0) {
      // ㄹ унах: 사(는) → 살, 아(는) → 알, 만드(세요) → 만들
      irr(head + make(last.cho, last.jung, 8));
      // ㅅ хувирал: 나(아요) → 낫, 지(어요) → 짓
      irr(head + make(last.cho, last.jung, 19));
      // ㅎ хувирал: 그래 → 그렇, 빨개 → 빨갛, 어때 → 어떻
      if (last.jung === 1) {
        irr(head + make(last.cho, 4, 27));
        irr(head + make(last.cho, 0, 27));
      }
    }
  }
  for (const p of PARTICLES) if (token.length > p.length && token.endsWith(p)) add(token.slice(0, -p.length));
  for (const st of regular) add(`${st}다`);
  for (const st of onlyIrregular) add(`${st}다`);
  for (const st of irregular) add(`${st}다`);
  for (const st of regular) if (st.length > 1) add(st);
  for (let len = token.length - 1; len >= 2; len--) if (!strong.includes(token.slice(0, len))) weak.push(token.slice(0, len));
  if (token.length <= 2 && !strong.includes(token[0])) weak.push(token[0]);
  return { strong, weak };
}

/** Магадлалын дарааллаар бүх нэр дэвшигч (хуучин хэрэглээнд). */
export function lemmaCandidates(raw: string): string[] {
  const t = lemmaTiers(raw);
  return [...t.strong, ...t.weak];
}

export type KoreanHit = {
  head: string;
  mn: string;
  id: number;
  level: number;
  pos: number;
  fromLesson?: boolean;
  /** Зөвхөн эхний хэсгээр нь олсон — яг энэ үг гэдэг нь баталгаагүй. */
  approx?: boolean;
  /** Ижил бичлэгээс гарч болох өөр үндсэн хэлбэрүүд (들어요 → 들다 / 듣다). */
  alts?: { head: string; mn: string }[];
};

/** Өгүүлбэр доторх үгийг толиос (эхлээд хичээлийн үгсээс) олно. */
/** Монгол утга тухайн мөрийн орчуулгатай үгийн язгуураар давхцаж байна уу (сонсох ~ Сонсоорой). */
function fitsContext(mn: string, context?: string): boolean {
  if (!context) return false;
  const stems = (text: string) =>
    text
      .toLowerCase()
      .split(/[^а-яөүё]+/)
      .filter((w) => w.length >= 3)
      .map((w) => w.slice(0, 4));
  const ctx = new Set(stems(context));
  return stems(mn).some((w) => ctx.has(w));
}

export async function lookupKoreanWord(raw: string, glossary?: Map<string, string>, context?: string): Promise<KoreanHit | null> {
  const { strong, weak } = lemmaTiers(raw);
  if (!strong.length) return null;
  const shard = koShard(strong[0]);
  const rows = shard ? ((await loadDict<KRow[]>(`k/${shard}`)) ?? []) : [];
  const byWord = new Map<string, KRow>();
  for (const r of rows) {
    const old = byWord.get(r[1]);
    // Ижил бичлэгтэй үгээс түвшин тэмдэглэгдсэн (түгээмэл) нь түрүүлнэ.
    if (!old || (r[3] || 9) < (old[3] || 9)) byWord.set(r[1], r);
  }
  const found: (KoreanHit & { order: number })[] = [];
  strong.forEach((c, order) => {
    const row = byWord.get(c);
    const own = glossary?.get(c);
    if (own) found.push({ head: c, mn: own, id: row?.[0] ?? 0, level: row?.[3] ?? 0, pos: row?.[2] ?? 0, fromLesson: true, order });
    else if (row) found.push({ head: c, mn: row[4], id: row[0], level: row[3], pos: row[2], order });
  });
  if (found.length) {
    // Хичээлийн өөрийн үг → түгээмэл (түвшинтэй) үг → дүрмийн дараалал.
    // «…요 / …다 / …까»-аар төгссөн бол үйл үг, тэмдэг нэр байх магадлал өндөр (가요 → 가다, 해요 → 하다).
    const clean = strong[0];
    const verbish = /[요다까]$/.test(clean);
    const isVerb = (h: KoreanHit) => (verbish && (h.pos === 2 || h.pos === 3) && h.head !== clean ? 0 : 1);
    const fit = (h: KoreanHit) => (fitsContext(h.mn, context) ? 0 : 1);
    found.sort(
      (a, b) =>
        Number(Boolean(b.fromLesson)) - Number(Boolean(a.fromLesson)) ||
        fit(a) - fit(b) ||
        isVerb(a) - isVerb(b) ||
        (a.level || 9) - (b.level || 9) ||
        a.order - b.order
    );
    const [first, ...rest] = found;
    // Мөрийн орчуулгатай таарсан үг олдсон бол таараагүй хувилбаруудыг үзүүлэхгүй (хүүхдийг төөрөгдүүлэхгүй).
    const sure = first.fromLesson || fit(first) === 0;
    const alts = rest
      .filter((h) => (h.fromLesson || h.level === 1 || h.level === 2) && (!sure || fit(h) === 0))
      .slice(0, 2)
      .map((h) => ({ head: h.head, mn: h.mn }));
    return { ...first, alts };
  }
  for (const c of weak) {
    const row = byWord.get(c);
    const own = glossary?.get(c);
    if (own) return { head: c, mn: own, id: row?.[0] ?? 0, level: row?.[3] ?? 0, pos: row?.[2] ?? 0, fromLesson: true, approx: true };
    if (row) return { head: c, mn: row[4], id: row[0], level: row[3], pos: row[2], approx: true };
  }
  return null;
}
