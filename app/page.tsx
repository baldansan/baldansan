import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** App home: бүртгэлд хадгалсан сурах хэлээр нь (user_metadata.study_lang) солонгос эсвэл хятад нүүр рүү. */
export default async function RootPage() {
  let korean = false;
  try {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      korean = data.user?.user_metadata?.study_lang === "ko";
    }
  } catch {
    korean = false;
  }
  redirect(korean ? "/korean" : "/home");
}
