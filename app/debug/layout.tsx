import { notFound } from "next/navigation";
import type { ReactNode } from "react";

/** Оношилгооны хуудсууд зөвхөн хөгжүүлэлтийн орчинд. Нийтэд (production) нээгдэхгүй. */
export default function DebugLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return <>{children}</>;
}
