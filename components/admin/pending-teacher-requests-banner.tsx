"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

/** Админд: батлахыг хүлээж буй багшийн хүсэлт байвал самбарын дээр сануулна. */
export function PendingTeacherRequestsBanner() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase.rpc("admin_teacher_requests").then(({ data, error }) => {
      if (!alive || error) return; // 126 ажиллаагүй бол чимээгүй
      const rows = (data ?? []) as { approval_status: string }[];
      setCount(rows.filter((r) => r.approval_status === "pending").length);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (count === 0) return null;
  return (
    <Link
      href="/admin/teachers"
      className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100"
    >
      <span>
        🧑‍🏫 <b>{count}</b> багш багшийн эрх хүсээд таны баталгааг хүлээж байна.
      </span>
      <span className="shrink-0 font-semibold">Харах →</span>
    </Link>
  );
}
