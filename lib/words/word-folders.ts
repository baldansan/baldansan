/**
 * «Цээжлэх үгс»-ийн хавтас (хятад, солонгос хоёр талд ижил).
 *
 * Сурагчийн хүсэлт (2026-12-18): хайж нэмсэн үгс хичээлийн үгстэй холилдож, хичээлийнхээ үгийг давтах гэхэд
 * гүйлгэж хайдаг → нэмэхдээ хавтсанд хийж, давтахдаа хавтсаар нь сонгодог болгов.
 *
 * Үгийн өөрийн хадгалалт (хятад: user_saved_words / user_word_srs, солонгос: saved-words.ts) хөндөгдөөгүй —
 * энд зөвхөн «аль үг аль хавтсанд» гэсэн тэмдэглэл байна. localStorage-д хадгалж, нэвтэрсэн хүнд
 * `user_local_state`-ээр (bs:progress: угтвар) төхөөрөмж хооронд дамжина. Шинэ хүснэгт, SQL шаардлагагүй.
 */
import { mirrorLocalState, pullLocalState } from "@/lib/resume/local-state-sync";

export type FolderLang = "zh" | "ko";
export type WordFolder = { id: string; name: string; builtin: boolean };

/** Угсраа хавтаснууд. `lesson` — хичээл, HSK жагсаалтаас; `mine` — толиос хайж нэмсэн; `bichleg` — бичлэгээс. */
export const LESSON_FOLDER = "lesson";
export const MINE_FOLDER = "mine";
export const BICHLEG_FOLDER = "bichleg";
const BUILTIN: Record<FolderLang, WordFolder[]> = {
  zh: [
    { id: LESSON_FOLDER, name: "Хичээлийн үгс", builtin: true },
    { id: MINE_FOLDER, name: "Миний хайсан үгс", builtin: true },
    { id: BICHLEG_FOLDER, name: "Бичлэгээс", builtin: true },
  ],
  ko: [
    { id: LESSON_FOLDER, name: "Хичээлийн үгс", builtin: true },
    { id: MINE_FOLDER, name: "Миний хайсан үгс", builtin: true },
  ],
};

export const WORD_FOLDERS_EVENT = "bs:word-folders-changed";

type Custom = { id: string; name: string; at: number; removed?: boolean };
type Assign = { f: string; at: number };
type State = { updatedAt?: string; folders: Record<string, Custom>; items: Record<string, Assign>; last?: string };

const keyOf = (lang: FolderLang) => `bs:progress:word-folders:${lang}`;

function parse(raw: string | null): State {
  if (!raw) return { folders: {}, items: {} };
  try {
    const v = JSON.parse(raw) as Partial<State>;
    return {
      folders: v.folders && typeof v.folders === "object" ? v.folders : {},
      items: v.items && typeof v.items === "object" ? v.items : {},
      last: typeof v.last === "string" ? v.last : undefined,
    };
  } catch {
    return { folders: {}, items: {} };
  }
}
function read(lang: FolderLang): State {
  if (typeof window === "undefined") return { folders: {}, items: {} };
  try {
    return parse(window.localStorage.getItem(keyOf(lang)));
  } catch {
    return { folders: {}, items: {} };
  }
}
function write(lang: FolderLang, state: State): void {
  try {
    const raw = JSON.stringify({ ...state, updatedAt: new Date().toISOString() });
    window.localStorage.setItem(keyOf(lang), raw);
    mirrorLocalState(keyOf(lang), raw);
    window.dispatchEvent(new Event(WORD_FOLDERS_EVENT));
  } catch {
    /* хувийн горимд хадгалж чадахгүй бол энэ удаад л */
  }
}
/** Хоёр төхөөрөмжийн тэмдэглэлийг нэгтгэнэ: зүйл бүрд сүүлд өөрчилснийг авна. */
function merge(a: State, b: State): State {
  const folders = { ...a.folders };
  for (const [k, v] of Object.entries(b.folders)) if (!folders[k] || v.at > folders[k].at) folders[k] = v;
  const items = { ...a.items };
  for (const [k, v] of Object.entries(b.items)) if (!items[k] || v.at > items[k].at) items[k] = v;
  return { folders, items, last: a.last ?? b.last };
}

