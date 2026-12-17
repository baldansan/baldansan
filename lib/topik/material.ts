/**
 * «TOPIK II материал»: жинхэнэ TOPIK II шалгалтын асуултыг ТӨРЛӨӨР нь хичээл болгоно.
 * Багцын дугаарлалт (scripts/topik): 듣기 1–50, 쓰기 51–54, 읽기 55–104 (읽기 N = q_no − 54).
 * Нэг «багц» = хамт явдаг асуултууд (нэг бичлэг, нэг эхтэй 2–3 асуулт салахгүй).
 */
import { mirrorLocalState, pullLocalState } from "@/lib/resume/local-state-sync";

export type TopikSkill = "listening" | "reading" | "writing";

export type TopikType = {
  key: string;
  skill: TopikSkill;
  /** Шалгалтын хуудсан дээрх дугаар (жнь «1–2»). */
  nos: string;
  title: string;
  /** Юу хийх вэ — нэг өгүүлбэр. */
  hint: string;
  ko: string;
  /** Багцууд: [эхний q_no, сүүлийн q_no]. */
  sets: Array<[number, number]>;
};

const singles = (from: number, to: number): Array<[number, number]> =>
  Array.from({ length: to - from + 1 }, (_, i) => [from + i, from + i] as [number, number]);
const pairs = (from: number, to: number): Array<[number, number]> =>
  Array.from({ length: (to - from + 1) / 2 }, (_, i) => [from + i * 2, from + i * 2 + 1] as [number, number]);

export const TOPIK2_TYPES: TopikType[] = [
  // 듣기
  { key: "l1", skill: "listening", nos: "1–3", title: "Зураг, график сонгох", hint: "Яриаг сонсоод тохирох зураг, графикийг сонгоно.", ko: "알맞은 그림 또는 그래프", sets: singles(1, 3) },
  { key: "l2", skill: "listening", nos: "4–8", title: "Дараа нь хэлэх үг", hint: "Яриаг сонсоод дараа нь хэлж болох үгийг сонгоно.", ko: "이어질 수 있는 말", sets: singles(4, 8) },
  { key: "l3", skill: "listening", nos: "9–12", title: "Дараа хийх үйлдэл", hint: "Сонсоод тэр хүн дараа нь юу хийхийг сонгоно.", ko: "이어서 할 행동", sets: singles(9, 12) },
  { key: "l4", skill: "listening", nos: "13–16", title: "Сонссонтой таарах нь", hint: "Сонссон агуулгатай таарах өгүүлбэрийг сонгоно.", ko: "들은 내용과 같은 것", sets: singles(13, 16) },
  { key: "l5", skill: "listening", nos: "17–20", title: "Гол санаа", hint: "Ярьж буй хүний гол санааг сонгоно.", ko: "중심 생각", sets: singles(17, 20) },
  { key: "l6", skill: "listening", nos: "21–36", title: "Яриа сонсоод хоёр асуулт", hint: "Нэг яриаг сонсоод хоёр асуултад хариулна. Дунд шат.", ko: "듣고 물음에 답하십시오", sets: pairs(21, 36) },
  { key: "l7", skill: "listening", nos: "37–50", title: "Лекц, ярилцлага сонсох", hint: "Урт лекц, ярилцлага сонсоод хоёр асуултад хариулна. Ахисан шат.", ko: "강연 · 대담", sets: pairs(37, 50) },
  // 읽기
  { key: "r1", skill: "reading", nos: "1–2", title: "Дүрэм: хоосон зай", hint: "Хоосон зайд тохирох дүрмийн хэлбэрийг сонгоно.", ko: "( )에 들어갈 말", sets: singles(55, 56) },
  { key: "r2", skill: "reading", nos: "3–4", title: "Ойролцоо утгатай хэллэг", hint: "Доогуур зураастай хэсэгтэй ижил утгатайг сонгоно.", ko: "의미가 비슷한 것", sets: singles(57, 58) },
  { key: "r3", skill: "reading", nos: "5–8", title: "Юуны тухай бичвэр вэ", hint: "Зар, сурталчилгаа, мэдэгдэл юуны тухай болохыг сонгоно.", ko: "무엇에 대한 글", sets: singles(59, 62) },
  { key: "r4", skill: "reading", nos: "9–12", title: "Бичвэр, графиктай таарах нь", hint: "Зарлал, график, богино эхийн агуулгатай таарахыг сонгоно.", ko: "글 또는 그래프의 내용과 같은 것", sets: singles(63, 66) },
  { key: "r5", skill: "reading", nos: "13–15", title: "Өгүүлбэр эрэмбэлэх", hint: "Дөрвөн өгүүлбэрийг зөв дараалалд оруулна.", ko: "순서에 맞게 배열", sets: singles(67, 69) },
  { key: "r6", skill: "reading", nos: "16–18", title: "Эхийн хоосон зай", hint: "Богино эхийн хоосон зайд тохирох хэсгийг сонгоно.", ko: "( )에 들어갈 내용", sets: singles(70, 72) },
  { key: "r7", skill: "reading", nos: "19–24", title: "Богино эх, хоёр асуулт", hint: "Нэг эх уншаад хоёр асуултад хариулна.", ko: "읽고 물음에 답하십시오", sets: pairs(73, 78) },
  { key: "r8", skill: "reading", nos: "25–27", title: "Сонины гарчиг", hint: "Сонины гарчгийг хамгийн зөв тайлбарласныг сонгоно.", ko: "신문 기사의 제목", sets: singles(79, 81) },
  { key: "r9", skill: "reading", nos: "28–31", title: "Урт эхийн хоосон зай", hint: "Урт эхийн хоосон зайд тохирох хэсгийг сонгоно.", ko: "( )에 들어갈 내용", sets: singles(82, 85) },
  { key: "r10", skill: "reading", nos: "32–34", title: "Агуулгатай таарах нь", hint: "Эхийн агуулгатай таарах өгүүлбэрийг сонгоно.", ko: "글의 내용과 같은 것", sets: singles(86, 88) },
  { key: "r11", skill: "reading", nos: "35–38", title: "Гол сэдэв", hint: "Эхийн гол сэдвийг сонгоно.", ko: "글의 주제", sets: singles(89, 92) },
  { key: "r12", skill: "reading", nos: "39–41", title: "Өгүүлбэр оруулах байр", hint: "Өгөгдсөн өгүүлбэр эхийн аль хэсэгт орохыг сонгоно.", ko: "문장이 들어갈 곳", sets: singles(93, 95) },
  { key: "r13", skill: "reading", nos: "42–50", title: "Урт эх: зохиол, нийтлэл", hint: "Урт эх уншаад хоёр, гурван асуултад хариулна. Ахисан шат.", ko: "읽고 물음에 답하십시오", sets: [[96, 97], [98, 99], [100, 101], [102, 104]] },
  // 쓰기
  { key: "w1", skill: "writing", nos: "51–52", title: "Хоосон зайд өгүүлбэр бичих", hint: "Эхийн ㉠, ㉡ хэсэгт тохирох өгүүлбэрийг өөрөө бичнэ.", ko: "㉠과 ㉡에 알맞은 말", sets: singles(51, 52) },
  { key: "w2", skill: "writing", nos: "53", title: "График тайлбарлаж бичих", hint: "График, хүснэгтийг хараад 200–300 үсгээр бичнэ.", ko: "200~300자", sets: singles(53, 53) },
  { key: "w3", skill: "writing", nos: "54", title: "Эсээ бичих", hint: "Өгөгдсөн сэдвээр 600–700 үсгээр бодлоо бичнэ.", ko: "600~700자", sets: singles(54, 54) },
];

