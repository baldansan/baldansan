"use client";

import { useAdminLangFilter } from "@/lib/admin/admin-lang";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import { getTeacherClassrooms, createAssignment } from "@/lib/supabase/classrooms";
import {
  deleteSet,
  getLessonWords,
  getSet,
  listLessonsForPicker,
  listSharedSets,
  saveSet,
  type LessonOption,
  type LessonWord,
} from "@/lib/supabase/teacher-sets";
import {
  BLANK,
  KIND_META,
  blankItem,
  cleanItems,
  parseSheetRows,
  parseWordList,
  setLessonId,
  setPoints,
  tokenizeSentence,
  validateItem,
  validateSet,
  type ChoiceItem,
  type FillItem,
  type InputItem,
  type MatchItem,
  type OrderItem,
  type SetItem,
  type SetItemKind,
  type TfItem,
  type WriteItem,
} from "@/lib/teacher-sets/types";
import type { Classroom } from "@/lib/classroom/types";

const KINDS: SetItemKind[] = ["choice", "tf", "fill", "order", "write", "match", "input"];

const input =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400";
const ghostBtn =
  "rounded-full px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50";

/* ------------------------------------------------------------------ */
/* Номын хичээлээс үг сонгох                                           */
/* ------------------------------------------------------------------ */

/** Админы солигч «Солонгос хэл» дээр байвал жишээ, номын хичээлүүд солонгосоор. */
function useKoreanSide(): boolean {
  return useAdminLangFilter() === "ko";
}

