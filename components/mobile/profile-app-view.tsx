"use client";

import { tr } from "@/lib/i18n/translate";
import { useUiLocale } from "@/lib/i18n/ui-locale";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { TemeeEmojiIcon } from "@/components/temee/temee-emoji-icon";
import { AuthLoadErrorCard } from "@/components/auth/auth-load-error-card";
import { buildFallbackAuthCheckResult } from "@/lib/auth/auth-check-utils";
import {
  runClientAuthCheck,
  type ClientAuthCheckResult,
} from "@/lib/auth/client-auth-check";
import { authDevLog } from "@/lib/auth/auth-dev-log";
import { useLoadingWatchdog } from "@/lib/hooks/use-loading-watchdog";
import { withTimeout } from "@/lib/async/with-timeout";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { ProfileStatsRail } from "@/components/profile/profile-stats-rail";
import { MobileCard } from "@/components/mobile/mobile-card";
import { useActiveHskLevel } from "@/components/providers/active-hsk-level-provider";
import { formatActiveHskLevel } from "@/lib/hsk/active-hsk-level";
import { formatTopikLevel, readTopikLevel } from "@/components/hangul/korean-level";
import { getStudyLang } from "@/components/lang/study-lang";
import { LangTabs } from "@/components/lang/lang-tabs";
import { features } from "@/lib/features";
import { isCurrentUserAdmin } from "@/lib/supabase/admin";
import { hasSupabaseConfig, signOut } from "@/lib/supabase/auth";
import { ProfileSrsStats } from "@/components/profile/profile-srs-stats";
import { ProfileSummary } from "@/components/profile/profile-summary";
import { ReminderQuickRow } from "@/components/profile/reminder-quick-row";
import { countCompletedLessonsAll, countCompletedLessonsSmart } from "@/lib/progress";
import { getStreakUnified } from "@/lib/retention/retention-service";
import type { AuthUser } from "@/types/auth";
import { exitKidMode } from "@/lib/kids/client";
import { isKidEmail } from "@/lib/kids/types";
import { useKidMode } from "@/lib/kids/use-kid-mode";
import { ChatProfileSettings } from "@/components/social/chat-profile-settings";
import { SchoolStudentCard } from "@/components/student/school-student-card";
import { HomeChatBadge } from "@/components/social/home-chat-badge";
import { ts } from "@/lib/social/i18n";
import { getOwnProfile } from "@/lib/social/profile";

type LoadState = "loading" | "ready" | "error";

const PROFILE_ROUTE = "/profile";

function ProfileAvatar({
  displayName,
  guest,
  emoji,
}: {
  displayName: string;
  guest?: boolean;
  emoji?: string | null;
}) {
  if (emoji) {
    return (
      <div className="bs-tm-avatar">
        <span className="bs-tm-avatar-initial" aria-hidden>
          {emoji}
        </span>
      </div>
    );
  }
  if (guest) {
    return (
      <div className="bs-tm-avatar">
        <TemeeEmojiIcon
          variant="avatar"
          width={88}
          height={88}
          className="bs-tm-avatar-emoji"
          emojiScale={0.44}
        />
      </div>
    );
  }

  const initial = displayName.trim().charAt(0).toUpperCase() || "S";
  return (
    <div className="bs-tm-avatar">
      <span className="bs-tm-avatar-initial" aria-hidden>
        {initial}
      </span>
    </div>
  );
}

/** Нэг мөр = нэг холбоос; профайл дээр бүлэглэж харуулна. */
function LinkRow({
  href,
  icon,
  title,
  sub,
  iconClass = "",
}: {
  href: string;
  icon: string;
  title: string;
  sub?: string;
  iconClass?: string;
}) {
  return (
    <Link href={href} className="bs-tm-card mt-2">
      <span className={`bs-tm-card-ic ${iconClass}`} aria-hidden>
        {icon}
      </span>
      <span className="flex-1">
        <span className="bs-tm-card-title">{title}</span>
        {sub ? <span className="block text-xs text-[var(--app-muted)]">{sub}</span> : null}
      </span>
      <span className="bs-tm-card-chev" aria-hidden>›</span>
    </Link>
  );
}

