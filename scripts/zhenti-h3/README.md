# HSK 3 真题 (H3xxxx) импортын pipeline — 2026-12-11

Ажлын хавтас (cloud): `/home/claude/work/zh3`. Эх: `D:\BaiduNetdiskDownload\T-HSK003三级真题`.
1. `prep.py` — эх файлыг `src/<TID>/` болгож ялгана, аудиог `audio/<TID>.mp3` (mono 22 kHz 40k).
2. `render.sh` — хуудасны зураг (+ сканнердсан бол OCR). `transcribe.py` — faster-whisper (албан бичвэргүй тестэд small, бусдад base). `gender.py` — дууны өндрөөр 男/女.
3. Extractor (Sonnet) — `EXTRACT-HSK3.md` → `out/<TID>/extract.json` + `img/`; `check_extract_h3.py`.
4. Explainer (Sonnet) — `EXPLAIN-HSK3.md` → `explain.json` (тайлбар + Тэмээ багшийн say/trapType); `check_explain_h3.py`; `polish.py`.
5. Сохор шалгалт (Opus) — `BLIND.md`: хариуг нуугаад бодуулж түлхүүртэй тулгана.
6. `align.py <TID> <TID>` — асуулт бүрийн аудио цаг (хоёр уншилтыг хоёуланг олно). `build_h3.py <TID>` → `public/mock-tests/<tid>/`, `content/temee-test-notes/<TID>.json`, importer багц. `runall.py` бүгдийг дараалуулна.
7. Импорт: багцыг `/api/admin/mock-tests/import` руу админ хөтчөөс POST.
