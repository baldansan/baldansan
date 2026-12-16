# Солонгос-монгол толь (аппын өгөгдөл)

Эх сурвалж: 국립국어원 «한국어기초사전» / «한국어-몽골어 학습사전» (https://krdict.korean.go.kr).
Лиценз: Creative Commons Attribution-ShareAlike 2.0 Korea (CC BY-SA 2.0 KR) —
https://creativecommons.org/licenses/by-sa/2.0/kr/ . Энэ хавтсын `k/`, `m/`, `d/` файлууд нь тэр толийн
монгол орчуулгатай хэсгийг хайлтад зориулж хэлбэршүүлсэн хувилбар бөгөөд ижил лицензээр тараагдана.
Толины дууны файлыг дахин тараахыг зөвшөөрдөггүй тул оруулаагүй.

Дахин үүсгэх:
1. XML: https://github.com/spellcheck-ko/korean-dict-nikl-krdict (2019 оны хуулбар) эсвэл албан сайтаас татна.
2. `python3 scripts/korean/dict_parse.py <xml хавтас> all.json` (lxml хэрэгтэй)
3. `python3 scripts/korean/build_dict.py all.json public/korean-dict`

`hangul-hw.bin` — гараар зурсан үе таних өөрсдийн загвар (нээлттэй OFL фонтуудаар сургасан):
`scripts/korean/hangul_hw_render.py` → `hangul_hw_train.py 12` → `hangul_hw_export.py public/korean-dict/hangul-hw.bin`.
