"use client";

import { useEffect } from "react";

const BACK_KEYS = new Set(["Escape", "GoBack", "BrowserBack", "XF86Back"]);
/** LG webOS = 461, Samsung Tizen = 10009. */
const BACK_KEYCODES = new Set([461, 10009]);

export function isTvBackKey(event: KeyboardEvent): boolean {
  return BACK_KEYS.has(event.key) || BACK_KEYCODES.has(event.keyCode) || event.key === "Backspace";
}

type Direction = "left" | "right" | "up" | "down";

const DIRECTION_BY_KEY: Record<string, Direction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

function focusables(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-tv]")).filter((el) => {
    if ((el as HTMLButtonElement).disabled) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function pickNext(current: HTMLElement, direction: Direction): HTMLElement | null {
  const from = current.getBoundingClientRect();
  const fx = from.left + from.width / 2;
  const fy = from.top + from.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of focusables()) {
    if (el === current) continue;
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const dx = x - fx;
    const dy = y - fy;
    let primary = 0;
    let cross = 0;
    if (direction === "right") {
      if (rect.left < from.right - 8) continue;
      primary = dx;
      cross = Math.abs(dy);
    } else if (direction === "left") {
      if (rect.right > from.left + 8) continue;
      primary = -dx;
      cross = Math.abs(dy);
    } else if (direction === "down") {
      if (rect.top < from.bottom - 8) continue;
      primary = dy;
      cross = Math.abs(dx);
    } else {
      if (rect.bottom > from.top + 8) continue;
      primary = -dy;
      cross = Math.abs(dx);
    }
    const score = primary + cross * 3;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

export function focusTv(el: HTMLElement | null) {
  if (!el) return;
  el.focus({ preventScroll: true });
  try {
    el.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
  } catch {
    el.scrollIntoView();
  }
}

/**
 * Зурагтын алсын удирдлага: сумаар `[data-tv]` элементүүдийн хооронд шилжинэ (байрлалаар нь),
 * OK нь товч/холбоосын өөрийн Enter. Буцах товч → onBack.
 */
export function useTvNav(options: { onBack?: () => void; enabled?: boolean } = {}) {
  const { onBack, enabled = true } = options;

  useEffect(() => {
    if (!enabled) return;
    const initial =
      document.querySelector<HTMLElement>("[data-tv][data-tv-default]") ?? focusables()[0] ?? null;
    if (initial && !document.activeElement?.hasAttribute("data-tv")) {
      initial.focus({ preventScroll: true });
    }

    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
      if (isTvBackKey(event) && !typing) {
        if (onBack) {
          event.preventDefault();
          onBack();
        }
        return;
      }
      const direction = DIRECTION_BY_KEY[event.key];
      if (!direction || typing) return;
      const active = document.activeElement as HTMLElement | null;
      const current = active?.hasAttribute("data-tv") ? active : null;
      if (!current) {
        event.preventDefault();
        focusTv(document.querySelector<HTMLElement>("[data-tv][data-tv-default]") ?? focusables()[0] ?? null);
        return;
      }
      const next = pickNext(current, direction);
      if (next) {
        event.preventDefault();
        focusTv(next);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, onBack]);
}
