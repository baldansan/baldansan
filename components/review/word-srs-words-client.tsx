"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getPrimaryPosLabelMn } from "@/lib/hsk/pos-catalog";
import { getAuthenticatedUserId, hasSupabaseConfig } from "@/lib/supabase/auth";
import {
  deleteUserSavedWord,
  fetchOrphanSavedWords,
  type UserSavedWordRow,
} from "@/lib/supabase/saved-words";
import {
  getUserSrsWordList,
  isMasteredSrs,
  markWordMastered,
  unmarkWordMastered,
  type SrsWordListItem,
} from "@/lib/supabase/user-word-srs";
import { SavedExtraFlashcards } from "@/components/review/saved-extra-flashcards";
import { useActivityTracker } from "@/lib/analytics/activity-tracker";
import { FolderChips, FolderPick, useWordFolders } from "@/components/words/word-folders-ui";
import { BICHLEG_FOLDER, LESSON_FOLDER, MINE_FOLDER, folderOf } from "@/lib/words/word-folders";

type Tab = "active" | "mastered";

function formatDueLabel(dueAt: string, reps: number): string {
  if (reps === 0) return "Шинэ";
  const due = new Date(dueAt);
  const now = new Date();
  if (due <= now) return "Давтах";
  const days = Math.ceil((due.getTime() - now.getTime()) / 86400000);
  return `${days} өдрийн дараа`;
}

