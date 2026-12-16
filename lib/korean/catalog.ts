import { BOOK1_INDEX } from "@/components/hangul/book1";
import { BOOK2 } from "@/components/hangul/book2";
import { BOOK3A } from "@/components/hangul/book3a";
import { BOOK3B } from "@/components/hangul/book3b";
import { BOOK4A } from "@/components/hangul/book4a";
import { BOOK4B } from "@/components/hangul/book4b";
import { BOOK5_INDEX } from "@/components/hangul/book5";
import { BOOK6_INDEX } from "@/components/hangul/book6";
import { HANGUL_INDEX } from "@/components/hangul/lessons";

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
};

export type KoreanSection = {
  id: string;
  name: string;
  /** Шалгах дэлгэцийн (/korean/shalgah) номын түлхүүр. */
  rows: KoreanLessonRow[];
};

type IndexRow = { id: string; title: string; mn?: string };

function bookSection(key: string, name: string, rows: IndexRow[]): KoreanSection {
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
      })),
    },
    bookSection("2", "2-р ном", BOOK2.index),
    bookSection("3a", "3A ном", BOOK3A.index),
    bookSection("3b", "3B ном", BOOK3B.index),
    bookSection("4a", "4A ном", BOOK4A.index),
    bookSection("4b", "4B ном", BOOK4B.index),
    bookSection("5a", "5A ном", BOOK5_INDEX["5a"]),
    bookSection("5b", "5B ном", BOOK5_INDEX["5b"]),
    bookSection("6", "6-р ном (6A · 6B)", BOOK6_INDEX),
  ];
}
