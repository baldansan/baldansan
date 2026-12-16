/**
 * Солонгос хичээлийн асуулт бүрийн эхний хариултыг `question_attempts`-д бичнэ (хятад хичээлийнхтэй нэг хүснэгт,
 * migration 045) — багшийн «анги юун дээр алдаж байна», сурагчийн хуудсанд харагдана.
 * `question_id` нь асуултын бичвэр өөрөө (солонгос асуулт DB-д байхгүй тул), `lesson_id = "ko:<түлхүүр>"`.
 * Нэвтрээгүй хүнд бичихгүй; алдаа гарвал чимээгүй өнгөрнө.
 */
export async function logKoreanAttempt(input: {
  lessonId: string;
  stage: string;
  question: string;
  correct: boolean;
  selected: string;
  answer: string;
}): Promise<void> {
  try {
    const { getAuthenticatedUserId, hasSupabaseConfig } = await import("@/lib/supabase/auth");
    if (!hasSupabaseConfig || !input.question) return;
    const { userId } = await getAuthenticatedUserId();
    if (!userId) return;
    const { supabase } = await import("@/lib/supabase/client");
    if (!supabase) return;
    await supabase.from("question_attempts").insert({
      user_id: userId,
      lesson_id: input.lessonId,
      stage: input.stage,
      question_id: input.question,
      question_type: "korean",
      is_correct: input.correct,
      selected_answer: input.selected.slice(0, 200),
      correct_answer: input.answer.slice(0, 200),
    });
  } catch {
    /* бүртгэл бичигдээгүй ч хичээл үргэлжилнэ */
  }
}
