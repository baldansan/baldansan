"use client";

import { HangulPlay } from "../hangul-play";
import { BOOK5_LESSONS } from "../book5";

/** 5B номын тоглуулагч: номын өгөгдөл зөвхөн энэ хуудсанд ачаалагдана. */
export default function Book5BPlay({ lessonId }: { lessonId: string }) {
  return (
    <HangulPlay key={lessonId} lessonId={lessonId} lesson={BOOK5_LESSONS["5b"][lessonId]} progressKey={`k5b-${lessonId}`} />
  );
}
