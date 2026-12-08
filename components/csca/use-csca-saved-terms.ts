"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getSavedStatusForWords,
  removeWordFromStudy,
  saveWordFromLesson,
} from "@/lib/supabase/saved-words";
import type { CscaTerm } from "@/types/csca";

/**
 * CSCA нэр томьёог «＋ Цээжлэх үгсэд» нэмэх/хасах — толь бичгийнхтэй яг адил дүрэм:
 * хэзээ ч автоматаар нэмэхгүй, зөвхөн дарахад; дахин дарвал хасна.
 */
export function useCscaSavedTerms(terms: CscaTerm[]) {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getSavedStatusForWords(terms.map((t) => ({ zh: t.zh, hskWordId: null })))
      .then((r) => {
        if (!alive) return;
        setLoggedIn(r.loggedIn);
        setSaved(r.saved);
      })
      .catch(() => {
        if (alive) setLoggedIn(false);
      });
    return () => {
      alive = false;
    };
  }, [terms]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const toggle = useCallback(
    async (term: CscaTerm) => {
      if (busy || loggedIn !== true) return;
      setBusy(term.zh);
      if (saved.has(term.zh)) {
        const r = await removeWordFromStudy(term.zh);
        if (r.ok) {
          setSaved((prev) => {
            const next = new Set(prev);
            next.delete(term.zh);
            return next;
          });
          setToast("Цээжлэх үгсээс хаслаа");
        } else if (r.error) setToast(r.error);
      } else {
        const r = await saveWordFromLesson({ zh: term.zh, pinyin: term.py, mn: term.mn });
        if (r.ok) {
          setSaved((prev) => new Set(prev).add(term.zh));
          setToast("Цээжлэх үгсэд нэмлээ ✓ · Давтах хэсгээс харна");
        } else if (r.error) setToast(r.error);
      }
      setBusy(null);
    },
    [busy, loggedIn, saved]
  );

  return { loggedIn, saved, busy, toast, toggle };
}
