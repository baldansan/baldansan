/**
 * «Тэмээ багшийн тайлбар» — загвар шалгалтын асуулт бүрт Тэмээ багшийн нэмэлт:
 * `say` (сэжүүр), `trap` + `trapType` (занга), `tip`, `again` (ижил зангатай шинэ асуулт), `lesson`.
 * Агуулга: content/temee-test-notes/<TEST_ID>.json, түлхүүр нь q_no.
 * DB-ийн `tutor_note` дээр давхарлана (DB-д байгаа trap/tip-ийг дарахгүй).
 * ЗӨВХӨН сервер талд, тест бүрийн файлыг хэрэгтэй үед нь л (dynamic import) ачаална —
 * 100+ файл байгаа тул бүгдийг нэг дор импортлохгүй.
 */
import "server-only";
import type { MockTestQuestionRow } from "@/lib/mock-test/types";
import type { TutorAgain } from "@/lib/mock-test/tutor-note";

type TemeeNote = {
  say?: string;
  trap?: string;
  trapType?: string;
  tip?: string;
  again?: TutorAgain;
  /** Энэ асуултын түлхүүр үг гардаг хичээл (scripts/temee-test-notes/link_lessons.py). */
  lesson?: string;
};

type TemeeNotes = Record<string, TemeeNote>;

const cache = new Map<string, TemeeNotes | null>();

async function loadNotes(testId: string): Promise<TemeeNotes | null> {
  if (!/^[A-Za-z0-9]+$/.test(testId)) return null;
  if (cache.has(testId)) return cache.get(testId) ?? null;
  let notes: TemeeNotes | null = null;
  try {
    const mod = (await import(`@/content/temee-test-notes/${testId}.json`)) as { default: TemeeNotes };
    notes = mod.default;
  } catch {
    notes = null;
  }
  cache.set(testId, notes);
  return notes;
}

type TrapIndex = Record<string, [string, number][]>;
const trapIndexCache = new Map<string, TrapIndex | null>();

/** Түвшний (H4, M5 …) зангын индекс — scripts/temee-test-notes/build_trap_index.py. */
async function loadTrapIndex(family: string): Promise<TrapIndex | null> {
  if (!/^[A-Z][0-9]$/.test(family)) return null;
  if (trapIndexCache.has(family)) return trapIndexCache.get(family) ?? null;
  let index: TrapIndex | null = null;
  try {
    index = ((await import(`@/content/temee-trap-index/${family}.json`)) as { default: TrapIndex }).default;
  } catch {
    index = null;
  }
  trapIndexCache.set(family, index);
  return index;
}

/** Ижил зангатай, шалгалтын ижил хэсгийн (дугаар ойролцоо) ӨӨР тестийн жинхэнэ асуулт. */
function pickSimilar(index: TrapIndex | null, testId: string, qNo: number, trapType: string | undefined) {
  const list = trapType ? index?.[trapType] : undefined;
  if (!list) return undefined;
  const near = list.filter(([t, n]) => t !== testId && Math.abs(n - qNo) <= 3);
  if (near.length === 0) return undefined;
  let hash = qNo * 31;
  for (const ch of testId) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
  const [similarTest, similarNo] = near[hash % near.length];
  return { testId: similarTest, qNo: similarNo };
}

type AudioTimes = Record<string, ([number, number] | null)[]>;
const audioCache = new Map<string, AudioTimes | null>();

/** Сонсголын өгүүлбэр бүрийн жинхэнэ бичлэг дээрх цаг — content/temee-test-audio/<TEST_ID>.json. */
async function loadAudioTimes(testId: string): Promise<AudioTimes | null> {
  if (!/^[A-Za-z0-9]+$/.test(testId)) return null;
  if (audioCache.has(testId)) return audioCache.get(testId) ?? null;
  let times: AudioTimes | null = null;
  try {
    times = ((await import(`@/content/temee-test-audio/${testId}.json`)) as { default: AudioTimes }).default;
  } catch {
    times = null;
  }
  audioCache.set(testId, times);
  return times;
}

