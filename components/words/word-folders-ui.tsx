"use client";

import { useEffect, useState } from "react";
import {
  WORD_FOLDERS_EVENT,
  addFolder,
  folderOf,
  listFolders,
  removeFolder,
  setWordFolder,
  syncWordFolders,
  type FolderLang,
  type WordFolder,
} from "@/lib/words/word-folders";
import s from "./word-folders-ui.module.css";

/** Хавтасны жагсаалт + өөрчлөгдөх бүрд дахин зурах тоолуур. Хуудас нээгдэхэд бүртгэлтэйгээ нэг удаа тулгана. */
export function useWordFolders(lang: FolderLang): { folders: WordFolder[]; version: number } {
  const [version, setVersion] = useState(0);
  const [folders, setFolders] = useState<WordFolder[]>([]);
  useEffect(() => {
    const refresh = () => {
      setFolders(listFolders(lang));
      setVersion((v) => v + 1);
    };
    refresh();
    window.addEventListener(WORD_FOLDERS_EVENT, refresh);
    void syncWordFolders(lang);
    return () => window.removeEventListener(WORD_FOLDERS_EVENT, refresh);
  }, [lang]);
  return { folders, version };
}

/**
 * Хавтас сонгох товчнуудын мөр: «Бүгд» · хавтас бүр (тоотой) · «＋ Хавтас».
 * `counts` — хавтас бүрд хэдэн үг байгаа (дуудагч тоолно). Хоосон угсраа хавтсыг нуухгүй.
 */
export function FolderChips({
  lang,
  value,
  onChange,
  counts,
  total,
}: {
  lang: FolderLang;
  value: string;
  onChange: (id: string) => void;
  counts: Record<string, number>;
  total: number;
}) {
  const { folders } = useWordFolders(lang);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const create = () => {
    const id = addFolder(lang, name);
    setName("");
    setAdding(false);
    if (id) onChange(id);
  };
  const current = folders.find((f) => f.id === value);
  return (
    <div className={s.wrap}>
      <div className={s.chips} role="tablist" aria-label="Үгийн хавтас">
        <button type="button" role="tab" aria-selected={value === "all"} className={value === "all" ? `${s.chip} ${s.on}` : s.chip} onClick={() => onChange("all")}>
          Бүгд <b>{total}</b>
        </button>
        {folders.map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={value === f.id} className={value === f.id ? `${s.chip} ${s.on}` : s.chip} onClick={() => onChange(f.id)}>
            📁 {f.name} <b>{counts[f.id] ?? 0}</b>
          </button>
        ))}
        <button type="button" className={`${s.chip} ${s.add}`} onClick={() => setAdding((v) => !v)}>
          ＋ Хавтас
        </button>
      </div>
      {adding && (
        <form
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <input className={s.input} autoFocus maxLength={24} value={name} onChange={(e) => setName(e.target.value)} placeholder="Хавтасны нэр (жнь Аялал, Ажил)" />
          <button type="submit" className={s.ok} disabled={!name.trim()}>
            Үүсгэх
          </button>
        </form>
      )}
      {current && !current.builtin && (
        <button
          type="button"
          className={s.remove}
          onClick={() => {
            removeFolder(lang, current.id);
            onChange("all");
          }}
        >
          «{current.name}» хавтсыг устгах (үгс нь «Миний хайсан үгс» рүү шилжинэ)
        </button>
      )}
    </div>
  );
}

/** Нэг үгийн хавтсыг харуулж, дарахад өөр хавтас руу зөөнө. */
export function FolderPick({ lang, word, fallback, compact = false }: { lang: FolderLang; word: string; fallback?: string; compact?: boolean }) {
  const { folders, version } = useWordFolders(lang);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  // version: хавтас өөрчлөгдөхөд дахин уншина
  const current = version >= 0 ? folderOf(lang, word, fallback) : "";
  const label = folders.find((f) => f.id === current)?.name ?? "Хавтас";
  const move = (id: string) => {
    setWordFolder(lang, word, id);
    setOpen(false);
  };
  return (
    <span className={s.pick}>
      <button type="button" className={compact ? `${s.pickBtn} ${s.pickCompact}` : s.pickBtn} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        📁 {label} <span aria-hidden>▾</span>
      </button>
      {open && (
        <span className={s.menu} role="menu">
          <span className={s.menuTitle}>Аль хавтсанд хийх вэ?</span>
          {folders.map((f) => (
            <button key={f.id} type="button" role="menuitemradio" aria-checked={f.id === current} className={f.id === current ? `${s.menuItem} ${s.menuOn}` : s.menuItem} onClick={() => move(f.id)}>
              {f.id === current ? "✓ " : ""}
              {f.name}
            </button>
          ))}
          <form
            className={s.menuForm}
            onSubmit={(e) => {
              e.preventDefault();
              const id = addFolder(lang, name);
              setName("");
              if (id) move(id);
            }}
          >
            <input className={s.input} maxLength={24} value={name} onChange={(e) => setName(e.target.value)} placeholder="＋ Шинэ хавтас" />
            <button type="submit" className={s.ok} disabled={!name.trim()}>
              Нэмэх
            </button>
          </form>
        </span>
      )}
    </span>
  );
}
