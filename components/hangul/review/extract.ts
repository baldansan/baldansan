import { AUDIO_V, type Item, type Lesson } from "../lessons";

/** Шалгагчид нэг дэлгэцээр үзүүлэх нэгж. */
export type ReviewItem = {
  key: string;
  lesson: string;
  kind: "Үг, өгүүлбэр" | "Дүрмийн тайлбар" | "Асуулт" | "Бичих дараалал";
  ko?: string;
  mn?: string;
  audio?: string;
  options?: { text: string; right: boolean }[];
  /** Зурлагын дарааллыг дугаартайгаар зурж үзүүлэх үсэг. */
  strokes?: string;
};

const idOf = (src?: string) => (src ? src.split("/").pop()!.replace(/\.mp3.*$/, "") : "");

/** Хичээлийн бүх шатнаас шалгах зүйлсийг давхардалгүй түүнэ. Тоглоомын асуултаас зөвхөн гараар бичсэнийг авна. */
export function extractLesson(lessonId: string, lesson: Lesson): ReviewItem[] {
  const out: ReviewItem[] = [];
  const seenIds = new Set<string>();
  const seenBig = new Set<string>();
  const seenKeys = new Set<string>();
  const push = (item: ReviewItem) => {
    if (seenKeys.has(item.key)) return;
    seenKeys.add(item.key);
    out.push(item);
  };
  const addItem = (x: Item) => {
    seenBig.add(x.big);
    if (seenIds.has(x.id)) return;
    seenIds.add(x.id);
    push({
      key: `${lessonId}:${x.id}`,
      lesson: lessonId,
      kind: "Үг, өгүүлбэр",
      ko: x.say && x.say !== x.big ? `${x.big}  (${x.say})` : x.big,
      mn: [x.hint, x.trick].filter(Boolean).join("\n"),
      audio: x.mute ? undefined : `${lesson.audioDir}/${x.id}.mp3${AUDIO_V}`,
    });
  };
  lesson.stages.forEach((stage, si) => {
    if (stage.kind === "story") {
      stage.panels.forEach((p, pi) =>
        push({ key: `${lessonId}:story${si}-${pi}`, lesson: lessonId, kind: "Дүрмийн тайлбар", ko: p.glyph, mn: `${p.title}\n${p.text}` })
      );
    } else if (stage.kind === "cards" || stage.kind === "phrases" || stage.kind === "chant") {
      stage.items.forEach(addItem);
    } else if (stage.kind === "rules") {
      stage.rules.forEach((r, ri) => {
        push({ key: `${lessonId}:rule${si}-${ri}`, lesson: lessonId, kind: "Дүрмийн тайлбар", ko: `${r.row.join(" + ")} → ${r.result}`, mn: r.text });
        r.items.forEach(addItem);
      });
    } else if (stage.kind === "twins") {
      stage.pairs.forEach((p) =>
        push({
          key: `${lessonId}:${p.id}`,
          lesson: lessonId,
          kind: "Үг, өгүүлбэр",
          ko: p.pair,
          mn: p.tip,
          audio: `${lesson.audioDir}/${p.id}.mp3${AUDIO_V}`,
        })
      );
    } else if (stage.kind === "game") {
      // Санамсаргүй түүвэртэй тоглоомоос бүх асуултыг авахын тулд хэд дахин үүсгэнэ.
      for (let t = 0; t < 5; t++) {
        for (const r of stage.make()) {
          const aid = idOf(r.audio);
          if (!r.show && aid && seenIds.has(aid)) continue; // үгийн жагсаалтаас автоматаар гарсан сонсох асуулт
          if (r.show && seenBig.has(r.show)) continue; // үгийн утга таах асуулт
          if (r.show && r.options.every((o) => seenBig.has(o.big))) continue;
          const head = r.show ?? r.speak ?? "";
          push({
            key: `${lessonId}:g:${head}|${aid}|${r.answer}`,
            lesson: lessonId,
            kind: "Асуулт",
            ko: head || undefined,
            mn: `${stage.title} — ${r.ask}`,
            audio: r.audio,
            options: r.options.map((o) => ({ text: o.small ? `${o.big} (${o.small})` : o.big, right: o.key === r.answer })),
          });
        }
      }
    }
  });
  return out;
}

