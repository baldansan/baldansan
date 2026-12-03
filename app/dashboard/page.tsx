import { redirect } from "next/navigation";

/** Хуучин «Dashboard» хуудас. Одоо «Миний ахиц» (/progress) ашиглана. */
export default function DashboardPage() {
  redirect("/progress");
}
