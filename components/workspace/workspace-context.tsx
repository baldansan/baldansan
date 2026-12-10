"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

/** True when a page renders inside the teacher/admin workspace (sidebar) shell. */
export const WorkspaceContext = createContext(false);

export function useInWorkspace(): boolean {
  return useContext(WorkspaceContext);
}

/* ------------------------------------------------------------------ */
/* Админ эсэх — нэг удаа асуугаад бүх хэрэглэгчид хуваалцана           */
/* ------------------------------------------------------------------ */

type AdminState = "unknown" | "admin" | "teacher";

let adminState: AdminState = "unknown";
let started = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function ensureStarted() {
  if (started || typeof window === "undefined") return;
  started = true;
  try {
    const cached = window.localStorage.getItem("bs.workspace.role");
    if (cached === "admin" || cached === "teacher") adminState = cached;
  } catch {
    /* storage unavailable */
  }
  fetch("/api/admin/me", { credentials: "same-origin", cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { isAdmin: false }))
    .then((j: { isAdmin?: boolean }) => {
      adminState = j.isAdmin === true ? "admin" : "teacher";
      try {
        window.localStorage.setItem("bs.workspace.role", adminState);
      } catch {
        /* ignore */
      }
      emit();
    })
    .catch(() => {
      if (adminState === "unknown") {
        adminState = "teacher";
        emit();
      }
    });
}

function subscribe(cb: () => void) {
  ensureStarted();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/* ------------------------------------------------------------------ */
/* «Багшийн нүдээр харах» — админ багшид яг юу харагдахыг шалгана        */
/* ------------------------------------------------------------------ */

const PREVIEW_KEY = "bs.workspace.previewTeacher";
let previewTeacher = false;
let previewRead = false;

function readPreview() {
  if (previewRead || typeof window === "undefined") return;
  previewRead = true;
  try {
    previewTeacher = window.sessionStorage.getItem(PREVIEW_KEY) === "1";
  } catch {
    /* storage unavailable */
  }
}

/** Зөвхөн энэ цонхонд (таб хаагдахад арилна). Эрх өөрчлөгдөхгүй — зөвхөн харагдац. */
export function setTeacherPreview(on: boolean) {
  previewTeacher = on;
  previewRead = true;
  try {
    if (on) window.sessionStorage.setItem(PREVIEW_KEY, "1");
    else window.sessionStorage.removeItem(PREVIEW_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

function effectiveRole(): AdminState {
  readPreview();
  return adminState === "admin" && previewTeacher ? "teacher" : adminState;
}

/**
 * Дэлгэцэд хэрэглэх эрх: "unknown" until the server answers; never guesses admin.
 * Админ «багшийн нүдээр харах»-ыг асаасан бол "teacher" буцаана.
 */
export function useWorkspaceRole(): AdminState {
  return useSyncExternalStore(subscribe, effectiveRole, () => "unknown" as AdminState);
}

/** Жинхэнэ эрх (харагдацын сэлгэлтээс үл хамаарна) + сэлгэлт асаалттай эсэх. */
export function useTeacherPreview(): { canPreview: boolean; previewing: boolean } {
  const real = useSyncExternalStore(
    subscribe,
    () => adminState,
    () => "unknown" as AdminState
  );
  const effective = useWorkspaceRole();
  return { canPreview: real === "admin", previewing: real === "admin" && effective === "teacher" };
}
