/**
 * «Тэмээ багшийн шалгалтын заавар» — HSK 3.0 загвар шалгалтын (M…) асуултын төрөл бүрийг
 * жишээ, алхам, урхи, дасгал асуултаар заана; мөн HSK 2.0 → 3.0 өөрчлөлтийг тайлбарлана.
 * Агуулга: content/temee-test-guide/hsk{N}.json (зөвхөн сервер талд уншина, prop-оор дамжина).
 */
import hsk1 from "@/content/temee-test-guide/hsk1.json";
import hsk2 from "@/content/temee-test-guide/hsk2.json";
import hsk3 from "@/content/temee-test-guide/hsk3.json";
import hsk4 from "@/content/temee-test-guide/hsk4.json";
import hsk5 from "@/content/temee-test-guide/hsk5.json";
import hsk6 from "@/content/temee-test-guide/hsk6.json";
import { isHsk30TestId } from "@/lib/mock-test/test-id-meta";

export type TestGuideOption = { key: string; text: string };

export type TestGuideQuestion = {
  stem: string;
  options: TestGuideOption[];
  answer: string;
  transcript?: string;
  note?: string;
  explain?: string;
};

export type TestGuidePart = {
  skill: string;
  part: number;
  q_type: string;
  title: string;
  say: string[];
  example: TestGuideQuestion;
  steps: string[];
  trap: string;
  practice: TestGuideQuestion;
};

export type TestGuide = {
  level: number;
  testIds: string[];
  intro: {
    say: string[];
    changes: { icon: string; title: string; text: string }[];
    tips: string[];
  };
  parts: TestGuidePart[];
};

const GUIDES: Record<number, TestGuide> = {
  1: hsk1 as TestGuide,
  2: hsk2 as TestGuide,
  3: hsk3 as TestGuide,
  4: hsk4 as TestGuide,
  5: hsk5 as TestGuide,
  6: hsk6 as TestGuide,
};

/** Шалгалтын id + түвшнээс заавар — зөвхөн HSK 3.0 (M…) шалгалтад. */
export function testGuideFor(testId: string, hskLevel: number): TestGuide | null {
  if (!isHsk30TestId(testId)) return null;
  return GUIDES[hskLevel] ?? null;
}

export function findGuidePart(guide: TestGuide | null, skill: string, part: number): TestGuidePart | null {
  if (!guide) return null;
  return guide.parts.find((p) => p.skill === skill && p.part === part) ?? null;
}

export function guidePartSeenKey(level: number, skill: string, part: number): string {
  return `temee-test-guide-seen:${level}:${skill}:${part}`;
}
