"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import { listMySets } from "@/lib/supabase/teacher-sets";
import { KIND_META, setPoints, type SetItemKind, type TeacherSet } from "@/lib/teacher-sets/types";

function dayText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
}

export function SetList() {
  const [sets, setSets] = useState<TeacherSet[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void listMySets().then((res) => {
      if (!alive) return;
      if (res.missing) setMissing(true);
      else if (res.error) setError(res.error);
      setSets(res.data ?? []);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <TeacherShell active="help" showBottomNav={false}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Миний дасгалууд</h1>
          <p className="text-sm text-slate-600">
            Өдрийн хичээлдээ зориулж өөрийн дасгалаа бэлдээд ангидаа даалгавар болгож өгнө.
          </p>
        </div>
        {missing ? null : (
          <Link
            href="/teacher/sets/new"
            className="inline-flex rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            ＋ Шинэ дасгал
          </Link>
        )}
      </header>

      {missing ? (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Энэ хэсэг 131_teacher_sets.sql файлыг Supabase дээр ажиллуулсны дараа ажиллана.
        </p>
      ) : sets === null ? (
        <p className="text-sm text-slate-600">Ачаалж байна…</p>
      ) : error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : sets.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-4xl" aria-hidden>
            🧩
          </p>
          <p className="mt-2 text-base font-semibold text-slate-900">Одоогоор дасгал алга</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Таван төрлийн дасгал хольж бэлдэж болно: сонгох тест, зөв/буруу, үг нөхөх, өгүүлбэр
            эвлүүлэх, ханз бичих.
          </p>
          <Link
            href="/teacher/sets/new"
            className="mt-4 inline-flex rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white"
          >
            ＋ Эхний дасгалаа бэлдэх
          </Link>
        </section>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sets.map((s) => {
            const kinds = [...new Set(s.items.map((i) => i.kind))] as SetItemKind[];
            return (
              <li key={s.id}>
                <Link
                  href={`/teacher/sets/${s.id}`}
                  className="flex h-full flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 hover:ring-emerald-300"
                >
                  <h2 className="text-lg font-bold text-slate-900" translate="no">
                    {s.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {s.items.length} дасгал · {setPoints(s.items)} оноо · {dayText(s.updatedAt)}
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {kinds.map((k) => (
                      <li
                        key={k}
                        className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        <span aria-hidden>{KIND_META[k].icon} </span>
                        {KIND_META[k].label}
                      </li>
                    ))}
                  </ul>
                  <span className="mt-auto pt-3 text-sm font-semibold text-emerald-700">
                    Засах, ангид өгөх →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </TeacherShell>
  );
}
