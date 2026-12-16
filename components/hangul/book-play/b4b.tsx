"use client";

import { HangulPlay } from "../hangul-play";
import { BOOK4B } from "../book4b";

/** 4B номын тоглуулагч: номын өгөгдөл зөвхөн энэ хуудсанд ачаалагдана. */
export default function Book4BPlay({ lessonId }: { lessonId: string }) {
  return <HangulPlay key={lessonId} lessonId={lessonId} lesson={BOOK4B.lessons[lessonId]} progressKey={`k4b-${lessonId}`} />;
}
