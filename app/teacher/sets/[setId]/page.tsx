import { SetBuilder } from "@/components/teacher-sets/set-builder";

export const metadata = { title: "Дасгал засах — Багшийн ажлын талбар" };

type Props = { params: Promise<{ setId: string }> };

export default async function EditTeacherSetPage({ params }: Props) {
  const { setId } = await params;
  return <SetBuilder key={setId} setId={setId} />;
}
