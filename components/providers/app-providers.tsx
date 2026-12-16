"use client";

import type { ReactNode } from "react";
import { ReportIssueLink } from "@/components/feedback/report-issue-link";
import { ActiveHskLevelProvider } from "@/components/providers/active-hsk-level-provider";
import { GlobalAudioProvider } from "@/components/providers/global-audio-provider";
import { MiniAudioPlayer } from "@/components/audio/mini-audio-player";
import { FloatingDictionary } from "@/components/dictionary/floating-dictionary";
import { UiTranslator } from "@/components/i18n/ui-translator";
import { PendingClassJoin } from "@/components/classroom/pending-class-join";
import { ThemeController } from "@/components/theme/theme-controller";
import { HanziFontLoader } from "@/components/theme/hanzi-font-loader";
import { FirstVisitIntro } from "@/components/intro/first-visit-intro";
import { LanguageGate } from "@/components/lang/language-gate";
import { CelebrationLayer } from "@/components/celebrate/celebration-layer";
import { DeviceLimitGuard } from "@/components/auth/device-limit-guard";
import { LocalStateSync } from "@/components/resume/local-state-sync";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ActiveHskLevelProvider>
      <ThemeController />
      <HanziFontLoader />
      <GlobalAudioProvider>
        {children}
        <MiniAudioPlayer />
        <CelebrationLayer />
        <ReportIssueLink />
        <UiTranslator />
        <PendingClassJoin />
        <FirstVisitIntro />
        <LanguageGate />
        <FloatingDictionary />
        <DeviceLimitGuard />
        <LocalStateSync />
      </GlobalAudioProvider>
    </ActiveHskLevelProvider>
  );
}
