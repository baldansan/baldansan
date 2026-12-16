"use client";

import { useEffect, useState } from "react";
import { SAVED_WORDS_EVENT, addSavedWord, isWordSaved, removeSavedWord } from "./saved-words";
import s from "./save-word-button.module.css";

/**
 * «＋ Цээжлэх үгсэд» — хятад талын дүрэмтэй адил: үг зөвхөн сурагч өөрөө дарахад нэмэгдэнэ,
 * санамсаргүй нэмснийг дахин дарж хасна. `compact` — жагсаалтын мөрөнд багтах жижиг дугуй товч.
 */
export function SaveWordButton({ ko, mn, audio, compact = false }: { ko: string; mn: string; audio?: string; compact?: boolean }) {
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
    else addSavedWord({ ko, mn, audio });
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
    <button type="button" className={saved ? `${s.btn} ${s.on}` : s.btn} onClick={toggle} aria-pressed={saved}>
      {saved ? "✓ Цээжлэх үгсэд байгаа · хасах" : "＋ Цээжлэх үгсэд"}
    </button>
  );
}