export function ProfileAppView({ koreanExtras }: { /** Солонгос профайл: хятадынхтай ижил дэлгэц + солонгос хэлний ахиц. */ koreanExtras?: ReactNode } = {}) {
  const korean = Boolean(koreanExtras);
  const locale = useUiLocale();
  const router = useRouter();
  const { level: activeLevel, hydrated } = useActiveHskLevel();
  const { kid: kidMode } = useKidMode();
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [completedLessons, setCompletedLessons] = useState(0);
  const [streak, setStreak] = useState(0);
  const [koLevel, setKoLevel] = useState<number | null>(null);
  const [koLang, setKoLang] = useState(false);
  useEffect(() => {
    setKoLevel(readTopikLevel());
    setKoLang(getStudyLang() === "ko");
  }, []);
  const [streakFreeze, setStreakFreeze] = useState<{
    usedThisMonth: number;
    total: number;
  } | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [ownProfile, setOwnProfile] = useState<{ name: string | null; avatar: string | null }>({
    name: null,
    avatar: null,
  });
  const [checkResult, setCheckResult] = useState<ClientAuthCheckResult | null>(
    null
  );
  const [profileError, setProfileError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const finishWithError = useCallback((message: string) => {
    setProfileError(message);
    setCheckResult((current) =>
      current ?? buildFallbackAuthCheckResult(PROFILE_ROUTE, message)
    );
    setLoadState("error");
  }, []);

  const loadProfile = useCallback(async () => {
    setLoadState("loading");
    setProfileError(null);

    authDevLog("profile load started");

    try {
      setCompletedLessons(countCompletedLessonsAll());
      void countCompletedLessonsSmart().then(setCompletedLessons).catch(() => undefined);

      if (!hasSupabaseConfig) {
        authDevLog("profile: supabase not configured, showing guest state");
        setUser(null);
        setIsAdmin(false);
        try {
          const retention = await getStreakUnified();
          setStreak(retention?.currentStreak ?? 0);
          setStreakFreeze(retention?.streakFreeze ?? null);
        } catch {
          setStreak(0);
        }
        setCheckResult(buildFallbackAuthCheckResult(PROFILE_ROUTE, "Supabase тохиргоо дутуу байна"));
        setLoadState("ready");
        return;
      }

      const auth = await runClientAuthCheck({
        includeAdmin: false,
        route: PROFILE_ROUTE,
        timeoutMs: 4000,
      });
      setCheckResult(auth);

      if (auth.timedOut) {
        finishWithError(auth.error ?? "Auth шалгалт хэт удаж байна");
        return;
      }

      if (auth.error && !auth.user) {
        finishWithError(auth.error);
        return;
      }

      setUser(auth.user);

      if (!auth.user) {
        setIsAdmin(false);
        try {
          const retention = await withTimeout(
            getStreakUnified(),
            5000,
            "getStreakUnifiedGuest"
          );
          setStreak(retention?.currentStreak ?? 0);
          setStreakFreeze(retention?.streakFreeze ?? null);
        } catch {
          setStreak(0);
        }
        setLoadState("ready");
        authDevLog("profile: no session, showing guest profile");
        return;
      }

      void withTimeout(getOwnProfile(auth.user.id), 5000, "profileOwn")
        .then((res) =>
          setOwnProfile({
            name: res.data?.display_name?.trim() || null,
            avatar: res.data?.avatar ?? null,
          })
        )
        .catch(() => undefined);

      void withTimeout(isCurrentUserAdmin(), 5000, "profileAdminCheck")
        .then((admin) => {
          setIsAdmin(admin);
          authDevLog("profile admin check result", { isAdmin: admin });
        })
        .catch(() => setIsAdmin(false));

      try {
        const retention = await withTimeout(
          getStreakUnified(),
          5000,
          "getStreakUnified"
        );
        setStreak(retention?.currentStreak ?? 0);
          setStreakFreeze(retention?.streakFreeze ?? null);
      } catch (error) {
        setStreak(0);
        const message =
          error instanceof Error ? error.message : "Profile data fetch failed";
        setProfileError(message);
        authDevLog("profile data error", message);
      }

      authDevLog("profile loaded", {
        hasUser: Boolean(auth.user),
        userEmail: auth.user?.email,
      });
      setLoadState("ready");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Profile load failed";
      authDevLog("profile load error", message);
      finishWithError(message);
    }
  }, [finishWithError]);

  useEffect(() => {
    const t = setTimeout(() => void loadProfile(), 0);
    return () => clearTimeout(t);
  }, [loadProfile, attempt]);

  useLoadingWatchdog({
    active: loadState === "loading",
    onTimeout: useCallback(() => {
      authDevLog("profile watchdog timeout");
      finishWithError("Auth шалгалт хэт удаж байна");
    }, [finishWithError]),
  });

  async function handleLogout() {
    setSigningOut(true);
    await signOut();
    setUser(null);
    setSigningOut(false);
    router.push("/login");
    router.refresh();
  }

  if (loadState === "loading") {
    return (
      <MobileAppShell
        activeTab="profile"
        >
        <p className="py-16 text-center text-sm text-[var(--app-muted)]">
          {tr(locale, "Ачааллаж байна…")}
        </p>
      </MobileAppShell>
    );
  }

  if (loadState === "error") {
    return (
      <MobileAppShell
        activeTab="profile"
        >
        <AuthLoadErrorCard
          title={tr(locale, "Профайл ачаалахад алдаа гарлаа")}
          description={tr(locale, "Auth эсвэл профайл мэдээлэл татахад алдаа гарлаа.")}
          result={{
            ...(checkResult ?? buildFallbackAuthCheckResult(PROFILE_ROUTE, profileError ?? "Unknown error")),
            error: profileError ?? checkResult?.error ?? "Unknown error",
          }}
          route={PROFILE_ROUTE}
          onRetry={() => setAttempt((value) => value + 1)}
        />
      </MobileAppShell>
    );
  }

  if (!user) {
    // Зочинд түвшин, «хамгаалалт» зэрэг бүртгэлтэй холбоотой тоог харуулахгүй;
    // энэ төхөөрөмж дээр ахиц байвал л статистикийг үзүүлнэ.
    const guestHasProgress = streak > 0 || completedLessons > 0;

    return (
      <MobileAppShell
        activeTab="profile"
        desktopWidth="wide"
        rightRail={<ProfileStatsRail />}
        >
        <div className="bs-tm-phead">
          <ProfileAvatar displayName={tr(locale, "Зочин")} guest />
          <h1 className="bs-tm-pname">{tr(locale, "Зочин хэрэглэгч")}</h1>
          <p className="bs-tm-prank">{tr(locale, "Нэвтрээгүй байна")}</p>
          {streak > 0 ? (
            <span className="bs-tm-plvlbadge">🔥 {streak} {tr(locale, "өдөр дараалан")}</span>
          ) : null}
        </div>

        {!hasSupabaseConfig ? (
          <MobileCard className="mb-4 border border-amber-200 bg-amber-50 !p-3 text-xs text-amber-900">
            {tr(locale, "Supabase тохиргоо дутуу. Ахицаа зөвхөн энэ төхөөрөмж дээр хадгална.")}
          </MobileCard>
        ) : null}

        <MobileCard padding="sm" className="mb-5 text-center !p-4">
          <p className="text-sm font-bold text-[var(--app-text)]">
            {tr(locale, "Ахицаа хадгалахын тулд нэвтэрнэ үү")}
          </p>
          <p className="mt-1 text-xs text-[var(--app-muted)]">
            {tr(locale, "Нэвтэрвэл сурсан үг, өдрийн дараалал, оноо чинь утас солиход ч алдагдахгүй.")}
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center app-btn-primary px-6 py-3"
          >
            {tr(locale, "Нэвтрэх")}
          </Link>
          <Link
            href="/signup"
            className="mt-3 block text-sm font-semibold text-emerald-600"
          >
            {tr(locale, "Бүртгүүлэх")}
          </Link>
        </MobileCard>

        {guestHasProgress ? (
          <ProfileSummary userId={null} streak={streak} completedLessons={completedLessons} />
        ) : null}
      </MobileAppShell>
    );
  }

  // Хүүхдийн бүртгэл: зөвхөн нэр/avatar/streak/статистик + «Эцэг эх рүү буцах»
  // (ангид орох, бүртгэл удирдах, гарах зэргийг эцэг эх хийнэ)
  if (isKidEmail(user.email)) {
    const kidName = kidMode?.displayName || tr(locale, "Хүүхэд");
    return (
      <MobileAppShell activeTab="profile">
        <div className="bs-tm-phead">
          <div className="bs-tm-avatar">
            <span className="bs-tm-avatar-initial" aria-hidden>
              {kidMode?.avatar ?? "🧒"}
            </span>
          </div>
          <h1 className="bs-tm-pname" translate="no">
            {kidName}
          </h1>
          <p className="bs-tm-prank">
            {hydrated
              ? `${formatActiveHskLevel(activeLevel)} ${tr(locale, "суралцагч")}`
              : tr(locale, "Суралцагч")}
          </p>
          {streak > 0 ? (
            <span className="bs-tm-plvlbadge">🔥 {streak} {tr(locale, "өдөр дараалан")}</span>
          ) : null}
        </div>

        <ProfileSrsStats
          userId={user.id}
          streak={streak}
          completedLessons={completedLessons}
        />

        <button
          type="button"
          onClick={() => void exitKidMode("/family")}
          className="bs-tm-card mt-2 w-full text-left"
        >
          <span className="bs-tm-card-ic" aria-hidden>
            👨‍👩‍👧
          </span>
          <span className="flex-1">
            <span className="bs-tm-card-title">{tr(locale, "Эцэг эх рүү буцах")}</span>
            <span className="block text-xs text-[var(--app-muted)]">
              {tr(locale, "Эцэг эх имэйлээрээ дахин нэвтэрнэ")}
            </span>
          </span>
          <span className="bs-tm-card-chev" aria-hidden>›</span>
        </button>
      </MobileAppShell>
    );
  }

  // Солонгос хэл сонгосон, хятад хичээл огт үзээгүй хүнд зөвхөн TOPIK түвшин; хоёуланг сурдаг бол хоёуланг нь.
  const koOnly = koLang && completedLessons === 0;
  const emailName = user.email?.split("@")[0] ?? tr(locale, "Хэрэглэгч");
  const displayName = ownProfile.name ?? emailName;
  const freezeLeft = streakFreeze ? streakFreeze.total - streakFreeze.usedThisMonth : 0;

  return (
    <MobileAppShell
      activeTab="profile"
      desktopWidth="wide"
      rightRail={<ProfileStatsRail />}
      >
      {korean ? (
        <div className="max-[919px]:pt-12">
          <LangTabs active="ko" />
        </div>
      ) : null}
      <div className="bs-tm-phead">
        <ProfileAvatar displayName={displayName} emoji={ownProfile.avatar} />
        <h1 className="bs-tm-pname" translate="no">{displayName}</h1>
        <p className="bs-tm-prank">
          {hydrated
            ? (korean
                ? [koLevel ? formatTopikLevel(koLevel) : null, koOnly ? null : formatActiveHskLevel(activeLevel)]
                : [koLevel && koOnly ? null : formatActiveHskLevel(activeLevel), koLevel ? formatTopikLevel(koLevel) : null]
              )
                .filter(Boolean)
                .join(" · ")
            : tr(locale, "Суралцагч")}
          {streak > 0 ? ` · 🔥 ${streak} ${tr(locale, "өдөр")}` : ""}
          {streakFreeze && freezeLeft > 0 ? ` · 🧊 ${freezeLeft}` : ""}
        </p>
      </div>

      {profileError ? (
        <MobileCard className="mb-4 border border-amber-200 bg-amber-50 !p-3 text-xs text-amber-900">
          {tr(locale, "Зарим профайл мэдээлэл ачаалж чадсангүй:")} {profileError}
        </MobileCard>
      ) : null}

      {koreanExtras}

      <ProfileSummary userId={user.id} streak={streak} completedLessons={completedLessons} hideProgressCard={korean}>
        {/* Групп чат — уншаагүй мессежийн тоотой */}
        <Link href="/chat" className="bs-tm-card mt-2">
          <span className="bs-tm-card-ic bs-tm-card-ic--green" aria-hidden>
            💬
          </span>
          <span className="flex-1">
            <span className="bs-tm-card-title">{tr(locale, "Групп чат")}</span>
            <span className="block text-xs text-[var(--app-muted)]">
              {korean ? "Солонгос хэл сурч буй нэг түвшнийхэнтэйгээ асууж, хамт суралц" : tr(locale, "Нэг түвшнийхэнтэйгээ асууж, хамт суралц")}
            </span>
          </span>
          <HomeChatBadge />
          <span className="bs-tm-card-chev" aria-hidden>›</span>
        </Link>
      </ProfileSummary>

      <p className="bs-tm-sec mt-5">{tr(locale, "Тохиргоо")}</p>
      <ReminderQuickRow />
      <LinkRow
        href="/join"
        icon="🏫"
        title={tr(locale, "Хамт сурах бүлэг")}
        sub={tr(locale, "Орох, гарах, шинэ бүлэг үүсгэх")}
      />
      <SchoolStudentCard />
      {features.kidsYct ? (
        <LinkRow href="/family" icon="👨‍👩‍👧" title={tr(locale, "Хүүхдийн бүртгэл")} />
      ) : null}
      <details className="bs-tm-card mt-2" style={{ display: "block" }}>
        <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
          <span className="bs-tm-card-ic" aria-hidden>✏️</span>
          <span className="flex-1">
            <span className="bs-tm-card-title">{tr(locale, "Нэр, зураг засах")}</span>
          </span>
          <span className="bs-tm-card-chev" aria-hidden>▾</span>
        </summary>
        <div className="mt-4 border-t border-[var(--app-border)] pt-4">
          <ChatProfileSettings userId={user.id} defaultName={emailName} />
        </div>
      </details>
      <LinkRow href="/settings" icon="⚙️" title={tr(locale, "Тохиргоо")} />
      {isAdmin ? (
        <LinkRow href="/admin" icon="🛠" title={tr(locale, "Админ самбар")} iconClass="bs-tm-card-ic--purple" />
      ) : null}

      <button
        type="button"
        onClick={() => void handleLogout()}
        disabled={signingOut}
        className="bs-tm-card mt-2 w-full text-left text-red-600"
      >
        <span className="bs-tm-card-ic bs-tm-card-ic--red" aria-hidden>
          🚪
        </span>
        <span className="flex-1">
          <span className="bs-tm-card-title">
            {tr(locale, signingOut ? "Гарч байна…" : "Гарах")}
          </span>
        </span>
      </button>
    </MobileAppShell>
  );
}