export type ReviewBook = { key: string; name: string; items: ReviewItem[]; lessons: { id: string; label: string; start: number }[] };

export function extractBook(
  key: string,
  name: string,
  lessons: Record<string, Lesson>,
  order: { id: string; title: string }[]
): ReviewBook {
  const items: ReviewItem[] = [];
  const index: ReviewBook["lessons"] = [];
  for (const row of order) {
    if (/^k?r\d/.test(row.id)) continue; // давтлага нь хичээлийн агуулгыг давтдаг
    const lesson = lessons[row.id];
    if (!lesson) continue;
    index.push({ id: row.id, label: `${row.id} · ${row.title}`, start: items.length });
    items.push(...extractLesson(row.id, lesson));
  }
  return { key, name, items, lessons: index };
}

/** Ном бүрийг зөвхөн сонгосон үед нь татна. */
export const REVIEW_BOOKS: { key: string; name: string; load: () => Promise<ReviewBook> }[] = [
  {
    key: "strokes",
    name: "Үсэг бичих дараалал",
    load: async () => {
      const m = await import("../hangul-strokes");
      const items: ReviewItem[] = m.HANGUL_STROKE_GLYPHS.map((g) => ({
        key: `stroke:${g}`,
        lesson: g,
        kind: "Бичих дараалал",
        ko: g,
        mn: `${m.hangulStrokes(g)?.length ?? 0} зурлага. Дугаар = дараалал, сум = чиглэл.`,
        strokes: g,
      }));
      return { key: "strokes", name: "Үсэг бичих дараалал", items, lessons: [{ id: "all", label: "Бүх үсэг", start: 0 }] };
    },
  },
  {
    key: "hangul",
    name: "Хангыл",
    load: async () => {
      const m = await import("../lessons");
      return extractBook("hangul", "Хангыл", m.HANGUL_LESSONS, m.HANGUL_INDEX);
    },
  },
  {
    key: "1",
    name: "1-р ном",
    load: async () => {
      const m = await import("../book1");
      return extractBook("1", "1-р ном", m.BOOK1_LESSONS, m.BOOK1_INDEX);
    },
  },
  { key: "2", name: "2-р ном", load: async () => fromMade("2", "2-р ном", (await import("../book2")).BOOK2) },
  { key: "3a", name: "3A ном", load: async () => fromMade("3a", "3A ном", (await import("../book3a")).BOOK3A) },
  { key: "3b", name: "3B ном", load: async () => fromMade("3b", "3B ном", (await import("../book3b")).BOOK3B) },
  { key: "4a", name: "4A ном", load: async () => fromMade("4a", "4A ном", (await import("../book4a")).BOOK4A) },
  { key: "4b", name: "4B ном", load: async () => fromMade("4b", "4B ном", (await import("../book4b")).BOOK4B) },
  {
    key: "5a",
    name: "5A ном",
    load: async () => {
      const m = await import("../book5");
      return extractBook("5a", "5A ном", m.BOOK5_LESSONS["5a"], m.BOOK5_INDEX["5a"]);
    },
  },
  {
    key: "5b",
    name: "5B ном",
    load: async () => {
      const m = await import("../book5");
      return extractBook("5b", "5B ном", m.BOOK5_LESSONS["5b"], m.BOOK5_INDEX["5b"]);
    },
  },
  {
    key: "6",
    name: "6A · 6B ном",
    load: async () => {
      const m = await import("../book6");
      return extractBook("6", "6A · 6B ном", m.BOOK6_LESSONS, m.BOOK6_INDEX);
    },
  },
];

function fromMade(key: string, name: string, book: { lessons: Record<string, Lesson>; index: { id: string; title: string }[] }) {
  return extractBook(key, name, book.lessons, book.index);
}
