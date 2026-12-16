/**
 * «세종학당 한국어 4B» — хичээл бүр book4b/lNN.json (багшийн арга + аппын арга хосолсон бүтэц).
 * Дуу: `python scripts/korean/tts_book.py 4b <N>`. Үг, дүрмийн хүрээ номынх; яриа, уншлага, жишээ өөрсдийн зохиосон.
 */
import { makeBook, type Book1Spec } from "./book1-build";
import l11 from "./book4b/l11.json";
import l12 from "./book4b/l12.json";
import l13 from "./book4b/l13.json";
import l14 from "./book4b/l14.json";
import l15 from "./book4b/l15.json";
import l16 from "./book4b/l16.json";
import l17 from "./book4b/l17.json";
import l18 from "./book4b/l18.json";
import l19 from "./book4b/l19.json";
import l20 from "./book4b/l20.json";

const SPECS = [l11, l12, l13, l14, l15, l16, l17, l18, l19, l20] as Book1Spec[];

export const BOOK4B = makeBook("4b", SPECS, 5);
