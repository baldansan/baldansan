#!/bin/bash
# HSK 4-ийн тестүүдийг ээлжлэн цагжуулна; дууссан бүрийг content руу бичнэ.
for f in h/H4*.json h/M4*.json; do
  t=$(basename $f .json)
  [ -f /home/claude/baldansan/content/temee-test-audio/$t.json ] && continue
  python3 align/run.py $t > align/$t.log 2>&1 || continue
  python3 - $t <<'P'
import json,sys
t=sys.argv[1]; d=json.load(open(f'align/{t}.json'))
out={q:v['t'] for q,v in d.items() if v['ok'] and v['cov']>=0.8 and len(v['t'])>1 and all(v['t'])}
json.dump(out,open(f'/home/claude/baldansan/content/temee-test-audio/{t}.json','w'),separators=(',',':'))
print(t,len(d),len(out))
P
  rm -f align/$t.mp3
done
