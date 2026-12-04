"use client";

import { splitSenses } from "@/lib/dictionary/split-senses";

import { posChipLabelMn } from "@/lib/hsk/pos-catalog";
import { ToneHanzi } from "@/components/hanzi/ToneHanzi";
import { WordWriterPanel } from "@/components/hanzi/WordWriterPanel";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ConfusableChars } from "@/components/hanzi/confusable-chars";
import { SpeakerButton } from "@/components/tts/speaker-button";
import { WordSenses } from "@/components/dictionary/word-senses";
import { ReportWrongButton } from "@/components/dictionary/report-wrong-button";

/** hanzi-writer зурлагын самбар — ханз дээр дарахад л татна. */
const HanziWriterPractice = dynamic(
  () =>
    import("@/components/hanzi/hanzi-writer-practice").then((m) => m.HanziWriterPractice),
  { ssr: false, loading: () => <p className="text-xs text-[var(--app-muted)]">Ачааллаж байна…</p> }
);
import { SaveWordButton, type SaveState } from "@/components/dictionary/save-word-button";
import { tr } from "@/lib/i18n/translate";
import { useUiLocale } from "@/lib/i18n/ui-locale";

export type DictionaryWordLike = {
  id: number;
  simplified: string;
  traditional: string | null;
  pinyin: string | null;
  pos: string | null;
  radical: string | null;
  hsk_level: string | number | null;
  meaning_en: string | null;
  meaning_mn: string | null;
  example_zh: string | null;
  example_pinyin: string | null;
  example_mn: string | null;
  ai?: boolean;
  lexicon?: boolean;
};

const HAN_RE = /\p{Script=Han}/u;

/** PC: толь бичгийн баруун самбар — сонгосон үгийн дэлгэрэнгүй + зураасны дараалал. */
export function WordDetailPanel({
  word,
  save,
  onToggleSave,
}: {
  word: DictionaryWordLike | null;
  save?: SaveState;
  onToggleSave?: () => void;
}) {
  const locale = useUiLocale();
  const chars = word ? Array.from(word.simplified).filter((c) => HAN_RE.test(c)) : [];
  const [charIdx, setCharIdx] = useState(0);
  const [richSenses, setRichSenses] = useState(false);

  useEffect(() => {
    setCharIdx(0);
    setRichSenses(false);
  }, [word?.id]);

  if (!word) {
    return (
      <div className="bs-dict-empty">
        <p className="text-4xl" aria-hidden>📖</p>
        <p className="mt-2 text-sm font-semibold text-[var(--app-text)]">{tr(locale, "Зүүн талаас үг сонго")}</p>
        <p className="mt-1 text-xs text-[var(--app-muted)]">
          {tr(locale, "Утга, жишээ өгүүлбэр, зураасны дараалал энд гарна")}
        </p>
      </div>
    );
  }

  const meaning = word.meaning_mn || word.meaning_en || "";
  const senses = splitSenses(meaning);
  const showTraditional = word.traditional && word.traditional !== word.simplified;
  const activeChar = chars[charIdx] ?? null;

  return (
    <div className="bs-dict-panel" translate="no">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <ToneHanzi word={word.simplified} pinyin={word.pinyin} size="xl" className="!items-start" />
          {showTraditional ? <p className="hanzi mt-0.5 text-sm text-slate-400">{word.traditional}</p> : null}
        </div>
        <SpeakerButton
          text={word.simplified}
          lang="zh-CN"
          hskLevel={word.hsk_level != null ? String(word.hsk_level) : undefined}
          size="md"
          showInlineError={false}
        />
      </div>
      <WordWriterPanel word={word.simplified} className="!mt-2 !text-left" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {word.hsk_level != null && word.hsk_level !== "" ? (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
            HSK {word.hsk_level}
          </span>
        ) : null}
        {posChipLabelMn(word.pos) ? (
          <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">
            {posChipLabelMn(word.pos)}
          </span>
        ) : null}
        {word.radical ? (
          <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">
            {tr(locale, "язгуур")} {word.radical}
          </span>
        ) : null}
      </div>
      {!richSenses ? (
        senses.length > 1 ? (
          <ol className="mt-3 space-y-1">
            {senses.map((sense, i) => (
              <li key={i} className="flex gap-2 text-base font-semibold leading-6 text-[var(--app-text)]">
                <span className="w-5 shrink-0 text-right text-sm font-bold leading-6 text-emerald-700">{i + 1}</span>
                <span className="min-w-0">{sense}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-base font-semibold text-[var(--app-text)]">{meaning}</p>
        )
      ) : null}
      {word.meaning_mn && word.meaning_en ? (
        <p className={`${richSenses ? "mt-3" : "mt-1"} text-sm text-[var(--app-muted)]`} lang="en">
          <span className="mr-1.5 rounded bg-slate-100 px-1 py-px align-[1px] text-[10px] font-bold tracking-wide text-slate-500">
            EN
          </span>
          {word.meaning_en}
        </p>
      ) : null}
      {word.id > 0 ? <WordSenses wordId={word.id} onLoaded={setRichSenses} /> : null}

      <div className="mt-3 flex flex-wrap gap-2">
        {save && onToggleSave ? (
          <div className="min-w-[200px]">
            <SaveWordButton variant="full" state={save} onToggle={onToggleSave} />
          </div>
        ) : null}
        <Link href={`/library/idioms?q=${encodeURIComponent(word.simplified)}`} className="app-btn-secondary !min-h-[40px] !py-0 px-4 text-sm">
          {tr(locale, "Хэлц үгэнд хайх")}
        </Link>
      </div>
      <ReportWrongButton wordId={word.id} simplified={word.simplified} currentMn={word.meaning_mn} />

      {word.example_zh && !richSenses ? (
        <div className="mt-4 rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-100">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="hanzi text-lg font-semibold text-[var(--app-text)]">{word.example_zh}</p>
              {word.example_pinyin ? <p className="mt-0.5 text-xs text-emerald-700">{word.example_pinyin}</p> : null}
              {word.example_mn ? <p className="mt-1 text-sm text-[var(--app-text)]">{word.example_mn}</p> : null}
            </div>
            <SpeakerButton text={word.example_zh} lang="zh-CN" size="sm" showInlineError={false} />
          </div>
        </div>
      ) : null}

      {chars.length > 0 ? (
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--app-muted)]">{tr(locale, "Зураасны дараалал")}</p>
            {chars.length > 1 ? (
              <div className="flex gap-1">
                {chars.map((c, i) => (
                  <button
                    key={`${c}-${i}`}
                    type="button"
                    onClick={() => setCharIdx(i)}
                    className={`hanzi h-9 w-9 rounded-lg text-lg font-bold ring-1 ${
                      i === charIdx ? "bg-emerald-600 text-white ring-emerald-600" : "bg-white text-[var(--app-text)] ring-slate-200"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          {activeChar ? (
            <div className="mt-2 flex justify-center">
              <HanziWriterPractice key={activeChar} character={activeChar} />
            </div>
          ) : null}
        </div>
      ) : null}

      <ConfusableChars text={word.simplified} className="mt-3" />
    </div>
  );
}
