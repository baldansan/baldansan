# Гар бичмэл солонгос үе таних загвар (2-р хувилбар, 2026-12-17)

`public/korean-dict/hangul-hw.bin` (~640KB)-г дахин үүсгэх дараалал. Замууд `/tmp/hw`-д тохируулсан.

1. Өгөгдөл: `git clone https://github.com/callee2006/HangulDB` (PE92 + SERI95 = HanDB, жинхэнэ гар бичмэл,
   2350 үе; ETRI-ийн зөвшөөрлөөр Handong Global University нийтэд нээсэн). `HanDB_train` (олон хэсэгтэй zip:
   `zip -s 0 HanDB_train.zip --out full.zip`), `HanDB_test`-ийг `/tmp/hw/data/`-д задална.
   Фонт: Google Fonts-ийн OFL 23 солонгос фонт → `/tmp/hw/fonts/` (11172 үеийг бүгдийг хамруулахын тулд).
2. `build.py` → train.npz (368k), `fontbuild.py` → fonts.npz (161k). Зураг бүрийг `prep.py`-гаар аппын
   зураастай ижил болгоно: төв шугам (skeleton) → тогтмол өргөн → 32×32.
3. `train.py 9` (2 CPU дээр ~75 мин) → hangul2.pt. Шалгалт (HanDB_test, 14 100 зураг):
   хуучин загвар 59.6% / эхний 5-д 84.1% → шинэ 88.6% / 98.2%.
4. `valid.py` + `probe.py` → «бүтэн нэг үе мөн үү» нэмэлт гаралт (хэлтэрхий, наалдсан хоёр үеийг ялгана, 91%).
   Хоёрыг нийлүүлж (h давхарга 69 гаралттай) `export.py hangul2v.pt public/korean-dict/hangul-hw.bin`.
5. Үе хуваах тохиргоо (`components/hangul/hangul-segment.ts` → SEG_PARAMS): `sim2.py 400` — жинхэнэ гар
   бичмэлээр угсарсан 2–4 үетэй 400 үг дээр хуваалт 52% → 98.8%, толиор зассан үгийн таних 90%.
6. Хөтөч дээрх бүтэн шалгалт: `mkstrokes.py` (сургалтад ороогүй 4 фонтоос зураас гаргана) → `e2e_draw.py`
   (Playwright-аар /korean/toli-д зурна). 60 үг: хуучин 23 → шинэ 47–48.
