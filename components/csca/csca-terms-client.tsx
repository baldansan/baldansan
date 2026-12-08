"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { CscaTermEntry } from "@/lib/csca/load";
import { useCscaSavedTerms } from "./use-csca-saved-terms";

const SUBJ: Record<string, string> = {
  math: "Математик",
  physics: "Физик",
  chemistry: "Хими",
  likezhongwen: "理科中文",
  wenke: "文科中文",
};

function strip(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ü/g, "v")
    .replace(/[\s·'’-]/g, "");
}

export function CscaTermsClient({ terms, initialQuery }: { terms: CscaTermEntry[]; initialQuery: string }) {
  const [q, setQ] = useState(initialQuery);
  const [subject, setSubject] = useState<string>("all");
  const save = useCscaSavedTerms(terms);

  const list = useMemo(() => {
    const needle = strip(q.trim());
    return terms.filter((t) => {
      if (subject !== "all" && t.subject !== subject) return false;
      if (!needle) return true;
      return (
        t.zh.includes(q.trim()) ||
        strip(t.py).includes(needle) ||
        t.mn.toLowerCase().includes(q.trim().toLowerCase()) ||
        (t.en ?? "").toLowerCase().includes(q.trim().toLowerCase())
      );
    });
  }, [terms, q, subject]);

  return (
    <>
      <Link href="/csca" className="csca-back">
        ← CSCA
      </Link>
      <p className="csca-eyebrow">CSCA · 术语表</p>
      <h1 className="csca-h1">
        Нэр томьёоны толь
        <small>{terms.length} үг · ханз, пиньинь, монгол, англиар хай</small>
      </h1>

      <input
        type="search"
        className="csca-search"
        placeholder="集合 / jihe / олонлог / set"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
      />
      <div className="csca-chips">
        {["all", "math", "physics", "chemistry", "likezhongwen", "wenke"].map((s) => (
          <button
            key={s}
            type="button"
            className={`csca-chip${subject === s ? " is-on" : ""}`}
            onClick={() => setSubject(s)}
          >
            {s === "all" ? "Бүгд" : SUBJ[s]}
          </button>
        ))}
      </div>

      {save.toast ? <p className="csca-toast">{save.toast}</p> : null}

      {list.length === 0 ? (
        <p className="csca-note">Олдсонгүй. Өөр үгээр хайж үз — пиньинь хөгийн тэмдэггүй ч болно.</p>
      ) : (
        <ul className="csca-termlist" translate="no">
          {list.slice(0, 200).map((t) => {
            const on = save.saved.has(t.zh);
            return (
              <li key={t.zh} className={on ? "is-saved" : undefined}>
                <div className="csca-termlist-main">
                  <strong>{t.zh}</strong>
                  <span className="csca-termlist-py">{t.py}</span>
                  <span className="csca-termlist-mn">{t.mn}</span>
                  {t.en ? <span className="csca-termlist-en">{t.en}</span> : null}
                  <Link href={`/csca/${t.subject}/${t.lessonId}`} className="csca-termlist-src">
                    {SUBJ[t.subject]} · {t.lessonTitle}
                  </Link>
                </div>
                {save.loggedIn === true ? (
                  <button
                    type="button"
                    className="csca-term-add"
                    disabled={save.busy === t.zh}
                    aria-pressed={on}
                    title={on ? "Цээжлэх үгсээс хасах" : "Цээжлэх үгсэд нэмэх"}
                    onClick={() => void save.toggle(t)}
                  >
                    {on ? "✓" : "＋"}
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {list.length > 200 ? <p className="csca-note">Эхний 200-г харуулав. Хайлтаа нарийсга.</p> : null}
    </>
  );
}
