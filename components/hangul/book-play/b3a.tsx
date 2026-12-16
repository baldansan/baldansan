"use client";

import { HangulPlay } from "../hangul-play";
import { BOOK3A } from "../book3a";

/** 3A номын тоглуулагч: номын өгөгдөл зөвхөн энэ хуудсанд ачаалагдана. */
export default function Book3APlay({ lessonId }: { lessonId: string }) {
  return <HangulPlay key={lessonId} lessonId={lessonId} lesson={BOOK3A.lessons[lessonId]} progressKey={`k3a-${lessonId}`} />;
}
