/**
 * CSCA (来华留学本科入学学业水平测试) бэлтгэл — математик, физик, хими, 理科中文.
 *
 * Агуулга repo дотор `content/csca/<subject>/<lessonId>.json`. Хичээл бүр:
 *  1. `teach`  — Тэмээ багшийн дэлгэцүүд (нэр томьёо, асуултын хэв маяг, арга)
 *  2. `reader` — «Асуулт уншигч»: хятад асуултыг эхлээд ТАЙЛЖ (юу асууж байна),
 *                дараа нь бодно. Асуулт бүр албан ёсны жишээ тестийн нэг асуултын
 *                төрөл, хүндрэлийг дагасан ӨӨРИЙН асуулт (хуулбар биш).
 *
 * Хориг: csca.cn-ийн жишээ тест, хөтөлбөрийг үгчлэн хуулахгүй.
 */
import type { TemeeSection } from "@/types/temee-lesson";

export type CscaSubject = "math" | "physics" | "chemistry" | "likezhongwen" | "wenke";

export type CscaTerm = {
  zh: string;
  py: string;
  mn: string;
  en?: string;
};

export type CscaReaderItem = {
  id: string;
  /** Асуулт хятадаар (шалгалтын хэв маягаар). */
  q_zh: string;
  /** Асуулт англиар (шалгалтыг англиар өгч болдог тул). */
  q_en?: string;
  /** 1-р алхам: «Энэ асуулт юу хүсэж байна?» */
  ask: {
    options: string[];
    answer: number;
    /** Тайлсны дараа Балдан хэлэх: асуултыг монголоор. */
    mn: string;
  };
  /** 2-р алхам: сонголтууд. */
  options: string[];
  answer: number;
  /** Зөв/буруугийн дараа Балдангийн тайлбар (2–4 мөр). */
  explain: string[];
  /** Хамгийн түгээмэл занга (буруу сонголтын индекс → яагаад). */
  trap?: { option: number; why: string };
  /** Аль дэлгэцэд заасан. */
  taught: string[];
  /** Асуултын зураг — SVG markup (如图 асуулт). */
  figure?: string;
};

export type CscaLesson = {
  id: string;
  subject: CscaSubject;
  version: number;
  status: "draft" | "live";
  /** true бол хичээлийн жагсаалтад харагдахгүй; зөвхөн шалгалт/өдрийн асуултын сан. */
  bank?: boolean;
  /** Сангийн эх: жинхэнэ шалгалтын огноо (YYYY-MM-DD). */
  exam_date?: string;
  title_mn: string;
  title_zh: string;
  /** Хөтөлбөрийн аль хэсэг (монголоор). */
  syllabus_mn: string[];
  intro_mn: string;
  /** Энэ хичээлд гарах нэр томьёо (уншигчид дарахад гарна). */
  terms: CscaTerm[];
  teach: TemeeSection;
  reader: CscaReaderItem[];
  /** Уншигчийн алхмын гарчиг (理科中文-д өөр: «Энэ өгүүлбэр юу гэж байна?» / «Аль томьёо вэ?»). */
  reader_labels?: { step1: string; step2: string; kicker?: string };
};

export type CscaLessonSummary = {
  id: string;
  subject: CscaSubject;
  title_mn: string;
  title_zh: string;
  status: "draft" | "live";
  termCount: number;
  readerCount: number;
  minutes: number;
};

export type CscaSubjectMeta = {
  id: CscaSubject;
  title_mn: string;
  title_zh: string;
  /** Шалгалтын хэлбэр: хугацаа, асуултын тоо, хэл. */
  exam_mn: string;
  lessons: string[];
  /** Жагсаалтад харагдахгүй нэмэлт асуултын сан (шалгалт, өдрийн 5). */
  bank?: string[];
};
