"use client";

import { useEffect, useState } from "react";
import { getSet } from "@/lib/supabase/teacher-sets";
import {
  BLANK,
  KIND_META,
  fillBank,
  seededShuffle,
  setPoints,
  type SetItem,
  type TeacherSet,
} from "@/lib/teacher-sets/types";

const LETTERS = "ABCDEFGHIJKLMNOP";

const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  #set-print, #set-print * { visibility: visible !important; }
  #set-print { position: absolute; left: 0; top: 0; width: 100%; padding: 0 !important; }
  .set-print-key { break-before: page; }
  .set-print-item { break-inside: avoid; }
  @page { margin: 14mm; }
}`;

function Line() {
  return <span className="mt-4 block h-px w-full bg-slate-400" />;
}

function ItemBody({ item, seed }: { item: SetItem; seed: string }) {
  if (item.kind === "choice") {
    const options = seededShuffle(item.options, seed + item.id);
    return (
      <>
        <p className="font-semibold">{item.question}</p>
        <ul className="mt-1.5 grid grid-cols-2 gap-x-6 gap-y-1">
          {options.map((o, i) => (
            <li key={o}>
              {LETTERS[i]}. {o}
            </li>
          ))}
        </ul>
      </>
    );
  }
  if (item.kind === "tf") {
    return (
      <p>
        <span className="font-semibold">{item.statement}</span>
        <span className="ml-4 whitespace-nowrap">( &nbsp; ) Зөв &nbsp; ( &nbsp; ) Буруу</span>
      </p>
    );
  }
  if (item.kind === "fill") {
    const bank = seededShuffle(fillBank(item), seed + item.id);
    return (
      <>
        <p className="rounded border border-slate-400 px-3 py-1.5 text-center">
          {bank.join("　　")}
        </p>
        <ol className="mt-2 list-decimal space-y-2 pl-6">
          {item.sentences.map((s, i) => (
            <li key={i}>{s.text.split(BLANK).join("________")}</li>
          ))}
        </ol>
      </>
    );
  }
  if (item.kind === "order") {
    return (
      <>
        <p>{seededShuffle(item.tokens, seed + item.id).join("　/　")}</p>
        {item.hint ? <p className="text-xs text-slate-600">({item.hint})</p> : null}
        <Line />
      </>
    );
  }
  if (item.kind === "write") {
    return (
      <ul className="space-y-2">
        {item.words.map((w) => (
          <li key={w} className="flex items-center gap-3">
            <span className="w-16 text-xl">{w}</span>
            <span className="flex">
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} className="-ml-px block h-10 w-10 border border-slate-400" />
              ))}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  if (item.kind === "match") {
    const rights = seededShuffle(
      item.pairs.map((p) => p.right),
      seed + item.id
    );
    return (
      <div className="grid grid-cols-2 gap-x-10 gap-y-1.5">
        {item.pairs.map((p, i) => (
          <div key={i} className="contents">
            <span>
              {i + 1}. {p.left} &nbsp;(&nbsp;&nbsp;&nbsp;)
            </span>
            <span>
              {LETTERS[i]}. {rights[i]}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <>
      <p className="whitespace-pre-line font-semibold">{item.prompt}</p>
      <Line />
    </>
  );
}

function answerText(item: SetItem, seed: string): string {
  if (item.kind === "choice") {
    const i = seededShuffle(item.options, seed + item.id).indexOf(item.answer);
    return `${LETTERS[i] ?? "?"}. ${item.answer}`;
  }
  if (item.kind === "tf") return item.answer ? "Зөв" : "Буруу";
  if (item.kind === "fill") return item.sentences.map((s, i) => `${i + 1}) ${s.answer}`).join("  ");
  if (item.kind === "order") return item.tokens.join(" ");
  if (item.kind === "write") return "—";
  if (item.kind === "match") {
    const rights = seededShuffle(
      item.pairs.map((p) => p.right),
      seed + item.id
    );
    return item.pairs.map((p, i) => `${i + 1}–${LETTERS[rights.indexOf(p.right)]}`).join("  ");
  }
  return item.answers.join(" / ");
}

export function SetPrint({ setId, fixture }: { setId: string; fixture?: TeacherSet }) {
  const [set, setSet] = useState<TeacherSet | null>(fixture ?? null);
  const [error, setError] = useState<string | null>(null);
  const [withKey, setWithKey] = useState(true);

  useEffect(() => {
    if (fixture) return;
    let alive = true;
    void getSet(setId).then((res) => {
      if (!alive) return;
      if (res.data) setSet(res.data);
      else setError(res.error ?? "Дасгал олдсонгүй.");
    });
    return () => {
      alive = false;
    };
  }, [setId, fixture]);

  if (error) return <p className="p-6 text-sm text-red-700">{error}</p>;
  if (!set) return <p className="p-6 text-sm text-slate-600">Ачаалж байна…</p>;
  const seed = `print:${setId}`;

  return (
    <div className="min-h-screen bg-slate-100 py-6">
      <style>{PRINT_CSS}</style>
      <div className="mx-auto mb-4 flex max-w-[800px] flex-wrap items-center gap-3 px-4 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white"
        >
          🖨 Хэвлэх
        </button>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={withKey}
            onChange={(e) => setWithKey(e.target.checked)}
            className="h-4 w-4 accent-emerald-600"
          />
          Хариуны түлхүүрийг тусдаа хуудсанд хэвлэх
        </label>
        <span className="text-xs text-slate-500">
          PDF болгох бол хэвлэх цонхноос «PDF болгож хадгалах»-ыг сонгоно.
        </span>
      </div>

      <div
        id="set-print"
        className="mx-auto max-w-[800px] bg-white p-10 text-[15px] leading-7 text-black shadow-sm"
        translate="no"
      >
        <header className="border-b border-slate-400 pb-3">
          <h1 className="text-xl font-bold">{set.title}</h1>
          {set.note ? <p className="text-sm">{set.note}</p> : null}
          <p className="mt-2 flex flex-wrap gap-x-10 text-sm">
            <span>Нэр: ______________________</span>
            <span>Огноо: ____________</span>
            <span>Оноо: ______ / {setPoints(set.items)}</span>
          </p>
        </header>

        <ol className="mt-4 space-y-5">
          {set.items.map((item, i) => (
            <li key={item.id} className="set-print-item">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                {i + 1}. {KIND_META[item.kind].label}
              </p>
              <ItemBody item={item} seed={seed} />
            </li>
          ))}
        </ol>

        {withKey ? (
          <section className="set-print-key mt-10 border-t border-dashed border-slate-400 pt-4">
            <h2 className="text-lg font-bold">Хариуны түлхүүр · {set.title}</h2>
            <ol className="mt-2 space-y-1 text-sm">
              {set.items.map((item, i) => (
                <li key={item.id}>
                  <b>{i + 1}.</b> {answerText(item, seed)}
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </div>
  );
}
