"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { MobileCard } from "@/components/mobile/mobile-card";
import { KoreanDrawSheet } from "./korean-draw-sheet";
import { KoreanFontPicker, KoreanFontRoot } from "./korean-font-picker";
import { KOREAN_DICT_QUERY_EVENT, koShard, loadDict as load, naverUrl, takePendingKoreanQuery, type KRow } from "./korean-lookup";
import { SaveWordButton } from "./practice/save-word-button";
import s from "./korean-dict.module.css";

/**
 * Солонгос-монгол толь. Өгөгдөл: public/korean-dict (국립국어원 한국어기초사전, CC BY-SA 2.0 KR;
 * scripts/korean/build_dict.py). Хайлтын файл эхний үсгээр хуваагдсан — бичсэн үсгийнх л татагдана.
 */
type MRow = [term: string, id: number, word: string, level: number];
type Detail = [word: string, pos: string, level: number, pron: string, unit: string, senses: [mn: string, def: string, ex: string[]][]];
type Hit = { id: number; word: string; level: number; mn: string; pos?: number };

const MN_ALPHA = "абвгдеёжзийклмноөпрстуүфхцчшщъыьэюя";
const LEVEL = ["", "Анхан", "Дунд", "Ахисан"];
const POS_SHORT = ["", "нэр үг", "үйл үг", "тэмдэг нэр", "дайвар үг", "төлөөний үг", "тооны нэр", "тодотгол үг", "аялга үг", "нөхцөл", "төгсгөл", "дагавар", "хамаарах нэр", "туслах үйл үг", "туслах тэмдэг нэр", ""];
const POS_MN: Record<string, string> = {
  명사: "нэр үг",
  동사: "үйл үг",
  형용사: "тэмдэг нэр",
  부사: "дайвар үг",
  대명사: "төлөөний үг",
  수사: "тооны нэр",
  관형사: "тодотгол үг",
  감탄사: "аялга үг",
  조사: "нөхцөл",
  어미: "төгсгөл",
  접사: "дагавар",
  "의존 명사": "хамаарах нэр",
  "보조 동사": "туслах үйл үг",
  "보조 형용사": "туслах тэмдэг нэр",
};
const SAMPLES = ["학교", "사랑", "먹다", "сургууль", "баярлалаа"];
const RECENT_KEY = "bs-kdict-recent";
function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 10) : [];
  } catch {
    return [];
  }
}
function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 10)));
  } catch {}
}

function rank(level: number): number {
  return level || 9;
}

async function searchKo(q: string): Promise<{ hits: Hit[]; used: string }> {
  const shard = koShard(q);
  if (!shard) return { hits: [], used: q };
  const rows = (await load<KRow[]>(`k/${shard}`)) ?? [];
  for (let len = q.length; len >= 1; len--) {
    const part = q.slice(0, len);
    const found = rows.filter((r) => r[1].startsWith(part));
    if (found.length) {
      found.sort((a, b) => Number(b[1] === part) - Number(a[1] === part) || a[1].length - b[1].length || rank(a[3]) - rank(b[3]));
      return { hits: found.slice(0, 40).map((r) => ({ id: r[0], word: r[1], pos: r[2], level: r[3], mn: r[4] })), used: part };
    }
  }
  return { hits: [], used: q };
}

async function searchMn(q: string): Promise<{ hits: Hit[]; used: string }> {
  const idx = MN_ALPHA.indexOf(q[0]);
  if (idx < 0) return { hits: [], used: q };
  const rows = (await load<MRow[]>(`m/${idx}`)) ?? [];
  const found = rows.filter((r) => r[0].startsWith(q));
  found.sort((a, b) => Number(b[0] === q) - Number(a[0] === q) || rank(a[3]) - rank(b[3]) || a[0].length - b[0].length);
  const seen = new Set<number>();
  const hits: Hit[] = [];
  for (const r of found) {
    if (seen.has(r[1])) continue;
    seen.add(r[1]);
    hits.push({ id: r[1], word: r[2], level: r[3], mn: r[0] });
    if (hits.length >= 40) break;
  }
  return { hits, used: q };
}

