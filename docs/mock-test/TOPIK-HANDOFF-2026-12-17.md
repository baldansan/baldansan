# TOPIK (солонгос) загвар шалгалт — handoff 2026-12-17

## Юу хийсэн
- Аппд HSK 真题-тэй яг адил **TOPIK жинхэнэ шалгалт** нэмэв: `/test` дээр HSK | TOPIK таб (хоёр хэл хоёулаа байвал), TOPIK I / TOPIK II бүлэг, бүтэн/дасгал горим, Тэмээ багшийн тайлбар, 쓰기 51–54 AI дүгнэлт, 급 (түвшин) тооцоо.
- Солонгос нүүр (`/korean`)-ний «TOPIK» товч → `/test?lang=ko` (TOPIK таб нээлттэй; солонгос сурдаг хүнд мөн адил).
- DB: `mock_tests.language` (`zh`/`ko`) — migration `supabase/migrations/134_mock_tests_language.sql` (ажиллуулсан).
- Код: `lib/mock-test/test-lang.ts` (ID→хэл, 급 босго), `hsk-scoring.ts` (TOPIK босго, хэсэг дутуу бол 급 харуулахгүй), `mock-test-result-view.tsx`, `mock-test-list-client.tsx`, `app/api/mock-test/grade-writing/route.ts` (TOPIK 쓰기 шалгуур), `daily-listening-server.ts`/`placement-server.ts` (TOPIK-ийг HSK-ийн сангаас хасав).
- Багцын формат: `docs/mock-test/ZHENTI-PACKAGE-FORMAT.md` → «TOPIK багц» хэсэг.

## Багцууд (zip → `/admin/import/mock-test`)
Шинэчлэлийн дараах (35-р шалгалтаас хойш) бүх багц:
- TOPIK I (12): K10035, 36, 37, 41, 47, 52, 60, 64, 83, 91, 96, 102.
- TOPIK II: K20035, 36, 37, 41, 42, 47, 52, 60, 63, 64, 66, 83, 91, 96, 102; сонсголгүй (зөвхөн 쓰기+읽기): K20048, 54, 57.
Бүгд: хариуг ans хуудастай нэг бүрчлэн тулгасан, тусдаа агент хариуг нуугаад бодож (blind) тулгасан, validator OK, warning 0.
Төлөв (2026-12-17 шөнө): 30 zip бүгд чатад өгсөн; live дээр зөвхөн K10102, K20102 импортлогдсон байна — үлдсэн 28-ыг эзэн `/admin/import/mock-test`-ээр оруулна (сүүлд өгсөн хувилбарыг нь: бүтэн бичлэгтэй тестүүдийг цагийн засвартай дахин өгсөн, ижил ID дээр импортлоход шинэчлэгдэнэ).
Тэмдэглэл: K20066 q103 (읽기 49) — хятад хэвлэлийн түлхүүр ② боловч хэвлэмэл сонголтын дарааллаар ③ зөв (агуулгаар баталгаажсан) → ③. K20042 q16 — түлхүүр ③ (хоёр эх сурвалж), агуулгаар ② ч тохирох тул явцад анхаар.

