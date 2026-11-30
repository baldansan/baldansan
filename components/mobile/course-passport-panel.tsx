"use client";

import { coursePassport, passportPercent } from "@/lib/course-passport";

/**
 * «Номын паспорт» — Оршил картын дотор: энэ ном HSK стандартын үгийн жагсаалтаас
 * хэдийг заадаг, хичээл бүрт хэдэн үг, хэлний цэг хэд. Сурагч номоо эхлэхдээ юу авахаа мэднэ.
 */
export function CoursePassportPanel({ courseId }: { courseId: string }) {
  const p = coursePassport(courseId);
  if (!p) return null;
  const combined = p.combined ? coursePassport(p.combined) : null;
  const pct = passportPercent(p);
  const perLesson = p.lessons ? Math.round(p.wordsTotal / p.lessons) : 0;
  const maxLesson = Math.max(1, ...p.byLesson.map((l) => l.words));

  return (
    <div className="mt-4 rounded-2xl border border-[var(--app-border)] bg-[var(--app-bg)] p-3">
      <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--app-muted)]">
        Номын паспорт · юу өгөх вэ
      </p>

      <div className="mt-2 flex items-end justify-between gap-3">
        <div>
          <p className="text-2xl font-black leading-none text-[var(--app-text)]">
            {p.levelWords.covered}
            <span className="text-sm font-bold text-[var(--app-muted)]"> / {p.levelWords.total} үг</span>
          </p>
          <p className="mt-1 text-xs leading-4 text-[var(--app-muted)]">
            HSK {p.level} стандартын үгийн жагсаалтаас энэ номд
          </p>
        </div>
        <p className="text-lg font-black text-[var(--app-primary)]">{pct}%</p>
      </div>
      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--app-border)]" aria-hidden>
        <div className="h-full rounded-full bg-[var(--app-primary)]" style={{ width: `${pct}%` }} />
      </div>
      {combined ? (
        <p className="mt-1.5 text-xs leading-4 text-[var(--app-muted)]">
          Хоёр дэвтэр (上·下) нийлээд {combined.levelWords.covered}/{combined.levelWords.total} үг ·{" "}
          {passportPercent(combined)}%
        </p>
      ) : null}

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat value={String(p.wordsTotal)} label="шинэ үг нийт" />
        <Stat value={`~${perLesson}`} label="үг / хичээл" />
        <Stat value={String(p.grammar.bookPoints)} label="хэлний цэг" />
      </div>

      {p.higherWords + p.otherWords > 0 ? (
        <p className="mt-2 text-xs leading-4 text-[var(--app-muted)]">
          Бас дээд түвшний {p.higherWords} үг, жагсаалтын гадуурх {p.otherWords} үг (нэр, хэллэг) орно.
        </p>
      ) : null}

      {p.byLesson.length ? (
        <div className="mt-3">
          <p className="text-[11px] font-bold text-[var(--app-muted)]">Хичээл бүрийн үг</p>
          <div className="mt-1 flex h-9 items-end gap-[3px]" aria-hidden>
            {p.byLesson.map((l) => (
              <div
                key={l.id}
                className="flex-1 rounded-sm bg-[var(--app-primary)]/70"
                style={{ height: `${Math.max(12, Math.round((l.words / maxLesson) * 100))}%` }}
                title={`${l.id}: ${l.words} үг`}
              />
            ))}
          </div>
          <div className="mt-0.5 flex justify-between text-[10px] text-[var(--app-muted)]">
            <span>1-р хичээл</span>
            <span>{p.lessons}-р хичээл</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl bg-[var(--app-card)] px-2 py-2 text-center">
      <p className="text-base font-black leading-tight text-[var(--app-text)]">{value}</p>
      <p className="text-[10px] leading-3 text-[var(--app-muted)]">{label}</p>
    </div>
  );
}
