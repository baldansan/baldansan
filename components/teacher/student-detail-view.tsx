"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DonutChart, LineChart, StatTile, fmtNum, fmtPct } from "@/components/charts";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import {
  ClassAssignmentComposer,
  type ComposerPrefill,
} from "@/components/teacher/class-assignment-composer";
import { GradeChip, Pct, WeakAreaChip, formatLastActive } from "@/components/teacher/class-dashboard/shared";
import { WEAK_SPOT_AREA_LABELS } from "@/lib/analytics/weak-spots";
import { formatDuration, fetchStudentTimeline, type TimelineDay } from "@/lib/points/report";
import { getClassroomById } from "@/lib/supabase/classrooms";
import { getClassroomStudentProgress } from "@/lib/supabase/teacher-analytics";
import { fetchStudentDetail, type StudentDetail } from "@/lib/teacher/class-insights";
import { DemoClassBanner } from "@/components/teacher/demo-class-banner";
import { isDemoClassroomId } from "@/lib/teacher/demo-class";
import { fetchClassHanziSummary, type HanziSummary } from "@/lib/teacher/hanzi-summary";
import {
  fallbackQuestionLabel,
  prettyLessonLabel,
  useQuestionTexts,
} from "@/lib/teacher/use-question-texts";

type Props = { classroomId: string; studentUserId: string };

const STATUS_LABEL: Record<string, string> = {
  completed: "Дууссан",
  in_progress: "Хийгдэж байна",
  not_started: "Эхлээгүй",
};

