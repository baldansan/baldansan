"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import { useTeacherAuth } from "@/components/teacher/teacher-auth-gate";
import { TeacherAccessNotice } from "@/components/teacher/teacher-access-notice";
import {
  getCurrentTeacherProfile,
  upsertCurrentTeacherProfile,
} from "@/lib/supabase/classrooms";
import {
  canOpenClass,
  fetchTeacherAccess,
  type TeacherAccess,
} from "@/lib/teacher/teacher-access";

/**
 * Багшийн бүртгэл = багшийн эрхийн хүсэлт. Хадгалмагц «хүлээж байна» төлөвт орж,
 * админ баталсны дараа анги нээх боломжтой болно (126-р migration).
 */
export function TeacherSetupForm() {
  const { loggedIn } = useTeacherAuth();
  const [displayName, setDisplayName] = useState("");
  const [organization, setOrganization] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [access, setAccess] = useState<TeacherAccess | null>(null);

  useEffect(() => {
    if (!loggedIn) return;
    let mounted = true;
    void Promise.all([fetchTeacherAccess(), getCurrentTeacherProfile()]).then(
      ([a, profile]) => {
        if (!mounted) return;
        setAccess(a);
        if (profile.data) {
          setDisplayName(profile.data.displayName ?? "");
          setOrganization(profile.data.organization ?? "");
          setBio(profile.data.bio ?? "");
        }
      }
    );
    return () => {
      mounted = false;
    };
  }, [loggedIn]);

  if (loggedIn === null || (loggedIn && access === null)) {
    return (
      <TeacherShell active="help" showBottomNav={false}>
        <p className="text-sm text-slate-600">Ачаалж байна…</p>
      </TeacherShell>
    );
  }

  if (!loggedIn) {
    return (
      <TeacherShell active="help" showBottomNav={false}>
        <section className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
          <h1 className="text-2xl font-bold">Багшийн бүртгэл</h1>
          <p className="mt-2 text-sm text-slate-600">
            Эхлээд апп-д нэвтэрнэ (бүртгэлгүй бол 1 минутад үүсгэнэ). Дараа нь багшийн
            бүртгэлээ бөглөнө.
          </p>
          <Link
            href="/login?next=/teacher/setup"
            className="mt-4 inline-flex rounded-full bg-emerald-500 px-5 py-2 text-sm font-semibold text-white"
          >
            Нэвтрэх
          </Link>
        </section>
      </TeacherShell>
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    const { error: saveError } = await upsertCurrentTeacherProfile({
      displayName,
      organization,
      bio,
      role: "teacher",
    });
    if (saveError) {
      setSaving(false);
      setError(saveError);
      return;
    }
    setAccess(await fetchTeacherAccess());
    setSaving(false);
    setSaved(true);
  }

  const open = access !== null && canOpenClass(access);

  return (
    <TeacherShell active="help" showBottomNav={false}>
      <section>
        <h1 className="text-3xl font-bold tracking-tight">Багшийн бүртгэл</h1>
        <p className="mt-2 text-sm text-slate-600">
          Нэр, ажилладаг сургуулиа бичээд илгээнэ. Баталгаажмагц анги нээж, сурагчдаа
          оруулж, даалгавар өгөх боломжтой болно.
        </p>
      </section>

      {open ? (
        <section className="rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200 sm:p-6">
          <p className="text-3xl" aria-hidden>
            ✅
          </p>
          <h2 className="mt-2 text-lg font-bold text-slate-900">Багшийн эрх нээлттэй</h2>
          <p className="mt-1.5 text-sm leading-6 text-slate-700">
            Одоо ангиа нээгээд сурагчдадаа 6 оронтой кодыг өгнө.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/teacher/classes/new"
              className="rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600"
            >
              ＋ Анги нээх
            </Link>
            <Link
              href="/teacher/today"
              className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              Багшийн самбар руу
            </Link>
          </div>
        </section>
      ) : access && access !== "none" ? (
        <TeacherAccessNotice
          access={access as Exclude<TeacherAccess, "admin" | "approved" | "none">}
          showCta={false}
        />
      ) : null}

      <form
        className="flex flex-col gap-4 rounded-2xl bg-white p-5 ring-1 ring-slate-200 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSave();
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Овог нэр</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
            placeholder="Жишээ: Бат-Эрдэнийн Сарнай"
            className="rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Сургууль, тэнхим</span>
          <input
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            required
            placeholder="Жишээ: МУИС, Хятад хэлний тэнхим"
            className="rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Утас, заадаг анги</span>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            placeholder="Жишээ: 9911-2233 · 2-р курсийн хятад хэл, 3 бүлэг"
            className="rounded-lg border border-slate-200 px-3 py-2"
          />
          <span className="text-xs text-slate-500">
            Таныг багш мөн гэдгийг баталгаажуулахад л хэрэглэнэ. Сурагчдад харагдахгүй.
          </span>
        </label>
        {error ? (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>
        ) : null}
        {saved ? (
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {open ? "Хадгаллаа." : "Илгээлээ. Батлагдмагц анги нээх боломжтой болно."}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-emerald-500 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
        >
          {saving
            ? "Илгээж байна…"
            : access === "none"
              ? "Багшийн эрх хүсэх"
              : "Хадгалах"}
        </button>
      </form>
    </TeacherShell>
  );
}