function Entry({ hit }: { hit: Hit }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<Detail | null | "loading">(null);
  const toggle = () => {
    setOpen((v) => !v);
    if (!detail) {
      setDetail("loading");
      void load<Record<string, Detail>>(`d/${hit.id % 200}`).then((d) => setDetail(d?.[String(hit.id)] ?? null));
    }
  };
  const full = detail && detail !== "loading" ? detail : null;
  return (
    <li className={s.entry}>
      <button type="button" className={s.entryHead} onClick={toggle} aria-expanded={open}>
        <span className={s.word} lang="ko">
          {hit.word}
        </span>
        <span className={s.meaning}>{hit.mn}</span>
        {hit.level > 0 && <span className={`${s.level} ${s[`lv${hit.level}`]}`}>{LEVEL[hit.level]}</span>}
      </button>
      {open && (
        <div className={s.detail}>
          {detail === "loading" && <p className={s.hint}>Нээж байна…</p>}
          {full && (
            <>
              <p className={s.meta}>
                {POS_MN[full[1]] ?? (hit.pos ? POS_SHORT[hit.pos] : "")}
                {full[3] && (
                  <>
                    {" · дуудлага "}
                    <span lang="ko">[{full[3]}]</span>
                  </>
                )}
              </p>
              <ol className={s.senses}>
                {full[5].map((sense, i) => (
                  <li key={i}>
                    <p className={s.senseMn}>{sense[0]}</p>
                    {sense[1] && <p className={s.senseDef}>{sense[1]}</p>}
                    {sense[2].map((ex) => (
                      <p key={ex} className={s.ex} lang="ko">
                        {ex}
                      </p>
                    ))}
                  </li>
                ))}
              </ol>
            </>
          )}
          <div className={s.entryActions}>
            <SaveWordButton from="search" ko={hit.word} mn={full ? full[5][0]?.[0] || hit.mn : hit.mn} />
            <a className={s.naver} href={naverUrl(hit.word)} target="_blank" rel="noopener noreferrer">
              Naver толиос харах ↗
            </a>
          </div>
        </div>
      )}
    </li>
  );
}

