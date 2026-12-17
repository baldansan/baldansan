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

export type MatchPair = { left: string; right: string };

export type MatchItem = {
  id: string;
  kind: "match";
  /** Зүүн тал (жишээ: ханз) ↔ баруун тал (жишээ: орчуулга). */
  pairs: MatchPair[];
};

export type InputItem = {
  id: string;
  kind: "input";
  /** Сурагчид харагдах даалгавар: «你好 — пиньинь бич», «Орчуул: Би сурагч». */
  prompt: string;
  /** Зөвд тооцох хариултууд (аль нэгтэй таарвал зөв). */
  answers: string[];
};

export type SetItem =
  | ChoiceItem
  | TfItem
  | FillItem
  | OrderItem
  | WriteItem
  | MatchItem
  | InputItem;
export type SetItemKind = SetItem["kind"];

export type TeacherSet = {
  id: string;
  teacherUserId: string;
  title: string;
  note: string | null;
  items: SetItem[];
  /** Бусад батлагдсан багш нарт нээлттэй (хуулж авч болно). */
  shared: boolean;
  createdAt: string;
  updatedAt: string;
};

export const KIND_META: Record<SetItemKind, { label: string; icon: string; hint: string }> = {
  choice: { label: "Сонгох тест", icon: "🔘", hint: "Асуулт + хариултууд, нэг нь зөв" },
  tf: { label: "Зөв / буруу", icon: "✔️", hint: "Өгүүлбэр зөв үү, буруу юу" },
  fill: { label: "Үг нөхөх", icon: "🧩", hint: "Үгийн сангаас сонгож өгүүлбэрт нөхнө" },
  order: { label: "Өгүүлбэр эвлүүлэх", icon: "🔀", hint: "Холилдсон үгсийг зөв дараалалд оруулна" },
  write: { label: "Гараар бичих", icon: "✍️", hint: "Ханз эсвэл солонгос үсгийг гараар, санаж бичнэ" },
  match: { label: "Хос тааруулах", icon: "🔗", hint: "Үг ба утгыг хооронд нь холбоно" },
  input: { label: "Бичиж хариулах", icon: "⌨️", hint: "Үг, дуудлага эсвэл орчуулгыг шивнэ" },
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
    case "match":
      return { id, kind, pairs: Array.from({ length: 5 }, () => ({ left: "", right: "" })) };
    case "input":
      return { id, kind, prompt: "", answers: [] };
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
    } else if (it.kind === "write") {
      const words = [...new Set(it.words.map((w) => w.trim()).filter(Boolean))];
      if (words.length === 0) continue;
      out.push({ ...it, words });
    } else if (it.kind === "match") {
      const pairs = it.pairs
        .map((p) => ({ left: p.left.trim(), right: p.right.trim() }))
        .filter((p) => p.left || p.right);
      if (pairs.length === 0) continue;
      out.push({ ...it, pairs });
    } else {
      const prompt = it.prompt.trim();
      const answers = [...new Set(it.answers.map((a) => a.trim()).filter(Boolean))];
      if (!prompt && answers.length === 0) continue;
      out.push({ ...it, prompt, answers });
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
      if (it.sentences.length < 1) return "Дор хаяж 1 өгүүлбэр бичнэ үү.";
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
    case "match": {
      if (it.pairs.length < 2) return "Дор хаяж 2 хос бичнэ үү.";
      if (it.pairs.some((p) => !p.left || !p.right)) return "Хос бүрийн хоёр талыг бөглөнө үү.";
      if (new Set(it.pairs.map((p) => p.left)).size !== it.pairs.length)
        return "Зүүн талд ижил үг давхардсан байна.";
      if (new Set(it.pairs.map((p) => p.right)).size !== it.pairs.length)
        return "Баруун талд ижил утга давхардсан байна.";
      return null;
    }
    case "input":
      if (!it.prompt) return "Даалгавраа бичнэ үү.";
      if (it.answers.length === 0) return "Зөв хариултаа бичнэ үү.";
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
  if (it.kind === "match") return it.pairs.length;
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
    case "match":
      return sub != null && it.pairs[sub] ? `Хос: ${it.pairs[sub]!.left}` : "Хос тааруулах";
    case "input":
      return it.prompt;
  }
}

