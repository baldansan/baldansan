"use client";

import { useCallback, useEffect, useState } from "react";
import { getAuthenticatedUserId } from "@/lib/supabase/auth";
import { hasSupabaseConfig, supabase } from "@/lib/supabase/client";

/** Ойлголтын төлөв: сурсан (2/3+), эргэлзээтэй (<2/3), үзсэн ч дасгал дуусгаагүй. */
export type ConceptStatus = "learned" | "shaky" | "seen";
export type ConceptEntry = { status: ConceptStatus; score: number; total: number; at: number };
export type ConceptProgress = Record<string, ConceptEntry>;

const key = (subject: string) => `bs:csca:concepts:${subject}`;

export function readConceptProgress(subject: string): ConceptProgress {
  try {
    const raw = window.localStorage.getItem(key(subject));
    return raw ? (JSON.parse(raw) as ConceptProgress) : {};
  } catch {
    return {};
  }
}

function writeAll(subject: string, all: ConceptProgress) {
  try {
    window.localStorage.setItem(key(subject), JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

export function writeConceptProgress(subject: string, id: string, entry: ConceptEntry) {
  const cur = readConceptProgress(subject);
  cur[id] = entry;
  writeAll(subject, cur);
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

/* ------------------------------------------------------------------ */
/* Сервер (Supabase) — байхгүй/алдаатай/нэвтрээгүй бол чимээгүй алгасна */
/* ------------------------------------------------------------------ */

const TABLE = "user_csca_concepts";
let serverOff = false;
let userIdCache: string | null | undefined;

async function resolveUserId(): Promise<string | null> {
  if (!hasSupabaseConfig || !supabase || serverOff) return null;
  if (userIdCache !== undefined) return userIdCache;
  try {
    const { userId } = await getAuthenticatedUserId();
    userIdCache = userId ?? null;
  } catch {
    userIdCache = null;
  }
  return userIdCache;
}

/** `b` нь `a`-г орлох ёстой юу: «үзсэн» нь дасгалын дүнг хэзээ ч дарахгүй; бусад үед шинэ нь ялна. */
function wins(b: ConceptEntry, a: ConceptEntry | undefined): boolean {
  if (!a) return true;
  if (a.status !== "seen" && b.status === "seen") return false;
  if (a.status === "seen" && b.status !== "seen") return true;
  return b.at > a.at;
}

const toRow = (userId: string, subject: string, id: string, e: ConceptEntry) => ({
  user_id: userId,
  subject,
  concept_id: id,
  status: e.status,
  score: e.score,
  total: e.total,
  at: new Date(e.at).toISOString(),
});

async function pushEntries(subject: string, entries: [string, ConceptEntry][]): Promise<void> {
  if (entries.length === 0) return;
  const userId = await resolveUserId();
  if (!userId || !supabase) return;
  try {
    const { error } = await supabase
      .from(TABLE)
      .upsert(entries.map(([id, e]) => toRow(userId, subject, id, e)), { onConflict: "user_id,subject,concept_id" });
    // Хүснэгт хараахан үүсээгүй (SQL ажиллаагүй) — энэ удаадаа дахин оролдохгүй.
    if (error) serverOff = true;
  } catch {
    /* офлайн — дараагийн нээлтэд синк хийгдэнэ */
  }
}

/**
 * Серверийн явцыг татаж утсан дээрхтэй нэгтгээд (ойлголт бүрд `wins` дүрмээр),
 * утсан дээр л байгаа/шинэ мөрүүдийг сервер рүү илгээнэ. Нэгтгэсэн дүнг буцаана
 * (өөрчлөлтгүй/нэвтрээгүй бол null).
 */
export async function syncConceptProgress(subject: string): Promise<ConceptProgress | null> {
  const userId = await resolveUserId();
  if (!userId || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from(TABLE)
      .select("concept_id, status, score, total, at")
      .eq("user_id", userId)
      .eq("subject", subject)
      .limit(2000);
    if (error) {
      serverOff = true;
      return null;
    }
    const local = readConceptProgress(subject);
    const server: ConceptProgress = {};
    for (const r of (data ?? []) as { concept_id: string; status: ConceptStatus; score: number; total: number; at: string }[]) {
      server[r.concept_id] = { status: r.status, score: r.score, total: r.total, at: Date.parse(r.at) || 0 };
    }
    let changed = false;
    const toPush: [string, ConceptEntry][] = [];
    for (const [id, s] of Object.entries(server)) {
      if (wins(s, local[id])) {
        local[id] = s;
        changed = true;
      }
    }
    for (const [id, l] of Object.entries(local)) {
      const s = server[id];
      if (!s || (wins(l, s) && (l.at !== s.at || l.status !== s.status))) toPush.push([id, l]);
    }
    if (changed) writeAll(subject, local);
    await pushEntries(subject, toPush);
    return changed ? local : null;
  } catch {
    return null;
  }
}

export function useConceptProgress(subject: string) {
  const [progress, setProgress] = useState<ConceptProgress>({});
  useEffect(() => {
    let alive = true;
    setProgress(readConceptProgress(subject));
    void syncConceptProgress(subject).then((merged) => {
      if (alive && merged) setProgress(merged);
    });
    return () => {
      alive = false;
    };
  }, [subject]);
  const update = useCallback(
    (id: string, entry: ConceptEntry) => {
      writeConceptProgress(subject, id, entry);
      setProgress((p) => ({ ...p, [id]: entry }));
      void pushEntries(subject, [[id, entry]]);
    },
    [subject]
  );
  return { progress, update };
}
