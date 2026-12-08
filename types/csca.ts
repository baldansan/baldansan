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
import type { TemeeSection, TemeeVisual } from "@/types/temee-lesson";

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
  /** Холбогдох ойлголтууд (concept id) — буруу хариулахад энд буцаана. */
  concepts?: string[];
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

/** Нэг жижиг ойлголт — «10 жилдээ сураагүй» зүйлийг тэгээс заах нэгж. */
export type CscaConceptStep = {
  /** Алхмын асуулт (монгол) — сурагч өөрөө хариулна. */
  ask_mn: string;
  options: string[];
  answer: number;
  /** Хариулсны дараа харагдах алхмын тайлбар. */
  show_mn: string;
};

export type CscaConceptDrill = {
  q_zh: string;
  q_mn: string;
  options: string[];
  answer: number;
  explain: string;
  /** 1 амархан · 2 дунд · 3 шалгалтын түвшин */
  level: 1 | 2 | 3;
};

export type CscaConcept = {
  id: string;
  subject: CscaSubject;
  chapter: string;
  chapter_mn: string;
  title_mn: string;
  title_zh: string;
  /** Өмнө нь мэдэх ёстой ойлголтууд (id). */
  prereq: string[];
  /** Яагаад сурдаг вэ, хаана хэрэглэнэ. */
  why: string[];
  /** Санаа — зургаар ойлгуулах. */
  idea: { say: string[]; visual?: TemeeVisual | { kind: "interactive"; name: string } };
  /** Нэг жишээг алхам алхмаар. */
  example: { q_zh: string; q_mn: string; steps: CscaConceptStep[] };
  drills: CscaConceptDrill[];
  terms: CscaTerm[];
  /** Санааг харуулах зураг (SVG, currentColor ашиглана) + доорх нэг мөр тайлбар. Хэрэгтэй ойлголтод л. */
  picture?: { svg: string; caption: string };
  /** Богино түүх — «яагаад хэрэг болсон бэ». Жинхэнэ түүхтэй цөөн ойлголтод л. */
  story?: { title: string; lines: string[] };
};

export type CscaConceptSummary = Pick<CscaConcept, "id" | "subject" | "chapter" | "chapter_mn" | "title_mn" | "title_zh" | "prereq">;
