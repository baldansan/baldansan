/**
 * «세종학당 한국어 3B» (дунд шат, 11–20-р хичээл) — хичээл бүр book3b/lNN.json, угсрагч makeBook (book1-build.ts).
 * Үгийн жагсаалт, дүрмийн хүрээ сурагчийн номынх; дүрмийн хэлбэр, анхаарах зүйл багшийн заах аргын номоос
 * (교원용 매뉴얼: 결합 정보, 형태 정보, 교사 유의 사항). Жишээ, харилцан яриа, уншлага, дасгал өөрсдийнх.
 * Шалгах: `python scripts/korean/check_book3.py`; дуу: `python scripts/korean/tts_book.py 3b <N> --new`.
 */
import { makeBook, type Book1Spec } from "./book1-build";
import l11 from "./book3b/l11.json";
import l12 from "./book3b/l12.json";
import l13 from "./book3b/l13.json";
import l14 from "./book3b/l14.json";
import l15 from "./book3b/l15.json";
import l16 from "./book3b/l16.json";
import l17 from "./book3b/l17.json";
import l18 from "./book3b/l18.json";
import l19 from "./book3b/l19.json";
import l20 from "./book3b/l20.json";

const SPECS = [l11, l12, l13, l14, l15, l16, l17, l18, l19, l20] as Book1Spec[];

export const BOOK3B = makeBook("3b", SPECS, 5);
