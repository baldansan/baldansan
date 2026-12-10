/**
 * Өгүүлбэр эвлүүлэх дасгалд номын түлхүүрээс өөр ч гэсэн зөв хятад өгүүлбэр болдог дараалал.
 * Сурагчдын бодит хариунаас (question_attempts, 2026-12-10) түүж, нэг бүрчлэн шалгаж нэмсэн.
 * Түлхүүр, хувилбар хоёулаа цэг тэмдэг, зайгүй хэлбэрээр хадгалагдана.
 */
const strip = (s: string) =>
  String(s).replace(/[\s。，、！？!?,.;；：:""''“”‘’「」『』（）()]/g, "");

const RAW: Record<string, string[]> = {
  "靠在我肩膀上睡一会儿吧": ["我靠在肩膀上睡一会儿吧"],
  "他们从来没为任何事吵过架": ["他们为任何事从来没吵过架"],
  "我弟弟上了飞机就睡觉": ["我弟弟上飞机就睡觉了"],
  "我写完了作业就出去玩儿": ["我作业写完了就出去玩儿"],
  "她并不想入住这个小区": ["这个小区她并不想入住"],
  "评委们等得有些不耐烦": ["评委们有些等得不耐烦"],
};

const ALT = new Map<string, Set<string>>(
  Object.entries(RAW).map(([k, v]) => [strip(k), new Set(v.map(strip))])
);

/** built нь түлхүүртэй яг таарах, эсвэл зөвшөөрөгдсөн өөр дараалал мөн үү. */
export function isAcceptedSentenceOrder(built: string, answer: string): boolean {
  const b = strip(built);
  const a = strip(answer);
  if (!b || !a) return false;
  if (b === a) return true;
  return ALT.get(a)?.has(b) ?? false;
}
