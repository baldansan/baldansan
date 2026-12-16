import {
  collectTargetLessonIds,
  type LessonTitleRow,
  weakLessonsFromResponses,
  type WeakLessonRecommendation,
} from "@/lib/mock-test/weak-lessons";
import {
  computeHskScoreBreakdown,
  hskMaxTotal,
  hskPassThreshold,
  type HskAttemptScoreMetadata,
  type HskScoreBreakdown,
  type WritingSelfGrade,
} from "@/lib/mock-test/hsk-scoring";
import { scoreResultFromSavedResponses } from "@/lib/mock-test/scoring";
import { mapQuestion } from "@/lib/mock-test/map-question";
import { parseMockTestLanguage } from "@/lib/mock-test/test-lang";
import { withTemeeNotes } from "@/lib/mock-test/temee-test-notes";
import type {
  MockTestQuestionRow,
  MockTestRow,
  MockTestScoreResult,
  MockTestSection,
} from "@/lib/mock-test/types";
import {
  createAnonServerSupabaseClient,
  createServerSupabaseClient,
  hasServerSupabaseConfig,
} from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { CATALOG_REVALIDATE_SECONDS, CATALOG_TAG } from "@/lib/cache/catalog-cache";

function mapSections(raw: unknown): MockTestSection[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((s) => {
    const sec = s as Record<string, unknown>;
    const timeMinRaw = sec.time_min ?? sec.timeMin;
    const timeMin =
      timeMinRaw != null && Number(timeMinRaw) > 0
        ? Number(timeMinRaw)
        : undefined;

    return {
      skill: String(sec.skill ?? ""),
      time_min: timeMin,
      audio_url: sec.audio_url ? String(sec.audio_url) : null,
      parts: Array.isArray(sec.parts)
        ? sec.parts.map((p) => {
            const part = p as Record<string, unknown>;
            return {
              part: Number(part.part),
              q_type: String(part.q_type ?? ""),
              range: part.range as [number, number],
              desc: part.desc ? String(part.desc) : undefined,
            };
          })
        : undefined,
    };
  });
}

function mapTest(raw: Record<string, unknown>): MockTestRow {
  return {
    id: String(raw.id),
    hsk_level: Number(raw.hsk_level),
    title: String(raw.title),
    total_questions: Number(raw.total_questions),
    time_limit_min: Number(raw.time_limit_min),
    has_writing: Boolean(raw.has_writing),
    sections: mapSections(raw.sections),
    created_at: String(raw.created_at),
    is_active: raw.is_active == null ? true : Boolean(raw.is_active),
    language: parseMockTestLanguage(raw.language, String(raw.id)),
  };
}


async function fetchMockTestsWith(
  client: SupabaseClient,
  hskLevel?: number,
  opts: { includeInactive?: boolean } = {}
): Promise<MockTestRow[]> {
  let query = client
    .from("mock_tests")
    .select("*")
    .order("hsk_level", { ascending: true })
    .order("id", { ascending: true });

  if (hskLevel != null) {
    query = query.eq("hsk_level", hskLevel);
  }
  // Нуусан (is_active=false) тестүүд суралцагчид харагдахгүй; админ бүгдийг харна.
  if (!opts.includeInactive) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error && !opts.includeInactive && /is_active/.test(error.message)) {
    // 084 migration хараахан ажиллаагүй → багана байхгүй; шүүлтгүйгээр буцаана.
    return fetchMockTestsWith(client, hskLevel, { includeInactive: true });
  }
  if (error || !data) return [];
  const tests = data.map((row) => mapTest(row as Record<string, unknown>));
  // Шинэ HSK 3.0 хэлбэрийн өөрсдийн загварууд (N3-01, N4-02 …) «тун удахгүй» төлөвт —
  // суралцагчийн жагсаалтад гарахгүй (2026-11-18-ны шийдвэр). Админ бүгдийг харна.
  return opts.includeInactive ? tests : tests.filter((t) => !isHsk30DraftTestId(t.id));
}

/** Өөрсдийн зохиосон HSK 3.0 загвар шалгалтын id: N + түвшин + дугаар (N4-01). */
export function isHsk30DraftTestId(id: string): boolean {
  return /^N\d-\d+$/.test(id);
}

