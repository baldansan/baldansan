"use client";

import { useEffect, useState } from "react";
import { SAVED_WORDS_EVENT, addSavedWord, isWordSaved, removeSavedWord } from "./saved-words";
import { FolderPick } from "@/components/words/word-folders-ui";
import { LESSON_FOLDER, MINE_FOLDER, searchFolder, setWordFolder, setWordFolderIfUnset } from "@/lib/words/word-folders";
import s from "./save-word-button.module.css";

/**
 * «＋ Цээжлэх үгсэд» — хятад талын дүрэмтэй адил: үг зөвхөн сурагч өөрөө дарахад нэмэгдэнэ,
 * санамсаргүй нэмснийг дахин дарж хасна. `compact` — жагсаалтын мөрөнд багтах жижиг дугуй товч.
 */
export function SaveWordButton({
  ko,
  mn,
  audio,
  compact = false,
  from = "lesson",
}: {
  ko: string;
  mn: string;
  audio?: string;
  compact?: boolean;
  /** Хаанаас нэмж байгаа: хичээлээс бол «Хичээлийн үгс», толиос хайсан бол сүүлд сонгосон хавтас / «Миний хайсан үгс». */
  from?: "lesson" | "search";
}) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const refresh = () => setSaved(isWordSaved(ko));
    refresh();
    window.addEventListener(SAVED_WORDS_EVENT, refresh);
    return () => window.removeEventListener(SAVED_WORDS_EVENT, refresh);
  }, [ko]);
  const toggle = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (saved) removeSavedWord(ko);
    else {
      addSavedWord({ ko, mn, audio });
      if (from === "search") setWordFolder("ko", ko, searchFolder("ko"));
      else setWordFolderIfUnset("ko", ko, LESSON_FOLDER);
    }
  };
  if (compact) {
    return (
      <button
        type="button"
        className={saved ? `${s.dot} ${s.on}` : s.dot}
        onClick={toggle}
        aria-pressed={saved}
        aria-label={saved ? `${ko} — цээжлэх үгсээс хасах` : `${ko} — цээжлэх үгсэд нэмэх`}
      >
        {saved ? "✓" : "＋"}
      </button>
    );
  }
  return (
    <>
      <button type="button" className={saved ? `${s.btn} ${s.on}` : s.btn} onClick={toggle} aria-pressed={saved}>
        {saved ? "✓ Цээжлэх үгсэд байгаа · хасах" : "＋ Цээжлэх үгсэд"}
      </button>
      {saved && from === "search" && <FolderPick lang="ko" word={ko} fallback={MINE_FOLDER} />}
    </>
  );
}
