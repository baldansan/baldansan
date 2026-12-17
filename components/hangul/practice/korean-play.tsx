"use client";

/**
 * Солонгос «Тоглож сурах» — хятадын /games/learn-тэй ижил бүтэц: 1) ямар үгээр, 2) ямар тоглоомуудыг холих, ▶ Эхлэх.
 * Үгс: «Миний үгс» (үзсэн хичээл, өөрөө нэмсэн) эсвэл «TOPIK түвшний үгс» (level-words.ts).
 * Цээжилсэн үг (word-mastery.ts) дахин гарахгүй, зөвхөн «Шалгалт»-аар эргэж ирнэ.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { awardPoints } from "@/lib/points/award";
import { gamePoints } from "@/lib/points/points-config";
import { readTopikLevel } from "../korean-level";
import { loadLevel, loadLevelCounts, loadSoundPairs, type LevelSentence, type SoundPair } from "./level-words";
import { SaveWordButton } from "./save-word-button";
import { gradeSavedWord } from "./saved-words";
import { MASTERY_DAYS, MASTERY_EVENT, dayNow, dueExamWords, gradeWord, isRetired, masteryStats, readMastery, syncMastery, type MasteryMap } from "./word-mastery";
import { shuffle } from "./words";
import s from "./korean-tabs.module.css";
import p from "./korean-play.module.css";

export type PlayWord = { key: string; ko: string; mn: string; audio?: string };
export type PlayMode = "meaning" | "korean" | "listen" | "match" | "write" | "sentence" | "sound";

export const PLAY_MODES: { id: PlayMode; icon: string; label: string; sub: string }[] = [
  { id: "meaning", icon: "🎯", label: "Утга сонгох", sub: "Солонгос үг → монгол утга" },
  { id: "korean", icon: "🇰🇷", label: "Солонгосоор сонгох", sub: "Монгол утга → солонгос үг" },
  { id: "listen", icon: "🎧", label: "Сонсох", sub: "Дуу → солонгос үг" },
  { id: "match", icon: "🔗", label: "Холбох", sub: "Үг, утгыг хосоор нь" },
  { id: "write", icon: "✍️", label: "Сонсоод бичих", sub: "Сонсоод хангылаар бич" },
  { id: "sentence", icon: "🧩", label: "Өгүүлбэр эвлүүлэх", sub: "Үгсийг зөв дараалалд" },
  { id: "sound", icon: "👂", label: "Авиа ялгах", sub: "Төстэй авиаг сонсож ялга" },
];
const WORD_MODES: PlayMode[] = ["meaning", "korean", "listen", "write"];
const SESSION_WORDS = 10;

type Settings = { source: "mine" | "level"; mine: "lessons" | "saved"; level: number; modes: PlayMode[]; tiles: boolean };
const SETTINGS_KEY = "bs:ko:play-settings";
const DEFAULT_MODES: PlayMode[] = ["meaning", "korean", "listen", "match"];
function readSettings(): Settings {
  const base: Settings = { source: "level", mine: "lessons", level: readTopikLevel() ?? 1, modes: DEFAULT_MODES, tiles: false };
  try {
    const raw = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "null") as Partial<Settings> | null;
    if (!raw) return base;
    const modes = (raw.modes ?? []).filter((m) => PLAY_MODES.some((x) => x.id === m));
    return {
      source: raw.source === "mine" ? "mine" : "level",
      mine: raw.mine === "saved" ? "saved" : "lessons",
      level: raw.level && raw.level >= 1 && raw.level <= 6 ? raw.level : base.level,
      modes: modes.length ? modes : DEFAULT_MODES,
      tiles: !!raw.tiles,
    };
  } catch {
    return base;
  }
}
function saveSettings(v: Settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(v));
  } catch {
    /* хадгалахгүй ч тоглож болно */
  }
}

function useMastery(): MasteryMap {
  const [map, setMap] = useState<MasteryMap>({});
  useEffect(() => {
    const load = () => setMap(readMastery());
    load();
    void syncMastery().then(setMap);
    window.addEventListener(MASTERY_EVENT, load);
    return () => window.removeEventListener(MASTERY_EVENT, load);
  }, []);
  return map;
}

function useSpeaker() {
  const ref = useRef<HTMLAudioElement | null>(null);
  return useCallback((src?: string) => {
    if (!src) return;
    ref.current?.pause();
    const audio = new Audio(src);
    ref.current = audio;
    void audio.play().catch(() => undefined);
  }, []);
}

