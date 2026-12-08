"use client";

import Link from "next/link";
import type { CscaConceptSummary, CscaSubject } from "@/types/csca";
import { conceptPercent, useConceptProgress, type ConceptStatus } from "./concept-progress";
import "./csca.css";

type Chapter = { id: string; title_mn: string; title_zh: string };

const LABEL: Record<ConceptStatus, string> = { learned: "✓ сурсан", shaky: "~ эргэлзээтэй", seen: "· үзсэн" };

export function CscaConceptMap({ subject, chapters, concepts }: { subject: CscaSubject; chapters: Chapter[]; concepts: CscaConceptSummary[] }) {
  const { progress } = useConceptProgress(subject);
  const ids = concepts.map((c) => c.id);
  const pct = conceptPercent(progress, ids);
  const learned = ids.filter((id) => progress[id]?.status === "learned").length;
  const shaky = ids.filter((id) => progress[id]?.status === "shaky").length;
  const byId = new Map(concepts.map((c) => [c.id, c]));

  // Дараагийн санал: урьдчилсан ойлголт нь бүгд сурагдсан, өөрөө сураагүй эхний ойлголт.
  const next = concepts.find((c) => progress[c.id]?.status !== "learned" && c.prereq.every((p) => !byId.has(p) || progress[p]?.status === "learned"));
  // Давталт: эргэлзээтэй → 3 хоногийн дараа, сурсан → 7 хоногийн дараа дахин асууна.
  const now = Date.now();
  const DAY = 86400000;
  const due = concepts.filter((c) => {
    const p = progress[c.id];
    if (!p) return false;
    if (p.status === "shaky") return true;
    return p.status === "learned" && now - p.at > 7 * DAY;
  });
  const shakyList = due;

  return (
    <div>
      <div className="csca-pct-card">
        <div className="csca-pct-big">
          {pct}
          <small>%</small>
        </div>
        <div className="csca-pct-meta">
          <p>
            <b>{learned}</b> / {ids.length} ойлголт сурсан{shaky ? ` · ${shaky} эргэлзээтэй` : ""}
          </p>
          <div className="csca-progress">
            <i style={{ width: `${pct}%` }} />
          </div>
          <p className="csca-note">Сурсан = 100%, эргэлзээтэй = 50%, зөвхөн үзсэн = 25% гэж тоолно.</p>
        </div>
      </div>

      {next ? (
        <Link href={`/csca/${subject}/c/${next.id}`} className="csca-next">
          <span className="csca-next-k">Дараагийн алхам</span>
          <span className="csca-next-t">{next.title_mn}</span>
          <span className="csca-next-s" translate="no">
            {next.chapter_mn} · {next.title_zh}
          </span>
        </Link>
      ) : ids.length ? (
        <p className="csca-note">Бүх ойлголт сурагдлаа. Одоо жинхэнэ шалгалтын сангаар өөрийгөө шалга.</p>
      ) : null}

      {shakyList.length ? (
        <section className="csca-section">
          <h2>Давтах хэрэгтэй</h2>
          <p className="csca-note" style={{ margin: "0 0 6px" }}>Эргэлзээтэй ойлголт, эсвэл сурснаас хойш 7 хоног өнгөрсөн — дахин 3 дасгал хий.</p>
          <div className="csca-row">
            {shakyList.map((c) => {
              const st = progress[c.id]?.status;
              return (
                <Link key={c.id} href={`/csca/${subject}/c/${c.id}`} className={`csca-chip${st === "shaky" ? " is-shaky" : ""}`}>
                  {st === "shaky" ? "~ " : "↻ "}
                  {c.title_mn}
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {chapters.map((ch) => {
        const list = concepts.filter((c) => c.chapter === ch.id);
        if (!list.length) return null;
        const chPct = conceptPercent(progress, list.map((c) => c.id));
        return (
          <section key={ch.id} className="csca-section">
            <h2>
              {ch.title_mn} <small translate="no">{ch.title_zh}</small>
              <span className="csca-ch-pct">{chPct}%</span>
            </h2>
            <ol className="csca-concepts">
              {list.map((c) => {
                const st = progress[c.id]?.status;
                const locked = c.prereq.some((p) => byId.has(p) && progress[p]?.status !== "learned");
                return (
                  <li key={c.id} className={`csca-concept${st ? ` is-${st}` : ""}`}>
                    <Link href={`/csca/${subject}/c/${c.id}`}>
                      <span className="csca-concept-dot" aria-hidden />
                      <span className="csca-concept-body">
                        <span className="csca-concept-t">{c.title_mn}</span>
                        <span className="csca-concept-s" translate="no">
                          {c.title_zh}
                          {st ? ` · ${LABEL[st]}` : locked ? " · эхлээд өмнөхийг нь сур" : ""}
                        </span>
                        {c.prereq.length ? (
                          <span className="csca-concept-pre">
                            {c.prereq.map((p) => {
                              const pc = byId.get(p);
                              if (!pc) return null;
                              const ok = progress[p]?.status === "learned";
                              return (
                                <span key={p} className={`csca-chip csca-chip--mini${ok ? " is-on" : ""}`}>
                                  {ok ? "✓ " : "↑ "}
                                  {pc.title_mn}
                                </span>
                              );
                            })}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/** Жижиг хувь — сэдвийн хуудас, CSCA нүүрэнд. */
export function CscaConceptPct({ subject, ids, prefix = "" }: { subject: CscaSubject; ids: string[]; prefix?: string }) {
  // Анхаар: server хуудаснаас дуудагддаг тул функц (render prop) хүлээж авч болохгүй — зөвхөн энгийн утга.
  const { progress } = useConceptProgress(subject);
  const pct = conceptPercent(progress, ids);
  return <>{`${prefix}${pct}%`}</>;
}
