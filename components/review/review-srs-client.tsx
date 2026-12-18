"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { HskLevelSelector } from "@/components/hsk/hsk-level-selector";
import { useActiveHskLevel } from "@/components/providers/active-hsk-level-provider";
import { WordSrsStudySession } from "@/components/review/word-srs-study-session";
import { tr } from "@/lib/i18n/translate";
import { useUiLocale } from "@/lib/i18n/ui-locale";
import { MobileAppShell } from "@/components/mobile/mobile-app-shell";
import { SHELL_MAIN_REVIEW } from "@/lib/app-shell-classes";
import { formatActiveHskLevel } from "@/lib/hsk/active-hsk-level";
import { buildLocalQueue } from "@/lib/srs/local-word-srs";
import { getStreakUnified } from "@/lib/retention/retention-service";
import { DAILY_SRS_GOAL, type WordSrsQueueItem } from "@/lib/srs/word-srs-types";
import { fetchHskWordsByLevel } from "@/lib/supabase/hsk-words";
import { getAuthenticatedUserId, hasSupabaseConfig } from "@/lib/supabase/auth";
import { getDueWordQueue } from "@/lib/supabase/user-word-srs";
import { BICHLEG_FOLDER, LESSON_FOLDER, folderName, folderOf } from "@/lib/words/word-folders";
import { useActivityTracker } from "@/lib/analytics/activity-tracker";

type LoadState = "loading" | "ready" | "error";

type Props = {
  /** When true, parent provides MobileAppShell (review hub tabs). */
  embedded?: boolean;
};

export function ReviewSrsClient({ embedded = false }: Props) {
  const locale = useUiLocale();
  // ?check=1 — цээжилсэн үгсээ шалгаж үзэх горим.
  const searchParams = useSearchParams();
  const checkMastered = searchParams?.get("check") === "1";
  // ?folder=<id> — зөвхөн нэг хавтсын үгээр давтах («Миний үгс»-ээс).
  const folderId = searchParams?.get("folder") || null;
  useActivityTracker("review", "daily");
  const { level: activeLevel, hydrated } = useActiveHskLevel();
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [queue, setQueue] = useState<WordSrsQueueItem[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);

  const loadQueue = useCallback(async () => {
    if (!hydrated) return;
    setLoadState("loading");
    setError(null);

    if (hasSupabaseConfig) {
      const { userId: uid } = await getAuthenticatedUserId();
      if (uid) {
        setUserId(uid);
        let wordFilter: ((simplified: string, wordId: number) => boolean) | undefined;
        if (folderId) {
          const { fetchBichlegHskWordIds } = await import("@/lib/supabase/saved-words");
          const bichlegIds = await fetchBichlegHskWordIds(uid);
          wordFilter = (simplified, wordId) =>
            folderOf("zh", simplified, bichlegIds.has(wordId) ? BICHLEG_FOLDER : LESSON_FOLDER) === folderId;
        }
        const { items, error: queueError } = await getDueWordQueue(
          uid,
          activeLevel,
          DAILY_SRS_GOAL,
          { mode: checkMastered ? "mastered" : "learning", wordFilter }
        );
        if (queueError) {
          setError(queueError);
          setLoadState("error");
          return;
        }
        setQueue(items);
        setLoadState("ready");
        return;
      }
      setUserId(null);
    }

    const { data: words, error: wordsError } = await fetchHskWordsByLevel(
      activeLevel,
      { limit: 500 }
    );
    if (wordsError) {
      setError(wordsError);
      setLoadState("error");
      return;
    }

    setQueue(buildLocalQueue(words, activeLevel));
    setLoadState("ready");
  }, [activeLevel, hydrated, checkMastered, folderId]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    void getStreakUnified()
      .then((r) => setStreak(r?.currentStreak ?? 0))
      .catch(() => setStreak(0));
  }, [queue]);

  const wrap = (content: ReactNode) =>
    embedded ? content : (
      <MobileAppShell activeTab="study" mainClassName={SHELL_MAIN_REVIEW}>
        {content}
      </MobileAppShell>
    );

  if (!hydrated || loadState === "loading") {
    return wrap(
      <p className="py-16 text-center text-sm text-[var(--app-muted)]">
        Ачааллаж байна…
      </p>
    );
  }

  if (loadState === "error") {
    return wrap(
      <>
        <p className="py-12 text-center text-sm text-red-600">{error}</p>
        <button
          type="button"
          onClick={() => void loadQueue()}
          className="mx-auto block rounded-[14px] bg-[var(--app-primary)] px-5 py-3 text-sm font-bold text-white"
        >
          Дахин оролдох
        </button>
      </>
    );
  }

  if (queue.length === 0) {
    return wrap(
      <div className="bs-srs-done">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/temee/v3/relax.webp" alt="" width={160} height={160} className="mx-auto mb-2 h-40 w-40 object-contain" />
        <h2 className="text-xl font-bold text-[var(--app-text)]">
          {checkMastered ? "Цээжилсэн үг хараахан алга" : "Давтах үг алга"}
        </h2>
        <p className="mt-2 text-sm text-[var(--app-muted)]">
          {checkMastered
            ? "Үгээ давтаад цээжилсний дараа энд шалгаж үзэж болно."
            : "Давтах жагсаалтаа өөрөө бүрдүүлнэ: номын хичээл эсвэл HSK үгсээс цээжлэх үгээ сонгоорой."}
        </p>
        <Link
          href="/dictionary/levels"
          className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-[14px] bg-[var(--app-primary)] text-sm font-extrabold text-white"
        >
          + HSK үгсээс нэмэх
        </Link>
        <Link
          href="/nom"
          className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-[14px] border border-[var(--app-border)] bg-[var(--app-card)] text-sm font-extrabold text-[var(--app-text)]"
        >
          Номын хичээлээс нэмэх
        </Link>
      </div>
    );
  }

  return wrap(
    <>
      {!userId ? (
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0 flex-1" aria-hidden />
          <HskLevelSelector className="shrink-0" />
        </div>
      ) : null}
      {userId && !checkMastered && queue.length < 5 ? (
        <Link href="/dictionary/levels" className="bs-srs-fewnote">
          Давтах үг ердөө {queue.length} байна. <b>+ Үг нэмэх</b>
        </Link>
      ) : null}
      <WordSrsStudySession
        queue={queue}
        userId={userId}
        title={checkMastered ? "Цээжилсэн үгээ шалгах" : folderId ? `📁 ${folderName("zh", folderId)}` : "Өнөөдрийн давталт"}
        subtitle={
          <>
            {userId ? (checkMastered ? "Мартсан үг давтах жагсаалтад буцна" : "Миний үгс") : formatActiveHskLevel(activeLevel)}
            {streak > 0 ? (
              <span className="bs-srs-streak"> · 🔥 {streak}</span>
            ) : null}
          </>
        }
        progressGoal={DAILY_SRS_GOAL}
        showLoginHint
        showPracticeLauncher
        onRestart={() => void loadQueue()}
        completeTitle="✅ Өнөөдрийн давталт дууслаа!"
        completeMessage="Өнөөдрийн карт дууслаа."
        onNextBatch={() => {
          window.location.href = "/review/writing";
        }}
        nextBatchLabel={`✍️ ${tr(locale, "Одоо гараар бичих")} →`}
      />
    </>
  );
}