/** Энэ удаа асуух үгс: эхлээд өмнө зөв хариулсан (өнөөдөр биш) ба алдсан үгс, дараа нь шинэ үгс жагсаалтын дарааллаар. */
function pickWords(list: PlayWord[], mastery: MasteryMap, n: number): PlayWord[] {
  const today = dayNow();
  const progress: PlayWord[] = [];
  const fresh: PlayWord[] = [];
  const doneToday: PlayWord[] = [];
  for (const w of list) {
    const m = mastery[w.ko];
    if (isRetired(m)) continue;
    if (!m) fresh.push(w);
    else if (m.l === today) doneToday.push(w);
    else progress.push(w);
  }
  const out = shuffle(progress).slice(0, Math.ceil(n * 0.6));
  for (const w of fresh) if (out.length < n) out.push(w);
  for (const w of shuffle(progress)) if (out.length < n && !out.includes(w)) out.push(w);
  for (const w of shuffle(doneToday)) if (out.length < n) out.push(w);
  return shuffle(out);
}

type Round =
  | { kind: "meaning" | "korean" | "listen"; word: PlayWord; options: PlayWord[]; retry?: boolean }
  | { kind: "write"; word: PlayWord; tiles: string[]; retry?: boolean }
  | { kind: "match"; words: PlayWord[]; right: PlayWord[] }
  | { kind: "sentence"; sentence: LevelSentence; tokens: string[] }
  | { kind: "sound"; pair: SoundPair; answer: 0 | 1 };

function optionsFor(word: PlayWord, pool: PlayWord[]): PlayWord[] {
  const others = shuffle(pool.filter((w) => w.ko !== word.ko && w.mn !== word.mn)).slice(0, 3);
  return shuffle([word, ...others]);
}
function tilesFor(word: PlayWord, pool: PlayWord[]): string[] {
  const own = [...word.ko];
  const extra = shuffle([...new Set(pool.filter((w) => w.ko !== word.ko).flatMap((w) => [...w.ko]))].filter((c) => !own.includes(c))).slice(0, Math.max(3, 7 - own.length));
  return shuffle([...own, ...extra]);
}
function wordRound(word: PlayWord, modes: PlayMode[], pool: PlayWord[], retry = false): Round {
  const fit = modes.filter((m) => WORD_MODES.includes(m) && (m !== "listen" || word.audio));
  const kind = (fit.length ? shuffle(fit)[0] : "meaning") as "meaning" | "korean" | "listen" | "write";
  if (kind === "write") return { kind, word, tiles: tilesFor(word, pool), retry };
  return { kind, word, options: optionsFor(word, pool), retry };
}

function buildRounds(words: PlayWord[], pool: PlayWord[], modes: PlayMode[], sentences: LevelSentence[], pairs: SoundPair[], exam: boolean): Round[] {
  const rounds: Round[] = [];
  const wordModes = modes.filter((m) => WORD_MODES.includes(m));
  if (wordModes.length || exam) for (const w of words) rounds.push(wordRound(w, exam ? ["meaning", "korean"] : wordModes, pool));
  if (exam) return rounds;
  const onlyExtra = !wordModes.length;
  if (modes.includes("match") && words.length >= 4) {
    const groups = onlyExtra ? Math.floor(words.length / 5) || 1 : 1;
    const src = shuffle(words);
    for (let g = 0; g < groups; g++) {
      const set = src.slice(g * 5, g * 5 + 5);
      if (set.length >= 4) rounds.push({ kind: "match", words: set, right: shuffle(set) });
    }
  }
  if (modes.includes("sentence") && sentences.length) {
    for (const sentence of shuffle(sentences).slice(0, onlyExtra ? 8 : 2)) {
      const tokens = sentence.ko.trim().split(/\s+/);
      let mixed = shuffle(tokens);
      if (mixed.join(" ") === tokens.join(" ")) mixed = [...tokens].reverse();
      rounds.push({ kind: "sentence", sentence, tokens: mixed });
    }
  }
  if (modes.includes("sound") && pairs.length) {
    for (const pair of shuffle(pairs).slice(0, onlyExtra ? 10 : 2)) rounds.push({ kind: "sound", pair, answer: Math.random() < 0.5 ? 0 : 1 });
  }
  if (onlyExtra) return shuffle(rounds);
  // Үгийн асуултууд эхэнд, нэмэлт тоглоомууд дунд, төгсгөлд тархана.
  const head = rounds.filter((r) => WORD_MODES.includes(r.kind as PlayMode));
  const extra = shuffle(rounds.filter((r) => !WORD_MODES.includes(r.kind as PlayMode)));
  const out: Round[] = [];
  const gap = Math.max(2, Math.ceil(head.length / (extra.length + 1)));
  head.forEach((r, i) => {
    out.push(r);
    if ((i + 1) % gap === 0 && extra.length) out.push(extra.shift() as Round);
  });
  return [...out, ...extra];
}

