"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

const MISSING = /does not exist|schema cache|Could not find|PGRST202|42883/i;

type Overview = {
  enforce: boolean;
  users_seen: number;
  users_multi_phone: number;
  users_multi_computer: number;
  kicked_total: number;
};

type Sharer = {
  user_id: string;
  email: string | null;
  phones: number;
  computers: number;
  last_seen_at: string | null;
};

function dayText(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
}

export function DeviceLimitAdmin() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [sharers, setSharers] = useState<Sharer[]>([]);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    const [o, s] = await Promise.all([
      supabase.rpc("admin_device_overview"),
      supabase.rpc("admin_device_sharers"),
    ]);
    setLoaded(true);
    if (o.error) {
      if (MISSING.test(`${o.error.code} ${o.error.message}`)) setMissing(true);
      else setError(o.error.message);
      return;
    }
    setOverview(((o.data ?? []) as Overview[])[0] ?? null);
    setSharers((s.data ?? []) as Sharer[]);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- эхний ачаалал
    void load();
  }, [load]);

  async function setEnforce(next: boolean) {
    if (!supabase || busy) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("admin_set_device_limit", { p_enforce: next });
    setBusy(false);
    setConfirming(false);
    if (err) setError(err.message);
    else void load();
  }

  if (missing) {
    return (
      <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Энэ хуудас 130_device_limit.sql файлыг Supabase дээр ажиллуулсны дараа ажиллана.
      </p>
    );
  }
  if (!loaded) return <p className="text-sm text-slate-600">Ачаалж байна…</p>;

  const on = Boolean(overview?.enforce);
  const multi = (overview?.users_multi_phone ?? 0) + (overview?.users_multi_computer ?? 0);

  return (
    <>
      <section
        className={`rounded-2xl p-5 ring-1 ${
          on ? "bg-emerald-50 ring-emerald-200" : "bg-white ring-slate-200"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Хязгаар одоо: {on ? "АСААЛТТАЙ" : "унтраалттай (зөвхөн тоолж байна)"}
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
              {on
                ? "Шинэ утаснаас нэвтрэхэд өмнөх утас нь, шинэ компьютерээс нэвтрэхэд өмнөх компьютер нь гарна. Админ, батлагдсан багш хязгаарт орохгүй."
                : "Одоогоор хэнийг ч гаргахгүй. Доорх тоог хэд хоног ажиглаад асаахыг зөвлөнө — асаах үед бүртгэл бүрийн хамгийн сүүлд ашигласан 1 утас, 1 компьютер үлдэж, бусад нь гарна."}
            </p>
          </div>
          {on ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void setEnforce(false)}
              className="rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-white disabled:opacity-60"
            >
              {busy ? "…" : "Унтраах"}
            </button>
          ) : confirming ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-slate-700">
                {multi > 0 ? `${multi} бүртгэлийн илүү төхөөрөмж гарна. Итгэлтэй юу?` : "Итгэлтэй юу?"}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void setEnforce(true)}
                className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {busy ? "…" : "Тийм, асаа"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300"
              >
                Болих
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600"
            >
              Хязгаарыг асаах
            </button>
          )}
        </div>
        {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Бүртгэгдсэн хэрэглэгч", value: overview?.users_seen ?? 0, hint: "сүүлийн 30 хоногт" },
          { label: "2+ утсаар орсон", value: overview?.users_multi_phone ?? 0, hint: "бүртгэл" },
          { label: "2+ компьютерээр орсон", value: overview?.users_multi_computer ?? 0, hint: "бүртгэл" },
          { label: "Гаргасан төхөөрөмж", value: overview?.kicked_total ?? 0, hint: "нийт" },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <p className="text-xs font-semibold text-slate-500">{s.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{s.value}</p>
            <p className="text-xs text-slate-500">{s.hint}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 text-base font-bold text-slate-900">
          Олон төхөөрөмжөөр орсон бүртгэлүүд{" "}
          <span className="text-sm font-medium text-slate-500">({sharers.length})</span>
        </h2>
        {sharers.length === 0 ? (
          <p className="rounded-2xl bg-white p-5 text-sm text-slate-600 ring-1 ring-slate-200">
            Одоогоор алга. Тоо цуглахад хэд хоног хэрэгтэй — хэрэглэгч апп-аа нээх бүрд
            төхөөрөмж нь бүртгэгдэнэ.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-slate-200">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="px-3 py-2.5 font-semibold">Бүртгэл</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Утас</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Компьютер</th>
                  <th className="px-3 py-2.5 font-semibold">Сүүлд</th>
                </tr>
              </thead>
              <tbody>
                {sharers.map((r) => (
                  <tr key={r.user_id} className="border-b border-slate-100 last:border-0">
                    <td className="px-3 py-2 text-slate-900" translate="no">
                      {r.email ?? r.user_id.slice(0, 8)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{Number(r.phones)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{Number(r.computers)}</td>
                    <td className="px-3 py-2 text-slate-600">{dayText(r.last_seen_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs leading-5 text-slate-500">
          Анхаар: нэг хүн утсан дээрээ хөтөч болон суулгасан апп хоёроор орвол 2 утас гэж
          тоологдоно. Тиймээс «2 утас» гэдэг нь заавал хоёр хүн гэсэн үг биш; 3-аас дээш бол
          дамжуулж ашиглаж байх магадлал өндөр.
        </p>
      </section>
    </>
  );
}
