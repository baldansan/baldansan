"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabase } from "@/lib/supabase/client";

type Status = "pending" | "approved" | "rejected";

const LABEL: Record<Status, { text: string; tone: string }> = {
  pending: { text: "Хүлээж байна", tone: "bg-amber-100 text-amber-900" },
  approved: { text: "Батлагдсан", tone: "bg-emerald-50 text-emerald-800" },
  rejected: { text: "Татгалзсан", tone: "bg-slate-100 text-slate-700" },
};

export function TeacherApprovalButtons({ userId, status }: { userId: string; status: Status }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function set(next: Status) {
    if (!supabase || busy) return;
    setBusy(true);
    setErr(null);
    const { error } = await supabase.rpc("admin_set_teacher_approval", {
      p_user: userId,
      p_status: next,
    });
    setBusy(false);
    if (error) setErr(error.message);
    else router.refresh();
  }

  const btn =
    "rounded-full px-3 py-1 text-xs font-semibold ring-1 disabled:opacity-60 whitespace-nowrap";

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${LABEL[status].tone}`}>
        {LABEL[status].text}
      </span>
      {status !== "approved" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void set("approved")}
          className={`${btn} bg-emerald-500 text-white ring-emerald-500 hover:bg-emerald-600`}
        >
          {busy ? "…" : "Батлах"}
        </button>
      ) : null}
      {status === "pending" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void set("rejected")}
          className={`${btn} text-slate-700 ring-slate-200 hover:bg-slate-50`}
        >
          Татгалзах
        </button>
      ) : null}
      {status === "approved" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void set("pending")}
          className={`${btn} text-slate-700 ring-slate-200 hover:bg-slate-50`}
        >
          Эрхийг буцаах
        </button>
      ) : null}
      {err ? <span className="text-xs text-red-600">{err}</span> : null}
    </span>
  );
}
