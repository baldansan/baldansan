"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { parseStudentNumbers, type AdminStudentIdRow } from "@/lib/supabase/school-student";

const MISSING = /does not exist|schema cache|Could not find|PGRST202|42883/i;

function dayText(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
}

export function SchoolStudentsAdmin() {
  const [rows, setRows] = useState<AdminStudentIdRow[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "claimed" | "open">("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error: err } = await supabase.rpc("admin_student_ids");
    if (err) {
      if (MISSING.test(`${err.code} ${err.message}`)) setMissing(true);
      else setError(err.message);
      setRows([]);
      return;
    }
    setRows((data ?? []) as AdminStudentIdRow[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- эхний ачаалал
    void load();
  }, [load]);

  const parsed = useMemo(() => parseStudentNumbers(text), [text]);
  const claimed = (rows ?? []).filter((r) => r.claimed_at).length;
  const total = rows?.length ?? 0;

  const shown = useMemo(() => {
    const q = query.trim().toUpperCase();
    return (rows ?? []).filter((r) => {
      if (filter === "claimed" && !r.claimed_at) return false;
      if (filter === "open" && r.claimed_at) return false;
      if (!q) return true;
      return (
        r.student_no.includes(q) ||
        (r.claimed_name ?? "").toUpperCase().includes(q) ||
        (r.claimed_email ?? "").toUpperCase().includes(q)
      );
    });
  }, [rows, filter, query]);

  async function add() {
    if (!supabase || busy || parsed.length === 0) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const { data, error: err } = await supabase.rpc("admin_add_student_ids", {
      p_school: "МУИС",
      p_numbers: parsed,
    });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    const r = ((data ?? []) as { out_added: number; out_skipped: number }[])[0];
    setNotice(
      `${r?.out_added ?? 0} дугаар нэмэгдлээ${
        r?.out_skipped ? `, ${r.out_skipped} нь өмнө нь байсан тул алгаслаа` : ""
      }.`
    );
    setText("");
    void load();
  }

  async function act(id: string, action: "release" | "delete") {
    if (!supabase || busy) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("admin_update_student_id", {
      p_id: id,
      p_action: action,
    });
    setBusy(false);
    if (err) setError(err.message);
    else void load();
  }

  if (missing) {
    return (
      <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Энэ хуудас 127_school_student_ids.sql файлыг Supabase дээр ажиллуулсны дараа ажиллана.
      </p>
    );
  }

  const chip = (key: typeof filter, label: string) => (
    <button
      type="button"
      onClick={() => setFilter(key)}
      className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
        filter === key
          ? "bg-slate-900 text-white ring-slate-900"
          : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"
      }`}
    >
      {label}
    </button>
  );

  return (
    <>
      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Жагсаалтад", value: total, hint: "оруулсан дугаар" },
          { label: "Баталгаажсан", value: claimed, hint: "апп-д бүртгүүлсэн оюутан" },
          { label: "Хүлээгдэж буй", value: total - claimed, hint: "хараахан ороогүй" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="text-xs font-semibold text-slate-500">{s.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{s.value}</p>
            <p className="text-xs text-slate-500">{s.hint}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
        <h2 className="text-base font-bold text-slate-900">Дугаар нэмэх</h2>
        <p className="mt-1 text-sm text-slate-600">
          Excel-ийн баганаа хуулаад энд буулгана. Мөр бүрд нэг дугаар (таслал, зайгаар тусгаарласан ч
          болно). Том жижиг үсэг, зураас хамаагүй.
        </p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          translate="no"
          placeholder={"22B1NUM0123\n22B1NUM0124\n22B1NUM0125"}
          className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || parsed.length === 0}
            onClick={() => void add()}
            className="rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            {busy ? "Нэмж байна…" : `${parsed.length} дугаар нэмэх`}
          </button>
          {notice ? <span className="text-sm text-emerald-700">{notice}</span> : null}
          {error ? <span className="text-sm text-red-600">{error}</span> : null}
        </div>
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {chip("all", `Бүгд (${total})`)}
          {chip("claimed", `Баталгаажсан (${claimed})`)}
          {chip("open", `Хүлээгдэж буй (${total - claimed})`)}
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Дугаар, нэрээр хайх"
            className="ml-auto min-w-[180px] rounded-full border border-slate-200 px-3 py-1.5 text-sm"
          />
        </div>
        {rows === null ? (
          <p className="text-sm text-slate-600">Ачаалж байна…</p>
        ) : total === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-sm text-slate-600 ring-1 ring-slate-200">
            Одоогоор дугаар оруулаагүй байна.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="px-3 py-2.5 font-semibold">Дугаар</th>
                  <th className="px-3 py-2.5 font-semibold">Овог нэр</th>
                  <th className="px-3 py-2.5 font-semibold">Бүртгэл</th>
                  <th className="px-3 py-2.5 font-semibold">Баталгаажсан</th>
                  <th className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, 500).map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-3 py-2 font-mono text-slate-900" translate="no">
                      {r.student_no}
                    </td>
                    <td className="px-3 py-2 text-slate-900" translate="no">
                      {r.claimed_name ?? <span className="text-slate-400">—</span>}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-500">{r.claimed_email ?? "—"}</td>
                    <td className="px-3 py-2 text-slate-600">{dayText(r.claimed_at)}</td>
                    <td className="px-3 py-2 text-right">
                      {r.claimed_at ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void act(r.id, "release")}
                          title="Буруу хүн баталгаажуулсан бол салгана. Дугаар жагсаалтад үлдэнэ."
                          className="rounded-full px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60"
                        >
                          Салгах
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void act(r.id, "delete")}
                          className="rounded-full px-3 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-60"
                        >
                          Хасах
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length > 500 ? (
              <p className="px-3 py-2 text-xs text-slate-500">
                Эхний 500-г харуулж байна — хайлтаар нарийсгана уу.
              </p>
            ) : null}
          </div>
        )}
      </section>
    </>
  );
}
