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

function parts(key: string): { book: string; id: string } | null {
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
  return p.book === "hangul" ? `/hangul/${p.id}` : `/korean/${p.book}/${p.id}`;
}

/** «Солонгос · 3A ном · 5-р хичээл» — жагсаалтад код биш нэр харуулахад. */
export function koreanLabelFromKey(key: string): string {
  const p = parts(key);
  if (!p) return "Солонгос хичээл";
  const book = p.book === "hangul" ? "Хангыл" : /^\d+$/.test(p.book) ? `${p.book}-р ном` : `${p.book.toUpperCase()} ном`;
  const m = /^r(\d+)$/.exec(p.id);
  const lesson = m ? `давтлага ${m[1]}` : /^\d+$/.test(p.id) ? `${p.id}-р хичээл` : p.id;
  return `Солонгос · ${book} · ${lesson}`;
}