/** Бүртгэл дээрхийг татаж энэ төхөөрөмжийнхтэй нэгтгэнэ (хуудас нээгдэхэд нэг удаа). */
export async function syncWordFolders(lang: FolderLang): Promise<void> {
  const before = read(lang);
  try {
    await pullLocalState();
  } catch {
    return;
  }
  const pulled = read(lang);
  const merged = merge(pulled, before);
  if (JSON.stringify(merged.items) !== JSON.stringify(pulled.items) || JSON.stringify(merged.folders) !== JSON.stringify(pulled.folders)) {
    write(lang, merged);
  } else if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(WORD_FOLDERS_EVENT));
  }
}

export function listFolders(lang: FolderLang): WordFolder[] {
  const custom = Object.values(read(lang).folders)
    .filter((f) => !f.removed)
    .sort((a, b) => a.at - b.at)
    .map((f) => ({ id: f.id, name: f.name, builtin: false }));
  return [...BUILTIN[lang], ...custom];
}

export function folderName(lang: FolderLang, id: string): string {
  return listFolders(lang).find((f) => f.id === id)?.name ?? BUILTIN[lang][0].name;
}

/** Шинэ хавтас. Ижил нэртэй байвал түүнийг буцаана. */
export function addFolder(lang: FolderLang, rawName: string): string | null {
  const name = rawName.trim().slice(0, 24);
  if (!name) return null;
  const same = listFolders(lang).find((f) => f.name.toLowerCase() === name.toLowerCase());
  if (same) return same.id;
  const state = read(lang);
  const id = `f${Date.now().toString(36)}`;
  state.folders[id] = { id, name, at: Date.now() };
  write(lang, state);
  return id;
}

/** Өөрийн үүсгэсэн хавтсыг устгана; доторх үгс «Миний хайсан үгс» рүү шилжинэ (үг өөрөө устахгүй). */
export function removeFolder(lang: FolderLang, id: string): void {
  const state = read(lang);
  if (!state.folders[id]) return;
  const now = Date.now();
  state.folders[id] = { ...state.folders[id], removed: true, at: now };
  for (const [word, a] of Object.entries(state.items)) if (a.f === id) state.items[word] = { f: MINE_FOLDER, at: now };
  if (state.last === id) state.last = MINE_FOLDER;
  write(lang, state);
}

/**
 * Үгийн хавтас. Тэмдэглээгүй (хавтас гарахаас өмнө нэмсэн) үгэнд `fallback`-ыг буцаана:
 * дуудагч нь бичлэгээс нэмсэн бол `bichleg`, HSK-ийн жагсаалтад байхгүй нэмэлт үг бол `mine`, бусад нь `lesson`.
 */
export function folderOf(lang: FolderLang, word: string, fallback: string = LESSON_FOLDER): string {
  const state = read(lang);
  const f = state.items[word]?.f;
  if (!f) return fallback;
  if (BUILTIN[lang].some((b) => b.id === f)) return f;
  return state.folders[f] && !state.folders[f].removed ? f : MINE_FOLDER;
}

export function setWordFolder(lang: FolderLang, word: string, folderId: string, remember = true): void {
  const state = read(lang);
  state.items[word] = { f: folderId, at: Date.now() };
  // Толиос нэмэхэд сүүлд сонгосон хавтсыг дахин санал болгоно (хичээл, бичлэгийнх өөрөө тодорхой).
  if (remember && folderId !== LESSON_FOLDER && folderId !== BICHLEG_FOLDER) state.last = folderId;
  write(lang, state);
}

/** Тэмдэглээгүй үед л хавтас онооно (аль хэдийн хавтсанд байгаа үгийг хөдөлгөхгүй). */
export function setWordFolderIfUnset(lang: FolderLang, word: string, folderId: string): void {
  const state = read(lang);
  if (state.items[word]) return;
  state.items[word] = { f: folderId, at: Date.now() };
  write(lang, state);
}

/** Толиос хайж нэмэхэд орох хавтас: сүүлд сонгосон нь, үгүй бол «Миний хайсан үгс». */
export function searchFolder(lang: FolderLang): string {
  const state = read(lang);
  const last = state.last;
  if (last && (last === MINE_FOLDER || (state.folders[last] && !state.folders[last].removed))) return last;
  return MINE_FOLDER;
}
