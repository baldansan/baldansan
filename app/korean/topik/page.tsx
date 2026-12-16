import type { Metadata } from "next";
import { TopikMaterial } from "@/components/topik/topik-material";
import { fetchMockTestsCached } from "@/lib/supabase/mock-tests-server";
import { describeTopikId } from "@/lib/mock-test/test-lang";
import type { TopikSkill, TopikTestLite } from "@/lib/topik/material";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "TOPIK II материал — Бөөндөө Сурцгаая",
  description: "Жинхэнэ TOPIK II шалгалтын асуултыг унших, сонсох, бичих гэж ангилан төрлөөр нь ажиллана.",
};

const SKILLS: TopikSkill[] = ["listening", "reading", "writing"];

export default async function TopikMaterialPage() {
  const rows = await fetchMockTestsCached();
  const tests: TopikTestLite[] = rows
    .filter((t) => t.language === "ko" && t.is_active !== false)
    .flatMap((t) => {
      const meta = describeTopikId(t.id);
      if (!meta || meta.level !== 2) return [];
      const skills = SKILLS.filter((skill) => t.sections.some((sec) => sec.skill === skill));
      return [{ id: t.id, round: meta.round, skills }];
    })
    .sort((a, b) => b.round - a.round);
  return <TopikMaterial tests={tests} />;
}
