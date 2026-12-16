/** Солонгос хичээлийн явц: зөвхөн энэ төхөөрөмжид (localStorage). Түлхүүр: h<N> хангыл, b<N> / br<N> 1-р ном. */
const KEY = "buunduu-korean-progress-v1";

export function readProgress(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(KEY);
    const data: unknown = raw ? JSON.parse(raw) : {};
    return data && typeof data === "object" ? (data as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function saveStars(id: string, stars: number) {
  try {
    const all = readProgress();
    if ((all[id] ?? 0) >= stars) return;
    all[id] = stars;
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // хадгалж чадахгүй бол (хувийн горим г.м.) зүгээр өнгөрнө
  }
}
