"use client";

import { HangulPlay } from "../hangul-play";
import { BOOK3B } from "../book3b";

/** 3B номын тоглуулагч: номын өгөгдөл зөвхөн энэ хуудсанд ачаалагдана. */
export default function Book3BPlay({ lessonId }: { lessonId: string }) {
  return <HangulPlay key={lessonId} lessonId={lessonId} lesson={BOOK3B.lessons[lessonId]} progressKey={`k3b-${lessonId}`} />;
}
