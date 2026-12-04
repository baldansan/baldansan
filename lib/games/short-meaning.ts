/**
 * Тоглоом, жижиг нүдэнд зориулсан богино утга.
 * Толь бичигт үгийн бүх утга урт хэлбэрээр хадгалагддаг («өнгөрөх, гатлах; хэтрэх; …»);
 * карт, хариултын товч дээр эхний (гол) утгыг л үзүүлнэ.
 */
export function gameMeaning(raw?: string | null): string {
  const text = (raw ?? "").trim();
  if (text.length <= 32) return text;
  const segs = text.split(/\s*;\s*/).filter(Boolean);
  let out = segs[0] ?? text;
  if (segs[1] && `${out}; ${segs[1]}`.length <= 32) out = `${out}; ${segs[1]}`;
  if (out.length > 40) {
    const bare = out.replace(/\s*\([^)]*\)/g, "").trim();
    if (bare.length >= 2) out = bare;
  }
  return out;
}
