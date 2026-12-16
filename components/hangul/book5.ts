/**
 * «세종학당 한국어 5A, 5B» (ахисан шат). Хичээл бүр нэг JSON: ./book5/a01…a10 (5A), b01…b10 (5B).
 * Угсрагч: ./book5-build.ts. Дуу: python scripts/korean/tts_book5.py a 1 2 …  → public/korean5a/lN, public/korean5b/lN.
 */
import type { Lesson } from "./lessons";
import { buildBook5Lesson, type Book5Spec } from "./book5-build";
import a01 from "./book5/a01.json";
import a02 from "./book5/a02.json";
import a03 from "./book5/a03.json";
import a04 from "./book5/a04.json";
import a05 from "./book5/a05.json";
import a06 from "./book5/a06.json";
import a07 from "./book5/a07.json";
import a08 from "./book5/a08.json";
import a09 from "./book5/a09.json";
import a10 from "./book5/a10.json";
import b01 from "./book5/b01.json";
import b02 from "./book5/b02.json";
import b03 from "./book5/b03.json";
import b04 from "./book5/b04.json";
import b05 from "./book5/b05.json";
import b06 from "./book5/b06.json";
import b07 from "./book5/b07.json";
import b08 from "./book5/b08.json";
import b09 from "./book5/b09.json";
import b10 from "./book5/b10.json";

export type Book5Vol = "5a" | "5b";

const SPECS: Record<Book5Vol, Book5Spec[]> = {
  "5a": [a01, a02, a03, a04, a05, a06, a07, a08, a09, a10] as Book5Spec[],
  "5b": [b01, b02, b03, b04, b05, b06, b07, b08, b09, b10] as Book5Spec[],
};

export const BOOK5_LABEL: Record<Book5Vol, string> = { "5a": "5A", "5b": "5B" };

function build(vol: Book5Vol): Record<string, Lesson> {
  const specs = SPECS[vol];
  return Object.fromEntries(
    specs.map((spec, i) => {
      const after = specs[i + 1];
      const next = after
        ? { href: `/korean/${vol}/${after.n}`, label: `Дараагийн хичээл: ${after.title}` }
        : vol === "5a"
          ? { href: `/korean/5b/${SPECS["5b"][0].n}`, label: `5B ном: ${SPECS["5b"][0].title}` }
          : { href: "/korean", label: "Хичээлийн жагсаалт" };
      return [String(spec.n), buildBook5Lesson(spec, `/korean${vol}/l${spec.n}`, String(spec.n), next)];
    })
  );
}

export const BOOK5_LESSONS: Record<Book5Vol, Record<string, Lesson>> = { "5a": build("5a"), "5b": build("5b") };

export const BOOK5_INDEX: Record<Book5Vol, { id: string; title: string; mn: string }[]> = {
  "5a": SPECS["5a"].map((s) => ({ id: String(s.n), title: s.title, mn: s.mn })),
  "5b": SPECS["5b"].map((s) => ({ id: String(s.n), title: s.title, mn: s.mn })),
};

export const BOOK5_LESSON_IDS = (vol: Book5Vol) => Object.keys(BOOK5_LESSONS[vol]);
