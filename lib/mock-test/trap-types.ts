/**
 * Зангын төрлүүд — Тэмээ багшийн тайлбарын `trapType`.
 * Шошго ба «дараагийн удаа яах вэ» зөвлөгөө; дүнгийн «зангын дүгнэлт»-д хэрэглэнэ.
 */
import type { MockTestQuestionRow } from "@/lib/mock-test/types";
import { isTopikTestId } from "@/lib/mock-test/test-lang";

export type TrapTypeInfo = { label: string; advice: string };

export const TRAP_TYPES: Record<string, TrapTypeInfo> = {
  opposite: {
    label: "Эсрэг утга",
    advice: "Үг нь сонсогдсон, харагдсан ч утга нь эсрэг байж болно. «不», «很少», «一点儿也不» зэрэг үгүйсгэлийг анхаар.",
  },
  who: {
    label: "Өөр хүний үг",
    advice: "Асуулт хэний тухай, юуны тухай асууж байгааг эхэлж тогтоо. Дараа нь зөвхөн тэр хүний үгээс хариу хай.",
  },
  time: {
    label: "Өмнө ба одоо",
    advice: "«以前», «现在», «打算» зэрэг цагийн үгийг тэмдэглэ. Асуулт аль цагийг асууж байгааг шалга.",
  },
  sameword: {
    label: "Хуулсан үг",
    advice: "Эхэд гарсан үг сонголтод байлаа гээд зөв гэсэн үг биш. Зөв хариу ихэвчлэн өөр үгээр хэлэгдсэн байдаг.",
  },
  guess: {
    label: "Таамаглал",
    advice: "Амьдрал дээр үнэн мэт сонголтыг бүү сонго. Эхэд бичигдсэн, хэлэгдсэн зүйлээр л хариул.",
  },
  literal: {
    label: "Үгчилсэн утга",
    advice: "Зүйрлэл, хэлц үгийг үгчилж бүү ойлго. Эх өөрөө утгыг нь тайлсан өгүүлбэрийг хай.",
  },
  extreme: {
    label: "Хэт туйлширсан",
    advice: "«只», «都», «完全», «必须» орсон сонголтыг хоёр дахин шалга. Эх ихэвчлэн тэгж хатуу хэлдэггүй.",
  },
  collocation: {
    label: "Үгийн хослол",
    advice: "Хоосон зайд ямар аймгийн үг орохыг эхэлж тогтоо. Дараа нь хажуугийн үгтэй нь хамт хэрэглэдэг эсэхийг шалга.",
  },
  order: {
    label: "Үгийн дараалал",
    advice: "Хятад өгүүлбэрийн дарааллыг сана: хэн, хэзээ, хаана, яаж, юу хийв. Тогтсон бүтцийг бүтнээр нь цээжил.",
  },
  link: {
    label: "Холбоос үг",
    advice: "«这样», «因此», «而是», «但» зэрэг үг өмнөх өгүүлбэртэй холбодог. Юуг зааж байгааг ол.",
  },
};

/** TOPIK (солонгос) шалгалтад: хятад жишээтэй зөвлөгөөг солонгос жишээгээр солино. */
const TRAP_ADVICE_KO: Record<string, string> = {
  opposite: "Үг нь сонсогдсон, харагдсан ч утга нь эсрэг байж болно. «안», «못», «-지 않다», «별로» зэрэг үгүйсгэлийг анхаар.",
  time: "«예전에», «지금», «-(으)ㄹ 예정이다» зэрэг цагийн үг, төгсгөлийг тэмдэглэ. Асуулт аль цагийг асууж байгааг шалга.",
  extreme: "«만», «모두», «반드시», «전혀» орсон сонголтыг хоёр дахин шалга. Эх ихэвчлэн тэгж хатуу хэлдэггүй.",
  order: "Эхний өгүүлбэр «그», «이», «그래서» зэрэг заасан үгээр эхэлдэггүй. Холбоос үгээр дарааллыг нь тогтоо.",
  link: "«그래서», «그런데», «하지만», «이러한» зэрэг үг өмнөх өгүүлбэртэй холбодог. Юуг зааж байгааг ол.",
};

export function trapLabel(type: string | undefined | null): string | null {
  return type ? (TRAP_TYPES[type]?.label ?? null) : null;
}

export type TrapSummaryRow = { type: string; label: string; advice: string; count: number };

/** Буруу хариулсан асуултуудын зангын төрлөөр тоолно — олонх нь эхэндээ. */
export function summarizeTraps(
  questions: MockTestQuestionRow[],
  wrongQuestionIds: Iterable<string>
): TrapSummaryRow[] {
  const wrong = new Set(wrongQuestionIds);
  const counts = new Map<string, number>();
  const ko = questions.some((q) => isTopikTestId(q.test_id));
  for (const q of questions) {
    const type = q.tutor_note?.trapType;
    if (!type || !TRAP_TYPES[type] || !wrong.has(q.id)) continue;
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([type, count]) => ({
      type,
      count,
      ...TRAP_TYPES[type],
      ...(ko && TRAP_ADVICE_KO[type] ? { advice: TRAP_ADVICE_KO[type] } : {}),
    }))
    .sort((a, b) => b.count - a.count);
}
