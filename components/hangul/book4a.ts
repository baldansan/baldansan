/**
 * «세종학당 한국어 4A» — хичээл бүр book4a/lNN.json (багшийн арга + аппын арга хосолсон бүтэц).
 * Дуу: `python scripts/korean/tts_book.py 4a <N>`. Үг, дүрмийн хүрээ номынх; яриа, уншлага, жишээ өөрсдийн зохиосон.
 */
import { makeBook, type Book1Spec } from "./book1-build";
import l01 from "./book4a/l01.json";
import l02 from "./book4a/l02.json";
import l03 from "./book4a/l03.json";
import l04 from "./book4a/l04.json";
import l05 from "./book4a/l05.json";
import l06 from "./book4a/l06.json";
import l07 from "./book4a/l07.json";
import l08 from "./book4a/l08.json";
import l09 from "./book4a/l09.json";
import l10 from "./book4a/l10.json";

const SPECS = [l01, l02, l03, l04, l05, l06, l07, l08, l09, l10] as Book1Spec[];

export const BOOK4A = makeBook("4a", SPECS, 5);