function LessonWordPicker({ onPick }: { onPick: (words: string[]) => void }) {
  const pickerLang = useAdminLangFilter();
  const [open, setOpen] = useState(false);
  const [lessons, setLessons] = useState<LessonOption[] | null>(null);
  const [lessonId, setLessonId] = useState("");
  const [words, setWords] = useState<LessonWord[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open || lessons) return;
    let alive = true;
    void listLessonsForPicker(pickerLang).then((l) => {
      if (alive) setLessons(l);
    });
    return () => {
      alive = false;
    };
  }, [open, lessons, pickerLang]);

  useEffect(() => {
    if (!lessonId) return;
    let alive = true;
    void getLessonWords(lessonId).then((w) => {
      if (!alive) return;
      setWords(w);
      setPicked(new Set());
    });
    return () => {
      alive = false;
    };
  }, [lessonId]);

  if (!open) {
    return (
      <button type="button" className={ghostBtn} onClick={() => setOpen(true)}>
        📚 Номын хичээлээс үг сонгох
      </button>
    );
  }

  const toggle = (w: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(w)) next.delete(w);
      else next.add(w);
      return next;
    });

  return (
    <div className="w-full rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={lessonId}
          onChange={(e) => {
            setWords(null);
            setLessonId(e.target.value);
          }}
          className={`${input} max-w-md`}
        >
          <option value="">{lessons ? "Хичээл сонгох…" : "Хичээлүүдийг ачаалж байна…"}</option>
          {(lessons ?? []).map((l) => (
            <option key={l.id} value={l.id}>
              {l.title}
            </option>
          ))}
        </select>
        <button type="button" className={ghostBtn} onClick={() => setOpen(false)}>
          Хаах
        </button>
      </div>
      {lessonId && words === null ? (
        <p className="mt-2 text-xs text-slate-500">Үгсийг ачаалж байна…</p>
      ) : null}
      {words && words.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">Энэ хичээлд үгийн жагсаалт алга.</p>
      ) : null}
      {words && words.length > 0 ? (
        <>
          <ul className="mt-2 flex max-h-48 flex-wrap gap-1.5 overflow-auto">
            {words.map((w) => {
              const on = picked.has(w.chinese);
              return (
                <li key={w.chinese}>
                  <button
                    type="button"
                    onClick={() => toggle(w.chinese)}
                    aria-pressed={on}
                    title={[w.pinyin, w.mongolian].filter(Boolean).join(" · ")}
                    className={`rounded-full px-2.5 py-1 text-sm ring-1 ${
                      on
                        ? "bg-emerald-600 text-white ring-emerald-600"
                        : "bg-white text-slate-800 ring-slate-200 hover:bg-slate-50"
                    }`}
                    translate="no"
                  >
                    {w.chinese}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={ghostBtn}
              onClick={() => setPicked(new Set(words.map((w) => w.chinese)))}
            >
              Бүгдийг сонгох
            </button>
            <button
              type="button"
              disabled={picked.size === 0}
              onClick={() => {
                onPick(words.filter((w) => picked.has(w.chinese)).map((w) => w.chinese));
                setOpen(false);
              }}
              className="rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              {picked.size} үг нэмэх
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Үгийн жагсаалт буулгах талбар + номоос сонгох. */
function WordListInput({
  words,
  onChange,
  placeholder,
}: {
  words: string[];
  onChange: (w: string[]) => void;
  placeholder: string;
}) {
  const [text, setText] = useState("");
  const add = (more: string[]) => onChange([...new Set([...words, ...more])]);
  return (
    <div className="flex flex-col gap-2">
      {words.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {words.map((w) => (
            <li
              key={w}
              className="flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-sm text-slate-900"
              translate="no"
            >
              {w}
              <button
                type="button"
                aria-label={`${w} хасах`}
                onClick={() => onChange(words.filter((x) => x !== w))}
                className="flex h-5 w-5 items-center justify-center rounded-full text-xs text-slate-500 hover:bg-slate-200"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-start gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder={placeholder}
          translate="no"
          className={`${input} max-w-md flex-1`}
        />
        <button
          type="button"
          disabled={parseWordList(text).length === 0}
          onClick={() => {
            add(parseWordList(text));
            setText("");
          }}
          className={ghostBtn}
        >
          Нэмэх
        </button>
      </div>
      <LessonWordPicker onPick={add} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Дасгалын төрөл бүрийн засварлагч                                    */
/* ------------------------------------------------------------------ */

function ChoiceEditor({ item, onChange }: { item: ChoiceItem; onChange: (i: ChoiceItem) => void }) {
  const ko = useKoreanSide();
  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={item.question}
        onChange={(e) => onChange({ ...item, question: e.target.value })}
        rows={2}
        placeholder={ko ? "Асуулт. Жишээ: «그래서» гэдэг үгийн утга аль нь вэ?" : "Асуулт. Жишээ: «尽管» гэдэг үгийн утга аль нь вэ?"}
        className={input}
      />
      <p className="text-xs text-slate-500">Хариултуудаа бичээд зөвийг нь дугуйгаар сонгоно.</p>
      {item.options.map((opt, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            type="radio"
            name={`correct-${item.id}`}
            checked={opt.trim() !== "" && item.answer === opt}
            disabled={opt.trim() === ""}
            onChange={() => onChange({ ...item, answer: opt })}
            aria-label={`${i + 1}-р хариулт зөв`}
            className="h-4 w-4 accent-emerald-600"
          />
          <input
            value={opt}
            onChange={(e) => {
              const options = [...item.options];
              const wasAnswer = item.answer === opt;
              options[i] = e.target.value;
              onChange({ ...item, options, answer: wasAnswer ? e.target.value : item.answer });
            }}
            placeholder={`${i + 1}-р хариулт`}
            className={input}
          />
          {item.options.length > 2 ? (
            <button
              type="button"
              aria-label="Хариулт хасах"
              onClick={() => {
                const options = item.options.filter((_, j) => j !== i);
                onChange({ ...item, options, answer: item.answer === opt ? "" : item.answer });
              }}
              className="shrink-0 rounded-full px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
            >
              ✕
            </button>
          ) : null}
        </div>
      ))}
      {item.options.length < 6 ? (
        <button
          type="button"
          className={`${ghostBtn} self-start`}
          onClick={() => onChange({ ...item, options: [...item.options, ""] })}
        >
          ＋ Хариулт нэмэх
        </button>
      ) : null}
    </div>
  );
}

function TfEditor({ item, onChange }: { item: TfItem; onChange: (i: TfItem) => void }) {
  const ko = useKoreanSide();
  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={item.statement}
        onChange={(e) => onChange({ ...item, statement: e.target.value })}
        rows={2}
        placeholder={ko ? "Өгүүлбэр. Жишээ: «저는 학교에 가요» — зөв өгүүлбэр мөн үү?" : "Өгүүлбэр. Жишээ: «他把书放在桌子上了» — зөв өгүүлбэр мөн үү?"}
        className={input}
      />
      <div className="flex items-center gap-2 text-sm">
        <span className="text-slate-600">Зөв хариулт:</span>
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            aria-pressed={item.answer === v}
            onClick={() => onChange({ ...item, answer: v })}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ring-1 ${
              item.answer === v
                ? v
                  ? "bg-emerald-600 text-white ring-emerald-600"
                  : "bg-red-600 text-white ring-red-600"
                : "bg-white text-slate-700 ring-slate-200"
            }`}
          >
            {v ? "Зөв" : "Буруу"}
          </button>
        ))}
      </div>
    </div>
  );
}

function FillEditor({ item, onChange }: { item: FillItem; onChange: (i: FillItem) => void }) {
  const ko = useKoreanSide();
  const setSentence = (i: number, patch: Partial<FillItem["sentences"][number]>) => {
    const sentences = item.sentences.map((s, j) => (j === i ? { ...s, ...patch } : s));
    onChange({ ...item, sentences });
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs leading-5 text-slate-500">
        Мөр бүрд нөхөх үг, өгүүлбэрээ бичнэ. Өгүүлбэр дотор үг орох газрыг{" "}
        <b translate="no">{BLANK}</b> гэж тэмдэглэнэ («＋ зай» товч). Сурагчид үгсийн санг
        холилдсон байдлаар харж, өгүүлбэр бүрд тохирохыг сонгоно.
      </p>
      {item.sentences.map((s, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <span className="w-5 shrink-0 text-right text-xs font-bold text-slate-400">{i + 1}</span>
          <input
            value={s.answer}
            onChange={(e) => setSentence(i, { answer: e.target.value })}
            placeholder="Үг"
            translate="no"
            className={`${input} sm:w-28 sm:shrink-0`}
          />
          <input
            value={s.text}
            onChange={(e) => setSentence(i, { text: e.target.value })}
            placeholder={ko ? `Өгүүлбэр. Жишээ: 저는 매일 ${BLANK} 일곱 시에 일어나요.` : `Өгүүлбэр. Жишээ: 我每天 ${BLANK} 七点起床。`}
            translate="no"
            className={input}
          />
          <button
            type="button"
            title="Өгүүлбэрийн төгсгөлд хоосон зай нэмэх"
            disabled={s.text.includes(BLANK)}
            onClick={() => setSentence(i, { text: `${s.text}${BLANK}` })}
            className={`${ghostBtn} shrink-0`}
          >
            ＋ зай
          </button>
          {item.sentences.length > 2 ? (
            <button
              type="button"
              aria-label="Мөр хасах"
              onClick={() =>
                onChange({ ...item, sentences: item.sentences.filter((_, j) => j !== i) })
              }
              className="shrink-0 rounded-full px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
            >
              ✕
            </button>
          ) : null}
        </div>
      ))}
      {item.sentences.length < 12 ? (
        <button
          type="button"
          className={`${ghostBtn} self-start`}
          onClick={() =>
            onChange({ ...item, sentences: [...item.sentences, { text: "", answer: "" }] })
          }
        >
          ＋ Өгүүлбэр нэмэх
        </button>
      ) : null}
      <div className="mt-1 border-t border-slate-100 pt-2">
        <p className="mb-1 text-xs font-semibold text-slate-600">
          Төөрөгдүүлэх нэмэлт үг (заавал биш)
        </p>
        <WordListInput
          words={item.extraWords}
          onChange={(extraWords) => onChange({ ...item, extraWords })}
          placeholder="Үгсээ мөр мөрөөр эсвэл таслалаар буулгана"
        />
      </div>
    </div>
  );
}

function OrderEditor({ item, onChange }: { item: OrderItem; onChange: (i: OrderItem) => void }) {
  const ko = useKoreanSide();
  const [text, setText] = useState(item.tokens.join(" "));
  return (
    <div className="flex flex-col gap-2">
      <input
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange({ ...item, tokens: tokenizeSentence(e.target.value) });
        }}
        placeholder={ko ? "Зөв өгүүлбэрээ хэсэг хэсгээр, зайгаар тусгаарлаж бичнэ: 저는 주말에 친구를 만나요" : "Зөв өгүүлбэрээ хэсэг хэсгээр, зайгаар тусгаарлаж бичнэ: 他 毕竟 是 你的 老板"}
        translate="no"
        className={input}
      />
      <p className="text-xs text-slate-500">
        Зай эсвэл «/» тавьсан газраар хэсэг болно. Зайгүй бичвэл үсэг (ханз) бүр тусдаа хэсэг болно.
      </p>
      {item.tokens.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Хэсгүүд">
          {item.tokens.map((t, i) => (
            <li
              key={`${t}-${i}`}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-sm text-slate-900"
              translate="no"
            >
              {t}
            </li>
          ))}
        </ul>
      ) : null}
      <input
        value={item.hint}
        onChange={(e) => onChange({ ...item, hint: e.target.value })}
        placeholder="Монгол орчуулга эсвэл заавар (заавал биш)"
        className={input}
      />
    </div>
  );
}

function WriteEditor({ item, onChange }: { item: WriteItem; onChange: (i: WriteItem) => void }) {
  const ko = useKoreanSide();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs leading-5 text-slate-500">
        Сурагч {ko ? "үсэг" : "ханз"} бүрийг эхлээд дагаж, дараа нь санаж гараар бичнэ. Хэдийг бичсэн, хэдийг
        цээжилсэн нь таны самбарт гарна.
      </p>
      <WordListInput
        words={item.words}
        onChange={(words) => onChange({ ...item, words })}
        placeholder={ko ? "Бичүүлэх үсэг, үгсээ буулгана: 학교 친구 한국어" : "Бичүүлэх ханз, үгсээ буулгана: 蹄 显示 逐渐"}
      />
    </div>
  );
}

function MatchEditor({ item, onChange }: { item: MatchItem; onChange: (i: MatchItem) => void }) {
  const ko = useKoreanSide();
  const [bulk, setBulk] = useState("");
  const setPair = (i: number, patch: Partial<MatchItem["pairs"][number]>) =>
    onChange({ ...item, pairs: item.pairs.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const addBulk = () => {
    const pairs = bulk
      .split(/\r?\n/)
      .map((line) => line.split(/\t|\s[-–—=:]\s|[=:：]/u).map((c) => c.trim()).filter(Boolean))
      .filter((c) => c.length >= 2)
      .map((c) => ({ left: c[0]!, right: c.slice(1).join(" ") }));
    if (pairs.length === 0) return;
    onChange({ ...item, pairs: [...item.pairs.filter((p) => p.left || p.right), ...pairs] });
    setBulk("");
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs leading-5 text-slate-500">
        Зүүн талд үг, баруун талд утга нь. Сурагчид баруун тал холилдож харагдана.
      </p>
      {item.pairs.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            value={p.left}
            onChange={(e) => setPair(i, { left: e.target.value })}
            placeholder={ko ? "Үг. Жишээ: 천천히" : "Үг. Жишээ: 逐渐"}
            className={input}
          />
          <span className="text-slate-400" aria-hidden>
            ↔
          </span>
          <input
            value={p.right}
            onChange={(e) => setPair(i, { right: e.target.value })}
            placeholder="Утга. Жишээ: аажмаар"
            className={input}
          />
          <button
            type="button"
            className={ghostBtn}
            aria-label={`${i + 1}-р хосыг хасах`}
            onClick={() => onChange({ ...item, pairs: item.pairs.filter((_, j) => j !== i) })}
          >
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        className={`${ghostBtn} self-start`}
        onClick={() => onChange({ ...item, pairs: [...item.pairs, { left: "", right: "" }] })}
      >
        ＋ Хос нэмэх
      </button>
      <div className="flex items-start gap-2">
        <textarea
          value={bulk}
          onChange={(e) => setBulk(e.target.value)}
          rows={2}
          placeholder={ko ? "Олноор буулгах (мөр бүрт нэг хос):\n천천히 - аажмаар" : "Олноор буулгах (мөр бүрт нэг хос):\n逐渐 - аажмаар"}
          className={input}
        />
        <button type="button" className={ghostBtn} disabled={!bulk.trim()} onClick={addBulk}>
          Нэмэх
        </button>
      </div>
    </div>
  );
}

function InputEditor({ item, onChange }: { item: InputItem; onChange: (i: InputItem) => void }) {
  const ko = useKoreanSide();
  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={item.prompt}
        onChange={(e) => onChange({ ...item, prompt: e.target.value })}
        rows={2}
        placeholder={ko ? "Даалгавар. Жишээ: «학교» — монголоор бич.  /  Солонгосоор орчуул: Би сургууль руу явна." : "Даалгавар. Жишээ: «逐渐» — пиньинийг бич.  /  Хятадаар орчуул: Би аажмаар дассан."}
        className={input}
      />
      <input
        value={item.answers.join(" / ")}
        onChange={(e) =>
          onChange({ ...item, answers: e.target.value.split(/\s*[/／]\s*/u) })
        }
        placeholder={ko ? "Зөв хариулт. Хэд хэдэн хувилбар бол « / »-ээр тусгаарлана: сургууль / дунд сургууль" : "Зөв хариулт. Хэд хэдэн хувилбар бол « / »-ээр тусгаарлана: zhújiàn / zhu2jian4"}
        className={input}
      />
      <p className="text-xs leading-5 text-slate-500">
        Том жижиг үсэг, зай, цэг таслалыг тоохгүй шалгана. Өнгө аясын тэмдгийг тооно — тэмдэггүй
        бичсэнийг ч зөвд тооцох бол хувилбар болгож нэмнэ.
      </p>
    </div>
  );
}

/** Excel / Google Sheets-ээс хуулсан мөрүүдийг сонгох тест, зөв/буруу болгоно. */
function SheetPaste({ onAdd }: { onAdd: (items: SetItem[]) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const parsed = useMemo(() => parseSheetRows(text), [text]);
  if (!open) {
    return (
      <button type="button" className={`${ghostBtn} mt-3`} onClick={() => setOpen(true)}>
        📋 Excel-ээс олон асуулт буулгах
      </button>
    );
  }
  return (
    <div className="mt-3 flex flex-col gap-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <p className="text-xs leading-5 text-slate-600">
        Excel дээрээ мөрүүдээ сонгоод хуулж, энд буулгана. Багана:{" "}
        <b>асуулт · зөв хариулт · буруу хариулт 1 · буруу 2 …</b> (сонгох тест) эсвэл{" "}
        <b>өгүүлбэр · зөв/буруу</b>.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="Энд буулгана (Ctrl+V)"
        className={`${input} font-mono`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={parsed.items.length === 0}
          onClick={() => {
            onAdd(parsed.items);
            setText("");
            setOpen(false);
          }}
          className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          {parsed.items.length} асуулт нэмэх
        </button>
        <button type="button" className={ghostBtn} onClick={() => setOpen(false)}>
          Болих
        </button>
        {parsed.skipped > 0 ? (
          <span className="text-xs text-amber-700">
            {parsed.skipped} мөр танигдсангүй (багана дутуу).
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ангид өгөх                                                          */
/* ------------------------------------------------------------------ */

function AssignPanel({ setId, title }: { setId: string; title: string }) {
  const [classes, setClasses] = useState<Classroom[] | null>(null);
  const [classroomId, setClassroomId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    void getTeacherClassrooms().then(({ data }) => {
      if (!alive) return;
      const list = (data ?? []).filter((c) => c.status !== "archived");
      setClasses(list);
      if (list[0]) setClassroomId(list[0].id);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function assign() {
    if (!classroomId || busy) return;
    setBusy(true);
    setNote(null);
    const { error } = await createAssignment({
      classroomId,
      lessonId: setLessonId(setId),
      assignmentType: "quiz",
      title,
      instructions: "Багшийн бэлдсэн дасгал. Бүгдийг хийж дуусгана уу.",
      dueDate: dueDate || undefined,
    });
    setBusy(false);
    setNote(
      error
        ? { ok: false, text: error }
        : { ok: true, text: "Ангид өглөө. Сурагчдын нүүрт «Багшийн даалгавар» гэж гарна." }
    );
  }

  return (
    <section className="rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
      <h2 className="text-base font-bold text-slate-900">Ангид өгөх</h2>
      {classes === null ? (
        <p className="mt-2 text-sm text-slate-600">Ангиудыг ачаалж байна…</p>
      ) : classes.length === 0 ? (
        <p className="mt-2 text-sm text-slate-700">
          Танд анги алга.{" "}
          <Link href="/teacher/classes/new" className="font-semibold text-emerald-700">
            Анги нээх →
          </Link>
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Анги
            <select
              value={classroomId}
              onChange={(e) => setClassroomId(e.target.value)}
              className={`${input} min-w-[200px]`}
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Дуусах хугацаа (заавал биш)
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={input}
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void assign()}
            className="rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? "Өгч байна…" : "Даалгавар болгож өгөх"}
          </button>
        </div>
      )}
      {note ? (
        <p className={`mt-2 text-sm ${note.ok ? "text-emerald-800" : "text-red-700"}`}>{note.text}</p>
      ) : null}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Үндсэн засварлагч                                                   */
/* ------------------------------------------------------------------ */

export function SetBuilder({ setId }: { setId: string | null }) {
  const ko = useKoreanSide();
  const router = useRouter();
  const [loading, setLoading] = useState(Boolean(setId));
  const [missing, setMissing] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(setId);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<SetItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [shared, setShared] = useState(false);
  // 132 ажиллаагүй бол «shared» багана байхгүй — тэр үед сонголтыг нууна.
  const [shareable, setShareable] = useState(false);

  useEffect(() => {
    let alive = true;
    void listSharedSets().then((res) => {
      if (alive) setShareable(!res.missing && !res.error);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!setId) return;
    let alive = true;
    void getSet(setId).then((res) => {
      if (!alive) return;
      if (res.missing) setMissing(true);
      else if (res.data) {
        setTitle(res.data.title);
        setNote(res.data.note ?? "");
        setItems(res.data.items);
        setShared(res.data.shared);
      } else setError(res.error ?? "Багц олдсонгүй.");
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [setId]);

  const total = useMemo(() => setPoints(cleanItems(items)), [items]);

  const update = (id: string, next: SetItem) => {
    setItems((prev) => prev.map((it) => (it.id === id ? next : it)));
    setDirty(true);
  };
  const move = (i: number, dir: -1 | 1) => {
    setItems((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });
    setDirty(true);
  };

  async function save() {
    if (saving) return;
    const cleaned = cleanItems(items);
    const invalid = validateSet(title, cleaned);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError(null);
    const res = await saveSet({
      id: savedId ?? undefined,
      title,
      note,
      items: cleaned,
      shared: shareable ? shared : undefined,
    });
    setSaving(false);
    if (res.missing) {
      setMissing(true);
      return;
    }
    if (res.error || !res.data) {
      setError(res.error ?? "Хадгалж чадсангүй.");
      return;
    }
    setItems(res.data.items);
    setDirty(false);
    setSavedAt(new Date().toLocaleTimeString("mn-MN", { hour: "2-digit", minute: "2-digit" }));
    if (!savedId) {
      setSavedId(res.data.id);
      router.replace(`/teacher/sets/${res.data.id}`);
    }
  }

  async function remove() {
    if (!savedId) return;
    const { error: err } = await deleteSet(savedId);
    if (err) setError(err);
    else router.push("/teacher/sets");
  }

  if (missing) {
    return (
      <TeacherShell active="help" showBottomNav={false}>
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Энэ хэсэг 131_teacher_sets.sql файлыг Supabase дээр ажиллуулсны дараа ажиллана.
        </p>
      </TeacherShell>
    );
  }
  if (loading) {
    return (
      <TeacherShell active="help" showBottomNav={false}>
        <p className="text-sm text-slate-600">Ачаалж байна…</p>
      </TeacherShell>
    );
  }

  return (
    <TeacherShell active="help" showBottomNav={false}>
      <section>
        <Link href="/teacher/sets" className="text-sm font-medium text-slate-600 hover:text-emerald-600">
          ← Миний дасгалууд
        </Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">
          {savedId ? "Дасгал засах" : "Шинэ дасгал"}
        </h1>
      </section>

      <section className="flex flex-col gap-3 rounded-2xl bg-white p-5 ring-1 ring-slate-200">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Нэр</span>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            placeholder={ko ? "Жишээ: 5-р хичээл — шинэ үг, -아요/어요 төгсгөл" : "Жишээ: 5-р хичээл — шинэ үг, 把 бүтэц"}
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-slate-700">Сурагчдад харагдах тайлбар (заавал биш)</span>
          <input
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setDirty(true);
            }}
            placeholder="Жишээ: Маргаашийн хичээлийн өмнө хийгээд ирээрэй"
            className={input}
          />
        </label>
      </section>

      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
          Доорх товчнуудаас дасгалын төрлөө сонгож нэмнэ. Нэг багцад хэдэн ч төрлийн дасгал
          холиж болно.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((it, i) => {
            const meta = KIND_META[it.kind];
            const cleaned = cleanItems([it])[0];
            const problem = cleaned ? validateItem(cleaned) : null;
            return (
              <li key={it.id} className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <h2 className="text-sm font-bold text-slate-900">
                    <span aria-hidden>{meta.icon} </span>
                    {meta.label}
                  </h2>
                  <span className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      className={ghostBtn}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                      aria-label="Дээш"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={ghostBtn}
                      disabled={i === items.length - 1}
                      onClick={() => move(i, 1)}
                      aria-label="Доош"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={`${ghostBtn} text-red-700`}
                      onClick={() => {
                        setItems((prev) => prev.filter((x) => x.id !== it.id));
                        setDirty(true);
                      }}
                    >
                      Хасах
                    </button>
                  </span>
                </div>
                {it.kind === "choice" ? (
                  <ChoiceEditor item={it} onChange={(n) => update(it.id, n)} />
                ) : it.kind === "tf" ? (
                  <TfEditor item={it} onChange={(n) => update(it.id, n)} />
                ) : it.kind === "fill" ? (
                  <FillEditor item={it} onChange={(n) => update(it.id, n)} />
                ) : it.kind === "order" ? (
                  <OrderEditor item={it} onChange={(n) => update(it.id, n)} />
                ) : it.kind === "write" ? (
                  <WriteEditor item={it} onChange={(n) => update(it.id, n)} />
                ) : it.kind === "match" ? (
                  <MatchEditor item={it} onChange={(n) => update(it.id, n)} />
                ) : (
                  <InputEditor item={it} onChange={(n) => update(it.id, n)} />
                )}
                {cleaned && problem ? (
                  <p className="mt-2 text-xs text-amber-700">Дутуу: {problem}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      <section className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
        <h2 className="text-sm font-bold text-slate-900">Дасгал нэмэх</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setItems((prev) => [...prev, blankItem(k)]);
                setDirty(true);
              }}
              className="rounded-xl bg-slate-50 p-3 text-left ring-1 ring-slate-200 hover:bg-emerald-50 hover:ring-emerald-300"
            >
              <span className="text-xl" aria-hidden>
                {KIND_META[k].icon}
              </span>
              <span className="mt-1 block text-sm font-bold text-slate-900">{KIND_META[k].label}</span>
              <span className="block text-xs leading-4 text-slate-500">{KIND_META[k].hint}</span>
            </button>
          ))}
        </div>
        <SheetPaste
          onAdd={(added) => {
            setItems((prev) => [...prev, ...added]);
            setDirty(true);
          }}
        />
      </section>

      {shareable ? (
        <label className="flex items-start gap-3 rounded-2xl bg-white p-5 ring-1 ring-slate-200">
          <input
            type="checkbox"
            checked={shared}
            onChange={(e) => {
              setShared(e.target.checked);
              setDirty(true);
            }}
            className="mt-0.5 h-5 w-5 accent-emerald-600"
          />
          <span>
            <span className="block text-sm font-bold text-slate-900">Бусад багш нартай хуваалцах</span>
            <span className="block text-xs leading-5 text-slate-500">
              «Багш нарын сан»-д гарна. Бусад багш хуулж аваад өөрийнхөөрөө засна — таны эх хувь
              өөрчлөгдөхгүй. Сурагчдад харагдахгүй.
            </span>
          </span>
        </label>
      ) : null}

      <section className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-3 rounded-2xl bg-white/95 p-4 ring-1 ring-slate-200 backdrop-blur">
        <button
          type="button"
          disabled={saving}
          onClick={() => void save()}
          className="rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {saving ? "Хадгалж байна…" : "Хадгалах"}
        </button>
        <span className="text-xs text-slate-500">
          {items.length} дасгал · {total} оноо
          {dirty ? " · хадгалаагүй өөрчлөлттэй" : savedAt ? ` · ${savedAt}-д хадгалсан` : ""}
        </span>
        {savedId && !dirty ? (
          <Link
            href={`/sets/${savedId}?preview=1`}
            target="_blank"
            className="rounded-full px-4 py-2 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50"
          >
            Сурагчийн нүдээр үзэх ↗
          </Link>
        ) : null}
        {savedId && !dirty ? (
          <>
            <Link
              href={`/teacher/sets/${savedId}/results`}
              className="rounded-full px-4 py-2 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-300 hover:bg-emerald-50"
            >
              📊 Дүн
            </Link>
            <Link
              href={`/teacher/sets/${savedId}/print`}
              target="_blank"
              className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              🖨 Хэвлэх
            </Link>
          </>
        ) : null}
        {savedId ? (
          confirmDelete ? (
            <span className="ml-auto flex items-center gap-2 text-xs">
              Устгах уу?
              <button type="button" className={`${ghostBtn} text-red-700`} onClick={() => void remove()}>
                Тийм
              </button>
              <button type="button" className={ghostBtn} onClick={() => setConfirmDelete(false)}>
                Болих
              </button>
            </span>
          ) : (
            <button
              type="button"
              className={`${ghostBtn} ml-auto text-red-700`}
              onClick={() => setConfirmDelete(true)}
            >
              Устгах
            </button>
          )
        ) : null}
        {error ? <p className="w-full text-sm text-red-700">{error}</p> : null}
      </section>

      {savedId && !dirty ? (
        <AssignPanel setId={savedId} title={title.trim()} />
      ) : (
        <p className="text-xs text-slate-500">Хадгалсны дараа ангидаа даалгавар болгож өгөх хэсэг гарна.</p>
      )}
    </TeacherShell>
  );
}
