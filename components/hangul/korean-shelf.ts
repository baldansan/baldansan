import { BOOK1_INDEX, BOOK1_LESSONS } from "./book1";
import { BOOK2 } from "./book2";
import { BOOK3A } from "./book3a";
import { BOOK3B } from "./book3b";
import { BOOK4A } from "./book4a";
import { BOOK4B } from "./book4b";
import { BOOK5_INDEX, BOOK5_LESSONS } from "./book5";
import { BOOK6_INDEX, BOOK6_LESSONS } from "./book6";
import { HANGUL_INDEX } from "./lessons";
import { bookOverview } from "./overview";

/** Солонгос номын тавиур: нүүр (/korean), «Ном» (/korean/nom), профайл гурвуулаа нэг эх сурвалжаас авна. */
export function koreanShelf() {
  return {
    hangul: HANGUL_INDEX,
    book1: BOOK1_INDEX,
    book1Overview: bookOverview(BOOK1_LESSONS, BOOK1_INDEX),
    books: [
      { key: "2", name: "2-р ном: 세종학당 한국어 2", rows: BOOK2.index, overview: bookOverview(BOOK2.lessons, BOOK2.index), total: 20 },
      { key: "3a", name: "3A ном: 세종학당 한국어 3A", rows: BOOK3A.index, overview: bookOverview(BOOK3A.lessons, BOOK3A.index), total: 10 },
      { key: "3b", name: "3B ном: 세종학당 한국어 3B", rows: BOOK3B.index, overview: bookOverview(BOOK3B.lessons, BOOK3B.index), total: 10 },
      { key: "4a", name: "4A ном: 세종학당 한국어 4A", rows: BOOK4A.index, overview: bookOverview(BOOK4A.lessons, BOOK4A.index), total: 10 },
      { key: "4b", name: "4B ном: 세종학당 한국어 4B", rows: BOOK4B.index, overview: bookOverview(BOOK4B.lessons, BOOK4B.index), total: 10 },
      { key: "5a", name: "5A ном (ахисан шат): 세종학당 한국어 5A", rows: BOOK5_INDEX["5a"], overview: bookOverview(BOOK5_LESSONS["5a"], BOOK5_INDEX["5a"]), total: 10 },
      { key: "5b", name: "5B ном (ахисан шат): 세종학당 한국어 5B", rows: BOOK5_INDEX["5b"], overview: bookOverview(BOOK5_LESSONS["5b"], BOOK5_INDEX["5b"]), total: 10 },
      { key: "6", name: "6-р ном (ахисан шат): 세종학당 한국어 6A · 6B", rows: BOOK6_INDEX, overview: bookOverview(BOOK6_LESSONS, BOOK6_INDEX), total: 20 },
    ],
  };
}

/** Профайлд: ном бүрийн нэр, явцын түлхүүрүүд (давтлага хичээлгүй). */
export function koreanShelfKeys(): { id: string; name: string; keys: string[] }[] {
  const shelf = koreanShelf();
  return [
    { id: "hangul", name: "Хангыл", keys: shelf.hangul.map((r) => `h${r.id}`) },
    { id: "1", name: "1-р ном", keys: shelf.book1.filter((r) => !r.id.startsWith("r")).map((r) => `b${r.id}`) },
    ...shelf.books.map((b) => ({
      id: b.key,
      name: b.name.split(":")[0].replace(" (ахисан шат)", ""),
      keys: b.rows.filter((r) => !r.id.startsWith("r")).map((r) => `k${b.key}-${r.id}`),
    })),
  ];
}
