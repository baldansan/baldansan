#!/usr/bin/env python3
"""align.py <TID> — asr.json дахь «N번» зарлалаар асуулт бүрийн эхлэх/дуусах секундийг олно → audio/cues.json.
Асуулт N-ийн эхлэл = «N번» сегментийн эхлэл - 0.6с (эхний асуулт = хэсгийн зааврын эхлэл буюу өмнөх зааврын сегмент);
төгсгөл = дараагийн асуултын эхлэл. Хос асуулт (21–22 г.м.): хоёулаа тусдаа «N번» зарлалтай."""
import json, re, sys
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; a = f"{WORK}/src/{tid}/audio"
N = 30 if tid[1] == "1" else 50
segs = json.load(open(f"{a}/asr.json", encoding="utf-8"))
total = segs[-1]["e"]
KO_NUM = {"일":1,"이":2,"삼":3,"사":4,"오":5,"육":6,"칠":7,"팔":8,"구":9,"십":10}
def nums_in(t):
    out = []
    for m in re.finditer(r"(\d{1,2})\s*번", t): out.append((int(m.group(1)), m.start()))
    return out
starts = {}
expect = 1
for i, s in enumerate(segs):
    for n, pos in nums_in(s["t"]):
        if n == expect and pos < 12:   # сегментийн эхэнд байгаа зарлал
            starts[n] = max(0.0, s["s"] - 0.6); expect += 1
            break
    if expect > N: break
missing = [n for n in range(1, N + 1) if n not in starts]
cues = {}
for n in range(1, N + 1):
    if n not in starts: continue
    nxt = next((starts[k] for k in range(n + 1, N + 1) if k in starts), total)
    cues[f"q{n:02d}.mp3"] = [round(starts[n], 2), round(nxt, 2)]
json.dump({"cues": cues, "missing": missing, "total": total}, open(f"{a}/cues.json", "w"), indent=1)
print(tid, "found", len(starts), "missing", missing)
