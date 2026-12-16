import { NextResponse } from "next/server";
import { getKoreanCatalog } from "@/lib/korean/catalog";
import { KOREAN_LESSON_PREFIX } from "@/lib/korean/keys";

// Багшийн «Даалгавар өгөх» хэсэгт: солонгос хичээлийн хөнгөн жагсаалт (хичээлийн бүтэн өгөгдөлгүй).
export const dynamic = "force-static";

export function GET() {
  const lessons = getKoreanCatalog().flatMap((sec, i) =>
    sec.rows.map((r) => ({
      id: `${KOREAN_LESSON_PREFIX}${r.key}`,
      title: r.review ? r.title : `${r.no}. ${r.title}`,
      courseId: `ko-${String(i).padStart(2, "0")}`,
      courseTitle: `Солонгос · ${sec.name}`,
      status: "available",
    }))
  );
  return NextResponse.json({ lessons });
}
