"use client";

import { useEffect, useState } from "react";
import {
  claimStudentId,
  fetchMyStudentId,
  type ClaimStatus,
  type MyStudentId,
} from "@/lib/supabase/school-student";

const ERRORS: Partial<Record<ClaimStatus, string>> = {
  not_found:
    "Энэ дугаар жагсаалтад алга. Дугаараа үнэмлэх дээрхээр яг адил бичсэн эсэхээ шалгаад, болохгүй бол багшдаа хэлээрэй.",
  taken: "Энэ дугаарыг өөр бүртгэл баталгаажуулсан байна. Таных мөн бол багшдаа хэлээрэй.",
  already: "Энэ бүртгэл өөр дугаартай холбогдсон байна.",
  invalid: "Оюутны дугаар, овог нэрээ бүтнээр бичнэ үү.",
  signin: "Эхлээд нэвтэрнэ үү.",
  unavailable: "Одоогоор шалгаж чадсангүй. Дахин оролдоно уу.",
};

/**
 * Профайл дээрх «Оюутны үнэмлэх» мөр. Сургуулиас өгсөн жагсаалтад байгаа дугаараа
 * нэг удаа баталгаажуулна — багшид жинхэнэ овог нэрээрээ харагдана.
 * 127-р migration ажиллаагүй бол огт харагдахгүй.
 */
export function SchoolStudentCard() {
  const [available, setAvailable] = useState(false);
  const [mine, setMine] = useState<MyStudentId | null>(null);
  const [studentNo, setStudentNo] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void fetchMyStudentId().then((res) => {
      if (!alive) return;
      setAvailable(res.available);
      setMine(res.data);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!available) return null;

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await claimStudentId(studentNo, fullName);
    setBusy(false);
    if (res.status === "ok" && res.mine) {
      setMine(res.mine);
      return;
    }
    if (res.status === "already" && res.mine) setMine(res.mine);
    setError(ERRORS[res.status] ?? ERRORS.unavailable ?? null);
  }

  if (mine) {
    return (
      <div className="bs-tm-card mt-2">
        <span className="bs-tm-card-ic bs-tm-card-ic--green" aria-hidden>
          🪪
        </span>
        <span className="min-w-0 flex-1">
          <span className="bs-tm-card-title">
            {mine.school}-ийн оюутан <span aria-hidden>✓</span>
          </span>
          <span className="block truncate text-xs text-[var(--app-muted)]" translate="no">
            {mine.name ? `${mine.name} · ` : ""}
            {mine.studentNo}
          </span>
        </span>
      </div>
    );
  }

  return (
    <details className="bs-tm-card mt-2" style={{ display: "block" }}>
      <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
        <span className="bs-tm-card-ic" aria-hidden>
          🪪
        </span>
        <span className="flex-1">
          <span className="bs-tm-card-title">Оюутны үнэмлэх</span>
          <span className="block text-xs text-[var(--app-muted)]">
            МУИС-ийн оюутан бол дугаараа оруулна
          </span>
        </span>
        <span className="bs-tm-card-chev" aria-hidden>
          ▾
        </span>
      </summary>
      <form
        className="mt-3 flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--app-muted)]">
          Оюутны үнэмлэхийн дугаар
          <input
            value={studentNo}
            onChange={(e) => setStudentNo(e.target.value)}
            required
            autoCapitalize="characters"
            autoComplete="off"
            translate="no"
            className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-base font-medium text-[var(--app-text)]"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--app-muted)]">
          Овог нэр
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            autoComplete="name"
            placeholder="Жишээ: Батын Сарнай"
            className="min-h-[44px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 text-base font-medium text-[var(--app-text)]"
          />
        </label>
        <p className="text-xs leading-5 text-[var(--app-muted)]">
          Овог нэр тань зөвхөн багшид харагдана. Нэг дугаарыг нэг л бүртгэл ашиглана.
        </p>
        {error ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        ) : null}
        <button type="submit" disabled={busy} className="app-btn-primary disabled:opacity-60">
          {busy ? "Шалгаж байна…" : "Баталгаажуулах"}
        </button>
      </form>
    </details>
  );
}
