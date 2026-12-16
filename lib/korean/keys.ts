/**
 * Солонгос хичээлийн түлхүүр (client-д аюулгүй, хөнгөн — хичээлийн өгөгдөл импортлохгүй).
 *
 * Түлхүүр: h<N> хангыл · b<id> 1-р ном · k<ном>-<id> бусад ном (components/hangul/korean-index.tsx).
 * Ангийн даалгавар ба оноонд `ko:<түлхүүр>` гэж бичигдэнэ (assignments.lesson_id, user_points_ledger.ref_id).
 */
export const KOREAN_LESSON_PREFIX = "ko:";

export function koreanKeyFromLessonId(lessonId: string | null | undefined): string | null {
  if (!lessonId || !lessonId.startsWith(KOREAN_LESSON_PREFIX)) return null;
  const key = lessonId.slice(KOREAN_LESSON_PREFIX.length).trim();
  return key || null;
}

/** Номын дотоод дугаар, дарааллаар (курсийн id нь `ko-<дугаар>`). */
export const KOREAN_BOOK_IDS = ["hangul", "1", "2", "3a", "3b", "4a", "4b", "5a", "5b", "6"] as const;

export function koreanBookLabel(bookId: string): string {
  if (bookId === "hangul") return "Хангыл (үсэг)";
  if (bookId === "6") return "6-р ном (6A · 6B)";
  return /^\d+$/.test(bookId) ? `${bookId}-р ном` : `${bookId.toUpperCase()} ном`;
}

/** Курсийн id: "ko-3a" → "3a"; солонгос биш бол null. */
export function koreanBookFromCourseId(courseId: string | null | undefined): string | null {
  const m = /^ko-(.+)$/.exec((courseId ?? "").toLowerCase());
  return m && (KOREAN_BOOK_IDS as readonly string[]).includes(m[1]) ? m[1] : null;
}

/** Түлхүүрийг хичээл ба алхамд салгана: "k3a-1#g1" → ["k3a-1", "g1"]. Алхам = хичээлийн нэг хэсэг (үгс, дүрэм 1 …). */
export function splitKoreanKey(key: string): { lesson: string; part: string | null } {
  const i = key.indexOf("#");
  return i < 0 ? { lesson: key, part: null } : { lesson: key.slice(0, i), part: key.slice(i + 1) || null };
}

function parts(fullKey: string): { book: string; id: string; part: string | null } | null {
  const { lesson: key, part } = splitKoreanKey(fullKey);
  const hit = lessonParts(key);
  return hit ? { ...hit, part } : null;
}

function lessonParts(key: string): { book: string; id: string } | null {
  let m = /^h(\d+)$/.exec(key);
  if (m) return { book: "hangul", id: m[1] };
  m = /^b(.+)$/.exec(key);
  if (m) return { book: "1", id: m[1] };
  m = /^k([0-9]+[ab]?)-(.+)$/.exec(key);
  if (m) return { book: m[1], id: m[2] };
  return null;
}

/** Сурагч хичээлээ нээх хаяг. */
export function koreanHrefFromKey(key: string): string {
  const p = parts(key);
  if (!p) return "/korean";
  const base = p.book === "hangul" ? `/hangul/${p.id}` : `/korean/${p.book}/${p.id}`;
  return p.part ? `${base}?p=${encodeURIComponent(p.part)}` : base;
}

/** «Солонгос · 3A ном · 5-р хичээл» — жагсаалтад код биш нэр харуулахад. */
export function koreanLabelFromKey(key: string): string {
  const p = parts(key);
  if (!p) return "Солонгос хичээл";
  const book = p.book === "hangul" ? "Хангыл" : /^\d+$/.test(p.book) ? `${p.book}-р ном` : `${p.book.toUpperCase()} ном`;
  const m = /^r(\d+)$/.exec(p.id);
  const lesson = m ? `давтлага ${m[1]}` : /^\d+$/.test(p.id) ? `${p.id}-р хичээл` : p.id;
  return `Солонгос · ${book} · ${lesson}${p.part ? " (хэсэг)" : ""}`;
}
