"use client";

import { HangulPlay } from "../hangul-play";
import { BOOK2 } from "../book2";

/** 2-р номын тоглуулагч: номын өгөгдөл зөвхөн энэ хуудсанд ачаалагдана. */
export default function Book2Play({ lessonId }: { lessonId: string }) {
  return <HangulPlay key={lessonId} lessonId={lessonId} lesson={BOOK2.lessons[lessonId]} progressKey={`k2-${lessonId}`} />;
}
