"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { lookupKoreanWord, naverUrl, openKoreanDictWith, type KoreanHit } from "./korean-lookup";
import { SaveWordButton } from "./practice/save-word-button";
import s from "./korean-word-tap.module.css";

/**
 * Солонгос өгүүлбэрийн үг дээр дарахад утга нь яг доор нь гарна (хятад хичээлийн үгийн цонхтой адил).
 * Эхлээд хичээлийн өөрийн үгсээс, дараа нь толиос хайна; нөхцөл, хувирал авсан үгийн үндсэн хэлбэрийг олно.
 */
const POS = ["", "нэр үг", "үйл үг", "тэмдэг нэр", "дайвар үг", "төлөөний үг", "тооны нэр", "тодотгол үг", "аялга үг", "нөхцөл", "төгсгөл", "дагавар", "хамаарах нэр", "туслах үйл үг", "туслах тэмдэг нэр", ""];
const LEVEL = ["", "Анхан", "Дунд", "Ахисан"];

const GlossaryContext = createContext<Map<string, string> | undefined>(undefined);

/** Хичээлийн өөрийн үгс (үг → монгол утга). Дотор нь байгаа KoTap эхлээд эндээс хайна. */
export function KoreanGlossary({ words, children }: { words: Map<string, string>; children: ReactNode }) {
  return <GlossaryContext.Provider value={words}>{children}</GlossaryContext.Provider>;
}

type Open = { token: string; rect: DOMRect };

function Popover({ open, context, onClose }: { open: Open; context?: string; onClose: () => void }) {
  const glossary = useContext(GlossaryContext);
  const ref = useRef<HTMLDivElement>(null);
  const [hit, setHit] = useState<KoreanHit | null | "loading">("loading");
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number }>({ top: open.rect.bottom + 8, left: 8, width: 320 });

  useEffect(() => {
    let alive = true;
    setHit("loading");
    void lookupKoreanWord(open.token, glossary, context).then((res) => {
      if (alive) setHit(res);
    });
    return () => {
      alive = false;
    };
  }, [open.token, glossary, context]);

  useLayoutEffect(() => {
    const width = Math.min(340, window.innerWidth - 16);
    const height = ref.current?.offsetHeight ?? 150;
    const center = open.rect.left + open.rect.width / 2;
    const left = Math.min(Math.max(8, center - width / 2), window.innerWidth - width - 8);
    const below = window.innerHeight - open.rect.bottom - 8;
    if (below >= height || below >= open.rect.top) setPos({ top: open.rect.bottom + 8, left, width });
    else setPos({ bottom: window.innerHeight - open.rect.top + 8, left, width });
  }, [open.rect, hit]);

  const clean = Array.from(open.token)
    .filter((ch) => ch >= "가" && ch <= "힣")
    .join("");
  const found = hit && hit !== "loading" ? hit : null;

  return createPortal(
    <>
      <div className={s.backdrop} onClick={onClose} aria-hidden />
      <div ref={ref} className={s.pop} style={pos} role="dialog" aria-label={`${clean} — үгийн утга`}>
        <p className={s.head}>
          <span className={s.word} lang="ko">
            {found ? found.head : clean}
          </span>
          {found && found.head !== clean && (
            <span className={s.from} lang="ko">
              ← {clean}
            </span>
          )}
          {found && found.level > 0 && <span className={`${s.level} ${s[`lv${found.level}`]}`}>{LEVEL[found.level]}</span>}
        </p>
        {hit === "loading" && <p className={s.muted}>Хайж байна…</p>}
        {found && (
          <>
            <p className={s.mn}>{found.mn}</p>
            {POS[found.pos] && <p className={s.muted}>{POS[found.pos]}</p>}
            {found.approx && <p className={s.warn}>Яг энэ үг толинд алга. Ойролцоо үгийг үзүүлэв.</p>}
            {found.alts && found.alts.length > 0 && (
              <div className={s.alts}>
                <p className={s.altsTitle}>Өгүүлбэрээсээ хамаараад энэ үг ч байж болно:</p>
                {found.alts.map((alt) => (
                  <p key={alt.head} className={s.alt}>
                    <span lang="ko" className={s.altWord}>
                      {alt.head}
                    </span>{" "}
                    {alt.mn}
                  </p>
                ))}
              </div>
            )}
          </>
        )}
        {hit === null && <p className={s.muted}>Энэ үг толинд олдсонгүй.</p>}
        {found && !found.approx && (
          <p className={s.save}>
            <SaveWordButton ko={found.head} mn={found.mn} />
          </p>
        )}
        <div className={s.actions}>
          {found && found.id > 0 && (
            <button
              type="button"
              className={s.btn}
              onClick={() => {
                openKoreanDictWith(found.head);
                onClose();
              }}
            >
              📖 Дэлгэрэнгүй
            </button>
          )}
          <a className={s.btn} href={naverUrl(found ? found.head : clean)} target="_blank" rel="noopener noreferrer">
            Naver ↗
          </a>
        </div>
      </div>
    </>,
    document.body
  );
}

/**
 * Солонгос бичвэрийг үг үгээр нь дарж болдог болгоно.
 * `context` — тэр мөрийн монгол орчуулга: ижил бичлэгтэй хоёр үгээс (들다 / 듣다) зөвийг нь сонгоход хэрэглэнэ.
 */
export function KoTap({ text, context }: { text: string; context?: string }) {
  const [open, setOpen] = useState<Open | null>(null);
  const tokens = text.split(/(\s+)/);
  return (
    <>
      {tokens.map((token, i) =>
        /[가-힣]/.test(token) ? (
          <span
            key={i}
            role="button"
            tabIndex={0}
            className={open?.token === token ? `${s.tok} ${s.tokOn}` : s.tok}
            onClick={(event) => {
              event.stopPropagation();
              setOpen({ token, rect: event.currentTarget.getBoundingClientRect() });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.stopPropagation();
                setOpen({ token, rect: event.currentTarget.getBoundingClientRect() });
              }
            }}
          >
            {token}
          </span>
        ) : (
          token
        )
      )}
      {open && <Popover open={open} context={context} onClose={() => setOpen(null)} />}
    </>
  );
}
