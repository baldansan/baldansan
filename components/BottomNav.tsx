"use client";

import { PrefetchLink } from "@/components/navigation/prefetch-link";
import { APP_NAV_ITEMS, type AppNavTab } from "@/lib/app-navigation";
import { tr } from "@/lib/i18n/translate";
import { useUiLocale } from "@/lib/i18n/ui-locale";
import { useEffect, useState } from "react";
import { getStudyLang } from "@/components/lang/study-lang";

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
  // Солонгос хэл сонгосон хүний «Нүүр» нь солонгос нүүр.
  const [homeHref, setHomeHref] = useState<string | null>(null);
  useEffect(() => {
    setHomeHref(getStudyLang() === "ko" ? "/korean" : null);
  }, []);
  return (
    <nav
      className={embedded ? "bs-bottomnav bs-bottomnav-embedded" : "bs-bottomnav"}
      aria-label="App navigation"
    >
      {APP_NAV_ITEMS.map((item) => (
        <PrefetchLink
          key={item.key}
          href={item.key === "home" && homeHref ? homeHref : item.href}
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
