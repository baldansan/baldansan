"use client";

import { filterByAdminLang, useAdminLangFilter } from "@/lib/admin/admin-lang";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import { curriculumCourseLabel, type Classroom } from "@/lib/classroom/types";
import {
  deleteClassroom,
  getTeacherClassrooms,
  updateClassroom,
} from "@/lib/supabase/classrooms";
import { useWorkspaceRole } from "@/components/workspace/workspace-context";

const CLASSES_CACHE_KEY = "bs.teacher.classes.cache.v1";

function clearClassesCache() {
  try {
    window.localStorage.removeItem(CLASSES_CACHE_KEY);
  } catch {
    /* noop */
  }
}

/**
 * Зөвхөн админд: ангийн карт дээрээс нэрийг засах, ангийг устгах.
 * Устгах нь хоёр алхамтай (эхлээд «Устгах» → дараа нь «Тийм, устга»).
 */
function AdminClassTools({
  cls,
  onRenamed,
  onDeleted,
}: {
  cls: Classroom;
  onRenamed: (name: string) => void;
  onDeleted: () => void;
}) {
  const [mode, setMode] = useState<"idle" | "rename" | "delete">("idle");
  const [name, setName] = useState(cls.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const students = cls.studentCount ?? 0;
  const trimmed = name.trim();

  const close = () => {
    setMode("idle");
    setName(cls.name);
    setError(null);
  };

  const saveName = async () => {
    if (!trimmed || busy) return;
    if (trimmed === cls.name.trim()) return close();
    setBusy(true);
    setError(null);
    const { error: err } = await updateClassroom(cls.id, { name: trimmed });
    setBusy(false);
    if (err) return setError(`Нэрийг хадгалж чадсангүй: ${err}`);
    clearClassesCache();
    onRenamed(trimmed);
    setMode("idle");
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const { error: err } = await deleteClassroom(cls.id);
    if (err) {
      setBusy(false);
      return setError(`Устгаж чадсангүй: ${err}`);
    }
    clearClassesCache();
    onDeleted();
  };

  if (mode === "rename") {
    return (
      <form
        className="mt-3 border-t border-slate-100 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          void saveName();
        }}
      >
        <label className="block text-xs font-semibold text-slate-600" htmlFor={`rename-${cls.id}`}>
          Ангийн шинэ нэр
        </label>
        <input
          id={`rename-${cls.id}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          autoFocus
          autoComplete="off"
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={!trimmed || busy}
            className="rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? "Хадгалж байна…" : "Хадгалах"}
          </button>
          <button
            type="button"
            onClick={close}
            className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200"
          >
            Болих
          </button>
        </div>
        {error ? <p className="mt-2 text-sm text-rose-700">{error}</p> : null}
      </form>
    );
  }

  if (mode === "delete") {
    return (
      <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
        <p className="text-sm leading-6 text-rose-900">
          «<span translate="no" className="font-bold">{cls.name}</span>» ангийг устгах уу? Даалгавар,
          ирц, шалгалтын бүртгэл нь хамт устана, буцаах боломжгүй.
          {students > 0
            ? ` Энэ ангид ${students} сурагч байна — тэдний хувийн ахиц устахгүй, зөвхөн ангиас гарна.`
            : ""}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void remove()}
            disabled={busy}
            className="rounded-full bg-rose-600 px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? "Устгаж байна…" : "Тийм, устга"}
          </button>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200"
          >
            Болих
          </button>
        </div>
        {error ? <p className="mt-2 text-sm text-rose-700">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-sm">
      <button
        type="button"
        onClick={() => setMode("rename")}
        className="font-semibold text-slate-600 hover:text-slate-900"
      >
        ✏️ Нэр засах
      </button>
      <button
        type="button"
        onClick={() => setMode("delete")}
        className="font-semibold text-rose-600 hover:text-rose-700"
      >
        🗑 Устгах
      </button>
    </div>
  );
}

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        } catch {
          /* clipboard unavailable */
        }
      }}
      className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-1.5 text-white"
      title="Дарж хуулна"
    >
      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
        Ангийн код
      </span>
      <span className="font-mono text-base font-bold tracking-[0.2em]">{code}</span>
      <span className="text-xs text-emerald-300">{copied ? "хууллаа ✓" : "хуулах"}</span>
    </button>
  );
}

export function TeacherClassesList() {
  const [allClassrooms, setClassrooms] = useState<Classroom[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Админы «Хятад | Солонгос» солигч: зөвхөн тэр хэлний ангиуд (багшид шүүхгүй).
  const adminLang = useAdminLangFilter();
  const isAdmin = useWorkspaceRole() === "admin";
  const classrooms = allClassrooms ? filterByAdminLang(allClassrooms, adminLang) : null;

  useEffect(() => {
    let alive = true;
    void getTeacherClassrooms().then(({ data, error: loadError }) => {
      if (!alive) return;
      setError(loadError);
      setClassrooms(data ?? []);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <TeacherShell active="help" showBottomNav={false}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Миний ангиуд</h1>
          <p className="text-sm text-slate-600">
            Анги дээр дарж сурагчид, ахиц, даалгаврыг нь харна.
          </p>
        </div>
        <Link
          href="/teacher/classes/new"
          className="inline-flex rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
        >
          + Шинэ анги үүсгэх
        </Link>
      </header>

      {classrooms === null ? (
        <p className="text-sm text-slate-600">Ачаалж байна…</p>
      ) : error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
      ) : classrooms.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-4xl" aria-hidden>
            👥
          </p>
          <p className="mt-2 text-base font-semibold text-slate-900">
            Одоогоор анги үүсгээгүй байна
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Анги үүсгэхэд 6 оронтой код гарна. Тэр кодыг сурагчдадаа өгвөл тэд апп
            дээрээ кодоо оруулаад таны ангид нэгдэнэ.
          </p>
          <Link
            href="/teacher/classes/new"
            className="mt-4 inline-flex rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white"
          >
            + Эхний ангиа үүсгэх
          </Link>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {classrooms.map((cls) => (
            <article
              key={cls.id}
              className="flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-bold text-slate-900" translate="no">
                    {cls.name}
                  </h2>
                  <p className="text-sm text-emerald-700">
                    {[
                      ...new Set(
                        [cls.level, curriculumCourseLabel(cls.curriculumCourseId)]
                          .filter(Boolean)
                          .map((v) => String(v).trim())
                      ),
                    ].join(" · ") || "Түвшин заагаагүй"}
                  </p>
                </div>
                {cls.status === "archived" ? (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                    Архивласан
                  </span>
                ) : null}
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Сурагч</dt>
                  <dd className="text-2xl font-bold tabular-nums text-slate-900">
                    {cls.studentCount ?? 0}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Өгсөн даалгавар</dt>
                  <dd className="text-2xl font-bold tabular-nums text-slate-900">
                    {cls.assignmentCount ?? 0}
                  </dd>
                </div>
              </dl>

              {cls.joinCode ? (
                <div className="mt-3">
                  <CopyCode code={cls.joinCode} />
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/teacher/classes/${cls.id}`}
                  className="flex-1 rounded-full bg-emerald-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Анги нээх →
                </Link>
                <Link
                  href={`/teacher/assignments/new?classroom=${cls.id}`}
                  className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                >
                  Даалгавар өгөх
                </Link>
              </div>

              {isAdmin ? (
                <AdminClassTools
                  cls={cls}
                  onRenamed={(name) =>
                    setClassrooms((prev) =>
                      (prev ?? []).map((c) => (c.id === cls.id ? { ...c, name } : c))
                    )
                  }
                  onDeleted={() =>
                    setClassrooms((prev) => (prev ?? []).filter((c) => c.id !== cls.id))
                  }
                />
              ) : null}
            </article>
          ))}
        </div>
      )}
    </TeacherShell>
  );
}