export async function fetchMockTests(
  hskLevel?: number,
  opts: { includeInactive?: boolean } = {}
): Promise<MockTestRow[]> {
  if (!hasServerSupabaseConfig) return [];
  const client = await createServerSupabaseClient();
  if (!client) return [];
  return fetchMockTestsWith(client, hskLevel, opts);
}

/**
 * Нийтийн mock test жагсаалт — anon клиент, Data Cache 120с (tag: catalog:mock-tests).
 * /review зэрэг нийтийн хуудсанд; admin/хэрэглэгчийн үр дүнд fetchMockTests-ийг хэвээр хэрэглэ.
 */
const fetchMockTestsCachedInner = unstable_cache(
  async (hskLevel?: number): Promise<MockTestRow[]> => {
    const client = createAnonServerSupabaseClient();
    if (!client) throw new Error("no supabase client");
    const rows = await fetchMockTestsWith(client, hskLevel);
    // Хоосон үр дүнг кэшлэхгүй (DB түр алдааны үед «тест алга» гэж үлддэг байсан).
    if (rows.length === 0) throw new Error("empty mock test list — not caching");
    return rows;
  },
  ["public-mock-tests-v2"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: [CATALOG_TAG.mockTests] }
);

export async function fetchMockTestsCached(hskLevel?: number): Promise<MockTestRow[]> {
  if (!hasServerSupabaseConfig) return [];
  try {
    const cached = await fetchMockTestsCachedInner(hskLevel);
    if (cached.length > 0) return cached;
  } catch {
    // кэш хоосон/алдаатай — шууд уншина
  }
  const client = createAnonServerSupabaseClient();
  if (!client) return [];
  return fetchMockTestsWith(client, hskLevel);
}

async function fetchMockTestByIdWith(
  client: SupabaseClient,
  testId: string
): Promise<MockTestRow | null> {

  const { data, error } = await client
    .from("mock_tests")
    .select("*")
    .eq("id", testId.toUpperCase())
    .maybeSingle();

  if (error || !data) return null;
  return mapTest(data as Record<string, unknown>);
}

/** Нийтийн агуулга — anon клиент, Data Cache (tag: catalog:mockTests); хоосон бол хэрэглэгчийн клиентээр. */
const fetchMockTestByIdCached = unstable_cache(
  async (testId: string): Promise<MockTestRow | null> => {
    const client = createAnonServerSupabaseClient();
    if (!client) return null;
    return fetchMockTestByIdWith(client, testId);
  },
  ["public-fetchMockTestById"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: [CATALOG_TAG.mockTests] }
);

export async function fetchMockTestById(testId: string): Promise<MockTestRow | null> {
  if (!hasServerSupabaseConfig) return null;
  try {
    const cached = await fetchMockTestByIdCached(testId);
    if (cached) return cached;
  } catch {
    // кэш ажиллахгүй бол шууд уншина
  }
  const client = await createServerSupabaseClient();
  if (!client) return null;
  return fetchMockTestByIdWith(client, testId);
}

async function fetchMockTestQuestionsWith(
  client: SupabaseClient,
  testId: string
): Promise<MockTestQuestionRow[]> {

  const { data, error } = await client
    .from("mock_test_questions")
    .select("*")
    .eq("test_id", testId.toUpperCase())
    .order("q_no", { ascending: true });

  if (error || !data) return [];
  return data.map((row) => mapQuestion(row as Record<string, unknown>));
}

/** Нийтийн агуулга — anon клиент, Data Cache (tag: catalog:mockTests); хоосон бол хэрэглэгчийн клиентээр. */
const fetchMockTestQuestionsCached = unstable_cache(
  async (testId: string): Promise<MockTestQuestionRow[]> => {
    const client = createAnonServerSupabaseClient();
    if (!client) return [];
    return fetchMockTestQuestionsWith(client, testId);
  },
  ["public-fetchMockTestQuestions"],
  { revalidate: CATALOG_REVALIDATE_SECONDS, tags: [CATALOG_TAG.mockTests] }
);

