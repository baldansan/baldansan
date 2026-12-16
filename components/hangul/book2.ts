/**
 * «세종학당 한국어 2» — хичээл бүр book2/lNN.json. Шинэ хичээл нэмэхэд: JSON бичээд энд import + SPECS-д нэм,
 * дууг `python scripts/korean/tts_book.py 2 <N>`-ээр үүсгэ.
 */
import { makeBook, type Book1Spec } from "./book1-build";
import l01 from "./book2/l01.json";
import l02 from "./book2/l02.json";
import l03 from "./book2/l03.json";
import l04 from "./book2/l04.json";
import l05 from "./book2/l05.json";
import l06 from "./book2/l06.json";
import l07 from "./book2/l07.json";
import l08 from "./book2/l08.json";
import l09 from "./book2/l09.json";
import l10 from "./book2/l10.json";
import l11 from "./book2/l11.json";
import l12 from "./book2/l12.json";
import l13 from "./book2/l13.json";
import l14 from "./book2/l14.json";
import l15 from "./book2/l15.json";
import l16 from "./book2/l16.json";
import l17 from "./book2/l17.json";
import l18 from "./book2/l18.json";
import l19 from "./book2/l19.json";
import l20 from "./book2/l20.json";

const SPECS = [l01, l02, l03, l04, l05, l06, l07, l08, l09, l10, l11, l12, l13, l14, l15, l16, l17, l18, l19, l20] as Book1Spec[];

export const BOOK2 = makeBook("2", SPECS, 5);