const PART_ANNOUNCEMENT = /第[一二三四]部分第\d+到\d+题，请选出正确答案。现在开始第\d+题：\s*/g;

function replaceInNote<T>(note: T, from: string | RegExp, to: string): T {
  if (!note) return note;
  return JSON.parse(JSON.stringify(note).replace(from, to)) as T;
}

/**
 * Эх өгөгдлийн мэдэгдэж буй алдааны засвар (supabase/migrations/121-тэй ижил агуулга).
 * SQL ажиллаагүй байсан ч сурагчид зөв хувилбар харагдахын тулд уншихдаа засна;
 * SQL ажилласан бол эдгээр нь юу ч өөрчлөхгүй.
 */
function applyKnownDataFixes(q: MockTestQuestionRow): MockTestQuestionRow {
  const qNo = Number(q.q_no);
  let next = q;
  if (q.test_id === "H41335" && qNo === 86 && q.correct_answer === "他是一位很有名的儿童作家。") {
    next = { ...next, correct_answer: "她是一位很有名的儿童作家。" };
  }
  if (q.test_id === "H41331" && qNo === 76 && q.stem?.includes("我猜她肯定会原谅你的")) {
    next = {
      ...next,
      stem: q.stem.replace("我猜她肯定会原谅你的", "我猜她肯定会原谅我的"),
      tutor_note: replaceInNote(q.tutor_note, " Бичвэрт нэг үсгийн алдаа (原谅你) байгаа ч утгад нөлөөлөхгүй.", ""),
    };
  }
  if (q.test_id === "H61002" && qNo === 59) {
    next = {
      ...next,
      options: q.options?.map((option) =>
        option.text?.includes("增近") ? { ...option, text: option.text.replace("增近", "增进") } : option
      ) ?? q.options,
      // Тайлбарт үлдсэн «增近» (хэвлэлийн алдааны тухай тэмдэглэл)-ийг мөн цэвэрлэнэ.
      tutor_note: replaceInNote(
        replaceInNote(
          q.tutor_note,
          " A: 增近 нь PDF-ийн эх хэвээр бөгөөд хэвлэлийн алдаа байж болох ч (зөв нь 增进) асуултын гол алдаа D дээр.",
          ""
        ),
        /增近/g,
        "增进"
      ),
    };
  }
  if (q.test_id === "M52602" && qNo === 5 && q.tutor_note) {
    // Яриа «都是彩色的» гэж шууд хэлдэггүй: хасах аргаар гардаг асуулт. Тайлбар, зангыг үүнд тааруулав.
    next = {
      ...next,
      tutor_note: {
        ...q.tutor_note,
        why: "Яриа «бүгд өнгөтэй» гэж шууд хэлдэггүй. Эрэгтэй «培养孩子对色彩的感受力» (өнгө мэдрэх чадварыг төлөвшүүлнэ) гэснээс оньсого өнгөтэй гэж дүгнэнэ. Үлдсэн гурав нь ярианд шууд үгүйсгэгдэнэ, тиймээс хасах аргаар A үлдэнэ.",
        trap: "Шууд хэлээгүй хариуг хасах аргаар ол: буруу нь тодорхой гурвыг хасаад үлдсэнийг сонго.",
        trapType: undefined,
      },
    };
  }
  const hasAnnouncement = (text: string | null | undefined) =>
    Boolean(text && text.includes("请选出正确答案。现在开始第"));
  if (hasAnnouncement(next.stem) || hasAnnouncement(next.audio_transcript)) {
    next = {
      ...next,
      stem: next.stem ? next.stem.replace(PART_ANNOUNCEMENT, "") : next.stem,
      audio_transcript: next.audio_transcript ? next.audio_transcript.replace(PART_ANNOUNCEMENT, "") : next.audio_transcript,
      tutor_note: replaceInNote(next.tutor_note, PART_ANNOUNCEMENT, ""),
    };
  }
  return next;
}

