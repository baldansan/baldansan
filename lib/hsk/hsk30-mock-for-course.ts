/**
 * HSK 3.0 номын төгсгөлд санал болгох загвар шалгалт (全真模拟).
 * xinhsk1→M12601, xinhsk2→M22601, xinhsk3→M32601, xinhsk4a→(дараагийн ном 4下), xinhsk4b→M42601.
 */
export type CourseFinishSuggestion =
  | { kind: "mock"; testId: string; level: number; href: string; label: string }
  | { kind: "course"; courseId: string; href: string; label: string };

export function courseFinishSuggestion(courseId: string): CourseFinishSuggestion | null {
  const m = /^xinhsk([1-6])([ab])?$/.exec(courseId);
  if (!m) return null;
  const level = Number(m[1]);
  if (m[2] === "a") {
    const next = `xinhsk${level}b`;
    return { kind: "course", courseId: next, href: `/courses/${next}`, label: `HSK${level} 下 ном руу →` };
  }
  const testId = `M${level}2601`;
  return {
    kind: "mock",
    testId,
    level,
    href: `/test/${testId}`,
    label: `HSK ${level} 3.0 загвар шалгалт өгөх →`,
  };
}
