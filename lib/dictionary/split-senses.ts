/** «a, b; c (d; e); f» → ["a, b", "c (d; e)", "f"] — хаалтан доторх «;»-ийг хуваахгүй. */
export function splitSenses(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of text) {
    if (ch === "(" || ch === "（") depth++;
    else if (ch === ")" || ch === "）") depth = Math.max(0, depth - 1);
    if ((ch === ";" || ch === "；") && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
