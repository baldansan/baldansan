"use client";

import { useEffect } from "react";
import { useUiLocale } from "@/lib/i18n/ui-locale";

function unhide() {
  document.documentElement.classList.remove("ui-zh-pending");
}

/**
 * zh / ko горимд DOM-ыг орчуулж, `ui-zh-pending` (body нуусан) классыг арилгана.
 * Hydration дуусахаас ӨМНӨ DOM-ыг өөрчилбөл React #418 (text mismatch) гардаг тул
 * `load` үйл явдлыг (бүх stream/JS ирсэн) хүлээгээд эхэлнэ.
 */
export function UiTranslator() {
  const locale = useUiLocale();
  useEffect(() => {
    if (locale !== "zh" && locale !== "ko") {
      unhide();
      return;
    }
    let stop: (() => void) | null = null;
    let started = false;
    let cancelled = false;
    // Толь (zh-ui-auto 405KB / ko-ui-auto) + dom-translator-ыг зөвхөн тэр хэлний үед л татна
    // (mn хэрэглэгч аль алийг нь ачаалахгүй).
    const tablesPromise =
      locale === "ko"
        ? Promise.all([import("@/lib/i18n/ko-ui-auto"), import("@/lib/i18n/ko-ui-manual")]).then(
            ([auto, manual]) => ({
              statics: [auto.KO_UI_AUTO, manual.KO_UI],
              templates: [...manual.KO_UI_TEMPLATES_MANUAL, ...auto.KO_UI_TEMPLATES],
            }),
          )
        : Promise.all([import("@/lib/i18n/zh-ui-auto"), import("@/lib/i18n/translate")]).then(
            ([auto, manual]) => ({
              statics: [auto.ZH_UI_AUTO, manual.ZH_UI],
              templates: auto.ZH_UI_TEMPLATES,
            }),
          );
    const modPromise = Promise.all([import("@/lib/i18n/dom-translator"), tablesPromise]).then(
      ([mod, tables]) => {
        mod.setUiTables(tables);
        return mod;
      },
    );
    const start = () => {
      if (started) return;
      started = true;
      // load-ын дараа сүүлийн hydration commit-ыг нэг tick хүлээнэ
      setTimeout(() => {
        modPromise
          .then((mod) => {
            if (cancelled) return;
            stop = mod.startDomTranslator();
          })
          .catch(() => {})
          .finally(unhide);
      }, 30);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    // Хамгаалалт: load удвал ч 2.5с-ийн дараа эхэлнэ
    const guard = setTimeout(start, 2500);
    return () => {
      cancelled = true;
      clearTimeout(guard);
      window.removeEventListener("load", start);
      stop?.();
    };
  }, [locale]);
  return null;
}