export const TOPIK_SKILLS: Array<{ key: TopikSkill; ko: string; mn: string; sub: string }> = [
  { key: "reading", ko: "읽기", mn: "Унших", sub: "50 асуулт · 70 мин" },
  { key: "listening", ko: "듣기", mn: "Сонсох", sub: "50 асуулт · 60 мин" },
  { key: "writing", ko: "쓰기", mn: "Бичих", sub: "4 даалгавар · 50 мин" },
];

export type TopikTestLite = { id: string; round: number; skills: TopikSkill[] };

export type TopikChunk = {
  testId: string;
  qNos: number[];
  ids: string[];
  /** Өдрийн даалгавар: олон төрөл холилдсон тул багцуудыг төрлөөр нь (хийснийг төрөл бүрд тэмдэглэнэ). */
  typed?: Record<string, string[]>;
};
export type TopikPlan = {
  type: string;
  skill: TopikSkill;
  title: string;
  chunks: TopikChunk[];
  i: number;
  /** «TOPIK-т бэлдэх»-ийн өдрийн даалгавар. */
  daily?: boolean;
};

export const TOPIK_PLAN_KEY = "bs:topik2:plan";
export const TOPIK_DONE_KEY = "bs:progress:topik2:done";
const TOPIK_DONE_LEGACY_KEY = "bs:topik2:done:v1";
export const TOPIK_COUNT_KEY = "bs:topik2:count";

export function setId(testId: string, set: [number, number]): string {
  return `${testId}:${set[0]}`;
}

