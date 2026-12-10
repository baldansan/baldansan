"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import {
  createAssignment,
  getClassroomStudents,
  getTeacherAssignments,
} from "@/lib/supabase/classrooms";
import { getSet, getSetAttempts, saveSet, type SetAttemptRow } from "@/lib/supabase/teacher-sets";
import {
  itemsForQuestions,
  listQuestions,
  setLessonId,
  type TeacherSet,
} from "@/lib/teacher-sets/types";
import type { Assignment, ClassroomStudent } from "@/lib/classroom/types";

export type ClassOption = { id: string; name: string; assignments: Assignment[] };

type StudentRow = {
  userId: string;
  name: string;
  answered: number;
  correct: number;
  status: "done" | "partial" | "none";
};

type QuestionRow = {
  questionId: string;
  text: string;
  answer: string;
  answered: number;
  wrongNames: string[];
  wrongAnswers: string[];
};

const card = "rounded-2xl bg-white p-5 ring-1 ring-slate-200";

/** Туршилтад: өгөгдлийн сангүйгээр бэлэн өгөгдлөөр харуулна. */
export type SetResultsFixture = {
  set: TeacherSet;
  classes: ClassOption[];
  students: ClassroomStudent[];
  attempts: SetAttemptRow[];
};

export function SetResults({ setId, fixture }: { setId: string; fixture?: SetResultsFixture }) {
  const [set, setSet] = useState<TeacherSet | null>(fixture?.set ?? null);
  const [classes, setClasses] = useState<ClassOption[] | null>(fixture?.classes ?? null);
  const [classId, setClassId] = useState(fixture?.classes[0]?.id ?? "");
  const [students, setStudents] = useState<ClassroomStudent[] | null>(fixture?.students ?? null);
  const [attempts, setAttempts] = useState<SetAttemptRow[]>(fixture?.attempts ?? []);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState<{ id: string; count: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (fixture) return;
    let alive = true;
    void (async () => {
      const [setRes, asgRes] = await Promise.all([getSet(setId), getTeacherAssignments()]);
      if (!alive) return;
      if (!setRes.data) {
        setError(setRes.error ?? "Дасгал олдсонгүй.");
        setClasses([]);
        return;
      }
      setSet(setRes.data);
      const byClass = new Map<string, ClassOption>();
      for (const a of asgRes.data ?? []) {
        if (a.lessonId !== setLessonId(setId)) continue;
        const cur = byClass.get(a.classroomId) ?? {
          id: a.classroomId,
          name: a.classroomName ?? "Анги",
          assignments: [],
        };
        cur.assignments.push(a);
        byClass.set(a.classroomId, cur);
      }
      const list = [...byClass.values()];
      setClasses(list);
      if (list[0]) setClassId(list[0].id);
    })();
    return () => {
      alive = false;
    };
  }, [setId, fixture]);

  const current = classes?.find((c) => c.id === classId) ?? null;

  useEffect(() => {
    if (!classId || fixture) return;
    let alive = true;
    void (async () => {
      const { data } = await getClassroomStudents(classId);
      if (!alive) return;
      const list = (data ?? []).filter((s) => s.studentUserId);
      const rows = await getSetAttempts(
        setId,
        list.map((s) => s.studentUserId!)
      );
      if (!alive) return;
      setStudents(list);
      setAttempts(rows);
      setRetry(null);
      setNote(null);
    })();
    return () => {
      alive = false;
    };
  }, [classId, setId, fixture]);

  const view = useMemo(() => {
    if (!set || !students || !current) return null;
    const questions = listQuestions(set.items);
    // Зөвхөн нэг сурагчид өгсөн (зорилтот) даалгавар бол тэр сурагчид л хамаарна.
    const wholeClass = current.assignments.some((a) => !a.targetStudentUserId);
    const targeted = new Set(current.assignments.map((a) => a.targetStudentUserId).filter(Boolean));
    const expected = students.filter((s) => wholeClass || targeted.has(s.studentUserId));
    const nameOf = new Map(expected.map((s) => [s.studentUserId!, s.displayName?.trim() || "Нэргүй"]));

    // Сурагч бүрийн асуулт бүрт ЭХНИЙ хариулт — «анх мэдэж байсан уу» гэдгийг харуулна.
    const first = new Map<string, SetAttemptRow>();
    for (const a of attempts) {
      if (!nameOf.has(a.user_id)) continue;
      const key = `${a.user_id}|${a.question_id}`;
      if (!first.has(key)) first.set(key, a);
    }

    const qIds = new Set(questions.map((q) => q.questionId));
    const studentRows: StudentRow[] = expected.map((s) => {
      let answered = 0;
      let correct = 0;
      for (const q of questions) {
        const a = first.get(`${s.studentUserId}|${q.questionId}`);
        if (!a) continue;
        answered += 1;
        if (a.is_correct) correct += 1;
      }
      return {
        userId: s.studentUserId!,
        name: nameOf.get(s.studentUserId!)!,
        answered,
        correct,
        status: answered === 0 ? "none" : answered >= questions.length ? "done" : "partial",
      };
    });
    // Хийгээгүй нь хамгийн дээр, дараа нь бага оноотойгоос.
    studentRows.sort(
      (a, b) =>
        Number(b.status === "none") - Number(a.status === "none") || a.correct - b.correct
    );

    const questionRows: QuestionRow[] = questions.map((q) => {
      const wrongNames: string[] = [];
      const wrongAnswers: string[] = [];
      let answered = 0;
      for (const s of expected) {
        const a = first.get(`${s.studentUserId}|${q.questionId}`);
        if (!a) continue;
        answered += 1;
        if (!a.is_correct) {
          wrongNames.push(nameOf.get(s.studentUserId!)!);
          if (a.selected_answer) wrongAnswers.push(a.selected_answer);
        }
      }
      return { questionId: q.questionId, text: q.text, answer: q.answer, answered, wrongNames, wrongAnswers };
    });
    const missed = questionRows
      .filter((q) => q.wrongNames.length > 0)
      .sort((a, b) => b.wrongNames.length - a.wrongNames.length);

    const wrongStudentIds = new Set<string>();
    for (const [key, a] of first) {
      if (!a.is_correct && qIds.has(a.question_id)) wrongStudentIds.add(key.split("|")[0]!);
    }
    const started = studentRows.filter((s) => s.status !== "none");
    const avg =
      started.length > 0
        ? Math.round(
            (started.reduce((n, s) => n + s.correct / questions.length, 0) / started.length) * 100
          )
        : null;
    return {
      total: questions.length,
      studentRows,
      missed,
      wrongStudentIds: [...wrongStudentIds],
      done: studentRows.filter((s) => s.status === "done").length,
      notStarted: studentRows.filter((s) => s.status === "none"),
      avg,
    };
  }, [set, students, attempts, current]);

  async function makeRetry() {
    if (!set || !view || busy) return;
    setBusy(true);
    setNote(null);
    const items = itemsForQuestions(set.items, new Set(view.missed.map((q) => q.questionId)));
    const res = await saveSet({
      title: `${set.title} — давтлага`,
      note: "Өмнөх дасгалд алдсан асуултууд. Дахин хийгээрэй.",
      items,
    });
    setBusy(false);
    if (res.error || !res.data) {
      setNote({ ok: false, text: res.error ?? "Давтлага үүсгэж чадсангүй." });
      return;
    }
    setRetry({ id: res.data.id, count: view.missed.length });
  }

  async function assignRetry(onlyWrong: boolean) {
    if (!retry || !set || !view || busy || !classId) return;
    setBusy(true);
    const base = {
      classroomId: classId,
      lessonId: setLessonId(retry.id),
      assignmentType: "quiz",
      title: `${set.title} — давтлага`,
      instructions: "Өмнөх дасгалд алдсан асуултуудаа дахин хийнэ үү.",
    };
    let failed: string | null = null;
    if (onlyWrong) {
      for (const id of view.wrongStudentIds) {
        const { error: err } = await createAssignment({ ...base, targetStudentUserId: id });
        if (err) failed = err;
      }
    } else {
      const { error: err } = await createAssignment(base);
      failed = err;
    }
    setBusy(false);
    setNote(
      failed
        ? { ok: false, text: failed }
        : {
            ok: true,
            text: onlyWrong
              ? `Алдсан ${view.wrongStudentIds.length} сурагчид давтлага өглөө.`
              : "Давтлагыг ангид бүгдэд нь өглөө.",
          }
    );
  }

  return (
    <TeacherShell active="help" showBottomNav={false}>
      <section>
        <Link
          href={`/teacher/sets/${setId}`}
          className="text-sm font-medium text-slate-600 hover:text-emerald-600"
        >
          ← Дасгал руу буцах
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
          Дүн{set ? ` · ${set.title}` : ""}
        </h1>
      </section>

      {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}

      {classes === null ? (
        <p className="text-sm text-slate-600">Ачаалж байна…</p>
      ) : classes.length === 0 ? (
        error ? null : (
          <p className={`${card} text-sm text-slate-700`}>
            Энэ дасгалыг одоогоор аль ч ангид өгөөгүй байна. Дасгал руугаа буцаад «Ангид өгөх»
            хэсгээс өгсний дараа дүн энд гарна.
          </p>
        )
      ) : (
        <>
          {classes.length > 1 ? (
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setStudents(null);
                    setClassId(c.id);
                  }}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 ${
                    c.id === classId
                      ? "bg-emerald-600 text-white ring-emerald-600"
                      : "bg-white text-slate-700 ring-slate-200"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-600">{classes[0]!.name}</p>
          )}

          {!view ? (
            <p className="text-sm text-slate-600">Ачаалж байна…</p>
          ) : (
            <>
              <section className="grid gap-3 sm:grid-cols-3">
                <div className={card}>
                  <p className="text-xs font-semibold text-slate-500">Бүрэн хийсэн</p>
                  <p className="mt-1 text-2xl font-black text-slate-900">
                    {view.done} / {view.studentRows.length}
                  </p>
                </div>
                <div className={card}>
                  <p className="text-xs font-semibold text-slate-500">Дундаж зөв (эхний оролдлого)</p>
                  <p className="mt-1 text-2xl font-black text-slate-900">
                    {view.avg == null ? "—" : `${view.avg}%`}
                  </p>
                </div>
                <div className={card}>
                  <p className="text-xs font-semibold text-slate-500">Алдаа гарсан асуулт</p>
                  <p className="mt-1 text-2xl font-black text-slate-900">
                    {view.missed.length} / {view.total}
                  </p>
                </div>
              </section>

              {view.notStarted.length > 0 ? (
                <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <b>Хийгээгүй {view.notStarted.length}:</b>{" "}
                  {view.notStarted.map((s) => s.name).join(", ")}
                </p>
              ) : null}

              <section className={card}>
                <h2 className="text-base font-bold text-slate-900">Анги юун дээр алдав</h2>
                {view.missed.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-600">
                    {view.done + view.studentRows.filter((s) => s.status === "partial").length === 0
                      ? "Одоогоор хэн ч хийгээгүй байна."
                      : "Алдаа гараагүй. 🎉"}
                  </p>
                ) : (
                  <>
                    <ol className="mt-3 flex flex-col gap-3">
                      {(showAll ? view.missed : view.missed.slice(0, 5)).map((q) => (
                        <li key={q.questionId} className="rounded-xl bg-slate-50 p-3">
                          <div className="flex items-start gap-3">
                            <span className="shrink-0 rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800">
                              {q.wrongNames.length} / {q.answered} алдсан
                            </span>
                            <p className="text-sm font-semibold text-slate-900" translate="no">
                              {q.text}
                            </p>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-600">
                            Зөв: <b translate="no">{q.answer}</b>
                            {q.wrongAnswers.length > 0 ? (
                              <>
                                {" · "}Сурагчид бичсэн:{" "}
                                <span translate="no">{[...new Set(q.wrongAnswers)].slice(0, 4).join(", ")}</span>
                              </>
                            ) : null}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">{q.wrongNames.join(", ")}</p>
                        </li>
                      ))}
                    </ol>
                    {view.missed.length > 5 ? (
                      <button
                        type="button"
                        onClick={() => setShowAll((v) => !v)}
                        className="mt-3 text-sm font-semibold text-emerald-700"
                      >
                        {showAll ? "Хураах" : `Бусад ${view.missed.length - 5} асуултыг харах`}
                      </button>
                    ) : null}

                    <div className="mt-4 rounded-xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
                      {!retry ? (
                        <>
                          <p className="text-sm text-slate-800">
                            Алдаа гарсан <b>{view.missed.length}</b> асуултаар шинэ давтлага дасгал
                            үүсгэнэ. Эх дасгал хэвээр үлдэнэ.
                          </p>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void makeRetry()}
                            className="mt-3 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            {busy ? "Үүсгэж байна…" : "🔁 Алдсан асуултаар давтлага үүсгэх"}
                          </button>
                        </>
                      ) : (
                        <>
                          <p className="text-sm text-slate-800">
                            Давтлага бэлэн боллоо ({retry.count} асуулт). Хэнд өгөх вэ?
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void assignRetry(true)}
                              className="rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              Алдсан {view.wrongStudentIds.length} сурагчид өгөх
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void assignRetry(false)}
                              className="rounded-full px-5 py-2.5 text-sm font-bold text-emerald-800 ring-1 ring-emerald-300 hover:bg-white disabled:opacity-60"
                            >
                              Ангид бүгдэд нь өгөх
                            </button>
                            <Link
                              href={`/teacher/sets/${retry.id}`}
                              className="rounded-full px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-white"
                            >
                              Эхлээд засах
                            </Link>
                          </div>
                        </>
                      )}
                      {note ? (
                        <p className={`mt-2 text-sm ${note.ok ? "text-emerald-800" : "text-red-700"}`}>
                          {note.text}
                        </p>
                      ) : null}
                    </div>
                  </>
                )}
              </section>

              <section className={card}>
                <h2 className="text-base font-bold text-slate-900">Сурагчид</h2>
                <p className="text-xs text-slate-500">Хийгээгүй, бага оноотой нь дээрээ. Оноо — эхний оролдлогоор.</p>
                <ul className="mt-3 divide-y divide-slate-100">
                  {view.studentRows.map((s) => (
                    <li key={s.userId} className="flex items-center gap-3 py-2.5">
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">
                        {s.name}
                      </span>
                      {s.status === "none" ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                          Хийгээгүй
                        </span>
                      ) : (
                        <>
                          {s.status === "partial" ? (
                            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                              Дутуу {s.answered}/{view.total}
                            </span>
                          ) : null}
                          <span className="w-20 text-right text-sm font-bold tabular-nums text-slate-900">
                            {s.correct} / {view.total}
                          </span>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}
        </>
      )}
    </TeacherShell>
  );
}
