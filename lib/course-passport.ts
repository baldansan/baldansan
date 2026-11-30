/**
 * Номын паспорт — ном HSK 3.0 стандартын (2025 大纲, аппын hsk_words-тэй ижил) үгийн
 * жагсаалтаас хэдийг нь заадгийг тоогоор. Эх: scripts/passport/build-course-passport.py
 * → lib/course-passport.data.json (статик; ном өөрчлөгдөхөд скриптийг дахин ажиллуулна).
 */
import data from "./course-passport.data.json";

export type CoursePassportLesson = {
  id: string;
  words: number;
  levelWords: number;
  lowerWords: number;
  higherWords: number;
  otherWords: number;
  grammar: number;
};

export type CoursePassport = {
  level: number;
  lessons: number;
  wordsTotal: number;
  levelWords: { covered: number; total: number };
  lowerWords: number;
  higherWords: number;
  otherWords: number;
  grammar: { covered: number; total: number; bookPoints: number };
  byLesson: CoursePassportLesson[];
  /** Хоёр дэвтэртэй түвшний нийлбэр паспортын id (ж: xinhsk4a → xinhsk4) */
  combined?: string;
  parts?: string[];
};

const PASSPORTS = data as unknown as Record<string, CoursePassport>;

export function coursePassport(courseId: string): CoursePassport | null {
  return PASSPORTS[courseId] ?? null;
}

export function passportPercent(p: Pick<CoursePassport, "levelWords">): number {
  if (!p.levelWords.total) return 0;
  return Math.round((p.levelWords.covered / p.levelWords.total) * 100);
}
