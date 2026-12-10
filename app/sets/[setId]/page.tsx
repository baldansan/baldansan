import { SetPlayer } from "@/components/teacher-sets/set-player";

export const metadata = { title: "Багшийн дасгал — Бөөндөө Сурцгаая" };

type Props = {
  params: Promise<{ setId: string }>;
  searchParams: Promise<{ preview?: string }>;
};

export default async function TeacherSetPlayPage({ params, searchParams }: Props) {
  const [{ setId }, { preview }] = await Promise.all([params, searchParams]);
  return <SetPlayer setId={setId} preview={preview === "1"} />;
}
