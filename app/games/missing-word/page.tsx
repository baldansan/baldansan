import { MissingWordGameClient } from "@/components/games/missing-word-game-client";
import { GameShell } from "@/components/games/game-shell";
import { ClientOnly } from "@/components/ui/client-only";
import { LevelGameHost } from "@/components/games/level-game-host";
import { getLessonGameContext } from "@/lib/games/game-data";
import { clampLevel } from "@/lib/games/level-core";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Дутуу үг — Тоглоом",
};

type PageProps = {
  searchParams: Promise<{ lessonId?: string; level?: string; unlock?: string }>;
};

export default async function MissingWordGamePage({ searchParams }: PageProps) {
  const { lessonId = "1", level, unlock } = await searchParams;
  // «Үе давах» горим — ?level=N. Багцыг хост клиент талд татна.
  if (level) {
    const parsed = Number(level);
    if (Number.isFinite(parsed) && parsed >= 1) {
      return (
        <LevelGameHost game="missing-word" level={clampLevel(parsed)} unlock={unlock === "1"} />
      );
    }
  }
  const context = await getLessonGameContext(lessonId);
  // Асуултын дараалал, хариултын байрлал санамсаргүй холигддог тул зөвхөн утсан дээр зурна
  // (сервер, утас хоёр өөр дараалал гаргаж далд алдаа — React #418 — өгдөг байсан).
  return (
    <ClientOnly
      fallback={
        <GameShell>
          <div style={{ minHeight: "60vh" }} aria-busy="true" />
        </GameShell>
      }
    >
      <MissingWordGameClient
        lessonId={lessonId}
        courseId={context.courseId}
        vocabulary={context.vocabulary}
        isKorean={context.isKorean}
        isPrelesson={context.isPrelesson}
        labels={context.labels}
      />
    </ClientOnly>
  );
}
