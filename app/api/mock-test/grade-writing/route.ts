// app/api/mock-test/grade-writing/route.ts — Бичих хэсгийн AI үнэлгээ.
// POST { questionId, answer } → WritingGradeReply (4 шалгуур, монгол зөвлөгөө, засвар)
// Эссэ (HSK5 №99/100), товчлол 缩写 (HSK6 №101), зургаар өгүүлбэр (HSK4 №96–100).
import { NextResponse } from "next/server";
import { chatComplete, hasAiProvider, parseJsonObject, type ChatMessage } from "@/lib/ai/chat-provider";
import type { WritingGradeReply, WritingGradeCriterion } from "@/lib/mock-test/writing-grade";
import { createServerSupabaseClient, hasServerSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Хэрэглэгч бүр минутад 6 үнэлгээ. */
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 6;
const hits = new Map<string, number[]>();
function rateLimited(userId: string): boolean {
  const now = Date.now();
  const arr = (hits.get(userId) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (arr.length >= RATE_MAX) {
    hits.set(userId, arr);
    return true;
  }
  arr.push(now);
  hits.set(userId, arr);
  if (hits.size > 5000) hits.clear();
  return false;
}

const MAX_ANSWER_CHARS = 2400;
const MAX_STEM_CHARS = 4000;

type QRow = {
  id: string;
  test_id: string;
  q_no: number;
  q_type: string;
  stem: string | null;
  correct_answer: string | null;
  image_url: string | null;
  tags: string[] | null;
  mock_tests: { hsk_level: number; language?: string | null } | { hsk_level: number; language?: string | null }[] | null;
};

type TaskSpec = {
  name_zh: string;
  requirement_zh: string;
  criteria: [string, string, string, string];
};

function taskSpec(qType: string, level: number, tags: string[] = []): TaskSpec {
  const lv = level >= 7 ? "HSK7-9" : `HSK${level}`;
  if (tags.includes("sk.reading.short_answer")) {
    return {
      name_zh: `${lv} 阅读：简答题`,
      requirement_zh:
        "学生读了一篇文章后，用不超过十个字简要回答问题。只看答案是否准确回答了问题（意思与参考答案一致即可，不要求字面相同），不要因为答案短而扣分。答案意思正确 score 应在 85 以上，部分正确 50–70，错误 30 以下。",
      criteria: ["Хариулт зөв эсэх", "Товч, оновчтой", "Дүрэм/ханз", "Асуултад тохирсон"],
    };
  }
  if (tags.includes("sk.translation.mn_zh")) {
    return {
      name_zh: `${lv} 翻译：蒙古语译成汉语`,
      requirement_zh:
        "题目中给出一段蒙古语原文，学生把它翻译成汉语。按译文是否忠实、完整、通顺、用词得体来评分；参考译文只是一种译法，不要求一致。漏译、错译要重扣。",
      criteria: ["Утга үнэн зөв", "Бүрэн (орхигдолгүй)", "Найруулга жигд", "Үг сонголт, дүрэм"],
    };
  }
  if (tags.includes("sk.writing.chart")) {
    return {
      name_zh: `${lv} 写作：图表作文`,
      requirement_zh:
        "学生根据一张图表写一篇200字左右的文章，要描述图表中的主要数据和变化趋势，并作简要分析。图表数据见参考答案。",
      criteria: ["Графикийн тоо баримтыг зөв тайлбарласан", "Дүн шинжилгээ", "Үгийн сан, дүрэм", "Бүтэц (200 орчим ханз)"],
    };
  }
  if (qType === "essay" && level >= 6) {
    return {
      name_zh: `${lv} 写作：命题作文`,
      requirement_zh: "按照题目中的要求（话题、文体、字数）写一篇文章。字数、观点是否明确、论证是否充分、语言是否得体都要评。",
      criteria: ["Сэдэв, үзэл бодол тодорхой", "Үгийн сан", "Дүрэм/өгүүлбэр", "Бүтэц ба уялдаа (шаардсан урт)"],
    };
  }
  if (qType === "summary") {
    return {
      name_zh: "HSK6 书写：缩写",
      requirement_zh:
        "学生读了一篇约1000字的短文，需要在35分钟内把它缩写成约400字的短文，自拟标题，只需复述文章内容，不加入自己的观点。",
      criteria: ["Агуулга (гол санаа бүрэн, 400 орчим үг)", "Үгийн сан", "Дүрэм/өгүүлбэр", "Бүтэц ба гарчиг"],
    };
  }
  if (qType === "essay_picture") {
    return {
      name_zh: `HSK${level} 书写：看图写短文`,
      requirement_zh: "学生看一张图片，写一篇80字左右的短文，内容必须与图片相关。",
      criteria: ["Агуулга (зурагтай холбоотой, 80 орчим үг)", "Үгийн сан", "Дүрэм/өгүүлбэр", "Уялдаа холбоо"],
    };
  }
  if (qType === "picture_sentence") {
    return {
      name_zh: `HSK${level} 书写：看图用词造句`,
      requirement_zh: "学生看一张图片和一个给定的词语，用这个词语写一个与图片相关的句子。",
      criteria: ["Өгсөн үгийг зөв хэрэглэсэн", "Зурагтай тохирсон", "Дүрэм", "Байгалийн хэллэг"],
    };
  }
  return {
    name_zh: `HSK${level} 书写：用词写短文`,
    requirement_zh: "学生用给出的5个词语写一篇80字左右的短文，5个词都必须用到。",
    criteria: ["Өгсөн 5 үгийг бүгдийг зөв хэрэглэсэн", "Үгийн сан", "Дүрэм/өгүүлбэр", "Агуулга ба уялдаа (80 орчим үг)"],
  };
}

/** TOPIK II 쓰기 51–54: асуултын дугаараар даалгаврын төрөл. */
function topikTaskSpec(qNo: number): TaskSpec & { max: number } {
  if (qNo <= 52) {
    return {
      max: 10,
      name_zh: `TOPIK II 쓰기 ${qNo}번 (빈칸에 알맞은 말 쓰기)`,
      requirement_zh:
        "학생은 짧은 글(안내문·메모·설명문)의 ㉠, ㉡ 빈칸에 문맥에 맞는 문장을 한 문장씩 써 넣는다. 각 빈칸 5점, 총 10점. 내용이 문맥에 맞는가, 앞뒤 문장과 자연스럽게 이어지는가, 문법·격식(존댓말/문체 통일)이 맞는가를 본다. 모범 답안과 뜻이 같으면 표현이 달라도 만점 가능.",
      criteria: ["㉠ агуулга, уялдаа", "㉡ агуулга, уялдаа", "Дүрэм, үг сонголт", "Найруулгын хэв маяг (문체)"],
    };
  }
  if (qNo === 53) {
    return {
      max: 30,
      name_zh: "TOPIK II 쓰기 53번 (자료를 설명하는 글, 200–300자)",
      requirement_zh:
        "학생은 제시된 도표·그래프·자료를 보고 200~300자의 설명문을 쓴다. 채점 기준: ① 내용 및 과제 수행(자료의 수치·변화·원인/전망을 빠짐없이 설명했는가) ② 글의 전개 구조(도입-전개-마무리, 논리적 연결) ③ 언어 사용(어휘·문법의 다양성과 정확성, 문어체 '-다' 종결). 분량 미달·초과, 구어체 사용은 감점.",
      criteria: ["Агуулга, даалгаврын гүйцэтгэл", "Бүтэц, уялдаа", "Үгийн сан, дүрэм", "Бичгийн хэв маяг, урт (200–300자)"],
    };
  }
  return {
    max: 50,
    name_zh: "TOPIK II 쓰기 54번 (주제에 대한 논술문, 600–700자)",
    requirement_zh:
      "학생은 제시된 주제와 2~3개의 질문에 따라 600~700자의 논술문을 쓴다. 채점 기준: ① 내용 및 과제 수행(주제에 맞게 모든 질문에 답했는가, 근거가 구체적인가) ② 글의 전개 구조(서론-본론-결론, 단락 구성, 담화 표지) ③ 언어 사용(고급 어휘·문법, 정확성, 문어체). 분량 미달·주제 이탈은 크게 감점.",
    criteria: ["Агуулга, даалгаврын гүйцэтгэл", "Бүтэц (서론-본론-결론)", "Үгийн сан, дүрэм (ахисан түвшин)", "Бичгийн хэв маяг, урт (600–700자)"],
  };
}

function clampInt(v: unknown, lo: number, hi: number, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(hi, Math.max(lo, Math.round(n)));
}

export async function GET() {
  return NextResponse.json({ ai: hasAiProvider() });
}

export async function POST(request: Request) {
  if (!hasAiProvider()) {
    return NextResponse.json({ ok: false, fallback: true, message: "AI үнэлгээ тохируулаагүй." }, { status: 503 });
  }
  if (!hasServerSupabaseConfig) {
    return NextResponse.json({ ok: false, message: "Supabase тохируулагдаагүй." }, { status: 503 });
  }
  const client = await createServerSupabaseClient();
  const { data: auth } = (await client?.auth.getUser()) ?? { data: { user: null } };
  const userId = auth.user?.id;
  if (!userId || !client) {
    return NextResponse.json({ ok: false, message: "Нэвтэрсэн байх шаардлагатай." }, { status: 401 });
  }
  if (rateLimited(userId)) {
    return NextResponse.json({ ok: false, message: "Хэт олон хүсэлт — 1 минут хүлээгээрэй." }, { status: 429 });
  }

  let body: { questionId?: string; answer?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Буруу хүсэлт." }, { status: 400 });
  }
  const questionId = String(body.questionId ?? "").trim();
  const answer = String(body.answer ?? "").trim().slice(0, MAX_ANSWER_CHARS);
  if (!questionId || answer.length < 2) {
    return NextResponse.json({ ok: false, message: "Хариулт хоосон байна." }, { status: 400 });
  }

  const { data: q, error } = await client
    .from("mock_test_questions")
    .select("id, test_id, q_no, q_type, stem, correct_answer, image_url, tags, mock_tests(hsk_level, language)")
    .eq("id", questionId)
    .maybeSingle<QRow>();
  if (error || !q) {
    return NextResponse.json({ ok: false, message: "Асуулт олдсонгүй." }, { status: 404 });
  }
  const mt = Array.isArray(q.mock_tests) ? q.mock_tests[0] : q.mock_tests;
  const level = Number(mt?.hsk_level ?? 5);
  const isTopik = mt?.language === "ko" || /^K[12]\d{4}/.test(q.test_id);
  const spec = isTopik ? topikTaskSpec(q.q_no) : taskSpec(q.q_type, level, Array.isArray(q.tags) ? q.tags : []);

  const system = isTopik ? [
    "당신은 경험 많은 TOPIK II 쓰기 채점관이며 몽골어(키릴 문자)에도 능통합니다. 몽골 학생의 답안을 채점하고 몽골어로 강평합니다.",
    `문항: ${spec.name_zh}. 요구 사항: ${spec.requirement_zh}`,
    "채점 규칙: 네 가지 기준 각각 1–5점(5가 최고), 총점 score는 0–100 (TOPIK 채점 척도를 100점으로 환산; 60점 이상이면 합격 수준). 분량 심각 미달이나 주제 이탈은 크게 감점.",
    "corrections: 학생 답안의 구체적 오류(맞춤법, 띄어쓰기, 조사, 어미, 문법, 어휘 선택, 문체 불일치)를 나열. 각 항목에 원문 조각 wrong, 수정 right, 몽골어 설명 why_mn. 최대 8개, 오류가 없으면 빈 배열.",
    "improved_zh: 학생의 원래 뜻과 문장을 최대한 살려서 고친 한국어 전문 (완전히 다른 글로 다시 쓰지 말 것).",
    "advice_mn: 몽골어로 2–4문장의 구체적 조언 — 다음에 어떻게 더 잘 쓸지. 부드럽고 격려하는 어조.",
    "모든 *_mn 필드는 몽골어 키릴 문자만 사용 (라틴 전사 금지, 한국어 예시 단어는 그대로 둬도 됨).",
    "오직 JSON 객체 하나만 출력하고 다른 텍스트는 쓰지 말 것:",
    `{"score":0-100,"word_count":정수,"criteria":[{"name_mn":"${spec.criteria[0]}","score":1-5,"comment_mn":"…"},{"name_mn":"${spec.criteria[1]}","score":1-5,"comment_mn":"…"},{"name_mn":"${spec.criteria[2]}","score":1-5,"comment_mn":"…"},{"name_mn":"${spec.criteria[3]}","score":1-5,"comment_mn":"…"}],"corrections":[{"wrong":"…","right":"…","why_mn":"…"}],"improved_zh":"…","advice_mn":"…"}`,
  ].join("\n") : [
    "你是一位经验丰富的 HSK 书写阅卷老师，同时精通蒙古语（西里尔文）。你要给一位蒙古学生的作文打分并用蒙古语讲评。",
    `题型：${spec.name_zh}。要求：${spec.requirement_zh}`,
    "评分规则：四项标准各 1–5 分（5 最好），总分 score 0–100 按 HSK 阅卷尺度（60 分为及格线）。字数严重不足或完全跑题要重扣。",
    "corrections 列出学生作文里的具体错误（错别字、搭配、语法、标点），每条给出原句片段 wrong、改正 right、用蒙古语说明 why_mn，最多 8 条，没有错误则为空数组。",
    "improved_zh：在尽量保留学生原意和原句的基础上改好的全文（不要重写成完全不同的文章）。",
    "advice_mn：用蒙古语写 2–4 句具体建议——下次怎么写得更好。语气温和、鼓励。",
    "所有 *_mn 字段只用蒙古语西里尔文，不要用拉丁转写，不要夹杂汉语解释（汉语例词可以保留）。",
    "严格只输出一个 JSON 对象，不要其他文字：",
    `{"score":0-100,"word_count":整数,"criteria":[{"name_mn":"${spec.criteria[0]}","score":1-5,"comment_mn":"…"},{"name_mn":"${spec.criteria[1]}","score":1-5,"comment_mn":"…"},{"name_mn":"${spec.criteria[2]}","score":1-5,"comment_mn":"…"},{"name_mn":"${spec.criteria[3]}","score":1-5,"comment_mn":"…"}],"corrections":[{"wrong":"…","right":"…","why_mn":"…"}],"improved_zh":"…","advice_mn":"…"}`,
  ].join("\n");

  const userParts: string[] = [];
  if (isTopik) {
    if (q.stem) userParts.push(`【문제】\n${q.stem.slice(0, MAX_STEM_CHARS)}`);
    if (q.image_url && !q.stem) userParts.push("【문제】자료(도표)를 보고 쓰기 (그림 생략).");
    if (q.correct_answer) userParts.push(`【모범 답안 (참고용, 학생 답안과 같을 필요 없음)】\n${q.correct_answer.slice(0, 1500)}`);
    userParts.push(`【학생 답안】\n${answer}`);
  } else {
    if (q.stem) userParts.push(`【题目】\n${q.stem.slice(0, MAX_STEM_CHARS)}`);
    if (q.image_url && !q.stem) userParts.push("【题目】看图写作（图片略）。");
    if (q.correct_answer && q.q_type === "summary") {
      userParts.push(`【参考缩写（仅供对照要点，不要求学生一致）】\n${q.correct_answer.slice(0, 900)}`);
    } else if (q.correct_answer) {
      userParts.push(`【参考答案】\n${q.correct_answer.slice(0, 900)}`);
    }
    userParts.push(`【学生作文】\n${answer}`);
  }

  const messages: ChatMessage[] = [
    { role: "system", content: system },
    { role: "user", content: userParts.join("\n\n") },
  ];

  const result = await chatComplete(messages, { json: true, temperature: 0.3, maxTokens: 1400, timeoutMs: 40_000 });
  if (!result.ok) {
    return NextResponse.json({ ok: false, message: result.error }, { status: result.status === 503 ? 503 : 502 });
  }
  const parsed = parseJsonObject<Record<string, unknown>>(result.content);
  if (!parsed) {
    return NextResponse.json({ ok: false, message: "AI хариу уншигдсангүй." }, { status: 502 });
  }

  const rawCriteria = Array.isArray(parsed.criteria) ? (parsed.criteria as Record<string, unknown>[]) : [];
  const criteria: WritingGradeCriterion[] = spec.criteria.map((name, i) => {
    const c = rawCriteria[i] ?? {};
    return {
      name_mn: typeof c.name_mn === "string" && c.name_mn.trim() ? c.name_mn.trim() : name,
      score: clampInt(c.score, 1, 5, 3),
      comment_mn: typeof c.comment_mn === "string" ? c.comment_mn.trim() : "",
    };
  });
  const rawCorr = Array.isArray(parsed.corrections) ? (parsed.corrections as Record<string, unknown>[]) : [];
  const corrections = rawCorr
    .filter((c) => typeof c.wrong === "string" && typeof c.right === "string")
    .slice(0, 8)
    .map((c) => ({
      wrong: String(c.wrong).trim(),
      right: String(c.right).trim(),
      why_mn: typeof c.why_mn === "string" ? c.why_mn.trim() : "",
    }));

  const score = clampInt(parsed.score, 0, 100, 50);
  const reply: WritingGradeReply = {
    score,
    passed: score >= 60,
    wordCount: clampInt(parsed.word_count, 0, 5000, answer.replace(/\s/g, "").length),
    criteria,
    corrections,
    improvedZh: typeof parsed.improved_zh === "string" ? parsed.improved_zh.trim() : "",
    adviceMn: typeof parsed.advice_mn === "string" ? parsed.advice_mn.trim() : "",
    model: result.model,
  };
  return NextResponse.json({ ok: true, reply });
}
