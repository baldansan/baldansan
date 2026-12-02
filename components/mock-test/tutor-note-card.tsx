"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { tr } from "@/lib/i18n/translate";
import { useUiLocale } from "@/lib/i18n/ui-locale";
import { replayPracticeAudio } from "@/lib/mock-test/practice-audio-store";
import { isTutorKeyLine, type TutorNote } from "@/lib/mock-test/tutor-note";
import type { MockTestQuestionRow } from "@/lib/mock-test/types";
import { temeePoseSrc } from "@/lib/temee/poses";
import { trapLabel } from "@/lib/mock-test/trap-types";
import { speakText, stopSpeaking } from "@/lib/tts/speech";
import { GuideQuestion } from "@/components/mock-test/temee-test-guide";
import {
  WordTapSheet,
  type WordTapAnchorRect,
  type WordTapPayload,
} from "@/components/lesson/word-tap-sheet";

/**
 * «🎓 Багшийн тайлбар» (私教讲解) — асуулт бүрийн бүтэцтэй тайлбар.
 *
 * Агуулга бүхэлдээ `question.tutor_note`-оос ирнэ; энд юу ч зохиохгүй.
 * Хэсэг байхгүй бол тэр хэсэг харагдахгүй. Дасгал (сурах горим) ба
 * шалгалтын дүнгийн үзлэг хоёулаа энэ нэг компонентыг хэрэглэнэ.
 */
export type TutorNoteCardProps = {
  question: MockTestQuestionRow;
  note: TutorNote;
  /** true / false, эсвэл null — компьютер дүгнэж чадахгүй. */
  isCorrect: boolean | null;
  /** Суралцагчийн сонгосон түлхүүр (A/B/C… эсвэл √/×), эсвэл null. */
  yourKey: string | null;
  /** Суралцагчийн хариултын харагдах текст. */
  yourText: string | null;
  /** Зөв хариултын харагдах текст. */
  correctText: string;
  /** Компьютер дүгнэхгүй (бичих) даалгавар — «Жишиг хариу» гэж бичнэ. */
  selfGraded?: boolean;
  /** Өөрөө үнэлэх товчнууд гэх мэт — картын доод хэсэгт нэмэлт. */
  footer?: ReactNode;
  /** Тэмээ багшийн тайлбарыг алхам алхмаар («Цааш») нээнэ — сурах горимд. */
  stepwise?: boolean;
};

type Locale = ReturnType<typeof useUiLocale>;

function Collapsible({
  title,
  defaultOpen = true,
  icon,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  icon?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`bs-tn-sec${open ? " bs-tn-sec--open" : ""}`}>
      <button
        type="button"
        className="bs-tn-sec-toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="bs-tn-sec-title">
          {icon ? <span aria-hidden>{icon} </span> : null}
          {title}
        </span>
        <span className="bs-tn-sec-chev" aria-hidden>
          {open ? "▴" : "▾"}
        </span>
      </button>
      {open ? <div className="bs-tn-sec-body">{children}</div> : null}
    </section>
  );
}

