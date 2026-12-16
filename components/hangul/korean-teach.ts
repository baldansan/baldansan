/**
 * «Тэмээ багшийн хичээл» (солонгос): үгийг үе үеэр нь задалж, монгол дөхөлт дуудлага ба
 * дуудлагын тогтмол дүрмийг (шилжих, ㅎ, хамрын авиа, чангарах г.м.) тооцоолно.
 * Зөвхөн үл хамаарах зүйлгүй шахам, тогтмол дүрмүүд. Эргэлзээтэй үгэнд (SKIP) дүрэм хэлэхгүй.
 * Монгол дөхөлт нь Хангылын хичээлийн тайлбартай адил: ㅓ «о», ㅗ «у», ㅜ «ү», ㅡ «ө».
 */
const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
const JUNG = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
const JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

const CHO_MN: Record<string, string> = {
  ㄱ: "г", ㄲ: "гг", ㄴ: "н", ㄷ: "д", ㄸ: "дд", ㄹ: "р", ㅁ: "м", ㅂ: "б", ㅃ: "бб", ㅅ: "с", ㅆ: "сс",
  ㅇ: "", ㅈ: "ж", ㅉ: "жж", ㅊ: "ч", ㅋ: "к", ㅌ: "т", ㅍ: "п", ㅎ: "х",
};
const JUNG_MN: Record<string, string> = {
  ㅏ: "а", ㅐ: "э", ㅑ: "я", ㅒ: "е", ㅓ: "о", ㅔ: "э", ㅕ: "ё", ㅖ: "е", ㅗ: "у", ㅘ: "уа", ㅙ: "уэ", ㅚ: "уэ",
  ㅛ: "ю", ㅜ: "ү", ㅝ: "үо", ㅞ: "үэ", ㅟ: "үи", ㅠ: "ю", ㅡ: "ө", ㅢ: "өи", ㅣ: "и",
};
const JONG_MN: Record<string, string> = { ㄱ: "г", ㄴ: "н", ㄷ: "д", ㄹ: "л", ㅁ: "м", ㅂ: "б", ㅇ: "н" };

/** Дэвсгэр гийгүүлэгчийн үгийн эцэст дуугарах 7 авиа. */
const REP: Record<string, string> = {
  ㄱ: "ㄱ", ㅋ: "ㄱ", ㄲ: "ㄱ", ㄳ: "ㄱ", ㄺ: "ㄱ",
  ㄴ: "ㄴ", ㄵ: "ㄴ", ㄶ: "ㄴ",
  ㄷ: "ㄷ", ㅅ: "ㄷ", ㅆ: "ㄷ", ㅈ: "ㄷ", ㅊ: "ㄷ", ㅌ: "ㄷ", ㅎ: "ㄷ",
  ㄹ: "ㄹ", ㄼ: "ㄹ", ㄽ: "ㄹ", ㄾ: "ㄹ", ㅀ: "ㄹ",
  ㅁ: "ㅁ", ㄻ: "ㅁ",
  ㅂ: "ㅂ", ㅍ: "ㅂ", ㅄ: "ㅂ", ㄿ: "ㅂ",
  ㅇ: "ㅇ",
};
/** Давхар дэвсгэр эгшгийн өмнө: [үлдэх, шилжих]. */
const SPLIT: Record<string, [string, string]> = {
  ㄳ: ["ㄱ", "ㅆ"], ㄵ: ["ㄴ", "ㅈ"], ㄺ: ["ㄹ", "ㄱ"], ㄻ: ["ㄹ", "ㅁ"], ㄼ: ["ㄹ", "ㅂ"],
  ㄽ: ["ㄹ", "ㅆ"], ㄾ: ["ㄹ", "ㅌ"], ㄿ: ["ㄹ", "ㅍ"], ㅄ: ["ㅂ", "ㅆ"],
};
const ASPIRATE: Record<string, string> = { ㄱ: "ㅋ", ㄷ: "ㅌ", ㅂ: "ㅍ", ㅈ: "ㅊ" };
const TENSE: Record<string, string> = { ㄱ: "ㄲ", ㄷ: "ㄸ", ㅂ: "ㅃ", ㅅ: "ㅆ", ㅈ: "ㅉ" };
const NASAL: Record<string, string> = { ㄱ: "ㅇ", ㄷ: "ㄴ", ㅂ: "ㅁ" };

