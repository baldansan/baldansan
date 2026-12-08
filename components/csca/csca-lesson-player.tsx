"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TemeeScreenPlayer } from "@/components/lesson/temee/temee-screen-player";
import { temeePoseSrc } from "@/lib/temee/poses";
import type { CscaLesson } from "@/types/csca";
import type { ConceptIndex } from "./concept-chips";
import { CscaReaderPlayer } from "./csca-reader-player";
import { useCscaSavedTerms } from "./use-csca-saved-terms";
import "@/components/lesson/temee/temee.css";
import "./csca.css";

type Stage = "hub" | "teach" | "reader" | "done";

type Saved = { teach?: boolean; reader?: number; total?: number };

function storageKey(id: string) {
  return `bs:csca:${id}`;
}

function readSaved(id: string): Saved {
  try {
    const raw = window.localStorage.getItem(storageKey(id));
    return raw ? (JSON.parse(raw) as Saved) : {};
  } catch {
    return {};
  }
}

function writeSaved(id: string, next: Saved) {
  try {
    window.localStorage.setItem(storageKey(id), JSON.stringify(next));
  } catch {
    /* хувийн горим г.м. — чимээгүй */
  }
}

export function CscaLessonPlayer({
  lesson,
  backHref,
  nextHref,
  conceptIndex,
}: {
  lesson: CscaLesson;
  backHref: string;
  nextHref: string | null;
  conceptIndex?: ConceptIndex;
}) {
  const [stage, setStage] = useState<Stage>(lesson.bank ? "reader" : "hub");
  const [saved, setSaved] = useState<Saved>({});
  const [score, setScore] = useState<number | null>(null);
  const terms = useCscaSavedTerms(lesson.terms);

  // localStorage зөвхөн клиент дээр — hydration зөрөхгүй.
  useEffect(() => {
    setSaved(readSaved(lesson.id));
  }, [lesson.id]);

  const teachMinutes = lesson.teach.minutes ?? 8;
  const readerMinutes = Math.ceil(lesson.reader.length * 1.5);

  if (stage === "teach") {
    return (
      <TemeeScreenPlayer
        lessonId={`csca-${lesson.id}`}
        sectionKey="teach"
        section={lesson.teach}
        onDone={() => {
          const next = { ...saved, teach: true };
          setSaved(next);
          writeSaved(lesson.id, next);
          setStage("hub");
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  if (stage === "reader") {
    return (
      <CscaReaderPlayer
        conceptIndex={conceptIndex}
        lessonId={`csca-${lesson.id}`}
        items={lesson.reader}
        terms={lesson.terms}
        labels={lesson.reader_labels}
        save={terms}
        onDone={(correct) => {
          const next = { ...saved, reader: correct, total: lesson.reader.length };
          setSaved(next);
          writeSaved(lesson.id, next);
          setScore(correct);
          setStage("done");
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  if (stage === "done") {
    const total = lesson.reader.length;
    const good = score != null && score >= Math.ceil(total * 0.75);
    return (
      <div className="csca-wrap">
        <p className="csca-eyebrow">CSCA · {lesson.title_zh}</p>
        <h1 className="csca-h1">{lesson.title_mn}</h1>
        <div className="tm-say">
          {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
          <img src={temeePoseSrc(good ? "celebrate" : "encourage", "sm")} alt="" className="tm-say-img" />
          <div className="tm-say-bubble">
            <p>
              {score} / {total} зөв.
            </p>
            <p>
              {good
                ? "Энэ бүлгийн асуултыг уншиж чаддаг болсон. Шалгалт дээр 75 секундэд багтахыг л дасгална."
                : "Асуултыг тайлах алхмыг дахин хий. Бодлого биш, уншлага дээр алдаж байгаа эсэхээ хар."}
            </p>
          </div>
        </div>
        <button type="button" className="csca-cta is-ghost" onClick={() => setStage("reader")}>
          Асуултуудыг дахин хийх
        </button>
        {nextHref ? (
          <Link href={nextHref} className="csca-cta">
            Дараагийн хичээл →
          </Link>
        ) : (
          <Link href={backHref} className="csca-cta">
            Хичээлийн жагсаалт
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="csca-wrap">
      <Link href={backHref} className="csca-back">
        ← Хичээлүүд
      </Link>
      <p className="csca-eyebrow">CSCA · {lesson.title_zh}</p>
      <h1 className="csca-h1">{lesson.title_mn}</h1>
      <p className="csca-lead">{lesson.intro_mn}</p>

      <p className="csca-eyebrow">Хөтөлбөрт</p>
      <ul className="csca-ul">
        {lesson.syllabus_mn.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>

      <p className="csca-eyebrow">
        Энэ хичээлийн үгс · {lesson.terms.length}
        {terms.loggedIn === true ? <span className="csca-eyebrow-hint"> · ＋ дарж цээжлэх үгсэд нэмнэ</span> : null}
      </p>
      <div className="csca-terms" translate="no">
        {lesson.terms.map((t) => {
          const on = terms.saved.has(t.zh);
          return (
            <span key={t.zh} className={on ? "is-saved" : undefined}>
              {t.zh}
              <small>{t.mn}</small>
              {terms.loggedIn === true ? (
                <button
                  type="button"
                  className="csca-term-add"
                  disabled={terms.busy === t.zh}
                  aria-pressed={on}
                  aria-label={on ? "Цээжлэх үгсээс хасах" : "Цээжлэх үгсэд нэмэх"}
                  onClick={() => void terms.toggle(t)}
                >
                  {terms.busy === t.zh ? "…" : on ? "✓" : "＋"}
                </button>
              ) : null}
            </span>
          );
        })}
      </div>
      {terms.toast ? <p className="csca-toast">{terms.toast}</p> : null}

      <div className={`csca-stage${saved.teach ? " is-done" : ""}`}>
        <b>{saved.teach ? "✓" : "1"}</b>
        <p>
          Тэмээ багшийн хичээл
          <small>
            {lesson.teach.hint} · {teachMinutes} мин
          </small>
        </p>
      </div>
      <div className={`csca-stage${saved.reader != null ? " is-done" : ""}`}>
        <b>{saved.reader != null ? "✓" : "2"}</b>
        <p>
          Асуулт уншигч · {lesson.reader.length} асуулт
          <small>
            эхлээд тайл, дараа нь бод · {readerMinutes} мин
            {saved.reader != null ? ` · сүүлд ${saved.reader}/${saved.total}` : ""}
          </small>
        </p>
      </div>

      {!saved.teach ? (
        <button type="button" className="csca-cta" onClick={() => setStage("teach")}>
          Хичээлээ эхлэх
        </button>
      ) : (
        <>
          <button type="button" className="csca-cta" onClick={() => setStage("reader")}>
            {saved.reader != null ? "Асуултуудыг дахин хийх" : "Асуулт уншигч руу"}
          </button>
          <button type="button" className="csca-cta is-ghost" onClick={() => setStage("teach")}>
            Хичээлээ дахин үзэх
          </button>
        </>
      )}
    </div>
  );
}
