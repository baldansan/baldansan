import { SetPrint } from "@/components/teacher-sets/set-print";

export const metadata = { title: "Дасгал хэвлэх — Багшийн ажлын талбар" };

type Props = { params: Promise<{ setId: string }> };

export default async function TeacherSetPrintPage({ params }: Props) {
  const { setId } = await params;
  return <SetPrint key={setId} setId={setId} />;
}
