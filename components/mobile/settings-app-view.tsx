"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DeleteAccountCard } from "@/components/account/delete-account-card";
import { HanziFontSetting } from "@/components/settings/hanzi-font-setting";
import { ThemeSetting } from "@/components/settings/theme-setting";
import { ToneColorSetting } from "@/components/settings/tone-color-setting";
import { PushNotificationSetting } from "@/components/settings/push-notification-setting";
import { StudyLangSetting } from "@/components/settings/study-lang-setting";
import { KoreanFontPicker, KoreanFontRoot } from "@/components/hangul/korean-font-picker";
import { STUDY_LANG_EVENT, getStudyLang } from "@/components/lang/study-lang";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { MobileCard } from "@/components/mobile/mobile-card";
import { MobilePageHeader } from "@/components/mobile/mobile-page-header";
import {
  getOnboardingCompleted,
  getSelectedLanguage,
  setLearnerLanguagePreference,
  type SelectedLanguage,
} from "@/lib/learner-onboarding";
import {
  LANGUAGE_SELECTION_OPTIONS,
  languageTrackLabel,
} from "@/lib/language-track";
import { getCurrentUser, hasSupabaseConfig } from "@/lib/supabase/auth";
import { isKidEmail } from "@/lib/kids/types";
import { tr } from "@/lib/i18n/translate";
import {
  setUiLocale,
  useUiLocale,
  type UiLocale,
} from "@/lib/i18n/ui-locale";

export function SettingsAppView() {
  const uiLocale = useUiLocale();

  const switchUiLocale = (next: UiLocale) => {
    if (next === uiLocale) return;
    setUiLocale(next);
    window.location.reload();
  };

  const [email, setEmail] = useState<string | null>(null);
  const [language, setLanguage] = useState<SelectedLanguage | null>(null);
  const [onboardingDone, setOnboardingDone] = useState(true);
  // Нэг хүн = нэг хэл: солонгос сурдаг хүнд ханз/хөгийн тохиргоо, 中文 интерфэйс хэрэггүй.
  const [korean, setKorean] = useState(false);
  useEffect(() => {
    const read = () => setKorean(getStudyLang() === "ko");
    read();
    window.addEventListener(STUDY_LANG_EVENT, read);
    return () => window.removeEventListener(STUDY_LANG_EVENT, read);
  }, []);

  useEffect(() => {
    async function load() {
      if (hasSupabaseConfig) {
        const { data } = await getCurrentUser();
        setEmail(data?.email ?? null);
      }
      setLanguage(getSelectedLanguage());
      setOnboardingDone(getOnboardingCompleted());
    }
    void load();
  }, []);

  function handleLanguageChange(next: SelectedLanguage, courseId: string) {
    setLanguage(next);
    setLearnerLanguagePreference(next, courseId);
    setOnboardingDone(true);
  }

  return (
    <MobileAppShell activeTab="profile" >
      <Link
        href="/profile"
        className="mb-3 inline-flex items-center text-sm font-medium text-[var(--app-muted)] transition-colors hover:text-emerald-600"
      >
        ← Профайл руу буцах
      </Link>

      <MobilePageHeader
        title={tr(uiLocale, "Тохиргоо")}
        subtitle={tr(uiLocale, "Бүртгэл болон app-ийн тохиргоо")}
      />

      <StudyLangSetting />

      {korean ? (
        <MobileCard padding="lg" className="mb-4">
          <KoreanFontRoot />
          <h2 className="text-sm font-bold text-[var(--app-text)]">Солонгос үсгийн хэлбэр</h2>
          <p className="mt-1 mb-3 text-xs text-[var(--app-muted)]">Хичээл, толь, шалгалтад солонгос үсэг ямар донжоор харагдах вэ.</p>
          <KoreanFontPicker sample="한국어" compact />
        </MobileCard>
      ) : null}

      <MobileCard padding="lg" className="mb-4">
        <h2 className="text-sm font-bold text-[var(--app-text)]">
          {uiLocale === "zh" ? "界面语言 · Хэлний тохиргоо" : uiLocale === "ko" ? "화면 언어 · Хэлний тохиргоо" : "Хэлний тохиргоо · 界面语言 · 화면 언어"}
        </h2>
        <p className="mt-1 text-xs text-[var(--app-muted)]">
          {tr(
            uiLocale,
            "Апп ямар хэлээр харагдахыг сонгоно (хичээлийн агуулга өөрчлөгдөхгүй)"
          )}
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => switchUiLocale("mn")}
            className={`app-chip ${uiLocale === "mn" ? "app-chip-active" : ""}`}
          >
            🇲🇳 Монгол
          </button>
          <button
            type="button"
            onClick={() => switchUiLocale("zh")}
            className={`app-chip ${uiLocale === "zh" ? "app-chip-active" : ""}`}
          >
            🇨🇳 中文
          </button>
          <button
            type="button"
            onClick={() => switchUiLocale("ko")}
            className={`app-chip ${uiLocale === "ko" ? "app-chip-active" : ""}`}
          >
            🇰🇷 한국어
          </button>
        </div>
      </MobileCard>

      <ThemeSetting />
      {korean ? null : <HanziFontSetting />}
      {korean ? null : <ToneColorSetting />}
      <PushNotificationSetting />

      {!language && !korean ? (
        <MobileCard className="mb-4 border-amber-200 bg-amber-50">
          <p className="text-sm font-semibold text-amber-900">
            Сурах хэл сонгоогүй байна
          </p>
          <p className="mt-1 text-xs leading-5 text-amber-800">
            Доорх сонголтоос сурах хэлээ сонгоно уу.
          </p>
          <Link href="/onboarding" className="app-btn-secondary mt-3 inline-flex !min-h-0 !py-2 !text-xs">
            Эхлэх заавар
          </Link>
        </MobileCard>
      ) : null}

      <MobileCard padding="lg" className="mb-4">
        <h2 className="text-sm font-bold text-[var(--app-text)]">Бүртгэл</h2>
        <p className="mt-2 text-sm text-[var(--app-muted)]">
          {email ?? "Зочин — нэвтрээгүй"}
        </p>
        {!email ? (
          <Link href="/login" className="app-btn-primary mt-3 inline-flex">
            Нэвтрэх
          </Link>
        ) : null}
      </MobileCard>


      {/* Хүүхдийн бүртгэлийг зөвхөн эцэг эх /family-оос устгана */}
      {email && !isKidEmail(email) ? <div className="mt-4"><DeleteAccountCard /></div> : null}

      <p className="mt-4 text-center text-xs text-[var(--app-muted)]">
        <Link href="/privacy" className="font-semibold text-emerald-600">
          Нууцлалын бодлого
        </Link>
        {" · "}
        <Link href="/terms" className="font-semibold text-emerald-600">
          Үйлчилгээний нөхцөл
        </Link>
      </p>

      {!onboardingDone ? (
        <p className="mt-4 text-center text-xs text-[var(--app-muted)]">
          <Link href="/onboarding" className="font-semibold text-emerald-600">
            App-ийн заавар
          </Link>
        </p>
      ) : null}
    </MobileAppShell>
  );
}
