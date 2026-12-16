"use client";

import { HangulPlay } from "../hangul-play";
import { BOOK4A } from "../book4a";

/** 4A номын тоглуулагч: номын өгөгдөл зөвхөн энэ хуудсанд ачаалагдана. */
export default function Book4APlay({ lessonId }: { lessonId: string }) {
  return <HangulPlay key={lessonId} lessonId={lessonId} lesson={BOOK4A.lessons[lessonId]} progressKey={`k4a-${lessonId}`} />;
}