export async function fetchMockTestQuestions(testId: string): Promise<MockTestQuestionRow[]> {
  if (!hasServerSupabaseConfig) return [];
  try {
    const cached = await fetchMockTestQuestionsCached(testId);
    if (cached.length > 0) return await withTemeeNotes(cached);
  } catch {
    // кэш ажиллахгүй бол шууд уншина
  }
  const client = await createServerSupabaseClient();
  if (!client) return [];
  return await withTemeeNotes(await fetchMockTestQuestionsWith(client, testId));
}

/** Олон тестээс сонгосон асуултуудыг id-ээр татна (өдрийн сонсгол, алдааны дэвтэр). */
export async function fetchMockTestQuestionsByIds(
  ids: string[]
): Promise<MockTestQuestionRow[]> {
  if (!hasServerSupabaseConfig || ids.length === 0) return [];
  const client = await createServerSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from("mock_test_questions")
    .select("*")
    .in("id", ids);

  if (error || !data) return [];
  return await withTemeeNotes(data.map((row) => mapQuestion(row as Record<string, unknown>)));
}

/**
 * Шалгалт бүрд «багшийн тайлбартай» асуултын тоо — дасгалын жагсаалтын
 * «🎓 N/M тайлбартай» тэмдэгт. Зөвхөн (test_id) багана татдаг хөнгөн асуулга;
 * алдаа гарвал хоосон объект буцаана (тэмдэг харагдахгүй).
 */
export async function fetchTutorNoteCounts(
  testIds: string[]
): Promise<Record<string, number>> {
  if (!hasServerSupabaseConfig || testIds.length === 0) return {};
  const client = await createServerSupabaseClient();
  if (!client) return {};

  const { data, error } = await client
    .from("mock_test_questions")
    .select("test_id")
    .in("test_id", testIds)
    .not("tutor_note", "is", null);

  if (error || !data) return {};
  const counts: Record<string, number> = {};
  for (const row of data) {
    const testId = row.test_id ? String(row.test_id) : "";
    if (!testId) continue;
    counts[testId] = (counts[testId] ?? 0) + 1;
  }
  return counts;
}

export type MockTestLatestScore = {
  attemptId: string;
  rawScore: number;
  maxScore: number;
};

export async function fetchCompletedLessonIds(
  lessonIds: string[]
): Promise<Set<string>> {
  if (!hasServerSupabaseConfig || lessonIds.length === 0) return new Set();
  const client = await createServerSupabaseClient();
  if (!client) return new Set();

  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return new Set();

  const { data, error } = await client
    .from("user_lesson_progress")
    .select("lesson_id")
    .eq("user_id", user.id)
    .eq("status", "completed")
    .in("lesson_id", lessonIds);

  if (error || !data) return new Set();
  return new Set(data.map((row) => String(row.lesson_id)));
}

export async function fetchAvailableLessonsByIds(
  lessonIds: string[]
): Promise<LessonTitleRow[]> {
  if (!hasServerSupabaseConfig || lessonIds.length === 0) return [];
  const client = await createServerSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from("lessons")
    .select("id, title")
    .in("id", lessonIds)
    .eq("status", "available");

  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    title: String(row.title),
  }));
}

export async function fetchLatestMockTestScores(
  testIds: string[]
): Promise<Record<string, MockTestLatestScore>> {
  if (!hasServerSupabaseConfig || testIds.length === 0) return {};
  const client = await createServerSupabaseClient();
  if (!client) return {};

  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return {};

  const { data, error } = await client
    .from("user_test_attempts")
    .select("id, test_id, raw_score, max_score, finished_at")
    .eq("user_id", user.id)
    .eq("status", "completed")
    .in("test_id", testIds)
    .order("finished_at", { ascending: false });

  if (error || !data) return {};

  const byTest: Record<string, MockTestLatestScore> = {};
  for (const row of data) {
    const testId = row.test_id ? String(row.test_id) : "";
    if (!testId || byTest[testId]) continue;
    byTest[testId] = {
      attemptId: String(row.id),
      rawScore: Number(row.raw_score ?? 0),
      maxScore: Number(row.max_score ?? 0),
    };
  }
  return byTest;
}

