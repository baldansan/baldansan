import { SetResults } from "@/components/teacher-sets/set-results";

export const metadata = { title: "Дасгалын дүн — Багшийн ажлын талбар" };

type Props = { params: Promise<{ setId: string }> };

export default async function TeacherSetResultsPage({ params }: Props) {
  const { setId } = await params;
  return <SetResults key={setId} setId={setId} />;
}
