# Нэг TOPIK тестийг эхнээс нь дуустал (extract → explain) — нэг агентын ажил

Чиний тест `<TID>` (жнь K10096 = TOPIK I 96-р; K20096 = TOPIK II 96-р). Working dir `/home/claude/work/topik`, эх `src/<TID>/` (prep хийгдсэн), гаралт `out/<TID>/`.

1. `/home/claude/baldansan/scripts/topik/EXTRACT-TOPIK.md`-г уншаад яг дагаж `out/<TID>/extract.json` + `out/<TID>/img/` гарга. `python3 /home/claude/baldansan/scripts/topik/check_extract.py <TID>` → OK.
   - Хуудас бүрийг Read-ээр бүтнээр нь унш (нийлүүлэхгүй). Хариу, оноог ans хуудастай нэг бүрчлэн тулга.
   - TOPIK I: 70 асуулт (듣기 1–30, 읽기 31–70). TOPIK II: 104 (듣기 1–50, 쓰기 51–54, 읽기 q_no 55–104, orig_no 1–50). Эх нь «저작권 … 비공개» гэсэн асуултад `"omit"` тавь.
   - Хуудасны нэр: `pages/exam-NN.png` (TOPIK I бүхэл дэвтэр; TOPIK II 듣기+쓰기), `pages/exam2-NN.png` (TOPIK II 읽기), `pages/script-NN.png`, `pages/ans-N.png`. `script` дэвтэр байхгүй (эсвэл `script.txt`/`ans3.txt` нь хятад тайлбартай хариуны файл) бол сонсголын бичвэрийг `src/<TID>/audio/asr_q.txt` (асуулт бүрийн whisper ASR, АЛДААТАЙ) + `ans3.txt`-ийн солонгос мөрүүдээс сэргээж, хэвлэмэл сонголттой уялдуулж зас. Эргэлзээтэй мөрийг тайландаа q_no-той нэрлэ.
2. Дараа нь `/home/claude/baldansan/scripts/topik/EXPLAIN-TOPIK.md`-г уншаад яг дагаж `out/<TID>/explain.json` гарга (omit асуултыг алгас). 10–15 асуултаар бүлэглэн файлд нэмж хадгал. `python3 /home/claude/baldansan/scripts/topik/check_explain.py <TID>` → OK.
3. Эцсийн хариу ТОВЧ (≤12 мөр): асуултын тоо, хоёр check-ийн үр дүн, omit, flag, итгэлгүй q_no + шалтгаан.

Хориотой: эцсийн хариуд урт тайлбар, зөвлөмж бичих; extract/explain-ийг чатад хуулах.