export function KoreanDict({ embedded = false }: { embedded?: boolean }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [used, setUsed] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [draw, setDraw] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const seq = useRef(0);
  useEffect(() => setRecent(readRecent()), []);

  const run = useCallback((raw: string) => {
    const text = raw.trim().toLowerCase();
    const my = ++seq.current;
    if (!text) {
      setHits([]);
      setState("idle");
      return;
    }
    setState("loading");
    const job = koShard(text) ? searchKo(text.replace(/\s+/g, "")) : searchMn(text);
    void job.then((res) => {
      if (my !== seq.current) return;
      setHits(res.hits);
      setUsed(res.used);
      setState("done");
      if (res.hits.length > 0) {
        setRecent((prev) => {
          const next = [text, ...prev.filter((x) => x !== text)].slice(0, 10);
          writeRecent(next);
          return next;
        });
      }
    });
  }, []);

  // Хичээлийн үгийн цонхноос «Толинд дэлгэрэнгүй» дарахад тэр үгээр нээгдэнэ.
  useEffect(() => {
    const pending = takePendingKoreanQuery();
    if (pending) setQ(pending);
    else {
      // Дээд цэсийн хайлтаас: /korean/toli?q=үг
      const fromUrl = new URLSearchParams(window.location.search).get("q");
      if (fromUrl) setQ(fromUrl);
    }
    const onQuery = (event: Event) => {
      const word = (event as CustomEvent<string>).detail;
      if (word) setQ(word);
      takePendingKoreanQuery();
    };
    window.addEventListener(KOREAN_DICT_QUERY_EVENT, onQuery);
    return () => window.removeEventListener(KOREAN_DICT_QUERY_EVENT, onQuery);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => run(q), 180);
    return () => clearTimeout(t);
  }, [q, run]);

  const text = q.trim();
  const latinOnly = text !== "" && !koShard(text) && MN_ALPHA.indexOf(text[0].toLowerCase()) < 0;

  return (
    <div className={embedded ? `${s.dict} ${s.embedded}` : s.dict}>
      <KoreanFontRoot />
      <div className={s.searchRow}>
        <input
          className={s.input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Солонгос эсвэл монгол үг бич"
          aria-label="Толиос хайх үг"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {q && (
          <button type="button" className={s.clear} onClick={() => setQ("")} aria-label="Арилгах">
            ✕
          </button>
        )}
        <button type="button" className={s.drawBtn} onClick={() => setDraw(true)}>
          ✍️ Зурах
        </button>
      </div>

      {state === "idle" && (
        <div className={s.empty}>
          {recent.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[var(--app-muted)]">🕘 Сүүлд хайсан</p>
                <button
                  type="button"
                  className="text-xs font-semibold text-[var(--app-muted)] underline"
                  onClick={() => {
                    setRecent([]);
                    writeRecent([]);
                  }}
                >
                  Арилгах
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {recent.map((r) => (
                  <button key={r} type="button" onClick={() => setQ(r)} className="app-chip" lang="ko" translate="no">
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}
          <MobileCard>
            <p className="text-sm font-semibold text-[var(--app-text)]">Юугаар ч хайж болно:</p>
            <ul className="mt-2 space-y-1 text-sm text-[var(--app-muted)]">
              <li>
                • Солонгосоор — <span lang="ko">학교, 먹다</span>
              </li>
              <li>• Монголоор — сургууль, идэх</li>
              <li>• Үгээ зураад — гар дээрээ солонгос үсэггүй бол «Зурах» дарж хуруугаараа бүтнээр нь бич</li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              {SAMPLES.map((w) => (
                <button key={w} type="button" className="app-chip" lang="ko" translate="no" onClick={() => setQ(w)}>
                  {w}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs font-semibold text-[var(--bs-green-700)]">
              ＋ Олсон үгийнхээ хажуугийн ＋ товчийг дарвал цээжлэх үгсэд чинь нэмэгдэнэ.
            </p>
            <div className="mt-4">
              <KoreanFontPicker sample="한국어" />
            </div>
          </MobileCard>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href="/korean/davtah" className="bs-lvw-entry !mb-0">
              <span>⭐ Миний үгс</span>
              <span className="bs-lvw-entry-sub">Хадгалсан үгээ давтах →</span>
            </Link>
            <Link href="/korean/nom" className="bs-lvw-entry !mb-0">
              <span>📚 Номын үгс</span>
              <span className="bs-lvw-entry-sub">Хичээлээр үзэх →</span>
            </Link>
          </div>
        </div>
      )}
      {state === "loading" && <p className={s.hint}>Хайж байна…</p>}
      {state === "done" && hits.length === 0 && (
        <div className={s.empty}>
          <p className={s.hint}>
            {latinOnly ? "Солонгос эсвэл монгол (кирилл) үсгээр бичээрэй." : `«${text}» гэсэн үг энэ толинд олдсонгүй.`}
          </p>
          {!latinOnly && (
            <a className={s.naver} href={naverUrl(text)} target="_blank" rel="noopener noreferrer">
              Naver толиос хайх ↗
            </a>
          )}
        </div>
      )}
      {state === "done" && hits.length > 0 && (
        <>
          {used !== text.replace(/\s+/g, "").toLowerCase() && (
            <p className={s.hint}>
              Яг таарсан үг алга. «<span lang="ko">{used}</span>»-аар эхэлсэн үгс:
            </p>
          )}
          <ul className={s.list}>
            {hits.map((hit) => (
              <Entry key={`${hit.id}-${hit.mn}`} hit={hit} />
            ))}
          </ul>
        </>
      )}

      <p className={s.source}>
        Эх сурвалж: 국립국어원 «한국어기초사전» (Солонгос-монгол сурагчийн толь), CC BY-SA 2.0 KR лицензтэй. Жишээ өгүүлбэрүүд
        солонгосоор.
      </p>

      <KoreanDrawSheet open={draw} onClose={() => setDraw(false)} onPick={(word) => setQ(word)} />
    </div>
  );
}