/** Нийлмэл үгэнд ㄴ нэмэгддэг, эсвэл шилжилт өөр явдаг: эдгээрт дүрэм тооцохгүй. */
const SKIP = ["맛없", "꽃잎", "깻잎", "나뭇잎", "색연필", "첫인상", "담요", "식용유", "한여름", "서울역", "철역", "값어치", "헛웃", "옷 안", "할 일", "볼일", "물약", "알약", "눈요기", "꽃 위", "늦여름", "앞일", "집안일", "한국 요리"];

type Syl = { cho: string; jung: string; jong: string } | null;
const split = (ch: string): Syl => {
  const c = ch.charCodeAt(0) - 0xac00;
  if (c < 0 || c > 11171) return null;
  return { cho: CHO[Math.floor(c / 588)], jung: JUNG[Math.floor((c % 588) / 28)], jong: JONG[c % 28] };
};
const join = (s: NonNullable<Syl>) =>
  String.fromCharCode(0xac00 + CHO.indexOf(s.cho) * 588 + JUNG.indexOf(s.jung) * 28 + JONG.indexOf(s.jong));

export type TeachRule = { kind: "move" | "h" | "nasal" | "liquid" | "tense" | "palatal" | "final"; from: string; to: string; text: string };
export type TeachSyl = { ko: string; mn: string; changed: boolean };
export type TeachWord = { syls: TeachSyl[]; said: string; rules: TeachRule[] };

const RULE_TEXT: Record<TeachRule["kind"], string> = {
  move: "Дэвсгэр гийгүүлэгчийн ард эгшиг ирвэл тэр гийгүүлэгч дараагийн үе рүү шилжиж дуугарна.",
  h: "ㅎ эгшгийн өмнө дуугарахгүй; ㄱ, ㄷ, ㅂ, ㅈ-тэй таарвал нийлээд хийтэй ㅋ, ㅌ, ㅍ, ㅊ болно.",
  nasal: "ㄴ, ㅁ-ийн өмнөх дэвсгэр ㄱ, ㄷ, ㅂ нь амархан хэлэгдэхийн тулд хамрын ㅇ, ㄴ, ㅁ болж дуугарна.",
  liquid: "ㄴ ба ㄹ зэрэгцвэл хоёулаа ㄹ болж «лл» гэж дуугарна.",
  tense: "Дэвсгэр ㄱ, ㄷ, ㅂ-ийн ард ирсэн ㄱ, ㄷ, ㅂ, ㅅ, ㅈ чангарч ㄲ, ㄸ, ㅃ, ㅆ, ㅉ болно.",
  palatal: "Дэвсгэр ㄷ, ㅌ-ийн ард 이 ирвэл ㅈ, ㅊ болж дуугарна.",
  final: "Үгийн эцэст дэвсгэр гийгүүлэгч зөвхөн 7 авиагаар (ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅇ) дуугарна.",
};

/** Нэг үеийн монгол дөхөлт (уншсан хэлбэрээс). */
function sylMn(s: NonNullable<Syl>, prevJong: string): string {
  const soft = "ㅣㅑㅕㅛㅠㅖㅒㅟ".includes(s.jung);
  let cho = CHO_MN[s.cho] ?? "";
  if (s.cho === "ㅅ" && soft) cho = "ш";
  if (s.cho === "ㅆ" && soft) cho = "шш";
  if (s.cho === "ㄹ" && prevJong === "ㄹ") cho = "л";
  return cho + (JUNG_MN[s.jung] ?? "") + (s.jong ? (JONG_MN[REP[s.jong] ?? s.jong] ?? "") : "");
}

