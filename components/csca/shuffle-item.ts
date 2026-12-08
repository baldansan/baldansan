import type { CscaReaderItem } from "@/types/csca";

/** Тогтмол seed-тэй холилт — server/client ижил, hydration аюулгүй. */
function seededOrder(n: number, seed: number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  let s = seed >>> 0 || 1;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Асуултын сонголтыг холино (зөв хариу үргэлж A/B байхгүйн тулд).
 * answer, trap.option-ыг шинэ байрлал руу зөөнө. `salt` өөр бол өөр дараалал.
 */
export function shuffleCscaItem(item: CscaReaderItem, salt = ""): CscaReaderItem {
  const order = seededOrder(item.options.length, hash(item.id + "|" + item.q_zh + "|" + salt));
  // order[newPos] = oldPos
  const pos = (old: number) => order.indexOf(old);
  return {
    ...item,
    options: order.map((o) => item.options[o]),
    answer: pos(item.answer),
    trap: item.trap ? { ...item.trap, option: pos(item.trap.option) } : item.trap,
  };
}