/** Энэ төрлийн бүх багц (шинэ шалгалтаас эхэлнэ). */
export function allSets(type: TopikType, tests: TopikTestLite[]): Array<{ testId: string; set: [number, number] }> {
  return tests
    .filter((t) => t.skills.includes(type.skill))
    .flatMap((t) => type.sets.map((set) => ({ testId: t.id, set })));
}

/** Хийгээгүй багцаас эхлэн `count` асуулт хүртэл цуглуулна; бүгд дууссан бол эхнээс. */
export function buildPlan(type: TopikType, tests: TopikTestLite[], done: string[], count: number): TopikPlan | null {
  const all = allSets(type, tests);
  if (all.length === 0) return null;
  const doneSet = new Set(done);
  const fresh = all.filter((x) => !doneSet.has(setId(x.testId, x.set)));
  const source = fresh.length > 0 ? fresh : all;
  const chunks: TopikChunk[] = [];
  let n = 0;
  for (const item of source) {
    if (n >= count) break;
    let chunk = chunks[chunks.length - 1];
    if (!chunk || chunk.testId !== item.testId) {
      chunk = { testId: item.testId, qNos: [], ids: [] };
      chunks.push(chunk);
    }
    for (let q = item.set[0]; q <= item.set[1]; q++) chunk.qNos.push(q);
    chunk.ids.push(setId(item.testId, item.set));
    n += item.set[1] - item.set[0] + 1;
  }
  return { type: type.key, skill: type.skill, title: type.title, chunks, i: 0 };
}

export function chunkHref(chunk: TopikChunk): string {
  return `/review/practice/${chunk.testId}?q=${chunk.qNos.join(",")}&topik=1`;
}

/** Хийсэн багцууд: `{updatedAt, items:{төрөл:[багцын id]}}` — `bs:progress:` угтвартай тул бүртгэлд хадгалагдана. */
function parseDone(raw: string | null): Record<string, string[]> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as { items?: unknown } | Record<string, string[]>;
    const items = parsed && typeof parsed === "object" && "items" in parsed ? (parsed as { items?: unknown }).items : parsed;
    return items && typeof items === "object" ? (items as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function mergeDone(a: Record<string, string[]>, b: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = { ...a };
  for (const [type, ids] of Object.entries(b)) {
    if (Array.isArray(ids)) out[type] = Array.from(new Set([...(out[type] ?? []), ...ids]));
  }
  return out;
}

export function readTopikDone(): Record<string, string[]> {
  try {
    // Хуучин (зөвхөн төхөөрөмж дээрх) түлхүүрийг нэгтгэнэ.
    return mergeDone(parseDone(window.localStorage.getItem(TOPIK_DONE_KEY)), parseDone(window.localStorage.getItem(TOPIK_DONE_LEGACY_KEY)));
  } catch {
    return {};
  }
}

function writeTopikDone(items: Record<string, string[]>): void {
  try {
    const raw = JSON.stringify({ updatedAt: new Date().toISOString(), items });
    window.localStorage.setItem(TOPIK_DONE_KEY, raw);
    mirrorLocalState(TOPIK_DONE_KEY, raw);
  } catch {
    /* ignore */
  }
}

export function markTopikDone(typeKey: string, ids: string[]): void {
  writeTopikDone(mergeDone(readTopikDone(), { [typeKey]: ids }));
}

/** Төлөвлөгөөний нэг хэсгийг дуусгахад: төрөл бүрд нь хийсэн багцыг тэмдэглэнэ. */
export function markChunkDone(plan: TopikPlan, chunk: TopikChunk | undefined): void {
  if (!chunk) return;
  writeTopikDone(mergeDone(readTopikDone(), chunk.typed ?? { [plan.type]: chunk.ids }));
}

/** Бүртгэл дээрх явцыг татаж энэ төхөөрөмжийнхтэй нэгтгэнэ (өөр утаснаас хийсэн нь ч тоологдоно). */
export async function syncTopikDone(): Promise<Record<string, string[]>> {
  const before = readTopikDone();
  try {
    await pullLocalState();
  } catch {
    return before;
  }
  const merged = mergeDone(readTopikDone(), before);
  if (JSON.stringify(merged) !== JSON.stringify(readTopikDone()) || Object.keys(before).length > 0) writeTopikDone(merged);
  return merged;
}

export function readTopikPlan(): TopikPlan | null {
  try {
    const raw = window.sessionStorage.getItem(TOPIK_PLAN_KEY);
    return raw ? (JSON.parse(raw) as TopikPlan) : null;
  } catch {
    return null;
  }
}

export function saveTopikPlan(plan: TopikPlan): void {
  try {
    window.sessionStorage.setItem(TOPIK_PLAN_KEY, JSON.stringify(plan));
  } catch {
    /* ignore */
  }
}