export async function withTemeeNotes(questions: MockTestQuestionRow[]): Promise<MockTestQuestionRow[]> {
  const ids = [...new Set(questions.map((q) => q.test_id))];
  const byTest = new Map<string, TemeeNotes | null>();
  const timesByTest = new Map<string, AudioTimes | null>();
  const indexByFamily = new Map<string, TrapIndex | null>();
  await Promise.all([
    ...ids.map(async (id) => byTest.set(id, await loadNotes(id))),
    ...ids.map(async (id) => timesByTest.set(id, await loadAudioTimes(id))),
    ...[...new Set(ids.map((id) => id.slice(0, 2)))].map(async (family) =>
      indexByFamily.set(family, await loadTrapIndex(family))
    ),
  ]);
  return questions.map((raw) => {
    const q = applyKnownDataFixes(raw);
    const extra = byTest.get(q.test_id)?.[String(q.q_no)];
    if (!extra || !q.tutor_note) return q;
    const trapType = extra.trapType ?? q.tutor_note.trapType;
    const times = timesByTest.get(q.test_id)?.[String(q.q_no)];
    const transcript =
      times && q.tutor_note.transcript && times.length === q.tutor_note.transcript.length
        ? q.tutor_note.transcript.map((line, i) => (times[i] ? { ...line, t: times[i] as [number, number] } : line))
        : q.tutor_note.transcript;
    return {
      ...q,
      tutor_note: {
        ...q.tutor_note,
        transcript,
        say: extra.say ?? q.tutor_note.say,
        trap: q.tutor_note.trap ?? extra.trap,
        tip: q.tutor_note.tip ?? extra.tip,
        trapType,
        // `again` (зохиомол асуулт)-ыг хэрэглэгч рүү илгээхгүй: зөвхөн жинхэнэ асуулт.
        similar: pickSimilar(indexByFamily.get(q.test_id.slice(0, 2)) ?? null, q.test_id, Number(q.q_no), trapType),
      },
      target_lesson_id: q.target_lesson_id ?? extra.lesson ?? null,
    };
  });
}

/** Нэг тестийн асуултын дугаар → зангын төрөл (зангын зурагт). */
export async function loadTrapTypes(testId: string): Promise<Record<string, string>> {
  const notes = await loadNotes(testId);
  const out: Record<string, string> = {};
  for (const [qNo, note] of Object.entries(notes ?? {})) {
    if (note.trapType) out[qNo] = note.trapType;
  }
  return out;
}

/**
 * «Өдрийн 5 асуулт»: тухайн түвшний зангын индексээс өдөр бүр өөр нэг тест, 5 жинхэнэ асуулт сонгоно.
 * Шалгалтын эхнээс төгсгөл хүртэл тараана (сонсгол, уншлага холилдоно). Ижил өдөр ижил үр дүн.
 */
export async function pickDailyQuestions(
  level: number,
  dayIndex: number
): Promise<{ testId: string; qNos: number[] } | null> {
  const families = [`H${level}`, `M${level}`];
  const byTest = new Map<string, number[]>();
  for (const family of families) {
    const index = await loadTrapIndex(family);
    for (const list of Object.values(index ?? {})) {
      for (const [testId, qNo] of list) byTest.set(testId, [...(byTest.get(testId) ?? []), qNo]);
    }
  }
  const tests = [...byTest.keys()].sort();
  if (tests.length === 0) return null;
  const testId = tests[dayIndex % tests.length];
  const all = (byTest.get(testId) ?? []).sort((a, b) => a - b);
  if (all.length === 0) return null;
  const round = Math.floor(dayIndex / tests.length);
  const count = Math.min(5, all.length);
  const qNos: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const from = Math.floor((all.length * i) / count);
    const size = Math.max(1, Math.floor(all.length / count));
    qNos.push(all[from + ((round * 7 + i * 3) % size)]);
  }
  return { testId, qNos: [...new Set(qNos)] };
}