function Card({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {hint ? <p className="mt-0.5 text-xs text-slate-500">{hint}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function shortDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Ulaanbaatar" });
}

export function StudentDetailView({ classroomId, studentUserId }: Props) {
  const [detail, setDetail] = useState<StudentDetail | null>(null);
  const [timeline, setTimeline] = useState<TimelineDay[]>([]);
  const [className, setClassName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [prefill, setPrefill] = useState<ComposerPrefill | null>(null);
  const [hanzi, setHanzi] = useState<HanziSummary | null>(null);
  /** Улаанбаатарын өнөөдөр (YYYY-MM-DD) — «сүүлд орсон»-ыг тооцно. */
  const [today, setToday] = useState<string | null>(null);
  const missingTexts = useMemo(
    () =>
      (detail?.mistakes ?? [])
        .filter((m) => !m.text)
        .map((m) => ({ lessonId: m.lessonId, questionId: m.questionId })),
    [detail]
  );
  const textOf = useQuestionTexts(missingTexts);

  useEffect(() => {
    let off = false;
    void (async () => {
      setLoading(true);
      const [progress, cls, tl, hz] = await Promise.all([
        getClassroomStudentProgress(classroomId),
        getClassroomById(classroomId),
        fetchStudentTimeline({ userId: studentUserId, days: 14 }),
        fetchClassHanziSummary(classroomId, studentUserId),
      ]);
      if (off) return;
      setToday(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ulaanbaatar" }));
      // 128 ажилласан бол ханзны хэсэг гарна (бичээгүй сурагчид 0-оор).
      setHanzi(
        hz.available
          ? (hz.byUser.get(studentUserId) ?? {
              userId: studentUserId,
              charsWritten: 0,
              memorized: 0,
              totalWrites: 0,
              hardest: [],
              lastAt: null,
            })
          : null
      );
      setClassName(cls.data?.name ?? null);
      setTimeline(tl);
      if (progress.error || !progress.data) {
        setError(progress.error ?? "Сурагчийн мэдээлэл татаж чадсангүй.");
        setLoading(false);
        return;
      }
      const res = await fetchStudentDetail(classroomId, studentUserId, progress.data);
      if (off) return;
      setDetail(res.data);
      setError(res.data ? res.error : (res.error ?? "Сурагч олдсонгүй."));
      setLoading(false);
    })();
    return () => {
      off = true;
    };
  }, [classroomId, studentUserId, reloadKey]);

  if (loading) {
    return (
      <TeacherShell active="help" showBottomNav={false}>
        <p className="text-sm text-slate-600">Ачаалж байна…</p>
      </TeacherShell>
    );
  }

  if (!detail) {
    return (
      <TeacherShell active="help" showBottomNav={false}>
        <p className="text-sm text-slate-600">{error ?? "Сурагч олдсонгүй."}</p>
        <Link href={`/teacher/classes/${classroomId}`} className="mt-2 text-sm text-emerald-600">
          ← Ангид буцах
        </Link>
      </TeacherShell>
    );
  }

  const demo = isDemoClassroomId(classroomId);
  const p = detail.points;
  const slices = detail.areaStats
    .filter((a) => a.wrong > 0)
    .map((a) => ({ label: WEAK_SPOT_AREA_LABELS[a.area], value: a.wrong }));
  const hours30 = detail.minutes30 / 60;

  const done = detail.assignments.filter((a) => a.status === "completed").length;
  const totalAssignments = detail.assignments.length;
  const weakAreas = detail.areaStats
    .filter((a) => a.wrong > 0 && a.area !== "mistake_review")
    .sort((a, b) => b.wrong - a.wrong)
    .slice(0, 3);
  const lastDay = timeline[0]?.day ?? null;
  const daysAgo =
    lastDay && today
      ? Math.max(0, Math.round((Date.parse(today) - Date.parse(lastDay)) / 86_400_000))
      : null;
  const lastSeen =
    daysAgo == null ? "14+ хоног" : daysAgo === 0 ? "Өнөөдөр" : daysAgo === 1 ? "Өчигдөр" : `${daysAgo} өдөр`;

  const summaryParts: string[] = [];
  if (totalAssignments > 0) {
    summaryParts.push(
      done === totalAssignments
        ? `Өгсөн ${totalAssignments} даалгаврыг бүгдийг хийсэн.`
        : `Өгсөн ${totalAssignments} даалгавраас ${done}-ийг хийсэн.`
    );
  } else if (!demo) {
    summaryParts.push("Одоогоор даалгавар өгөөгүй.");
  }
  if (weakAreas[0]) {
    summaryParts.push(
      `«${WEAK_SPOT_AREA_LABELS[weakAreas[0].area]}» дээр хамгийн их алдаж байна (${weakAreas[0].total} хариултаас ${weakAreas[0].wrong} буруу).`
    );
  } else if (detail.attempts === 0) {
    summaryParts.push("Дасгал хараахан ажиллаагүй.");
  }
  if (daysAgo == null) summaryParts.push("Сүүлийн 14 хоногт апп нээгээгүй.");

  const assign = (area: (typeof weakAreas)[number]["area"]) => {
    setPrefill((prev) => ({
      key: (prev?.key ?? 0) + 1,
      studentUserIds: [studentUserId],
      lessonId: null,
      title: `${WEAK_SPOT_AREA_LABELS[area]} — давтлага`,
      instructions: `${WEAK_SPOT_AREA_LABELS[area]} хэсэгт алдсан асуултуудаа дахин ажиллана уу.`,
    }));
    document.getElementById("student-assign")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const shownMistakes = detail.mistakes.slice(0, 3);
  const restMistakes = detail.mistakes.slice(3);
  const mistakeRow = (m: (typeof detail.mistakes)[number], i: number) => (
    <li key={`${m.questionId}-${i}`} className="py-2 text-sm">
      <p className="break-words font-medium text-slate-900" translate="no">
        {m.text ?? textOf(m) ?? fallbackQuestionLabel(m.questionId)}
      </p>
      <p className="mt-0.5 text-xs text-slate-500">
        <span translate="no">{prettyLessonLabel(detail.lessonTitles[m.lessonId] ?? m.lessonId)}</span> ·{" "}
        {shortDate(m.at)} · Хариулсан:{" "}
        <b className="text-red-700" translate="no">
          {m.selected ?? "—"}
        </b>{" "}
        · Зөв:{" "}
        <b className="text-emerald-700" translate="no">
          {m.correct ?? "—"}
        </b>
      </p>
    </li>
  );

  return (
    <TeacherShell active="help" showBottomNav={false}>
      <section>
        <Link
          href={demo ? "/teacher/today" : `/teacher/classes/${classroomId}`}
          className="text-sm font-medium text-slate-600 hover:text-emerald-600"
        >
          ← {className ?? "Анги"}
        </Link>
        {demo ? (
          <div className="mt-3">
            <DemoClassBanner />
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight" translate="no">
            {detail.name}
          </h1>
          <GradeChip grade={detail.grade} />
          <WeakAreaChip area={detail.weakArea} />
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-700">{summaryParts.join(" ")}</p>
        {error ? (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{error}</p>
        ) : null}
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Сурагчийн товч үзүүлэлт">
        <StatTile
          label="Даалгавар"
          value={totalAssignments > 0 ? `${done} / ${totalAssignments}` : "—"}
          hint={totalAssignments > 0 ? "хийсэн / өгсөн" : "өгөөгүй"}
        />
        <StatTile
          label="Зөв хариулт"
          value={fmtPct(detail.accuracy)}
          hint={`${detail.attempts} хариултаас`}
        />
        {hanzi ? (
          <StatTile
            label="Ханз"
            value={`${hanzi.memorized} / ${hanzi.charsWritten}`}
            hint="цээжилсэн / бичсэн"
          />
        ) : (
          <StatTile
            label="Суралцсан (30 хоног)"
            value={detail.minutes30 > 0 ? `${fmtNum(hours30, 1)} цаг` : "—"}
            hint="апп дээр зарцуулсан"
          />
        )}
        <StatTile label="Сүүлд орсон" value={lastSeen} hint={lastDay ?? "сүүлийн 14 хоногт ороогүй"} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Даалгаврууд" hint="Ангийн болон зөвхөн энэ сурагчид өгсөн">
          {detail.assignments.length === 0 ? (
            <p className="text-sm text-slate-500">
              {demo ? "Жишээ ангид даалгавар байхгүй." : "Даалгавар алга. Доорх хэсгээс өгнө."}
            </p>
          ) : (
            <ul className="flex max-h-80 flex-col divide-y divide-slate-100 overflow-auto">
              {detail.assignments.map((a) => {
                const tone =
                  a.status === "completed"
                    ? { mark: "✓", cls: "bg-emerald-50 text-emerald-700" }
                    : a.status === "in_progress"
                      ? { mark: "…", cls: "bg-amber-50 text-amber-700" }
                      : { mark: "✕", cls: "bg-red-50 text-red-700" };
                return (
                  <li key={a.assignmentId} className="flex items-center gap-3 py-2 text-sm">
                    <span
                      aria-hidden
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${tone.cls}`}
                    >
                      {tone.mark}
                    </span>
                    <span className="min-w-0 flex-1">
                      <Link
                        href={`/teacher/assignments/${a.assignmentId}`}
                        className="block truncate font-medium text-slate-900 hover:text-emerald-700"
                        translate="no"
                      >
                        {a.title}
                      </Link>
                      <span className="text-xs text-slate-500">
                        {STATUS_LABEL[a.status] ?? a.status}
                        {a.quizPercentage != null ? ` · ${a.quizPercentage}%` : ""}
                        {a.targeted ? " · зөвхөн энэ сурагчид" : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">{a.dueDate ?? ""}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {hanzi ? (
          <Card title="Ханз бичих" hint="Аппын «Ханзны дэвтэр», «Бичих давталт»-аас">
            {hanzi.charsWritten === 0 ? (
              <p className="text-sm text-slate-500">Ханз хараахан бичээгүй байна.</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { label: "Бичсэн ханз", value: hanzi.charsWritten },
                    { label: "Цээжилсэн", value: hanzi.memorized },
                    { label: "Цээжлээгүй", value: Math.max(0, hanzi.charsWritten - hanzi.memorized) },
                  ].map((t) => (
                    <div key={t.label} className="rounded-xl bg-slate-50 px-2 py-3">
                      <p className="text-2xl font-bold tabular-nums text-slate-900">{t.value}</p>
                      <p className="text-xs text-slate-500">{t.label}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  «Цээжилсэн» = хамгийн сүүлд харахгүйгээр санаж зөв бичсэн ханз. Нийт{" "}
                  {hanzi.totalWrites} удаа бичсэн.
                </p>
                {hanzi.hardest.length > 0 ? (
                  <div className="mt-3">
                    <p className="text-xs font-semibold text-slate-500">Хамгийн их алдсан ханз</p>
                    <ul className="mt-1.5 flex flex-wrap gap-2">
                      {hanzi.hardest.map((h) => (
                        <li
                          key={h.ch}
                          className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-1.5"
                          title={h.meaning ?? undefined}
                        >
                          <span className="text-xl font-semibold text-slate-900" translate="no">
                            {h.ch}
                          </span>
                          <span className="text-xs text-red-700">{h.mistakes} алдаа</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </Card>
        ) : null}
      </div>

      <Card title="Юун дээр алдаж байна" hint="Хэсэг тус бүрээр — товчийг дарвал зөвхөн энэ сурагчид даалгавар бэлдэнэ">
        {weakAreas.length === 0 ? (
          <p className="text-sm text-slate-500">Алдсан хариулт бүртгэгдээгүй байна.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-100">
            {weakAreas.map((a) => (
              <li key={a.area} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-900">
                    {WEAK_SPOT_AREA_LABELS[a.area]}
                  </span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="h-1.5 w-32 max-w-[40%] overflow-hidden rounded-full bg-slate-100">
                      <span
                        className="block h-full rounded-full bg-red-400"
                        style={{ width: `${Math.round((a.wrong / Math.max(1, a.total)) * 100)}%` }}
                      />
                    </span>
                    <span className="text-xs tabular-nums text-slate-500">
                      {a.total} хариултаас {a.wrong} буруу
                    </span>
                  </span>
                </span>
                {demo ? null : (
                  <button
                    type="button"
                    onClick={() => assign(a.area)}
                    className="shrink-0 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    Дасгал өгөх
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {shownMistakes.length > 0 ? (
          <div className="mt-3 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold text-slate-500">Сүүлийн алдаанууд</p>
            <ul className="flex flex-col divide-y divide-slate-100">{shownMistakes.map(mistakeRow)}</ul>
            {restMistakes.length > 0 ? (
              <details className="mt-1">
                <summary className="cursor-pointer text-sm font-semibold text-emerald-700">
                  Бусад {restMistakes.length} алдааг харах
                </summary>
                <ul className="flex flex-col divide-y divide-slate-100">
                  {restMistakes.map((m, i) => mistakeRow(m, i + 3))}
                </ul>
              </details>
            ) : null}
          </div>
        ) : null}
      </Card>

      <section id="student-assign" className={demo ? "hidden" : "scroll-mt-4"}>
        <h2 className="text-lg font-semibold text-slate-900">Даалгавар өгөх</h2>
        <p className="mt-1 text-sm text-slate-600">
          Зөвхөн <span translate="no">{detail.name}</span> харах даалгавар.
        </p>
        <div className="mt-3">
          {demo ? null : (
            <ClassAssignmentComposer
              classroomId={classroomId}
              lockedStudentIds={[studentUserId]}
              lockedLabel={detail.name}
              prefill={prefill}
              onCreated={() => setReloadKey((k) => k + 1)}
            />
          )}
        </div>
      </section>

      <details className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
        <summary className="cursor-pointer text-base font-semibold text-slate-900">
          Дэлгэрэнгүй — оноо, график, өдөр тутмын үйлдэл
        </summary>
        <div className="mt-4 flex flex-col gap-4">
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Нэмэлт үзүүлэлт">
            <StatTile
              label="Оноо"
              value={fmtNum(p?.total ?? 0)}
              delta={p ? p.last7d - p.prev7d : null}
              deltaUnit=" оноо"
            />
            <StatTile
              label="Ангийн байр"
              value={detail.rank != null ? `#${detail.rank}` : "—"}
              hint={detail.classSize ? `${detail.classSize} сурагчаас` : undefined}
            />
            <StatTile label="Ирц (30 хоног)" value={fmtPct(detail.attendancePct)} hint="ирцийн бүртгэлээс" />
            <StatTile
              label="Суралцсан (30 хоног)"
              value={detail.minutes30 > 0 ? `${fmtNum(hours30, 1)} цаг` : "—"}
              hint="апп дээр зарцуулсан"
            />
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Өдрийн оноо" hint="Сүүлийн 30 өдөр">
              <LineChart
                labels={detail.daily.labels}
                series={[{ name: "Оноо", values: detail.daily.points }]}
                ariaLabel="Сүүлийн 30 өдрийн оноо"
              />
            </Card>
            <Card title="Өдрийн суралцсан минут" hint="Сүүлийн 30 өдөр">
              <LineChart
                labels={detail.daily.labels}
                series={[{ name: "Минут", values: detail.daily.minutes }]}
                unit=""
                ariaLabel="Сүүлийн 30 өдрийн суралцсан минут"
              />
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Сул тал" hint="Буруу хариултын хэсгээр хуваарилалт">
              {slices.length > 0 ? (
                <DonutChart
                  slices={slices}
                  centerValue={String(slices.reduce((n, s) => n + s.value, 0))}
                  centerLabel="буруу"
                  ariaLabel="Сурагчийн алдааны хэсгээр хуваарилалт"
                />
              ) : (
                <p className="text-sm text-slate-500">Алдсан хариулт бүртгэгдээгүй байна.</p>
              )}
            </Card>

            <Card title="Дээд оноотой хичээлүүд" hint="Хичээлийн дасгалын хамгийн сайн дүн">
              {detail.records.length === 0 ? (
                <p className="text-sm text-slate-500">Дасгалын дүн алга.</p>
              ) : (
                <div className="max-h-72 overflow-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                        <th className="py-1.5 pr-2 font-semibold">Хичээл</th>
                        <th className="px-2 py-1.5 text-right font-semibold">Дээд</th>
                        <th className="px-2 py-1.5 text-right font-semibold">Оролд.</th>
                        <th className="py-1.5 pl-2 text-right font-semibold">Сүүлд</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.records.map((r) => (
                        <tr key={r.lessonId} className="border-b border-slate-100 last:border-0">
                          <td className="max-w-[12rem] truncate py-1.5 pr-2" translate="no">
                            {r.title ?? r.lessonId}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <Pct value={r.bestScorePct} />
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums text-slate-600">{r.attempts}</td>
                          <td className="py-1.5 pl-2 text-right text-xs text-slate-500">{formatLastActive(r.lastAttemptAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <Card title="Хурдан сорилууд">
            {detail.quizzes.length === 0 ? (
              <p className="text-sm text-slate-500">Хурдан сорил өгөөгүй байна.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-slate-100">
                {detail.quizzes.map((q) => (
                  <li key={q.quizId} className="flex items-center justify-between py-2 text-sm">
                    <span className="truncate" translate="no">
                      {q.title}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {shortDate(q.submittedAt)} · <Pct value={q.scorePct} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Сүүлийн 14 хоногийн үйл ажиллагаа" hint="Хэзээ юу хийсэн, хэдэн оноо авсан">
            {timeline.length === 0 ? (
              <p className="text-sm text-slate-500">Үйл ажиллагаа бүртгэгдээгүй.</p>
            ) : (
              <div className="flex max-h-96 flex-col gap-3 overflow-auto">
                {timeline.slice(0, 10).map((d) => (
                  <div key={d.day}>
                    <p className="text-xs font-semibold text-slate-500">
                      {d.day} · {d.totalPoints > 0 ? `+${d.totalPoints} оноо` : "оноогүй"}
                      {d.totalSeconds > 0 ? ` · ${formatDuration(d.totalSeconds)}` : ""}
                    </p>
                    <ul className="mt-1 flex flex-col gap-0.5">
                      {d.entries.slice(0, 8).map((e, i) => (
                        <li key={`${e.at}-${i}`} className="flex items-center gap-2 text-sm text-slate-700">
                          <span className="w-12 shrink-0 text-xs tabular-nums text-slate-400">{e.time}</span>
                          <span aria-hidden="true">{e.icon}</span>
                          <span className="min-w-0 flex-1 truncate" translate="no">
                            {e.title}
                            {e.detail ? <span className="text-slate-400"> · {e.detail}</span> : null}
                          </span>
                          <span className="shrink-0 text-xs tabular-nums text-slate-500">
                            {e.points > 0 ? `+${e.points}` : e.seconds > 0 ? formatDuration(e.seconds) : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>

        </div>
      </details>
    </TeacherShell>
  );
}