export async function loadMockTestListPageData(): Promise<{
  tests: MockTestRow[];
  latestScores: Record<string, MockTestLatestScore>;
}> {
  const tests = await fetchMockTests();
  const latestScores = await fetchLatestMockTestScores(tests.map((test) => test.id));
  return { tests, latestScores };
}

export type MockTestAttemptReview = {
  test: MockTestRow;
  questions: MockTestQuestionRow[];
  result: MockTestScoreResult;
  hsk: HskScoreBreakdown;
  weakLessons: WeakLessonRecommendation[];
  completedLessonIds: string[];
  finishedAt: string | null;
};

function parseWritingGrades(
  metadata: HskAttemptScoreMetadata | null
): Record<number, WritingSelfGrade> {
  if (!metadata?.writing_self_grades) return {};
  const out: Record<number, WritingSelfGrade> = {};
  for (const [qNo, grade] of Object.entries(metadata.writing_self_grades)) {
    out[Number(qNo)] = grade;
  }
  return out;
}

function hskFromAttempt(
  test: MockTestRow,
  questions: MockTestQuestionRow[],
  result: MockTestScoreResult,
  metadata: HskAttemptScoreMetadata | null,
  rawScore: number | null,
  maxScore: number | null
): HskScoreBreakdown {
  if (metadata?.section_scores) {
    return {
      maxTotal: metadata.hsk_max ?? hskMaxTotal(test.hsk_level, test.sections.length),
      passThreshold:
        metadata.pass_threshold ?? hskPassThreshold(test.hsk_level, test.sections.length),
      totalScore: metadata.hsk_total ?? Number(rawScore ?? 0),
      passed: Boolean(metadata.passed),
      sectionScores: metadata.section_scores,
      sectionMax: {
        listening: 100,
        reading: 100,
        writing: 100,
      },
      writingGraded: Boolean(metadata.writing_graded),
      writingPending:
        !metadata.writing_graded &&
        Object.values(metadata.section_scores).some((score) => score == null),
    };
  }

  const grades = parseWritingGrades(metadata);
  return computeHskScoreBreakdown(test, questions, result, grades, Object.keys(grades ?? {}).length > 0);
}

export async function fetchMockTestAttemptReview(
  attemptId: string
): Promise<MockTestAttemptReview | null> {
  if (!hasServerSupabaseConfig) return null;
  const client = await createServerSupabaseClient();
  if (!client) return null;

  const { data: attempt, error: attemptErr } = await client
    .from("user_test_attempts")
    .select("id, test_id, finished_at, status, raw_score, max_score, score_metadata")
    .eq("id", attemptId)
    .maybeSingle();

  if (attemptErr || !attempt?.test_id || attempt.status !== "completed") {
    return null;
  }

  const testId = String(attempt.test_id);
  const [test, questions, responsesResult] = await Promise.all([
    fetchMockTestById(testId),
    fetchMockTestQuestions(testId),
    client
      .from("user_question_responses")
      .select("question_id, user_answer, is_correct")
      .eq("attempt_id", attemptId),
  ]);

  if (!test || !questions.length || responsesResult.error) {
    return null;
  }

  const responses = responsesResult.data ?? [];
  const lessonIds = collectTargetLessonIds(questions);
  const lessons = await fetchAvailableLessonsByIds(lessonIds);
  const result = scoreResultFromSavedResponses(questions, responses);
  const metadata = (attempt.score_metadata ?? null) as HskAttemptScoreMetadata | null;
  const hsk = hskFromAttempt(
    test,
    questions,
    result,
    metadata,
    attempt.raw_score != null ? Number(attempt.raw_score) : null,
    attempt.max_score != null ? Number(attempt.max_score) : null
  );
  const weakLessons = weakLessonsFromResponses(responses, questions, lessons);
  const completedLessonIds = [
    ...(
      await fetchCompletedLessonIds(weakLessons.map((lesson) => lesson.lessonId))
    ).values(),
  ];

  return {
    test,
    questions,
    result,
    hsk,
    weakLessons,
    completedLessonIds,
    finishedAt: attempt.finished_at ? String(attempt.finished_at) : null,
  };
}
