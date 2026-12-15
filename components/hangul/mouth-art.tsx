import s from "./hangul-play.module.css";

/**
 * Гийгүүлэгч үсэг ямар эрхтний хэлбэрээс гарсныг харуулах энгийн бүдүүвч.
 * Хажуугаас харсан амны хөндий (зүүн тал нь уруул, баруун тал нь хоолой) эсвэл урдаас харсан ам, шүд.
 * Өнгөтэй бүдүүн зураас нь тухайн үсгийн хэлбэр.
 */
export type MouthArtKind =
  | "g" | "n" | "d" | "r" | "m" | "b" | "s" | "j" | "ng"
  | "k" | "t" | "p" | "ch" | "h";

const SIDE = new Set<MouthArtKind>(["g", "n", "d", "r", "k", "t"]);

const LABEL: Record<MouthArtKind, string> = {
  g: "Хэлний уг хоолойг таглаж байна",
  n: "Хэлний үзүүр дээд буйланд хүрч байна",
  d: "Хэл дээд буйланд чанга наалдаж байна",
  r: "Хэл нугарч хөнгөн цохиж байна",
  m: "Нийлсэн уруул, ам",
  b: "Уруулаа нийлүүлээд нээж байна",
  s: "Шүд",
  j: "Шүдний ард хэл хүрч байна",
  ng: "Хоолойн нүх",
  k: "ㄱ дээр зураас нэмсэн, хий гаргана",
  t: "ㄷ дээр зураас нэмсэн, хий гаргана",
  p: "ㅂ-ээс гарсан, хий гаргана",
  ch: "ㅈ дээр зураас нэмсэн, хий гаргана",
  h: "Хоолойноос хий гарна",
};

export function MouthArt({ kind }: { kind: MouthArtKind }) {
  return (
    <svg className={s.art} viewBox="0 0 120 84" role="img" aria-label={LABEL[kind]}>
      {SIDE.has(kind) && (
        <g className={s.artLine}>
          {/* тагнай ба хоолойн арын хана */}
          <path d="M14 30 Q20 12 52 10 Q92 8 104 28 L104 80" />
          {/* дээд уруул, дээд шүд */}
          <path d="M14 30 L8 34" />
          <path d="M18 30 L18 40" />
          {/* эрүү, доод шүд */}
          <path d="M8 50 L14 54 Q24 78 76 78" />
          <path d="M18 54 L18 46" />
        </g>
      )}
      {kind === "n" && <path className={s.artTongue} d="M26 28 L26 66 L84 66" />}
      {kind === "d" && (
        <>
          <path className={s.artTongue} d="M26 28 L26 66 L84 66" />
          <path className={s.artAdd} d="M26 28 L78 28" />
        </>
      )}
      {kind === "r" && <path className={s.artTongue} d="M26 26 L70 26 L70 44 L26 44 L26 66 L84 66" />}
      {kind === "g" && <path className={s.artTongue} d="M34 24 L96 24 L96 74" />}
      {kind === "k" && (
        <>
          <path className={s.artTongue} d="M34 24 L96 24 L96 74" />
          <path className={s.artAdd} d="M40 48 L92 48" />
        </>
      )}
      {kind === "t" && (
        <>
          <path className={s.artTongue} d="M78 26 L26 26 L26 66 L84 66" />
          <path className={s.artAdd} d="M30 46 L78 46" />
        </>
      )}
      {kind === "p" && (
        <>
          <path className={s.artLine} d="M10 42 Q60 -2 110 42 Q60 86 10 42 Z" />
          <path className={s.artTongue} d="M46 24 L46 60 M74 24 L74 60 M36 60 L84 60" />
          <path className={s.artAdd} d="M36 24 L84 24" />
        </>
      )}
      {kind === "ch" && (
        <>
          <path className={s.artLine} d="M30 78 L30 40 Q60 12 90 40 L90 78" />
          <path className={s.artTongue} d="M60 30 L40 74 M60 30 L80 74 M36 30 L84 30" />
          <path className={s.artAdd} d="M48 12 L72 12" />
        </>
      )}
      {kind === "h" && (
        <>
          <path className={s.artLine} d="M34 4 Q40 42 30 80 M86 4 Q80 42 90 80" />
          <circle className={s.artTongue} cx="60" cy="56" r="15" />
          <path className={s.artTongue} d="M40 28 L80 28" />
          <path className={s.artAdd} d="M50 10 L70 10" />
        </>
      )}

      {(kind === "m" || kind === "b") && (
        <>
          {/* урдаас харсан уруул */}
          <path className={s.artLine} d="M10 42 Q60 -2 110 42 Q60 86 10 42 Z" />
          <rect className={s.artTongue} x="38" y="26" width="44" height="34" />
          {kind === "b" && <path className={s.artAdd} d="M38 26 L38 10 M82 26 L82 10" />}
        </>
      )}

      {(kind === "s" || kind === "j") && (
        <>
          {/* урдаас харсан шүд */}
          <path className={s.artLine} d="M30 76 L30 34 Q60 4 90 34 L90 76" />
          <path className={s.artTongue} d="M60 22 L38 70 M60 22 L82 70" />
          {kind === "j" && <path className={s.artAdd} d="M34 22 L86 22" />}
        </>
      )}

      {kind === "ng" && (
        <>
          {/* урдаас харсан хүзүү, дотор нь хоолойн дугуй нүх */}
          <path className={s.artLine} d="M34 4 Q40 42 30 80 M86 4 Q80 42 90 80" />
          <circle className={s.artTongue} cx="60" cy="42" r="17" />
        </>
      )}
    </svg>
  );
}
