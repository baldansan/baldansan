import { getPublicLessonSummariesByCourseId } from "@/lib/content";
import {
  CURRICULUM_COURSE_IDS,
  isCurriculumCourseId,
  KOREAN_CURRICULUM_COURSE_IDS,
  type CurriculumLessonOption,
} from "@/lib/classroom/types";
import { getKoreanCatalog } from "@/lib/korean/catalog";
import { KOREAN_LESSON_PREFIX, koreanBookFromCourseId } from "@/lib/korean/keys";

/**
 * Ангийн заавал хөтөлбөрт сонгох хичээлүүд (багшийн хуудас client component тул).
 * - `?courseId=hsk1` → тухайн түвшний нийтлэгдсэн хичээлүүд, курсын дарааллаар.
 * - `courseId` өгөөгүй → түвшин бүрийн нийтлэгдсэн хичээлийн тоо (хоосон түвшнийг идэвхгүй болгоход).
 * Зөвхөн нийтэд нээлттэй хичээлийн гарчиг буцаана — нэвтрэлт шаардлагагүй.
 */
export const dynamic = "force-dynamic";

function toOption(lesson: {
  id: string;
  title: string;
  chineseTitle?: string | null;
}): CurriculumLessonOption {
  return {
    id: lesson.id,
    title: lesson.title,
    chineseTitle: lesson.chineseTitle?.trim() ? lesson.chineseTitle : null,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const courseId = searchParams.get("courseId")?.trim().toLowerCase() || null;

  try {
    if (!courseId) {
      const levels = await Promise.all(
        CURRICULUM_COURSE_IDS.map(async (id) => ({
          courseId: id,
          lessonCount: (await getPublicLessonSummariesByCourseId(id)).length,
        }))
      );
      const korean = getKoreanCatalog();
      for (const id of KOREAN_CURRICULUM_COURSE_IDS) {
        const sec = korean.find((s) => `ko-${s.id}` === id);
        levels.push({ courseId: id as (typeof levels)[number]["courseId"], lessonCount: sec?.rows.filter((r) => !r.review).length ?? 0 });
      }
      return Response.json({ levels });
    }

    // Солонгос ном (кодод байдаг): хичээлийн id = "ko:<түлхүүр>".
    const koreanBook = koreanBookFromCourseId(courseId);
    if (koreanBook) {
      const sec = getKoreanCatalog().find((s) => s.id === koreanBook);
      return Response.json({
        courseId,
        // Давтлага хичээл хөтөлбөрт орохгүй — жагсаалтын дугаар хичээлийн дугаартай таарна.
        lessons: (sec?.rows ?? []).filter((r) => !r.review).map((r) => ({
          id: `${KOREAN_LESSON_PREFIX}${r.key}`,
          title: `${r.title}${r.mn ? ` — ${r.mn}` : ""}`,
          chineseTitle: null,
        })),
      });
    }

    if (!isCurriculumCourseId(courseId)) {
      return Response.json({ error: "Unknown courseId", lessons: [] }, { status: 400 });
    }

    const lessons = await getPublicLessonSummariesByCourseId(courseId);
    return Response.json({ courseId, lessons: lessons.map(toOption) });
  } catch (error) {
    console.warn("[curriculum] lesson list failed", error);
    return Response.json({ error: "Lesson list failed", lessons: [] }, { status: 500 });
  }
}