/** Бичиж хариулах: том жижиг үсэг, зай, цэг таслалыг үл тооно (өнгө аяс тооно). */
export function normalizeTyped(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s.,!?;:，。！？；：、'"“”‘’·-]+/gu, "");
}

export function typedMatches(item: InputItem, typed: string): boolean {
  const t = normalizeTyped(typed);
  return t.length > 0 && item.answers.some((a) => normalizeTyped(a) === t);
}

/** Нэг асуулт (оноо) — дүнгийн хуудас, хэвлэх, давтлага үүсгэхэд. */
export type SetQuestion = {
  questionId: string;
  itemId: string;
  sub: number | null;
  kind: SetItemKind;
  text: string;
  answer: string;
};

export function listQuestions(items: SetItem[]): SetQuestion[] {
  const out: SetQuestion[] = [];
  const push = (it: SetItem, sub: number | null, answer: string) => {
    const questionId = attemptQuestionId(it.id, sub ?? undefined);
    out.push({
      questionId,
      itemId: it.id,
      sub,
      kind: it.kind,
      text: questionTextFor({ items }, questionId) ?? "",
      answer,
    });
  };
  for (const it of items) {
    if (it.kind === "choice") push(it, null, it.answer);
    else if (it.kind === "tf") push(it, null, it.answer ? "Зөв" : "Буруу");
    else if (it.kind === "fill") it.sentences.forEach((s, i) => push(it, i, s.answer));
    else if (it.kind === "order") push(it, null, it.tokens.join(" "));
    else if (it.kind === "write") it.words.forEach((w, i) => push(it, i, w));
    else if (it.kind === "match") it.pairs.forEach((p, i) => push(it, i, p.right));
    else push(it, null, it.answers.join(" / "));
  }
  return out;
}

/** Зөвхөн өгөгдсөн асуултуудыг үлдээсэн шинэ багцын дасгалууд (давтлага). */
export function itemsForQuestions(items: SetItem[], questionIds: Set<string>): SetItem[] {
  const out: SetItem[] = [];
  for (const it of items) {
    const has = (sub?: number) => questionIds.has(attemptQuestionId(it.id, sub));
    const id = newItemId();
    if (it.kind === "fill") {
      const sentences = it.sentences.filter((_, i) => has(i));
      if (sentences.length === 0) continue;
      // Үгийн сан хэт амархан болохгүйн тулд хасагдсан өгүүлбэрийн үгсийг нэмэлт үг болгоно.
      const dropped = it.sentences.filter((_, i) => !has(i)).map((s) => s.answer);
      out.push({ ...it, id, sentences, extraWords: [...new Set([...it.extraWords, ...dropped])] });
    } else if (it.kind === "write") {
      const words = it.words.filter((_, i) => has(i));
      if (words.length) out.push({ ...it, id, words });
    } else if (it.kind === "match") {
      // Нэг хос алдсан ч бүтнээр нь давтуулна (ганц хос тааруулах утгагүй).
      if (it.pairs.some((_, i) => has(i))) out.push({ ...it, id });
    } else if (has()) out.push({ ...it, id });
  }
  return out;
}

/* ---------------- Excel / хүснэгтээс буулгах ---------------- */

const TF_TRUE = /^(зөв|тийм|对|對|true|t|✓|✔|\+)$/iu;
const TF_FALSE = /^(буруу|үгүй|错|錯|false|f|✗|✕|x|-)$/iu;

/**
 * Хүснэгтээс хуулсан мөрүүд (багана = таб):
 *   асуулт ⇥ зөв хариулт ⇥ буруу 1 ⇥ буруу 2 …  → сонгох тест
 *   өгүүлбэр ⇥ зөв/буруу                         → зөв / буруу
 */
export function parseSheetRows(text: string): { items: SetItem[]; skipped: number } {
  const items: SetItem[] = [];
  let skipped = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cols = line.split("\t").map((c) => c.trim()).filter(Boolean);
    if (cols.length === 2 && (TF_TRUE.test(cols[1]!) || TF_FALSE.test(cols[1]!))) {
      items.push({ id: newItemId(), kind: "tf", statement: cols[0]!, answer: TF_TRUE.test(cols[1]!) });
    } else if (cols.length >= 3) {
      const options = [...new Set(cols.slice(1))];
      items.push({ id: newItemId(), kind: "choice", question: cols[0]!, options, answer: cols[1]! });
    } else skipped += 1;
  }
  return { items, skipped };
}
