/**
 * Солонгос хэлний түвшин тогтоох шалгалтын асуултын сан.
 * Ном бүрийн хичээл доторх ГАРААР БИЧСЭН дүрэм/үгийн асуултаас (уншлага, яриа ойлгох асуулт биш) түүнэ —
 * тиймээс асуулт нь тухайн номын түвшинтэй яг таарна.
 *   npx tsx scripts/korean/build_placement.ts   → components/hangul/placement/pool.json
 */
import fs from "fs";
import path from "path";
import { REVIEW_BOOKS } from "../../components/hangul/review/extract";

const SKIP = /ойлгосон уу|Ойлгосноо шалга|^Хариул|Сонсоод|сонс/i;
const PER_SLOT = 10;

type Q = { ko: string; title: string; ask: string; options: string[]; answer: number; lesson: string };
type Slot = { book: string; half: 0 | 1; start: string; startLabel: string; questions: Q[] };

(async () => {
  const slots: Slot[] = [];
  for (const b of REVIEW_BOOKS) {
    if (b.key === "hangul" || b.key === "strokes") continue;
    const book = await b.load();
    const lessons = book.lessons;
    const mid = Math.floor(lessons.length / 2);
    for (const half of [0, 1] as const) {
      const part = half === 0 ? lessons.slice(0, mid) : lessons.slice(mid);
      const ids = new Set(part.map((l) => l.id));
      const byLesson = new Map<string, Q[]>();
      for (const it of book.items) {
        if (it.kind !== "Асуулт" || !it.ko || it.audio || !it.options || !ids.has(it.lesson)) continue;
        const [title, ask = ""] = (it.mn ?? "").split(" — ");
        if (SKIP.test(title) || it.options.length < 3 || it.options.length > 5 || it.ko.length > 70) continue;
        if (it.options.filter((o) => o.right).length !== 1) continue;
        const list = byLesson.get(it.lesson) ?? [];
        list.push({ ko: it.ko, title, ask, options: it.options.map((o) => o.text), answer: it.options.findIndex((o) => o.right), lesson: it.lesson });
        byLesson.set(it.lesson, list);
      }
      // Хичээл бүрээс ээлжлэн авна (нэг хичээлийн асуулт давамгайлахгүй).
      const questions: Q[] = [];
      for (let round = 0; questions.length < PER_SLOT && round < 6; round++) {
        for (const l of part) {
          const list = byLesson.get(l.id) ?? [];
          // хичээл доторх өөр өөр дүрмээс авахын тулд алгасаж сонгоно
          const q = list[Math.floor((round * list.length) / 6)];
          if (q && !questions.includes(q) && questions.length < PER_SLOT) questions.push(q);
        }
      }
      slots.push({ book: b.key, half, start: part[0].id, startLabel: part[0].label, questions });
      console.log(b.key, half, "start", part[0].id, "questions", questions.length);
    }
  }
  const out = path.join(__dirname, "../../components/hangul/placement/pool.json");
  fs.writeFileSync(out, JSON.stringify(slots));
  console.log("→", out, fs.statSync(out).size, "bytes");
})();
