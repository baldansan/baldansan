"use client";

import { HangulPlay } from "../hangul-play";
import { BOOK6_LESSONS } from "../book6";

/** 6A · 6B номын тоглуулагч: номын өгөгдөл зөвхөн энэ хуудсанд ачаалагдана. */
export default function Book6Play({ lessonId }: { lessonId: string }) {
  return <HangulPlay key={lessonId} lessonId={lessonId} lesson={BOOK6_LESSONS[lessonId]} progressKey={`k6-${lessonId}`} />;
}
