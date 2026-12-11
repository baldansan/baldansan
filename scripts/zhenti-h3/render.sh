#!/bin/bash
cd /home/claude/work/zh3
for pdf in src/H*/*.pdf; do
  d=$(dirname $pdf); b=$(basename $pdf .pdf); out="$d/${b}_pages"; mkdir -p "$out"
  [ -f "$out/.done" ] && continue
  pdftoppm -r 110 -png "$pdf" "$out/p"
  if [ $(wc -c < "$d/$b.txt") -lt 2000 ] && [ "$b" = test ]; then
    pdftoppm -r 300 -gray -png "$pdf" "$out/hi"
    for hi in "$out"/hi-*.png; do n=$(basename $hi .png); tesseract "$hi" "$out/$n" -l chi_sim+eng --psm 6 >/dev/null 2>&1; rm "$hi"; done
    cat "$out"/hi-*.txt > "$d/${b}.ocr.txt" 2>/dev/null
  fi
  touch "$out/.done"
done
echo ALLDONE
