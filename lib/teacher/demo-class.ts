import type { Classroom, ClassroomStudent } from "@/lib/classroom/types";
import { supabase } from "@/lib/supabase/client";

/**
 * ЖИШЭЭ АНГИ (зөвхөн админд, 129-р migration).
 *
 * Багш нарт аппыг үзүүлэхэд: HSK түвшин бүрээр сүүлийн 30 хоногт хамгийн идэвхтэй
 * жинхэнэ сурагчдын өгөгдлийг багшийн дэлгэцүүдээр харуулна. Хэнийг ч ангид
 * оруулахгүй — сурагчийн талд юу ч өөрчлөгдөхгүй. Нэр, имэйл харагдахгүй
 * («Сурагч 1» …). Даалгавар өгөх, сануулга илгээх зэрэг бүх ҮЙЛДЭЛ хаалттай —
 * жинхэнэ хүмүүст юм очих ёсгүй.
 *
 * Жишээ ангийн id нь өгөгдлийн санд байхгүй тогтмол UUID тул ангид хамаарах
 * асуулгууд (ирц, даалгавар, шалгалт) алдаа өгөлгүй хоосон буцна.
 */

const PREFIX = "00000000-0000-4000-8000-00000000000";
export const DEMO_LEVELS = [1, 2, 3, 4, 5, 6] as const;

export function demoClassroomId(level: number): string {
  return `${PREFIX}${level}`;
}

export function isDemoClassroomId(id: string | null | undefined): boolean {
  return typeof id === "string" && id.startsWith(PREFIX) && /^[1-6]$/.test(id.slice(PREFIX.length));
}

export function demoLevel(id: string): number {
  return Number(id.slice(PREFIX.length));
}

type DemoRow = { user_id: string; label: string; answers: number };

const cache = new Map<number, Promise<DemoRow[]>>();

function loadDemo(level: number): Promise<DemoRow[]> {
  const hit = cache.get(level);
  if (hit) return hit;
  const p = (async () => {
    if (!supabase) return [];
    const { data, error } = await supabase.rpc("admin_demo_class", { p_level: level, p_limit: 20 });
    if (error) return [];
    return (data ?? []) as DemoRow[];
  })();
  cache.set(level, p);
  return p;
}

export async function getDemoStudents(classroomId: string): Promise<ClassroomStudent[]> {
  const rows = await loadDemo(demoLevel(classroomId));
  return rows.map((r) => ({
    id: String(r.user_id),
    classroomId,
    studentUserId: String(r.user_id),
    displayName: r.label,
    email: null,
    status: "active",
    joinedAt: null,
  }));
}

export function demoClassroom(level: number, studentCount?: number): Classroom {
  return {
    id: demoClassroomId(level),
    teacherUserId: "",
    name: `Жишээ · HSK ${level}`,
    level: `HSK${level}`,
    description: null,
    status: "active",
    organizationId: null,
    visibility: "private",
    createdBy: null,
    studentCount,
    assignmentCount: 0,
    organizationName: null,
    isPersonal: true,
    deliveryMode: null,
    scheduleNote: null,
    courseId: null,
    joinCode: null,
    curriculumCourseId: null,
  };
}

/** Админд: сурагчтай жишээ ангиуд (129 ажиллаагүй эсвэл хоосон бол []). */
export async function listDemoClassrooms(): Promise<Classroom[]> {
  const counts = await Promise.all(DEMO_LEVELS.map((l) => loadDemo(l).then((r) => r.length)));
  return DEMO_LEVELS.map((l, i) => demoClassroom(l, counts[i])).filter(
    (c) => (c.studentCount ?? 0) > 0
  );
}
