import { BOOK1_INDEX, BOOK1_LESSONS } from "@/components/hangul/book1";
import { BOOK2 } from "@/components/hangul/book2";
import { BOOK3A } from "@/components/hangul/book3a";
import { BOOK3B } from "@/components/hangul/book3b";
import { BOOK4A } from "@/components/hangul/book4a";
import { BOOK4B } from "@/components/hangul/book4b";
import { BOOK5_INDEX, BOOK5_LESSONS } from "@/components/hangul/book5";
import { BOOK6_INDEX, BOOK6_LESSONS } from "@/components/hangul/book6";
import { HANGUL_INDEX, type Lesson } from "@/components/hangul/lessons";

/**
 * Солонгос хэлний бүх хичээлийн жагсаалт — админы «Солонгос хэл» хэсэгт.
 * `key` нь сурагчийн явц, онооны түлхүүртэй яг адил (components/hangul/korean-index.tsx,
 * hangul-play.tsx: оноо `ko:<key>`): h<N> хангыл, b<id> 1-р ном, k<ном>-<id> бусад ном.
 * Шинэ ном нэмбэл app/korean/page.tsx-тэй хамт энд нэг мөр нэмнэ.
 */
export type KoreanLessonRow = {
  key: string;
  href: string;
  no: string;
  title: string;
  mn?: string;
  review: boolean;
  /** Хичээлийн алхмууд (үгс, дүрэм 1 …) — багш хэсэгчилж өгөхөд. Алхамгүй хичээлд хоосон. */
  parts: KoreanPartRow[];
};

export type KoreanPartRow = { key: string; label: string; sub?: string; kind: string };

function partsOf(lesson: Lesson | undefined): KoreanPartRow[] {
  const list = lesson?.parts ?? [];
  return list.length > 1 ? list.map((p) => ({ key: p.key, label: p.label, sub: p.sub, kind: p.kind })) : [];
}

export type KoreanSection = {
  id: string;
  name: string;
  /** Шалгах дэлгэцийн (/korean/shalgah) номын түлхүүр. */
  rows: KoreanLessonRow[];
};

type IndexRow = { id: string; title: string; mn?: string };

function bookSection(key: string, name: string, rows: IndexRow[], lessons: Record<string, Lesson>): KoreanSection {
  return {
    id: key,
    name,
    rows: rows.map((r) => ({
      key: `k${key}-${r.id}`,
      href: `/korean/${key}/${r.id}`,
      no: r.id,
      title: r.title,
      mn: r.mn,
      review: /^r\d+$/.test(r.id),
      parts: partsOf(lessons[r.id]),
    })),
  };
}

export function getKoreanCatalog(): KoreanSection[] {
  return [
    {
      id: "hangul",
      name: "Хангыл (үсэг)",
      rows: HANGUL_INDEX.map((r, i) => ({
        key: `h${r.id}`,
        href: `/hangul/${r.id}`,
        no: String(i + 1),
        title: r.title,
        review: false,
        parts: [],
      })),
    },
    {
      id: "1",
      name: "1-р ном",
      rows: BOOK1_INDEX.map((r) => ({
        key: `b${r.id}`,
        href: `/korean/1/${r.id}`,
        no: r.id,
        title: r.title,
        mn: r.mn,
        review: r.id.startsWith("r"),
        parts: partsOf(BOOK1_LESSONS[r.id]),
      })),
    },
    bookSection("2", "2-р ном", BOOK2.index, BOOK2.lessons),
    bookSection("3a", "3A ном", BOOK3A.index, BOOK3A.lessons),
    bookSection("3b", "3B ном", BOOK3B.index, BOOK3B.lessons),
    bookSection("4a", "4A ном", BOOK4A.index, BOOK4A.lessons),
    bookSection("4b", "4B ном", BOOK4B.index, BOOK4B.lessons),
    bookSection("5a", "5A ном", BOOK5_INDEX["5a"], BOOK5_LESSONS["5a"]),
    bookSection("5b", "5B ном", BOOK5_INDEX["5b"], BOOK5_LESSONS["5b"]),
    bookSection("6", "6-р ном (6A · 6B)", BOOK6_INDEX, BOOK6_LESSONS),
  ];
}
