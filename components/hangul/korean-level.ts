/**
 * Солонгос хэлний одоогийн түвшин (TOPIK 1–6) — профайл, групп чатад «HSK 1 · TOPIK 3» гэж хятадтай
 * зэрэгцүүлж харуулна. Эх сурвалж: түвшин тогтоох шалгалтын дүн ба үзсэн хичээлийн хамгийн дээд ном
 * (Сэжун 1 → TOPIK 1 … 6 → TOPIK 6; хангыл → TOPIK 1). Зөвхөн browser дээр дуудна.
 */
import { getStudyLang } from "@/components/lang/study-lang";
import { readPlacement } from "./placement/placement-store";
import { readProgress } from "./progress";

function levelOfBook(book: string): number {
  const n = Number(book.charAt(0));
  return n >= 1 && n <= 6 ? n : 1;
}

/** Солонгос хэл сураагүй (явц, шалгалтын дүн алга, хэлээ ч сонгоогүй) бол null. */
export function readTopikLevel(): number | null {
  let level = 0;
  const placement = readPlacement();
  if (placement) {
    const match = /^\/korean\/([0-9][ab]?)\//.exec(placement.href);
    level = Math.max(level, match ? levelOfBook(match[1]) : 1);
  }
  for (const key of Object.keys(readProgress())) {
    if (key.startsWith("k")) level = Math.max(level, levelOfBook(key.slice(1)));
    else level = Math.max(level, 1);
  }
  if (level === 0 && getStudyLang() === "ko") level = 1;
  return level > 0 ? level : null;
}

export function formatTopikLevel(level: number): string {
  return `TOPIK ${level}`;
}