/** Үг / богино хэллэгийг задална. Солонгос үсэг биш тэмдэгтийг хэвээр үлдээнэ. */
export function teachWord(text: string): TeachWord {
  const chars = [...text];
  const src = chars.map(split);
  const out = src.map((s) => (s ? { ...s } : null));
  const rules: TeachRule[] = [];
  const skip = SKIP.some((w) => text.includes(w));
  const add = (kind: TeachRule["kind"], i: number) => {
    const from = chars[i] + chars[i + 1];
    const to = join(out[i]!) + join(out[i + 1]!);
    if (from !== to && !rules.some((r) => r.kind === kind && r.from === from)) rules.push({ kind, from, to, text: RULE_TEXT[kind] });
  };
  if (!skip) {
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      const b = out[i + 1];
      if (!a || !a.jong) continue;
      if (!b) {
        // үгийн (хэсгийн) эцэс
        const rep = REP[a.jong] ?? a.jong;
        if (rep !== a.jong) {
          const from = chars[i];
          a.jong = rep;
          const to = join(a);
          if (!rules.some((r) => r.kind === "final" && r.from === from)) rules.push({ kind: "final", from, to, text: RULE_TEXT.final });
        }
        continue;
      }
      const J = a.jong;
      if (b.cho === "ㅇ") {
        if (J === "ㅇ") continue;
        if (J === "ㅎ") {
          a.jong = "";
          add("h", i);
        } else if (J === "ㄶ" || J === "ㅀ") {
          a.jong = "";
          b.cho = J === "ㄶ" ? "ㄴ" : "ㄹ";
          add("h", i);
        } else if ((J === "ㄷ" || J === "ㅌ") && b.jung === "ㅣ") {
          a.jong = "";
          b.cho = J === "ㄷ" ? "ㅈ" : "ㅊ";
          add("palatal", i);
        } else if (SPLIT[J]) {
          a.jong = SPLIT[J][0];
          b.cho = SPLIT[J][1];
          add("move", i);
        } else {
          a.jong = "";
          b.cho = J;
          add("move", i);
        }
        continue;
      }
      // гийгүүлэгчээр эхэлсэн үе
      if ((J === "ㅎ" || J === "ㄶ" || J === "ㅀ") && (ASPIRATE[b.cho] || b.cho === "ㅅ" || b.cho === "ㄴ")) {
        const rest = J === "ㅎ" ? "" : J === "ㄶ" ? "ㄴ" : "ㄹ";
        if (b.cho === "ㄴ") {
          a.jong = J === "ㅎ" ? "ㄴ" : rest;
          if (a.jong === "ㄹ") b.cho = "ㄹ";
          add(J === "ㅀ" ? "liquid" : "nasal", i);
        } else {
          a.jong = rest;
          b.cho = ASPIRATE[b.cho] ?? "ㅆ";
          add("h", i);
        }
        continue;
      }
      if (b.cho === "ㅎ") {
        const single: Record<string, [string, string]> = {
          ㄱ: ["", "ㅋ"], ㄷ: ["", "ㅌ"], ㅂ: ["", "ㅍ"], ㅈ: ["", "ㅊ"], ㅅ: ["", "ㅌ"], ㅊ: ["", "ㅌ"], ㅌ: ["", "ㅌ"],
          ㄵ: ["ㄴ", "ㅊ"], ㄺ: ["ㄹ", "ㅋ"], ㄼ: ["ㄹ", "ㅍ"],
        };
        if (single[J]) {
          a.jong = single[J][0];
          b.cho = single[J][1];
          add("h", i);
        }
        continue;
      }
      const rep = REP[J] ?? J;
      const stemTense = J === "ㄵ" || J === "ㄻ" || J === "ㄼ" || J === "ㄾ";
      if (NASAL[rep] && (b.cho === "ㄴ" || b.cho === "ㅁ")) {
        a.jong = NASAL[rep];
        add("nasal", i);
      } else if ((rep === "ㄱ" || rep === "ㅂ") && b.cho === "ㄹ") {
        a.jong = NASAL[rep];
        b.cho = "ㄴ";
        add("nasal", i);
      } else if ((rep === "ㅁ" || rep === "ㅇ") && b.cho === "ㄹ") {
        a.jong = rep;
        b.cho = "ㄴ";
        add("nasal", i);
      } else if ((rep === "ㄴ" && b.cho === "ㄹ") || (rep === "ㄹ" && b.cho === "ㄴ")) {
        a.jong = "ㄹ";
        b.cho = "ㄹ";
        add("liquid", i);
      } else if ((NASAL[rep] || stemTense) && TENSE[b.cho]) {
        a.jong = rep;
        b.cho = TENSE[b.cho];
        add("tense", i);
      } else if (rep !== J) {
        a.jong = rep;
      }
    }
  }
  const syls: TeachSyl[] = [];
  let said = "";
  out.forEach((s, i) => {
    if (!s) {
      said += chars[i];
      if (chars[i].trim()) syls.push({ ko: chars[i], mn: "", changed: false });
      else syls.push({ ko: " ", mn: "", changed: false });
      return;
    }
    const spoken = join(s);
    said += spoken;
    const prev = out[i - 1];
    syls.push({ ko: chars[i], mn: sylMn(s, prev?.jong ?? ""), changed: spoken !== chars[i] });
  });
  return { syls, said, rules };
}

/** Үгийн үндэс (жишээ өгүүлбэр хайхад): 하다/이다/다 төгсгөлийг авна. */
export function teachStem(word: string): string {
  const w = word.trim();
  if (w.includes(" ")) return w.replace(/(하다|되다|이다|다)$/, "");
  if (w.length > 2 && /(하다|되다|이다)$/.test(w)) return w.slice(0, -2);
  if (w.length > 1 && w.endsWith("다")) return w.slice(0, -1);
  return w;
}
