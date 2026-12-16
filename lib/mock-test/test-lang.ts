/**
 * Шалгалтын хэл: HSK (zh) эсвэл TOPIK (ko).
 * TOPIK тестийн id: K1xxxx = TOPIK I, K2xxxx = TOPIK II; xxxx = шалгалтын дугаар (жнь K10102 = TOPIK I, 102-р).
 */
export type MockTestLanguage = "zh" | "ko";

export function isTopikTestId(id: string): boolean {
  return /^K[12]\d{4}[A-Z]?$/i.test(id.trim());
}

export function mockTestLanguageFromId(id: string): MockTestLanguage {
  return isTopikTestId(id) ? "ko" : "zh";
}

export function parseMockTestLanguage(raw: unknown, id?: string): MockTestLanguage {
  if (raw === "ko" || raw === "zh") return raw;
  return id ? mockTestLanguageFromId(id) : "zh";
}

export type TopikMeta = { level: 1 | 2; round: number; variant: string | null; label: string };

export function describeTopikId(id: string): TopikMeta | null {
  const m = /^K([12])(\d{4})([A-Z]?)$/.exec(id.trim().toUpperCase());
  if (!m) return null;
  const level = Number(m[1]) as 1 | 2;
  const round = Number(m[2]);
  return { level, round, variant: m[3] || null, label: `${round}-р шалгалт${m[3] ? ` ${m[3]}` : ""}` };
}

/** Түвшний нэр: «HSK 4» / «TOPIK II». */
export function testLevelLabel(test: { id: string; hsk_level: number; language?: MockTestLanguage }): string {
  const lang = test.language ?? mockTestLanguageFromId(test.id);
  if (lang === "ko") return test.hsk_level >= 2 ? "TOPIK II" : "TOPIK I";
  return test.hsk_level >= 7 ? "HSK 7–9" : `HSK ${test.hsk_level}`;
}

/**
 * TOPIK-ийн албан ёсны түвшний босго (нийт оноо).
 * TOPIK I (200): 1-р түвшин 80+, 2-р түвшин 140+.
 * TOPIK II (300): 3 → 120, 4 → 150, 5 → 190, 6 → 230.
 */
export const TOPIK_GRADE_THRESHOLDS: Record<1 | 2, Array<{ grade: number; min: number }>> = {
  1: [
    { grade: 2, min: 140 },
    { grade: 1, min: 80 },
  ],
  2: [
    { grade: 6, min: 230 },
    { grade: 5, min: 190 },
    { grade: 4, min: 150 },
    { grade: 3, min: 120 },
  ],
};

/** Авсан нийт оноогоор TOPIK-ийн түвшин (0 = түвшинд хүрээгүй). */
export function topikGrade(level: 1 | 2, total: number): number {
  for (const row of TOPIK_GRADE_THRESHOLDS[level]) {
    if (total >= row.min) return row.grade;
  }
  return 0;
}

/** Дараагийн түвшинд хэдэн оноо дутаж байна (null = дээд түвшин). */
export function topikNextGrade(level: 1 | 2, total: number): { grade: number; missing: number } | null {
  const rows = [...TOPIK_GRADE_THRESHOLDS[level]].sort((a, b) => a.min - b.min);
  for (const row of rows) {
    if (total < row.min) return { grade: row.grade, missing: row.min - total };
  }
  return null;
}

/** TOPIK-д «тэнцэх» босго = хамгийн доод түвшин. */
export function topikPassThreshold(level: 1 | 2): number {
  const rows = TOPIK_GRADE_THRESHOLDS[level];
  return rows[rows.length - 1].min;
}