/* ───────────────────────── Тоглох явц ───────────────────────── */

type Tally = { right: number; total: number; mastered: string[]; missed: PlayWord[] };

export function PlaySession({
  words,
  pool,
  modes,
  sentences,
  pairs,
  exam = false,
  tiles,
  onTiles,
  pointsRef,
  onExit,
  onAgain,
}: {
  words: PlayWord[];
  pool: PlayWord[];
  modes: PlayMode[];
  sentences: LevelSentence[];
  pairs: SoundPair[];
  exam?: boolean;
  tiles: boolean;
  onTiles: (v: boolean) => void;
  pointsRef: string;
  onExit: () => void;
  onAgain?: () => void;
}) {
  const [rounds, setRounds] = useState<Round[]>(() => buildRounds(words, pool, modes, sentences, pairs, exam));
  const [index, setIndex] = useState(0);
  const tally = useRef<Tally>({ right: 0, total: 0, mastered: [], missed: [] });
  const [, bump] = useState(0);
  const say = useSpeaker();
  const round = rounds[index];
  const finished = index >= rounds.length;

  /** Нэг үгийн хариуг бүртгэнэ: цээжилсний тоолол, өөрөө нэмсэн үгийн давталт, энэ тоглоомын тоо. */
  const grade = useCallback(
    (word: PlayWord, ok: boolean, retry?: boolean) => {
      const t = tally.current;
      if (!retry) {
        t.total++;
        if (ok) t.right++;
        const res = gradeWord(word, ok, exam);
        if (res === "mastered" || res === "exam-done") t.mastered.push(word.ko);
        gradeSavedWord(word.ko, ok);
      }
      if (!ok && !t.missed.some((w) => w.ko === word.ko)) t.missed.push(word);
      // Алдсан үгийг энэ тоглоомын төгсгөлд дахин нэг асууна (цээжилсний тоололд орохгүй).
      if (!ok && !retry && !exam) setRounds((rs) => [...rs, wordRound(word, modes.filter((m) => m !== "write"), pool, true)]);
      bump((n) => n + 1);
    },
    [exam, modes, pool]
  );
  const next = useCallback(() => setIndex((i) => i + 1), []);

  useEffect(() => {
    if (!finished) return;
    const t = tally.current;
    const accuracy = t.total ? Math.round((t.right / t.total) * 100) : 100;
    awardPoints("game", `${pointsRef}:${new Date().toISOString().slice(0, 10)}`, gamePoints(accuracy), { lang: "ko", mode: exam ? "exam" : "play", accuracy });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  if (finished) {
    const t = tally.current;
    return (
      <div className={s.card}>
        <p className={s.big}>{t.total && t.right === t.total ? "🏆" : t.right >= t.total * 0.7 ? "👏" : "💪"}</p>
        <p className={s.cardTitle}>{t.total ? `${t.total}-аас ${t.right} зөв` : "Дууслаа"}</p>
        {exam ? (
          <p className={s.muted}>Тэнцсэн үг дахин гарахгүй. Алдсан үг буцаад тоглоомд орлоо.</p>
        ) : t.mastered.length ? (
          <p className={p.gain}>🎉 {t.mastered.length} үг «цээжилсэн» боллоо — тоглоомд дахин гарахгүй, 14 хоногийн дараа шалгалтаар нэг эргэж ирнэ.</p>
        ) : (
          <p className={s.muted}>Үгийг өөр өөр {MASTERY_DAYS} өдөр зөв хариулбал «цээжилсэн» болж, дахин гарахаа болино.</p>
        )}
        {t.missed.length > 0 && (
          <ul className={p.missed}>
            {t.missed.map((w) => (
              <li key={w.ko}>
                <span>
                  <b lang="ko">{w.ko}</b> — {w.mn}
                </span>
                <SaveWordButton ko={w.ko} mn={w.mn} audio={w.audio} compact />
              </li>
            ))}
          </ul>
        )}
        <div className={s.two}>
          <button type="button" className={s.ghost} onClick={onExit}>
            {exam ? "Буцах" : "Өөр тохиргоо"}
          </button>
          {onAgain && (
            <button type="button" className={s.primary} onClick={onAgain}>
              Дараагийн үгс →
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={s.card}>
      <div className={s.gameTop}>
        <button type="button" className={s.x} onClick={onExit} aria-label="Тоглоомоос гарах">
          ✕
        </button>
        <span className={s.count}>
          {exam ? "Шалгалт · " : ""}
          {index + 1} / {rounds.length}
        </span>
      </div>
      <div className={p.bar} aria-hidden>
        <span style={{ width: `${(index / rounds.length) * 100}%` }} />
      </div>
      {round.kind === "match" ? (
        <MatchRound key={index} round={round} grade={grade} next={next} />
      ) : round.kind === "write" ? (
        <WriteRound key={index} round={round} say={say} grade={grade} next={next} tiles={tiles} onTiles={onTiles} />
      ) : round.kind === "sentence" ? (
        <SentenceRound key={index} round={round} say={say} next={next} tally={tally.current} />
      ) : round.kind === "sound" ? (
        <SoundRound key={index} round={round} say={say} next={next} tally={tally.current} />
      ) : (
        <ChoiceRound key={index} round={round} say={say} grade={grade} next={next} exam={exam} />
      )}
    </div>
  );
}

type Say = (src?: string) => void;
type Grade = (word: PlayWord, ok: boolean, retry?: boolean) => void;

function NextButton({ onClick, label = "Дараагийнх →" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className={s.primary} onClick={onClick}>
      {label}
    </button>
  );
}

function ChoiceRound({ round, say, grade, next, exam }: { round: Extract<Round, { kind: "meaning" | "korean" | "listen" }>; say: Say; grade: Grade; next: () => void; exam: boolean }) {
  const [picked, setPicked] = useState<string | null>(null);
  const { word, kind } = round;
  useEffect(() => {
    if (kind !== "korean") say(word.audio);
  }, [kind, word, say]);
  const choose = (w: PlayWord) => {
    if (picked) return;
    setPicked(w.key);
    grade(word, w.key === word.key, round.retry);
    if (kind === "korean") say(word.audio);
  };
  return (
    <>
      {round.retry && <p className={p.tag}>Дахин нэг үзье</p>}
      {kind === "meaning" && (
        <button type="button" className={s.word} lang="ko" onClick={() => say(word.audio)}>
          {word.ko} {word.audio && <span className={s.spk}>🔊</span>}
        </button>
      )}
      {kind === "korean" && <p className={s.prompt}>{word.mn}</p>}
      {kind === "listen" && (
        <button type="button" className={s.listenBtn} onClick={() => say(word.audio)}>
          🔊 Дахин сонсох
        </button>
      )}
      <div className={s.options}>
        {round.options.map((w) => {
          const isAnswer = w.key === word.key;
          const cls = !picked ? s.option : isAnswer ? `${s.option} ${s.ok}` : picked === w.key ? `${s.option} ${s.no}` : `${s.option} ${s.dim}`;
          return (
            <button key={w.key} type="button" className={cls} lang={kind === "meaning" ? undefined : "ko"} onClick={() => choose(w)}>
              {kind === "meaning" ? w.mn : w.ko}
            </button>
          );
        })}
      </div>
      {picked && (
        <>
          <p className={s.reveal}>
            <span lang="ko">{word.ko}</span> — {word.mn}
          </p>
          {!exam && (
            <p className={s.saveLine}>
              <SaveWordButton ko={word.ko} mn={word.mn} audio={word.audio} />
            </p>
          )}
          <NextButton onClick={next} />
        </>
      )}
    </>
  );
}

function WriteRound({ round, say, grade, next, tiles, onTiles }: { round: Extract<Round, { kind: "write" }>; say: Say; grade: Grade; next: () => void; tiles: boolean; onTiles: (v: boolean) => void }) {
  const { word } = round;
  const [text, setText] = useState("");
  const [used, setUsed] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  useEffect(() => {
    say(word.audio);
  }, [word, say]);
  const value = tiles ? used.map((i) => round.tiles[i]).join("") : text.trim().replace(/\s+/g, "");
  const check = () => {
    if (result !== null || !value) return;
    const ok = value === word.ko;
    setResult(ok);
    grade(word, ok, round.retry);
    if (!word.audio) return;
    say(word.audio);
  };
  return (
    <>
      {word.audio ? (
        <>
          <button type="button" className={s.listenBtn} onClick={() => say(word.audio)}>
            🔊 Дахин сонсох
          </button>
          <p className={p.hint}>Сонссон үгээ хангылаар бич</p>
        </>
      ) : (
        <>
          <p className={s.prompt}>{word.mn}</p>
          <p className={p.hint}>Солонгосоор бич</p>
        </>
      )}
      {tiles ? (
        <>
          <button type="button" className={p.answerLine} lang="ko" onClick={() => result === null && setUsed((u) => u.slice(0, -1))} aria-label="Сүүлийн үеийг арилгах">
            {value || <span className={p.ph}>Үеэ дарж угсар</span>}
            {value && result === null && <span className={p.back}>⌫</span>}
          </button>
          <div className={p.tiles}>
            {round.tiles.map((c, i) => (
              <button key={i} type="button" lang="ko" className={p.tile} disabled={used.includes(i) || result !== null} onClick={() => setUsed((u) => [...u, i])}>
                {c}
              </button>
            ))}
          </div>
        </>
      ) : (
        <input
          className={p.input}
          lang="ko"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="한글"
          value={text}
          disabled={result !== null}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) check();
          }}
        />
      )}
      {result === null ? (
        <>
          <NextButton onClick={check} label="Шалгах" />
          <button
            type="button"
            className={p.link}
            onClick={() => {
              onTiles(!tiles);
              setText("");
              setUsed([]);
            }}
          >
            {tiles ? "⌨️ Гараар шивэх" : "Солонгос гар байхгүй юу? Үеэр нь угсрах"}
          </button>
        </>
      ) : (
        <>
          <p className={result ? `${p.verdict} ${p.good}` : `${p.verdict} ${p.bad}`}>{result ? "Зөв!" : "Буруу"}</p>
          <p className={s.reveal}>
            <span lang="ko">{word.ko}</span> — {word.mn}
          </p>
          <NextButton onClick={next} />
        </>
      )}
    </>
  );
}

function MatchRound({ round, grade, next }: { round: Extract<Round, { kind: "match" }>; grade: Grade; next: () => void }) {
  const [left, setLeft] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [wrong, setWrong] = useState<[string, string] | null>(null);
  const missed = useRef(new Set<string>());
  const finished = done.length === round.words.length;
  const pickRight = (w: PlayWord) => {
    if (!left || wrong || done.includes(w.ko)) return;
    if (w.ko === left) {
      const word = round.words.find((x) => x.ko === left) as PlayWord;
      grade(word, !missed.current.has(left));
      setDone((d) => [...d, left]);
      setLeft(null);
    } else {
      missed.current.add(left);
      setWrong([left, w.ko]);
      window.setTimeout(() => {
        setWrong(null);
        setLeft(null);
      }, 600);
    }
  };
  return (
    <>
      <p className={p.hint}>Солонгос үгийг дараад, утгыг нь сонго</p>
      <div className={p.match}>
        <div>
          {round.words.map((w) => (
            <button
              key={w.ko}
              type="button"
              lang="ko"
              disabled={done.includes(w.ko)}
              className={[p.cell, done.includes(w.ko) ? p.cellDone : "", left === w.ko ? p.cellOn : "", wrong?.[0] === w.ko ? p.cellNo : ""].join(" ")}
              onClick={() => !wrong && setLeft(w.ko)}
            >
              {w.ko}
            </button>
          ))}
        </div>
        <div>
          {round.right.map((w) => (
            <button
              key={w.ko}
              type="button"
              disabled={done.includes(w.ko)}
              className={[p.cell, p.cellMn, done.includes(w.ko) ? p.cellDone : "", wrong?.[1] === w.ko ? p.cellNo : ""].join(" ")}
              onClick={() => pickRight(w)}
            >
              {w.mn}
            </button>
          ))}
        </div>
      </div>
      {finished && <NextButton onClick={next} />}
    </>
  );
}

function SentenceRound({ round, say, next, tally }: { round: Extract<Round, { kind: "sentence" }>; say: Say; next: () => void; tally: Tally }) {
  const [used, setUsed] = useState<number[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const target = round.sentence.ko.trim().split(/\s+/).join(" ");
  const check = () => {
    const ok = used.map((i) => round.tokens[i]).join(" ") === target;
    setResult(ok);
    tally.total++;
    if (ok) tally.right++;
    say(round.sentence.audio);
  };
  return (
    <>
      <p className={p.hint}>Үгсийг зөв дараалалд оруул</p>
      <p className={s.prompt}>{round.sentence.mn}</p>
      <div className={p.answerLine} lang="ko">
        {used.length === 0 && <span className={p.ph}>Доорх үгсийг дарааллаар нь дар</span>}
        {used.map((i) => (
          <button key={i} type="button" className={p.token} disabled={result !== null} onClick={() => setUsed((u) => u.filter((x) => x !== i))}>
            {round.tokens[i]}
          </button>
        ))}
      </div>
      <div className={p.tiles}>
        {round.tokens.map((t, i) => (
          <button key={i} type="button" lang="ko" className={p.token} disabled={used.includes(i) || result !== null} onClick={() => setUsed((u) => [...u, i])}>
            {t}
          </button>
        ))}
      </div>
      {result === null ? (
        used.length === round.tokens.length && <NextButton onClick={check} label="Шалгах" />
      ) : (
        <>
          <p className={result ? `${p.verdict} ${p.good}` : `${p.verdict} ${p.bad}`}>{result ? "Зөв!" : "Буруу"}</p>
          <button type="button" className={s.reveal} lang="ko" onClick={() => say(round.sentence.audio)}>
            {round.sentence.ko} 🔊
          </button>
          <NextButton onClick={next} />
        </>
      )}
    </>
  );
}

function SoundRound({ round, say, next, tally }: { round: Extract<Round, { kind: "sound" }>; say: Say; next: () => void; tally: Tally }) {
  const [picked, setPicked] = useState<number | null>(null);
  const answer = round.pair[round.answer];
  useEffect(() => {
    say(answer.audio);
  }, [answer, say]);
  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    tally.total++;
    if (i === round.answer) tally.right++;
  };
  return (
    <>
      <p className={p.hint}>Аль үгийг хэлж байна вэ?</p>
      <button type="button" className={s.listenBtn} onClick={() => say(answer.audio)}>
        🔊 Дахин сонсох
      </button>
      <div className={s.options}>
        {round.pair.map((w, i) => {
          const cls = picked === null ? s.option : i === round.answer ? `${s.option} ${s.ok}` : picked === i ? `${s.option} ${s.no}` : `${s.option} ${s.dim}`;
          return (
            <button key={w.ko} type="button" lang="ko" className={cls} onClick={() => (picked === null ? choose(i) : say(w.audio))}>
              {w.ko}
              {picked !== null && <span className={p.pairMn}> 🔊 {w.mn}</span>}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <>
          <p className={p.hint}>Хоёуланг нь дарж сонсоод ялгааг нь анзаар.</p>
          <NextButton onClick={next} />
        </>
      )}
    </>
  );
}

/* ───────────────────────── Тохиргоо (1 · үг, 2 · тоглоом) ───────────────────────── */

export function KoreanPlay({ lessonWords, savedWords, starter, preset, onBack }: { lessonWords: PlayWord[] | null; savedWords: PlayWord[]; starter: boolean; preset?: PlayMode | "exam" | null; onBack: () => void }) {
  const mastery = useMastery();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [levelWords, setLevelWords] = useState<PlayWord[] | null>(null);
  const [sentences, setSentences] = useState<LevelSentence[]>([]);
  const [pairs, setPairs] = useState<SoundPair[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [listMax, setListMax] = useState(60);
  const [run, setRun] = useState<{ id: number; words: PlayWord[]; exam: boolean } | null>(null);
  const presetDone = useRef(false);

  useEffect(() => {
    const st = readSettings();
    setSettings(preset && preset !== "exam" ? { ...st, modes: [preset] } : st);
    void loadLevelCounts().then(setCounts).catch(() => undefined);
    void loadSoundPairs().then(setPairs).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const level = settings?.level ?? 1;
  useEffect(() => {
    if (!settings) return;
    let alive = true;
    setLevelWords(null);
    void loadLevel(level)
      .then((d) => {
        if (!alive) return;
        setLevelWords(d.words);
        setSentences(d.sentences);
      })
      .catch(() => alive && setLevelWords([]));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, settings === null]);

  const update = (patch: Partial<Settings>) =>
    setSettings((cur) => {
      if (!cur) return cur;
      const nextV = { ...cur, ...patch };
      // Нэг горимын товчлолоор орсон үед хадгалсан хольцыг дарж бичихгүй.
      if (!preset || preset === "exam") saveSettings(nextV);
      else saveSettings({ ...readSettings(), source: nextV.source, mine: nextV.mine, level: nextV.level, tiles: nextV.tiles });
      return nextV;
    });

  const mineList = settings?.mine === "saved" && savedWords.length >= 4 ? savedWords : (lessonWords ?? []);
  const list: PlayWord[] = useMemo(() => (settings?.source === "mine" ? mineList : (levelWords ?? [])), [settings?.source, mineList, levelWords]);
  const stats = useMemo(() => masteryStats(mastery, list), [mastery, list]);
  const examWords = useMemo(() => dueExamWords(mastery), [mastery]);
  const left = stats.total - stats.done;

  const begin = () => {
    if (!settings) return;
    const words = pickWords(list, mastery, SESSION_WORDS);
    if (words.length < 4) return;
    setRun({ id: Date.now(), words, exam: false });
  };
  const beginExam = () => {
    if (examWords.length) setRun({ id: Date.now(), words: shuffle(examWords.map((w) => ({ ...w, key: w.ko }))), exam: true });
  };
  useEffect(() => {
    if (preset !== "exam" || presetDone.current || !examWords.length) return;
    presetDone.current = true;
    beginExam();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, examWords.length]);

  if (run && settings) {
    const pool = run.exam ? [...run.words, ...list, ...(lessonWords ?? [])].slice(0, 400) : list;
    return (
      <PlaySession
        key={run.id}
        words={run.words}
        pool={pool.length >= 4 ? pool : [...pool, ...(levelWords ?? [])]}
        modes={settings.modes}
        sentences={sentences}
        pairs={pairs}
        exam={run.exam}
        tiles={settings.tiles}
        onTiles={(tiles) => update({ tiles })}
        pointsRef={run.exam ? "ko-words:exam" : `ko-words:${settings.source}`}
        onExit={() => setRun(null)}
        onAgain={run.exam ? undefined : begin}
      />
    );
  }

  const card = "rounded-3xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 shadow-[var(--app-shadow)] sm:p-5";
  const h2 = "text-sm font-bold uppercase tracking-wide text-[var(--app-muted)]";
  const pick = (on: boolean) => `rounded-2xl p-3 text-left transition disabled:opacity-50 ${on ? p.pickOn : p.pick}`;
  const chip = (on: boolean) => `rounded-2xl px-3 py-2 text-sm font-semibold transition disabled:opacity-40 ${on ? p.chipOn : p.chip}`;
  const ready = settings && (settings.source === "mine" ? lessonWords !== null : levelWords !== null);
  const wordModesOn = settings?.modes.some((m) => WORD_MODES.includes(m) || m === "match");
  const canStart = !!ready && (wordModesOn ? left >= 4 || (left > 0 && list.length >= 4) : true) && list.length >= 4;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-8">
      <header>
        <button type="button" onClick={onBack} className={p.backLink}>
          ← Тоглоом
        </button>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[var(--app-text)]">🎮 Тоглож сурах</h1>
        <p className="text-sm text-[var(--app-muted)]">Өөр өөр {MASTERY_DAYS} өдөр зөв хариулсан үг «цээжилсэн» болж, дахин гарахгүй — зөвхөн дараа нь шалгалтаар эргэж ирнэ.</p>
      </header>

      {examWords.length > 0 && (
        <button type="button" className={p.exam} onClick={beginExam}>
          <span className="text-2xl" aria-hidden>
            📝
          </span>
          <span>
            <b>Шалгалт: {examWords.length} үг</b>
            <small>Цээжилсэн үгсээ шалгах цаг боллоо. Тэнцсэн үг дахин гарахгүй.</small>
          </span>
          <span aria-hidden>›</span>
        </button>
      )}

      <section className={card}>
        <h2 className={h2}>1 · Ямар үгээр тоглох вэ?</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button type="button" className={pick(settings?.source === "mine")} aria-pressed={settings?.source === "mine"} onClick={() => update({ source: "mine" })}>
            <p className="font-bold text-[var(--app-text)]">
              ⭐ Миний үгс <span className="font-medium text-[var(--app-muted)]">{lessonWords ? (lessonWords.length + savedWords.length).toString() : "…"}</span>
            </p>
            <p className="text-xs text-[var(--app-muted)]">Үзсэн хичээлийн болон өөрөө нэмсэн үгс</p>
          </button>
          <button type="button" className={pick(settings?.source === "level")} aria-pressed={settings?.source === "level"} onClick={() => update({ source: "level" })}>
            <p className="font-bold text-[var(--app-text)]">📊 TOPIK түвшний үгс</p>
            <p className="text-xs text-[var(--app-muted)]">Түвшиндээ тохирсон үгс, шинэ үгийг дарааллаар нь</p>
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {settings?.source === "mine" ? (
            <>
              <button type="button" className={chip(settings.mine === "lessons" || savedWords.length < 4)} onClick={() => update({ mine: "lessons" })}>
                📖 Үзсэн хичээлийнх {lessonWords?.length ?? "…"}
              </button>
              <button type="button" className={chip(settings.mine === "saved" && savedWords.length >= 4)} disabled={savedWords.length < 4} onClick={() => update({ mine: "saved" })}>
                ⭐ Өөрөө нэмсэн {savedWords.length}
              </button>
            </>
          ) : (
            [1, 2, 3, 4, 5, 6].map((n) => (
              <button key={n} type="button" className={chip(level === n)} aria-pressed={level === n} onClick={() => update({ level: n })}>
                TOPIK {n}
                {counts?.[n] ? <span className={p.chipN}> {counts[n]}</span> : null}
              </button>
            ))
          )}
        </div>
        {ready ? (
          <>
            <div className={p.bar} aria-hidden>
              <span style={{ width: `${stats.total ? (stats.done / stats.total) * 100 : 0}%` }} />
            </div>
            <p className="mt-2 text-xs text-[var(--app-muted)]">
              {stats.total} үг · цээжилсэн <b className="text-[var(--app-text)]">{stats.done}</b> · сурч байгаа {stats.learning} ·{" "}
              <button type="button" className={p.listLink} onClick={() => setListOpen((v) => !v)}>
                {listOpen ? "▴ хаах" : "▾ жагсаалт"}
              </button>
            </p>
            {settings?.source === "mine" && starter && settings.mine !== "saved" && <p className={s.note}>Чи хараахан хичээл дуусгаагүй тул 1-р номын эхний 3 хичээлийн үгсээр тоглоно.</p>}
            {listOpen && (
              <>
                <ul className={p.list}>
                  {list.slice(0, listMax).map((w) => {
                    const m = mastery[w.ko];
                    return (
                      <li key={w.ko}>
                        <span className={p.dots} title={isRetired(m) ? "Цээжилсэн" : `${m?.d ?? 0}/${MASTERY_DAYS}`}>
                          {isRetired(m) ? "✅" : "●".repeat(m?.d ?? 0) + "○".repeat(MASTERY_DAYS - (m?.d ?? 0))}
                        </span>
                        <b lang="ko">{w.ko}</b>
                        <span>{w.mn}</span>
                      </li>
                    );
                  })}
                </ul>
                {list.length > listMax && (
                  <button type="button" className={p.link} onClick={() => setListMax((n) => n + 200)}>
                    Цааш үзэх ({list.length - listMax})
                  </button>
                )}
              </>
            )}
          </>
        ) : (
          <p className={s.muted}>Үгсийг бэлдэж байна…</p>
        )}
      </section>

      <section className={card}>
        <h2 className={h2}>2 · Ямар тоглоомуудыг холих вэ?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {PLAY_MODES.map((m) => {
            const on = !!settings?.modes.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                title={m.sub}
                aria-pressed={on}
                className={chip(on)}
                onClick={() => {
                  if (!settings) return;
                  const modes = on ? settings.modes.filter((x) => x !== m.id) : [...settings.modes, m.id];
                  if (modes.length) update({ modes });
                }}
              >
                {on ? "✓ " : ""}
                {m.icon} {m.label}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-[var(--app-muted)]">
          {settings?.modes.length ?? 0} төрөл · {SESSION_WORDS} үг · алдсан үгийг төгсгөлд дахин асууна
        </p>
      </section>

      {ready && wordModesOn && left === 0 && stats.total > 0 && <p className={s.note}>🏆 Энэ жагсаалтын бүх үгийг цээжилчихжээ. Өөр түвшин сонго.</p>}
      <button type="button" disabled={!canStart} onClick={begin} className={p.start}>
        {ready ? "▶ Эхлэх" : "Бэлдэж байна…"}
      </button>
    </div>
  );
}
