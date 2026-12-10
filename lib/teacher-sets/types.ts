/**
 * БАГШИЙН ДАСГАЛ — багш өөрөө зохиодог дасгалын багц (131-р migration).
 *
 * Нэг багц = дарааллаар нь хийх дасгалууд. Таван төрөл:
 *   choice — сонгох хариулттай асуулт
 *   tf     — зөв / буруу
 *   fill   — үг нөхөх: үгийн сан + өгүүлбэрүүд (өгүүлбэр бүрийн хоосон зайд нэг үг)
 *   order  — үгсийг эвлүүлж өгүүлбэр болгох
 *   write  — ханзыг гараар бичих
 *
 * Ангид өгөхдөө assignments.lesson_id = "set:<id>".
 */

export const SET_ASSIGNMENT_PREFIX = "set:";
export const BLANK = "___";

export function setIdFromLessonId(lessonId: string | null | undefined): string | null {
  if (!lessonId || !lessonId.startsWith(SET_ASSIGNMENT_PREFIX)) return null;
  const id = lessonId.slice(SET_ASSIGNMENT_PREFIX.length).trim();
  return id || null;
}

export function setLessonId(setId: string): string {
  return `${SET_ASSIGNMENT_PREFIX}${setId}`;
}

export type ChoiceItem = {
  id: string;
  kind: "choice";
  question: string;
  options: string[];
  /** options доторх зөв хариулт. */
  answer: string;
};

export type TfItem = {
  id: string;
  kind: "tf";
  statement: string;
  answer: boolean;
};

export type FillSentence = {
  /** Хоосон зайг BLANK ("___")-ээр тэмдэглэсэн өгүүлбэр. */
  text: string;
  answer: string;
};

export type FillItem = {
  id: string;
  kind: "fill";
  sentences: FillSentence[];
  /** Төөрөгдүүлэх нэмэлт үг (заавал биш). Үгийн сан = хариултууд + эдгээр. */
  extraWords: string[];
};

export type OrderItem = {
  id: string;
  kind: "order";
  /** Зөв дарааллаар нь хэсгүүд. */
  tokens: string[];
  /** Монгол орчуулга / заавар (заавал биш). */
  hint: string;
};

export type WriteItem = {
  id: string;
  kind: "write";
  /** Бичих ханз эсвэл үгс. */
  words: string[];
};

export type SetItem = ChoiceItem | TfItem | FillItem | OrderItem | WriteItem;
export type SetItemKind = SetItem["kind"];

export type TeacherSet = {
  id: string;
  teacherUserId: string;
  title: string;
  note: string | null;
  items: SetItem[];
  createdAt: string;
  updatedAt: string;
};

export const KIND_META: Record<SetItemKind, { label: string; icon: string; hint: string }> = {
  choice: { label: "Сонгох тест", icon: "🔘", hint: "Асуулт + хариултууд, нэг нь зөв" },
  tf: { label: "Зөв / буруу", icon: "✔️", hint: "Өгүүлбэр зөв үү, буруу юу" },
  fill: { label: "Үг нөхөх", icon: "🧩", hint: "Үгийн сангаас сонгож өгүүлбэрт нөхнө" },
  order: { label: "Өгүүлбэр эвлүүлэх", icon: "🔀", hint: "Холилдсон үгсийг зөв дараалалд оруулна" },
  write: { label: "Ханз бичих", icon: "✍️", hint: "Ханзыг гараар, санаж бичнэ" },
};

export function newItemId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function blankItem(kind: SetItemKind): SetItem {
  const id = newItemId();
  switch (kind) {
    case "choice":
      return { id, kind, question: "", options: ["", "", "", ""], answer: "" };
    case "tf":
      return { id, kind, statement: "", answer: true };
    case "fill":
      return {
        id,
        kind,
        sentences: Array.from({ length: 5 }, () => ({ text: "", answer: "" })),
        extraWords: [],
      };
    case "order":
      return { id, kind, tokens: [], hint: "" };
    case "write":
      return { id, kind, words: [] };
  }
}

const HAN_RE = /\p{Script=Han}/u;

/** Буулгасан бичвэрээс үгс: мөр, таслал, цэгтэй таслал, таб, зайгаар. */
export function parseWordList(text: string): string[] {
  const seen = new Set<string>();
  for (const raw of text.split(/[\n\r,;，、；\t ]+/u)) {
    const w = raw.trim();
    if (w) seen.add(w);
  }
  return [...seen];
}

/** Өгүүлбэрийг хэсгүүдэд: " / ", "/" эсвэл зайгаар; зайгүй хятад бол ханз тус бүр. */
export function tokenizeSentence(text: string): string[] {
  const t = text.trim();
  if (!t) return [];
  const bySep = t.split(/\s*[/／|｜]\s*|\s+/u).filter(Boolean);
  if (bySep.length > 1) return bySep;
  return Array.from(t).filter((c) => c.trim());
}

