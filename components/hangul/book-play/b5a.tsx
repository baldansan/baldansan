"use client";

import { HangulPlay } from "../hangul-play";
import { BOOK5_LESSONS } from "../book5";

/** 5A номын тоглуулагч: номын өгөгдөл зөвхөн энэ хуудсанд ачаалагдана. */
export default function Book5APlay({ lessonId }: { lessonId: string }) {
  return (
    <HangulPlay key={lessonId} lessonId={lessonId} lesson={BOOK5_LESSONS["5a"][lessonId]} progressKey={`k5a-${lessonId}`} />
  );
}