## Pipeline (`scripts/topik/`)
1. `prep.py <TID> <src-dir>` — PDF ангилах (exam/exam2/script/ans…), хуудас PNG, аудио (асуулт бүрийн mp3 → `qNN.mp3`; ганц mp3 → `full.mp3`).
2. RUN-ONE.md агент (Sonnet): `EXTRACT-TOPIK.md` → `out/<TID>/extract.json` + `img/`; `EXPLAIN-TOPIK.md` → `explain.json`. `check_extract.py`, `check_explain.py` → OK.
3. `blind.py <TID> make` → BLIND.md агент (хариуг нуугаад бодно) → `blind.py <TID> cmp` — зөрсөн асуулт бүрийг эзэн нь өөрөө шалгана (ихэвчлэн шалгагчийн алдаа).
4. Бүтэн бичлэгтэй тест: `transcribe.py <TID>` (faster-whisper small, ko, ~10 мин/тест, RAM ~2GB — build-тэй зэрэг ажиллуулахгүй; санах ой дуусвал kill хийгддэг) → `align.py <TID>` → `cues.json`. align: ffmpeg silencedetect-ээр ярианы блок (≥6с чимээгүй) → блок бүрийн эхний 4.5с-ийг whisper-ээр шошголно («N번» зарлал) → script-ийн эхний мөртэй тулгана → whisper-ийн бүтэн ASR (цаг нь заримдаа 20–30с зөрдөг!) зөвхөн нөөц. Хос асуулт (TOPIK I 25–30, TOPIK II 21–50): зарлал бичлэгийн ДАРАА дуугардаг тул «두 번 읽겠습니다/다음을 듣고» lead-in блокийн эхлэлээс.
5. `build_topik.py <TID>` → `out/<TID>/<TID>.zip`; `npx tsx scripts/_validate-mock-package.mts out/<TID>/<TID>.json`.
Ажлын хавтас `/home/claude/work/topik/` (src/, out/, manifest_post.json) — энэ sandbox-д л байна.

## Үлдсэн
- Шинэчлэлийн ӨМНӨХ (10–34-р) шалгалтууд: бүтэц өөр (초급/중급/고급, 어휘·문법 хэсэгтэй) — тусдаа spec хэрэгтэй, хийгээгүй.
- Дасгал горимд үгэн дээр дарахад хятад толь гардаг (WordTapSheet) — солонгос толь руу залгах.
- Pre-reform-оос бусад багцыг эзэн импортлосон эсэхийг шалгах (admin → mock tests жагсаалт).

## Дараагийн чатын эхний мессеж
«TOPIK: шинэчлэлийн өмнөх 10–34-р шалгалтуудыг аппд оруулъя — эхлээд бүтцийг нь судалж spec бич» эсвэл «TOPIK дасгал горимд солонгос үгийн толь залга».

## 2026-12-17 орой — «Нэг хүн = нэг хэл» (эзэн баталсан)
- Сурах хэл бүртгэлд `auth.users.user_metadata.study_lang` ('zh'|'ko') — migration хэрэггүй. `components/lang/study-lang.ts`: `setStudyLang` (бүртгэл+кэш), `syncStudyLangFromAccount`, `cacheStudyLang` (зөвхөн кэш — солонгос хуудас нээхэд цэс солонгос болгоход).
- `LanguageGate`: зөвхөн анх удаа (бүртгэлд хэл байхгүй) асууна; байвал буруу нүүрнээс өөрийнх нь нүүр рүү. `/` → хэлээр нь redirect (app/page.tsx).
- Тохиргоо → «Сурах хэл» карт (`components/settings/study-lang-setting.tsx`) — хэл солих цорын ганц газар. Солонгос хүнд: Солонгос үсгийн хэлбэр карт; Ханзны фонт, Хөгийн өнгө, 中文 интерфэйс нуугдана.
- Хасагдсан: `LangTabs` (中文|한국어 таб бүх хуудаснаас), солонгос нүүрэн дэх хятад багшийн даалгавар (`TeacherAssignmentBanner lang="ko"` — зөвхөн солонгос/тусгай даалгавар), ангийн байр (`HomeHelloStatus lang="ko"`).
- Толь (FloatingDictionary): хэл сонгосон хүнд таб байхгүй, өөрийнх нь толь. Шалгалтын жагсаалт: HSK|TOPIK таб байхгүй, өөрийнх нь шалгалт (`?lang=` шууд холбоос л солино). Профайл: зөвхөн өөрийн хэлний түвшин.
- Live шалгасан: эзний бүртгэл ko → `/`→/korean, тохиргооноос zh→/home (хятад тал хэвээр), буцааж ko.
