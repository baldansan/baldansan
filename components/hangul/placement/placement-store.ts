/** Түвшин тогтоох шалгалтын сүүлийн дүн (төхөөрөмж дээр). Нүүрний «Үргэлжлүүлж үзэх», «Түвшин тогтоох» мөрүүд уншина. */
export type PlacementResult = { level: string; lessonLabel: string; href: string; right: number; asked: number; at: number };

const KEY = "bs:ko:placement";

export function readPlacement(): PlacementResult | null {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as PlacementResult) : null;
    return v && typeof v.href === "string" && typeof v.level === "string" ? v : null;
  } catch {
    return null;
  }
}

export function savePlacement(result: PlacementResult): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(result));
  } catch {
    // хадгалж чадахгүй бол дүн зөвхөн дэлгэц дээр үлдэнэ
  }
}
