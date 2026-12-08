"use client";

import { useCallback, useEffect, useState } from "react";

/** Ойлголтын төлөв: сурсан (2/3+), эргэлзээтэй (<2/3), үзсэн ч дасгал хийгээгүй. */
export type ConceptStatus = "learned" | "shaky" | "seen";
export type ConceptProgress = Record<string, { status: ConceptStatus; score: number; total: number; at: number }>;

const key = (subject: string) => `bs:csca:concepts:${subject}`;

export function readConceptProgress(subject: string): ConceptProgress {
  try {
    const raw = window.localStorage.getItem(key(subject));
    return raw ? (JSON.parse(raw) as ConceptProgress) : {};
  } catch {
    return {};
  }
}

export function writeConceptProgress(subject: string, id: string, entry: ConceptProgress[string]) {
  try {
    const cur = readConceptProgress(subject);
    cur[id] = entry;
    window.localStorage.setItem(key(subject), JSON.stringify(cur));
  } catch {
    /* ignore */
  }
}

/** Хувь: сурсан = 1, эргэлзээтэй = 0.5, үзсэн = 0.25. */
export function conceptPercent(progress: ConceptProgress, ids: string[]): number {
  if (ids.length === 0) return 0;
  let sum = 0;
  for (const id of ids) {
    const p = progress[id];
    if (!p) continue;
    sum += p.status === "learned" ? 1 : p.status === "shaky" ? 0.5 : 0.25;
  }
  return Math.round((sum / ids.length) * 100);
}

export function useConceptProgress(subject: string) {
  const [progress, setProgress] = useState<ConceptProgress>({});
  useEffect(() => {
    setProgress(readConceptProgress(subject));
  }, [subject]);
  const update = useCallback(
    (id: string, entry: ConceptProgress[string]) => {
      writeConceptProgress(subject, id, entry);
      setProgress((p) => ({ ...p, [id]: entry }));
    },
    [subject]
  );
  return { progress, update };
}
