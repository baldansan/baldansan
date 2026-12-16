/**
 * «세종학당 한국어 3A» (дунд шат, 1–10-р хичээл) — хичээл бүр book3a/lNN.json, угсрагч makeBook (book1-build.ts).
 * Үгийн жагсаалт, дүрмийн хүрээ сурагчийн номынх; дүрмийн хэлбэр, анхаарах зүйл багшийн заах аргын номоос
 * (교원용 매뉴얼: 결합 정보, 형태 정보, 교사 유의 사항). Жишээ, харилцан яриа, уншлага, дасгал өөрсдийнх.
 * Шалгах: `python scripts/korean/check_book3.py`; дуу: `python scripts/korean/tts_book.py 3a <N> --new`.
 */
import { makeBook, type Book1Spec } from "./book1-build";
import l01 from "./book3a/l01.json";
import l02 from "./book3a/l02.json";
import l03 from "./book3a/l03.json";
import l04 from "./book3a/l04.json";
import l05 from "./book3a/l05.json";
import l06 from "./book3a/l06.json";
import l07 from "./book3a/l07.json";
import l08 from "./book3a/l08.json";
import l09 from "./book3a/l09.json";
import l10 from "./book3a/l10.json";

const SPECS = [l01, l02, l03, l04, l05, l06, l07, l08, l09, l10] as Book1Spec[];

export const BOOK3A = makeBook("3a", SPECS, 5);
