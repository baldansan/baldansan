/**
 * «세종학당 한국어 6A · 6B» (ахисан шат) — бүлэг бүр нэг JSON (components/hangul/book6/a01.json … b10.json).
 * Угсрагч: book6-build.ts (багшийн заах дараалал + аппын тоглоом).
 * Дуу: python scripts/korean/tts_book6.py a1 a2 … → public/korean6/<id>/
 * Хичээлийн id: a1…a10 (6A), b1…b10 (6B). Хаяг: /korean/6/<id>
 */
import { buildBook6Lesson, type Book6Spec } from "./book6-build";
import type { Lesson } from "./lessons";
import a01 from "./book6/a01.json";
import a02 from "./book6/a02.json";
import a03 from "./book6/a03.json";
import a04 from "./book6/a04.json";
import a05 from "./book6/a05.json";
import a06 from "./book6/a06.json";
import a07 from "./book6/a07.json";
import a08 from "./book6/a08.json";
import a09 from "./book6/a09.json";
import a10 from "./book6/a10.json";
import b01 from "./book6/b01.json";
import b02 from "./book6/b02.json";
import b03 from "./book6/b03.json";
import b04 from "./book6/b04.json";
import b05 from "./book6/b05.json";
import b06 from "./book6/b06.json";
import b07 from "./book6/b07.json";
import b08 from "./book6/b08.json";
import b09 from "./book6/b09.json";
import b10 from "./book6/b10.json";

const A = [a01, a02, a03, a04, a05, a06, a07, a08, a09, a10] as unknown as Book6Spec[];
const B = [b01, b02, b03, b04, b05, b06, b07, b08, b09, b10] as unknown as Book6Spec[];

type Entry = { id: string; spec: Book6Spec };
const ENTRIES: Entry[] = [
  ...A.map((spec) => ({ id: `a${spec.n}`, spec })),
  ...B.map((spec) => ({ id: `b${spec.n}`, spec })),
];

const label = (id: string) => `6${id[0].toUpperCase()} · ${id.slice(1)}-р бүлэг`;

export const BOOK6_LESSONS: Record<string, Lesson> = Object.fromEntries(
  ENTRIES.map((e, i) => {
    const nextEntry = ENTRIES[i + 1];
    const next = nextEntry
      ? { href: `/korean/6/${nextEntry.id}`, label: label(nextEntry.id) }
      : { href: "/korean", label: "Хичээлийн жагсаалт" };
    return [e.id, buildBook6Lesson(e.spec, next, { dir: `/korean6/${e.id}`, id: e.id })];
  })
);

export const BOOK6_INDEX: { id: string; title: string; mn: string }[] = ENTRIES.map((e) => ({
  id: e.id,
  title: e.spec.title,
  mn: e.spec.mn,
}));
export const BOOK6_LESSON_IDS = Object.keys(BOOK6_LESSONS);