export function WordSrsWordsClient() {
  useActivityTracker("review", "words");
  // Хавтас: "all" эсвэл хавтасны id (lib/words/word-folders).
  const [folder, setFolder] = useState("all");
  const { version: foldersVersion } = useWordFolders("zh");
  const [items, setItems] = useState<SrsWordListItem[]>([]);
  const [orphans, setOrphans] = useState<UserSavedWordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("active");
  const [busyWordId, setBusyWordId] = useState<number | null>(null);
  const [cardsOpen, setCardsOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (!hasSupabaseConfig) {
      setItems([]);
      setOrphans([]);
      setLoading(false);
      return;
    }

    const { userId } = await getAuthenticatedUserId();
    if (!userId) {
      setItems([]);
      setOrphans([]);
      setError("Нэвтэрч орно уу — үгсийн жагсаалт харагдана.");
      setLoading(false);
      return;
    }

    const [{ items: srsItems, error: srsError }, orphanRows] = await Promise.all([
      getUserSrsWordList(userId, "all"),
      fetchOrphanSavedWords(userId),
    ]);

    if (srsError) {
      setError(srsError);
      setItems([]);
    } else {
      setItems(srsItems);
    }
    setOrphans(orphanRows);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDeleteOrphan(id: string) {
    setDeletingId(id);
    const result = await deleteUserSavedWord(id);
    setDeletingId(null);
    if (result.ok) {
      setOrphans((prev) => prev.filter((row) => row.id !== id));
    } else if (result.error) {
      setError(result.error);
    }
  }

  async function handleMastered(wordId: number, mastered: boolean) {
    const { userId } = await getAuthenticatedUserId();
    if (!userId) return;
    setBusyWordId(wordId);
    const res = mastered ? await markWordMastered(userId, wordId) : await unmarkWordMastered(userId, wordId);
    setBusyWordId(null);
    if (res.error || !res.data) {
      setError(res.error ?? "Хадгалж чадсангүй.");
      return;
    }
    const updated = res.data;
    setItems((prev) => prev.map((it) => (it.srs.word_id === wordId ? { ...it, srs: updated } : it)));
  }

  const activeItems = items.filter((it) => !isMasteredSrs(it.srs));
  const masteredItems = items.filter((it) => isMasteredSrs(it.srs));
  // Үг бүрийн хавтас. Хавтас гарахаас өмнө нэмсэн үг: бичлэгээс бол «Бичлэгээс», бусад нь «Хичээлийн үгс»;
  // HSK-ийн жагсаалтад байхгүй нэмэлт үг (толиос) нь «Миний хайсан үгс».
  const itemFolder = (it: SrsWordListItem) =>
    foldersVersion >= 0 ? folderOf("zh", it.word.simplified, it.fromBichleg ? BICHLEG_FOLDER : LESSON_FOLDER) : LESSON_FOLDER;
  const orphanFolder = (row: UserSavedWordRow) => (foldersVersion >= 0 ? folderOf("zh", row.zh, MINE_FOLDER) : MINE_FOLDER);
  const tabItems = tab === "active" ? activeItems : masteredItems;
  const counts: Record<string, number> = {};
  for (const it of tabItems) counts[itemFolder(it)] = (counts[itemFolder(it)] ?? 0) + 1;
  if (tab === "active") for (const row of orphans) counts[orphanFolder(row)] = (counts[orphanFolder(row)] ?? 0) + 1;
  const shownItems = folder === "all" ? tabItems : tabItems.filter((it) => itemFolder(it) === folder);
  const shownOrphans = folder === "all" ? orphans : orphans.filter((row) => orphanFolder(row) === folder);

  if (loading) {
    return (
      <p className="py-12 text-center text-sm text-[var(--app-muted)]">
        Ачааллаж байна…
      </p>
    );
  }

  return (
    <div className="bs-srs-words">
      <h1 className="bs-srs-words-title">Миний үгс</h1>
      <p className="bs-srs-words-sub">
        Хичээл, бичлэг, тольноос өөрөө сонгосон үгс чинь энд цугларна. Давтаад цээжилсэн үг жагсаалтаас хасагдана.
      </p>
      {items.length > 0 ? (
        <div className="bs-srs-words-stats">
          <span className="bs-srs-words-stat">
            <b>{activeItems.length}</b> үг цээжилж буй
          </span>
          <span className="bs-srs-words-stat">
            <b>{masteredItems.length}</b> цээжилсэн
          </span>
          <Link href="/review/daily" className="bs-srs-words-start">
            Давтаж эхлэх →
          </Link>
        </div>
      ) : null}

      <div className="bs-srs-words-filters">
        <button
          type="button"
          className={`bs-srs-words-filter ${tab === "active" ? "bs-srs-words-filter--on" : ""}`}
          onClick={() => setTab("active")}
        >
          Цээжилж буй {activeItems.length}
        </button>
        <button
          type="button"
          className={`bs-srs-words-filter ${tab === "mastered" ? "bs-srs-words-filter--on" : ""}`}
          onClick={() => setTab("mastered")}
        >
          ✓ Цээжилсэн {masteredItems.length}
        </button>
      </div>
      <div className="bs-srs-words-filters">
        <Link href="/dictionary/levels" className="bs-srs-words-filter bs-srs-words-add">
          + HSK үгсээс нэмэх
        </Link>
        <Link href="/dictionary" className="bs-srs-words-filter bs-srs-words-add">
          + Толиос хайж нэмэх
        </Link>
      </div>
      <FolderChips
        lang="zh"
        value={folder}
        onChange={setFolder}
        counts={counts}
        total={tabItems.length + (tab === "active" ? orphans.length : 0)}
      />
      {folder !== "all" && tab === "active" && shownItems.length > 0 ? (
        <Link href={`/review/daily?folder=${encodeURIComponent(folder)}`} className="bs-extra-start" style={{ display: "block", textAlign: "center", textDecoration: "none", marginBottom: 12 }}>
          Энэ хавтсын үгээ давтах →
        </Link>
      ) : null}

      {error ? (
        <p className="bs-srs-words-error">{error}</p>
      ) : null}

      {tab === "mastered" && masteredItems.length > 0 ? (
        <p className="bs-srs-words-sub">
          Цээжилсэн үг давтах жагсаалтаас хасагдана. Мартаагүй эсэхээ хүссэн үедээ шалгаж болно.{" "}
          <Link href="/review/daily?check=1" className="font-extrabold text-[var(--app-primary)] underline">
            Цээжилсэн үгээ шалгаж үзэх →
          </Link>
        </p>
      ) : null}

      {shownItems.length === 0 && !error ? (
        <p className="bs-srs-words-empty">
          {tab === "mastered"
            ? "Цээжилсэн үг хараахан алга. Сайн мэддэг үгэн дээрээ «Цээжилсэн ✓» дараарай."
            : folder !== "all"
              ? "Энэ хавтсанд үг алга. Үгийн доорх 📁 товчоор үгээ энэ хавтас руу зөөж болно."
              : "Цээжилж буй үг алга. «+ HSK үгсээс нэмэх» эсвэл «+ Толиос хайж нэмэх» дээр дарж үгээ сонгоорой."}
        </p>
      ) : (
        <ul className="bs-srs-words-list">
          {shownItems.map(({ srs, word, fromBichleg }) => {
            const posLabel = getPrimaryPosLabelMn(word.pos);
            return (
              <li key={srs.id} className="bs-srs-words-item">
                <div className="bs-srs-words-item-head">
                  <span className="bs-srs-words-hanzi hanzi">{word.simplified}</span>
                  {fromBichleg ? (
                    <span className="bs-srs-words-bichleg-badge" title="Бичлэгээс">
                      ▶
                    </span>
                  ) : null}
                  {!isMasteredSrs(srs) ? (
                    <span className="bs-srs-words-due">
                      {srs.reps > 0 ? `${Math.min(srs.reps, 3)}/3 мэдсэн` : "шинэ"}
                    </span>
                  ) : null}
                </div>
                {word.pinyin ? (
                  <p className="bs-srs-words-pinyin">{word.pinyin}</p>
                ) : null}
                {word.meaning_mn ? (
                  <p className="bs-srs-words-meaning" translate="no">{word.meaning_mn}</p>
                ) : null}
                <div className="bs-srs-words-meta">
                  {word.hsk_level ? (
                    <span className="bs-srs-words-tag">HSK {word.hsk_level}</span>
                  ) : null}
                  {posLabel ? (
                    <span className="bs-srs-words-tag">{posLabel}</span>
                  ) : null}
                  {srs.reps > 0 ? (
                    <span className="bs-srs-words-tag">
                      {srs.reps} удаа сурсан
                    </span>
                  ) : null}
                  <FolderPick lang="zh" word={word.simplified} fallback={fromBichleg ? BICHLEG_FOLDER : LESSON_FOLDER} compact />
                  <button
                    type="button"
                    className="bs-srs-words-master"
                    disabled={busyWordId === srs.word_id}
                    onClick={() => void handleMastered(srs.word_id, tab === "active")}
                  >
                    {busyWordId === srs.word_id ? "…" : tab === "active" ? "Цээжилсэн ✓" : "↩ Буцааж давтах"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {tab === "active" && shownOrphans.length > 0 ? (
        <section className="bs-srs-words-orphan">
          <h2 className="bs-srs-words-orphan-title">Толиос хадгалсан нэмэлт үгс · {shownOrphans.length}</h2>
          <p className="bs-srs-words-orphan-sub">
            HSK-ийн жагсаалтад байхгүй үгс. Өдрийн давталтад орохгүй тул эндээс картаар эргүүлж давтаарай.
          </p>
          {cardsOpen ? (
            <SavedExtraFlashcards words={shownOrphans} onClose={() => setCardsOpen(false)} />
          ) : (
            <button type="button" className="bs-extra-start" onClick={() => setCardsOpen(true)}>
              🃏 Картаар давтах
            </button>
          )}
          <ul className="bs-srs-words-orphan-list">
            {shownOrphans.map((row) => (
              <li key={row.id} className="bs-srs-words-orphan-item">
                <div>
                  <p className="bs-srs-words-hanzi hanzi">{row.zh}</p>
                  {row.pinyin ? (
                    <p className="bs-srs-words-pinyin">{row.pinyin}</p>
                  ) : null}
                  {row.mn ? (
                    <p className="bs-srs-words-meaning" translate="no">{row.mn}</p>
                  ) : null}
                </div>
                <FolderPick lang="zh" word={row.zh} fallback={MINE_FOLDER} compact />
                <button
                  type="button"
                  className="bs-srs-words-delete"
                  disabled={deletingId === row.id}
                  onClick={() => void handleDeleteOrphan(row.id)}
                >
                  {deletingId === row.id ? "…" : "Устгах"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