/** Хадгалахаас өмнө: хоосон талбаруудыг цэвэрлэнэ. Юу ч үлдээгүй дасгалыг хасна. */
export function cleanItems(items: SetItem[]): SetItem[] {
  const out: SetItem[] = [];
  for (const it of items) {
    if (it.kind === "choice") {
      const options = [...new Set(it.options.map((o) => o.trim()).filter(Boolean))];
      const question = it.question.trim();
      if (!question && options.length === 0) continue;
      out.push({ ...it, question, options, answer: it.answer.trim() });
    } else if (it.kind === "tf") {
      const statement = it.statement.trim();
      if (!statement) continue;
      out.push({ ...it, statement });
    } else if (it.kind === "fill") {
      const sentences = it.sentences
        .map((s) => ({ text: s.text.trim(), answer: s.answer.trim() }))
        .filter((s) => s.text || s.answer);
      const extraWords = [...new Set(it.extraWords.map((w) => w.trim()).filter(Boolean))];
      if (sentences.length === 0) continue;
      out.push({ ...it, sentences, extraWords });
    } else if (it.kind === "order") {
      const tokens = it.tokens.map((t) => t.trim()).filter(Boolean);
      if (tokens.length === 0) continue;
      out.push({ ...it, tokens, hint: it.hint.trim() });
    } else {
      const words = [...new Set(it.words.map((w) => w.trim()).filter(Boolean))];
      if (words.length === 0) continue;
      out.push({ ...it, words });
    }
  }
  return out;
}

/** Сурагчид өгөхөөс өмнөх шалгалт — дасгал бүрийн алдааг (байвал) буцаана. */
export function validateItem(it: SetItem): string | null {
  switch (it.kind) {
    case "choice":
      if (!it.question) return "Асуултаа бичнэ үү.";
      if (it.options.length < 2) return "Дор хаяж 2 хариулт бичнэ үү.";
      if (!it.options.includes(it.answer)) return "Зөв хариултыг сонгоно уу.";
      return null;
    case "tf":
      return it.statement ? null : "Өгүүлбэрээ бичнэ үү.";
    case "fill": {
      if (it.sentences.length < 2) return "Дор хаяж 2 өгүүлбэр бичнэ үү.";
      for (const [i, s] of it.sentences.entries()) {
        if (!s.answer) return `${i + 1}-р өгүүлбэрийн нөхөх үгийг бичнэ үү.`;
        if (!s.text.includes(BLANK)) return `${i + 1}-р өгүүлбэрт хоосон зай (${BLANK}) алга.`;
      }
      return null;
    }
    case "order":
      return it.tokens.length >= 3 ? null : "Дор хаяж 3 хэсэгтэй өгүүлбэр бичнэ үү.";
    case "write":
      if (it.words.length === 0) return "Бичих ханзаа оруулна уу.";
      if (it.words.some((w) => !HAN_RE.test(w))) return "Зөвхөн ханз оруулна уу.";
      return null;
  }
}

export function validateSet(title: string, items: SetItem[]): string | null {
  if (!title.trim()) return "Багцын нэрээ бичнэ үү.";
  if (items.length === 0) return "Дор хаяж нэг дасгал нэмнэ үү.";
  for (const [i, it] of items.entries()) {
    const err = validateItem(it);
    if (err) return `${i + 1}-р дасгал (${KIND_META[it.kind].label}): ${err}`;
  }
  return null;
}

/** Үгийн сан: зөв хариултууд + нэмэлт үгс, давхардалгүй. */
export function fillBank(it: FillItem): string[] {
  return [...new Set([...it.sentences.map((s) => s.answer), ...it.extraWords])];
}

/** Дасгал хэдэн оноотой вэ (асуултын тоо). */
export function itemPoints(it: SetItem): number {
  if (it.kind === "fill") return it.sentences.length;
  if (it.kind === "write") return it.words.length;
  return 1;
}

export function setPoints(items: SetItem[]): number {
  return items.reduce((n, it) => n + itemPoints(it), 0);
}

/** seed-тэй холилт — нэг сурагчид дахин ороход ижил дараалал (hydration-д аюулгүй). */
export function seededShuffle<T>(list: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    const j = Math.abs(h) % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  // Эвлүүлэх дасгалд холилт зөв дараалалтай таарвал нэгээр эргүүлнэ.
  if (out.length > 1 && out.every((v, i) => v === list[i])) out.push(out.shift()!);
  return out;
}

/** question_attempts.question_id — багшийн самбарт асуултыг таних түлхүүр. */
export function attemptQuestionId(itemId: string, sub?: number): string {
  return sub == null ? `set:${itemId}` : `set:${itemId}:${sub}`;
}

/** Багшийн самбарт харуулах асуултын бичвэр (attemptQuestionId-аар). */
export function questionTextFor(set: Pick<TeacherSet, "items">, questionId: string): string | null {
  const m = /^set:([a-z0-9]+)(?::(\d+))?$/i.exec(questionId);
  if (!m) return null;
  const it = set.items.find((x) => x.id === m[1]);
  if (!it) return null;
  const sub = m[2] == null ? null : Number(m[2]);
  switch (it.kind) {
    case "choice":
      return it.question;
    case "tf":
      return `Зөв үү, буруу юу: ${it.statement}`;
    case "fill":
      return sub != null && it.sentences[sub] ? `Үг нөх: ${it.sentences[sub]!.text}` : "Үг нөхөх";
    case "order":
      return `Эвлүүл: ${it.tokens.join(" / ")}`;
    case "write":
      return sub != null && it.words[sub] ? `Ханз бич: ${it.words[sub]}` : "Ханз бичих";
  }
}
