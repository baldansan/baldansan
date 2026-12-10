import { redirect } from "next/navigation";
import { ClassroomDetailView } from "@/components/teacher/classroom-detail-view";

export const metadata = {
  title: "Анги — Багш",
  description: "Ангийн сурагчид, даалгаврууд.",
};

type Props = {
  params: Promise<{ classroomId: string }>;
};

/** Жишээ ангийн тогтмол id (lib/teacher/demo-class.ts) — засах хуудасгүй, самбар руу буцаана. */
const DEMO_CLASS_ID = /^00000000-0000-4000-8000-00000000000[1-6]$/;

export default async function ClassroomDetailPage({ params }: Props) {
  const { classroomId } = await params;
  if (DEMO_CLASS_ID.test(classroomId)) redirect("/teacher/today");
  return <ClassroomDetailView classroomId={classroomId} />;
}
