/**
 * «TOPIK-т бэлдэх»: өдрийн даалгаврыг сурагчийн алдаан дээр тулгуурлан бүрдүүлэх дүрэм (client + server хоёуланд).
 * Шат: TOPIK II-ийн асуулт дугаар өсөх тусам хүндэрдэг тул төрлүүдийг 3 шатанд хуваана.
 *   1-р шат (3-р түвшин): 듣기 1–20, 읽기 1–18
 *   2-р шат (4-р түвшин): 듣기 21–36, 읽기 19–34
 *   3-р шат (5–6-р түвшин): 듣기 37–50, 읽기 35–50
 * Шатны сүүлийн 30 хариултын 80%-иас дээш зөв (20-оос доошгүй хариулсан) бол дараагийн шат нээгдэнэ.
 * Сайн мэддэг (80%+) доод шатны төрлийг дахин өгөхгүй; сул (70%-иас доош) төрөл л үлдэнэ.
 */
import { TOPIK2_TYPES, allSets, setId, type TopikPlan, type TopikTestLite, type TopikType } from "./material";

export const PREP_STAGES: { n: 1 | 2 | 3; label: string; types: string[] }[] = [
  { n: 1, label: "3-р түвшний асуулт", types: ["l1", "l2", "l3", "l4", "l5", "r1", "r2", "r3", "r4", "r5", "r6"] },
  { n: 2, label: "4-р түвшний асуулт", types: ["l6", "r7", "r8", "r9", "r10"] },
  { n: 3, label: "5–6-р түвшний асуулт", types: ["l7", "r11", "r12", "r13"] },
];

export const PREP_PASS = { minAnswered: 20, accuracy: 0.8, window: 30 };
export const PREP_DAILY = { target: 30, max: 33 };

export type TypeStat = { n: number; right: number };
export type PrepRec = {
  key: string;
  t: "g" | "w";
  book: string;
  lesson: string;
  part: string;
  glyph: string;
  title: string;
  href: string;
  /** Энэ хэсэгтэй холбоотой алдсан асуултын тоо. */
  count: number;
  /** Үүнээс баттай (Тэмээ багшийн шошготой) нь хэд. */
  strong: number;
  /** Хамгийн сүүлд алдсан цаг (ISO). */
  last: string;
};
export type PrepData = {
  signedIn: boolean;
  answered: number;
  stage: 1 | 2 | 3;
  /** Одоогийн шатны сүүлийн хариултууд: хэд нь зөв. */
  stageStat: TypeStat;
  stats: Record<string, TypeStat>;
  recs: PrepRec[];
};

export const PREP_DAY_KEY = "bs:progress:topik-prep:day";
export const PREP_SEEN_KEY = "bs:progress:topik-prep:seen";

const typeOf = (key: string) => TOPIK2_TYPES.find((t) => t.key === key) as TopikType;
const accuracy = (stat?: TypeStat) => (stat && stat.n > 0 ? stat.right / stat.n : null);

/** Өнөөдрийн даалгаварт орох төрлүүд, жинтэй нь (сул төрөл илүү олон). */
export function dailyTypes(data: Pick<PrepData, "stage" | "stats">): { type: TopikType; weight: number }[] {
  const out: { type: TopikType; weight: number }[] = [];
  for (const stage of PREP_STAGES) {
    if (stage.n > data.stage) break;
    for (const key of stage.types) {
      const acc = accuracy(data.stats[key]);
      const n = data.stats[key]?.n ?? 0;
      if (stage.n < data.stage) {
        // доод шат: зөвхөн сул хэвээр байгаа төрөл
        if (acc === null || n < 4 || acc >= 0.7) continue;
        out.push({ type: typeOf(key), weight: 1 + 3 * (1 - acc) });
      } else {
        // одоогийн шат: сайн мэддэг (8+ хариулт, 90%+) төрлийг алгасна
        if (acc !== null && n >= 8 && acc >= 0.9) continue;
        out.push({ type: typeOf(key), weight: 1 + 3 * (1 - (acc ?? 0.5)) });
      }
    }
  }
  // бүгдийг сайн мэддэг болсон бол одоогийн шатны бүх төрлөөс
  if (out.length === 0) for (const key of PREP_STAGES[data.stage - 1].types) out.push({ type: typeOf(key), weight: 1 });
  return out.sort((a, b) => b.weight - a.weight);
}

/** Өнөөдрийн 30 орчим асуулт: сул төрлөөс түлхүү, хийгээгүй багцаас, аль болох цөөн шалгалтаас. */
export function buildDailyPlan(
  data: Pick<PrepData, "stage" | "stats">,
  tests: TopikTestLite[],
  done: Record<string, string[]>
): TopikPlan | null {
  const types = dailyTypes(data);
  const picked: { testId: string; set: [number, number]; type: string }[] = [];
  const usedTests: string[] = [];
  const cursor = new Map<string, number>();
  let total = 0;
  const takeOne = (type: TopikType): boolean => {
    const doneSet = new Set(done[type.key] ?? []);
    const taken = new Set(picked.filter((p) => p.type === type.key).map((p) => setId(p.testId, p.set)));
    const fresh = allSets(type, tests).filter((x) => !doneSet.has(setId(x.testId, x.set)) && !taken.has(setId(x.testId, x.set)));
    const pool = fresh.length > 0 ? fresh : allSets(type, tests).filter((x) => !taken.has(setId(x.testId, x.set)));
    if (pool.length === 0) return false;
    // өнөөдөр аль хэдийн орсон шалгалтаас эхэлж авна (шилжилт цөөн)
    const at = cursor.get(type.key) ?? 0;
    const choice = pool.find((x) => usedTests.includes(x.testId)) ?? pool[at % pool.length];
    cursor.set(type.key, at + 1);
    const size = choice.set[1] - choice.set[0] + 1;
    if (total + size > PREP_DAILY.max) return false;
    picked.push({ testId: choice.testId, set: choice.set, type: type.key });
    if (!usedTests.includes(choice.testId)) usedTests.push(choice.testId);
    total += size;
    return true;
  };
  for (let round = 0; round < 12 && total < PREP_DAILY.target; round += 1) {
    let any = false;
    for (const { type, weight } of types) {
      if (total >= PREP_DAILY.target) break;
      // эхний тойрогт бүх төрлөөс нэг; дараагийн тойргуудад зөвхөн сул (жин өндөр) төрлөөс
      if (round > 0 && weight < 2.2 && types.some((t) => t.weight >= 2.2)) continue;
      if (takeOne(type)) any = true;
    }
    if (!any) break;
  }
  if (picked.length === 0) return null;
  const chunks: TopikPlan["chunks"] = [];
  for (const testId of usedTests) {
    const mine = picked.filter((p) => p.testId === testId).sort((a, b) => a.set[0] - b.set[0]);
    const qNos = mine.flatMap((p) => Array.from({ length: p.set[1] - p.set[0] + 1 }, (_, i) => p.set[0] + i));
    const typed: Record<string, string[]> = {};
    for (const p of mine) (typed[p.type] ??= []).push(setId(p.testId, p.set));
    chunks.push({ testId, qNos, ids: mine.map((p) => setId(p.testId, p.set)), typed });
  }
  return { type: "daily", skill: "reading", title: "Өнөөдрийн даалгавар", chunks, i: 0, daily: true };
}

export function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
