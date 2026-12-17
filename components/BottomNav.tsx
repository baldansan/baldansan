"use client";

import { PrefetchLink } from "@/components/navigation/prefetch-link";
import { APP_NAV_ITEMS, type AppNavTab } from "@/lib/app-navigation";
import { tr } from "@/lib/i18n/translate";
import { useUiLocale } from "@/lib/i18n/ui-locale";
import { useEffect, useState } from "react";
import { KOREAN_NAV, STUDY_LANG_EVENT, getStudyLang } from "@/components/lang/study-lang";

export type BottomNavTab = AppNavTab;

export default function BottomNav({
  active,
  embedded = false,
}: {
  active: BottomNavTab;
  /** Inside BottomNavChrome — skip outer card chrome. */
  embedded?: boolean;
}) {
  const locale = useUiLocale();
  // Солонгос хэл сонгосон хүнд таб бүр солонгос хэсэг рүүгээ очно (Нүүр, Ном, Давтах, Тоглоом, Профайл).
  const [korean, setKorean] = useState(false);
  useEffect(() => {
    const read = () => setKorean(getStudyLang() === "ko");
    read();
    window.addEventListener(STUDY_LANG_EVENT, read);
    return () => window.removeEventListener(STUDY_LANG_EVENT, read);
  }, []);
  return (
    <nav
      className={embedded ? "bs-bottomnav bs-bottomnav-embedded" : "bs-bottomnav"}
      aria-label="App navigation"
    >
      {APP_NAV_ITEMS.map((item) => (
        <PrefetchLink
          key={item.key}
          href={korean ? KOREAN_NAV[item.key] : item.href}
          className={active === item.key ? "bs-on" : ""}
          aria-current={active === item.key ? "page" : undefined}
        >
          {item.icon}
          {tr(locale, item.label)}
        </PrefetchLink>
      ))}
    </nav>
  );
}