function TranscriptSection({
  question,
  note,
  locale,
}: {
  question: MockTestQuestionRow;
  note: TutorNote;
  locale: Locale;
}) {
  const [showPinyin, setShowPinyin] = useState(true);
  const [showMn, setShowMn] = useState(true);
  const [slow, setSlow] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  useEffect(() => () => stopSpeaking(), []);
  const speakLine = async (index: number, zh: string) => {
    stopSpeaking();
    setSpeakingIndex(index);
    try {
      await speakText(zh.replace(/^(男|女|问|男的|女的)\s*[:：]\s*/, "").trim(), {
        lang: "zh-CN",
        rate: slow ? 0.6 : 0.9,
      });
    } finally {
      setSpeakingIndex((value) => (value === index ? null : value));
    }
  };
  const lines = note.transcript ?? [];
  const canReplay = Boolean(question.audio_url);
  const hasPinyin = lines.some((line) => line.pinyin);
  const hasMn = lines.some((line) => line.mn);

  return (
    <section className="bs-tn-sec bs-tn-sec--open bs-tn-sec--static">
      <p className="bs-tn-sec-title bs-tn-sec-title--static">
        <span aria-hidden>🎧 </span>
        {tr(locale, "Юу гэж хэлсэн бэ")}
      </p>
      <div className="bs-tn-toolbar">
        {canReplay ? (
          <button
            type="button"
            className="bs-tn-replay"
            onClick={() =>
              replayPracticeAudio(
                question.audio_url as string,
                question.audio_start_sec,
                question.audio_end_sec
              )
            }
          >
            🔊 {tr(locale, "Дахин сонс")}
          </button>
        ) : null}
        {hasPinyin ? (
          <button
            type="button"
            className={`bs-tn-toggle${showPinyin ? " bs-tn-toggle--on" : ""}`}
            aria-pressed={showPinyin}
            onClick={() => setShowPinyin((value) => !value)}
          >
            {tr(locale, "Пиньинь")}
          </button>
        ) : null}
        {hasMn ? (
          <button
            type="button"
            className={`bs-tn-toggle${showMn ? " bs-tn-toggle--on" : ""}`}
            aria-pressed={showMn}
            onClick={() => setShowMn((value) => !value)}
          >
            {tr(locale, "Утга")}
          </button>
        ) : null}
        <button
          type="button"
          className={`bs-tn-toggle${slow ? " bs-tn-toggle--on" : ""}`}
          aria-pressed={slow}
          onClick={() => setSlow((value) => !value)}
        >
          🐢 {tr(locale, "Удаан")}
        </button>
      </div>
      <p className="bs-tn-line-hint">{tr(locale, "Өгүүлбэр дээр дарвал тэр өгүүлбэрийг л уншиж өгнө (хөтчийн дуу).")}</p>

      <ol className="bs-tn-lines">
        {lines.map((line, index) => {
          const isKey = isTutorKeyLine(line, note.key);
          return (
            <li
              key={`${index}-${line.zh}`}
              className={`bs-tn-line${isKey ? " bs-tn-line--key" : ""}`}
            >
              <p
                className={`bs-tn-line-zh bs-tn-line-zh--tap hanzi${speakingIndex === index ? " is-speaking" : ""}`}
                translate="no"
                role="button"
                tabIndex={0}
                onClick={() => void speakLine(index, line.zh)}
              >
                <span className="bs-tn-line-spk" aria-hidden>
                  🔊
                </span>
                {isKey ? (
                  <span className="bs-tn-key-mark" aria-label="Түлхүүр">
                    🔑
                  </span>
                ) : null}
                {line.zh}
              </p>
              {showPinyin && line.pinyin ? (
                <p className="bs-tn-line-py" translate="no">
                  {line.pinyin}
                </p>
              ) : null}
              {showMn && line.mn ? (
                <p className="bs-tn-line-mn" translate="no">
                  {line.mn}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function KeyLine({ note, locale }: { note: TutorNote; locale: Locale }) {
  if (!note.key) return null;
  return (
    <div className="bs-tn-keyline">
      <p className="bs-tn-keyline-label">🔑 {tr(locale, "Түлхүүр өгүүлбэр")}</p>
      <p className="bs-tn-keyline-zh hanzi" translate="no">
        {note.key}
      </p>
      {note.keyMn ? (
        <p className="bs-tn-keyline-mn" translate="no">
          {note.keyMn}
        </p>
      ) : null}
    </div>
  );
}

function WhySection({
  note,
  locale,
  isCorrect,
  yourKey,
}: {
  note: TutorNote;
  locale: Locale;
  isCorrect: boolean | null;
  yourKey: string | null;
}) {
  const wrong = note.wrong ?? {};
  const yourWrong =
    isCorrect === false && yourKey && wrong[yourKey] ? wrong[yourKey] : null;
  const others = Object.entries(wrong).filter(
    ([key]) => !(yourWrong && key === yourKey)
  );
  const [showOthers, setShowOthers] = useState(false);

  return (
    <Collapsible title={tr(locale, "Яагаад зөв бэ")} icon="✅">
      <p className="bs-tn-why" translate="no">
        {note.why}
      </p>

      {yourWrong ? (
        <div className="bs-tn-yourwrong">
          <p className="bs-tn-yourwrong-title">
            ⚠️ {tr(locale, "Яагаад чи буруу сонгов")}
          </p>
          <p className="bs-tn-yourwrong-text" translate="no">
            <b>
              {tr(locale, "Чи сонгосон")} {yourKey}:
            </b>{" "}
            {yourWrong}
          </p>
        </div>
      ) : null}

      {others.length > 0 ? (
        <div className="bs-tn-others">
          <button
            type="button"
            className="bs-tn-others-toggle"
            aria-expanded={showOthers}
            onClick={() => setShowOthers((value) => !value)}
          >
            {tr(locale, "Бусад сонголт яагаад буруу вэ")} {showOthers ? "▴" : "▾"}
          </button>
          {showOthers ? (
            <ul className="bs-tn-others-list">
              {others.map(([key, text]) => (
                <li key={key} className="bs-tn-others-item" translate="no">
                  <b className="bs-tn-others-key">{key}</b>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="bs-tn-others-compact" aria-hidden>
              {others.map(([key]) => key).join(" · ")}
            </p>
          )}
        </div>
      ) : null}
    </Collapsible>
  );
}

function TrapTip({ note, locale }: { note: TutorNote; locale: Locale }) {
  if (!note.trap && !note.tip) return null;
  const title = [note.trap ? tr(locale, "Урхи") : null, note.tip ? tr(locale, "Зөвлөгөө") : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <Collapsible title={title} icon="🧭">
      <div className="bs-tn-chips">
      {note.trap ? (
        <p className="bs-tn-chip bs-tn-chip--trap" translate="no">
          <b>
            🪤 {tr(locale, "Урхи")}
            {trapLabel(note.trapType) ? ` · ${trapLabel(note.trapType)}` : ""}:
          </b>{" "}
          {note.trap}
        </p>
      ) : null}
      {note.tip ? (
        <p className="bs-tn-chip bs-tn-chip--tip" translate="no">
          <b>💡 {tr(locale, "Зөвлөгөө")}:</b> {note.tip}
        </p>
      ) : null}
      </div>
    </Collapsible>
  );
}

function WordsSection({ note, locale }: { note: TutorNote; locale: Locale }) {
  const words = note.words ?? [];
  const [picked, setPicked] = useState<WordTapPayload | null>(null);
  const [anchor, setAnchor] = useState<WordTapAnchorRect | null>(null);
  if (words.length === 0) return null;
  return (
    <Collapsible title={tr(locale, "Түлхүүр үгс")} icon="📚">
      <p className="bs-tn-line-hint">{tr(locale, "Үг дээр дарж «＋ Цээжлэх үгсэд» нэмж болно.")}</p>
      <div className="bs-tn-words">
        {words.map((word) => (
          <button
            key={`${word.zh}-${word.pinyin}`}
            type="button"
            className="bs-tn-word"
            translate="no"
            onClick={(event) => {
              const r = event.currentTarget.getBoundingClientRect();
              setAnchor({ top: r.top, left: r.left, bottom: r.bottom, right: r.right, width: r.width, height: r.height });
              setPicked({ zh: word.zh, pinyin: word.pinyin || undefined, lessonMn: word.mn || undefined });
            }}
          >
            <span className="bs-tn-word-zh hanzi">{word.zh}</span>
            {word.pinyin ? <span className="bs-tn-word-py">{word.pinyin}</span> : null}
            {word.mn ? <span className="bs-tn-word-mn">{word.mn}</span> : null}
          </button>
        ))}
      </div>
      {picked && anchor ? (
        <WordTapSheet
          word={picked}
          anchor={anchor}
          onClose={() => {
            setPicked(null);
            setAnchor(null);
          }}
        />
      ) : null}
    </Collapsible>
  );
}

/** «Одоо чи өөрөө» — ижил төрөл, ижил урхитай шинэ жижиг асуулт. Буруу хариулсан бол шууд нээлттэй. */
function AgainSection({
  note,
  skill,
  locale,
  openByDefault,
}: {
  note: TutorNote;
  skill: string;
  locale: Locale;
  openByDefault: boolean;
}) {
  const again = note.again;
  const [open, setOpen] = useState(openByDefault);
  const [picked, setPicked] = useState<string | null>(null);
  if (!again) return null;
  if (!open) {
    return (
      <button type="button" className="bs-tn-again-open" onClick={() => setOpen(true)}>
        🐫 {tr(locale, "Ижил төрлийн асуулт туршиж үзэх")}
      </button>
    );
  }
  const ok = picked != null && picked === again.answer;
  return (
    <section className="bs-tn-sec bs-tn-sec--open bs-tn-sec--static bs-tn-again">
      <p className="bs-tn-sec-title bs-tn-sec-title--static">
        <span aria-hidden>🐫 </span>
        {tr(locale, "Одоо чи өөрөө")}
      </p>
      <p className="bs-tn-line-hint">{tr(locale, "Ижил урхитай шинэ асуулт. Оноонд орохгүй.")}</p>
      <GuideQuestion q={{ ...again, stem: again.stem ?? "" }} skill={skill} picked={picked} reveal={picked != null} onPick={setPicked} />
      {picked != null ? (
        <p className={`bs-tn-again-fb${ok ? " is-ok" : " is-bad"}`} translate="no">
          <b>{ok ? tr(locale, "Зөв. Урхинд орсонгүй.") : tr(locale, "Дахиад урхинд орлоо.")}</b>{" "}
          {again.explain}
        </p>
      ) : null}
    </section>
  );
}

export function TutorNoteCard({
  question,
  note,
  isCorrect,
  yourKey,
  yourText,
  correctText,
  selfGraded = false,
  footer,
  stepwise = false,
}: TutorNoteCardProps) {
  const locale = useUiLocale();
  const tone = isCorrect === true ? "ok" : isCorrect === false ? "bad" : "pending";
  const headline =
    isCorrect === true
      ? tr(locale, "Зөв! 🎉")
      : isCorrect === false
        ? tr(locale, "Буруу байна")
        : tr(locale, "Өөрөө үнэлнэ үү");
  const showTranscript =
    question.skill === "listening" && (note.transcript?.length ?? 0) > 0;
  const keyShownInTranscript =
    showTranscript &&
    (note.transcript ?? []).some((line) => isTutorKeyLine(line, note.key));

  const [step, setStep] = useState(1);
  const sections: { id: string; label: string; node: ReactNode }[] = [];
  if (showTranscript) {
    sections.push({
      id: "transcript",
      label: tr(locale, "Юу гэж хэлсэн бэ"),
      node: <TranscriptSection question={question} note={note} locale={locale} />,
    });
  }
  if (!keyShownInTranscript && note.key) {
    sections.push({ id: "key", label: tr(locale, "Түлхүүр өгүүлбэр"), node: <KeyLine note={note} locale={locale} /> });
  }
  sections.push({
    id: "why",
    label: tr(locale, "Яагаад зөв бэ"),
    node: <WhySection note={note} locale={locale} isCorrect={isCorrect} yourKey={yourKey} />,
  });
  if (note.trap || note.tip) {
    sections.push({ id: "trap", label: tr(locale, "Урхи"), node: <TrapTip note={note} locale={locale} /> });
  }
  if (note.again) {
    sections.push({
      id: "again",
      label: tr(locale, "Одоо чи өөрөө"),
      node: <AgainSection note={note} skill={question.skill} locale={locale} openByDefault={isCorrect === false || stepwise} />,
    });
  }
  if ((note.words?.length ?? 0) > 0) {
    sections.push({
      id: "words",
      label: tr(locale, "Түлхүүр үгс"),
      node: <WordsSection note={note} locale={locale} />,
    });
  }
  const useSteps = stepwise && Boolean(note.say);
  const visible = useSteps ? Math.min(step, sections.length) : sections.length;

  return (
    <div className={`bs-tn bs-tn--${tone}`}>
      {note.say ? (
        <>
          <p className="bs-tn-head bs-tn-head--temee">{tr(locale, "🐫 Тэмээ багшийн тайлбар")}</p>
          <div className="bs-tn-say">
            {/* eslint-disable-next-line @next/next/no-img-element -- жижиг статик зураг */}
            <img
              src={temeePoseSrc(isCorrect === true ? "thumbsup" : isCorrect === false ? "encourage" : "teach", "sm")}
              alt=""
              className="bs-tn-say-img"
            />
            <p className="bs-tn-say-bubble" translate="no">
              {note.say}
            </p>
          </div>
        </>
      ) : (
      <p className="bs-tn-head">
        {tr(locale, "🎓 Багшийн тайлбар")}
        {locale !== "zh" ? (
          <span className="bs-tn-head-zh hanzi" translate="no">
            私教讲解
          </span>
        ) : null}
      </p>
      )}

      <div className="bs-tn-verdict">
        <p className="bs-tn-verdict-title">{headline}</p>
        {isCorrect === false && yourText ? (
          <p className="bs-tn-verdict-row">
            <span>{tr(locale, "Таны хариулт")}</span>
            <b className="hanzi" translate="no">
              {yourText}
            </b>
          </p>
        ) : null}
        <p className="bs-tn-verdict-row">
          <span>{selfGraded ? tr(locale, "Жишиг хариу") : tr(locale, "Зөв хариулт")}</span>
          <b className="hanzi" translate="no">
            {correctText}
          </b>
        </p>
      </div>

      {sections.slice(0, visible).map((section) => (
        <div key={section.id} className={useSteps ? "bs-tn-step" : undefined}>
          {section.node}
        </div>
      ))}

      {useSteps && visible < sections.length ? (
        <div className="bs-tn-next-row">
          <button type="button" className="bs-tn-next" onClick={() => setStep((value) => value + 1)}>
            {tr(locale, "Цааш")} · {sections[visible].label} →
          </button>
          <button type="button" className="bs-tn-all" onClick={() => setStep(sections.length)}>
            {tr(locale, "Бүгдийг харах")}
          </button>
        </div>
      ) : null}

      {footer}
    </div>
  );
}
