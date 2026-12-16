#!/usr/bin/env python3
"""align.py <TID> — asr.json дахь «N번» зарлалаар асуулт бүрийн эхлэх/дуусах секундийг олно → audio/cues.json.
Асуулт N-ийн эхлэл = «N번» зарлалын цаг - 0.6с; төгсгөл = дараагийн асуултын эхлэл.
«정답은 N번입니다» (жишээний хариу) зарлал биш. Сегментийн дунд/төгсгөлд байгаа «N번»-ийн цагийг тэмдэгтийн байрлалаар тооцно.
Зарлал олдоогүй асуулт: хоёр хөршийн хооронд (жишээний «정답은»-ийн дараа) хамгийн урт чимээгүй завсрын дараах сегментээс эхлүүлнэ (estimated)."""
import json, re, sys
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; a = f"{WORK}/src/{tid}/audio"
N = 30 if tid[1] == "1" else 50
segs = json.load(open(f"{a}/asr.json", encoding="utf-8"))
for _i, _s in enumerate(segs): _s["_i"] = _i
total = segs[-1]["e"]

def markers(s):
    """(n, time) — сегмент дэх «N번» зарлалууд, «정답은 N번» хасаад."""
    t = s["t"]; out = []
    for m in re.finditer(r"(\d{1,2})\s*번", t):
        pre = t[max(0, m.start() - 6):m.start()]; post = t[m.end():m.end() + 3]
        if "정답" in pre or "답은" in pre: continue
        if post.startswith(("부터", "까지", "에서")): continue   # «1번부터 30번까지»
        frac = m.start() / max(1, len(t))
        tm = s["s"] + frac * (s["e"] - s["s"])
        # Зөвхөн «N번» гэсэн урт сегмент = өмнөх чимээгүй байдал нь сегментэд орсон → зарлал төгсгөлд нь
        if len(re.sub(r"[^가-힣0-9]", "", t)) <= 4 and s["e"] - s["s"] > 4: tm = s["e"] - 2.0
        out.append((int(m.group(1)), tm, s["_i"]))
    return out

cands = []  # (n, time, seg_start)
for s in segs:
    for n, tm, ss in markers(s):
        if 1 <= n <= N: cands.append((n, tm, ss))
# Монотон (n өсөх, цаг өсөх) хамгийн урт гинж — буруу таньсан тоог хаяна.
cands.sort(key=lambda x: x[1])
best = [1] * len(cands); prev = [-1] * len(cands)
for i in range(len(cands)):
    for j in range(i):
        if cands[j][0] < cands[i][0] and best[j] + 1 > best[i]:
            best[i] = best[j] + 1; prev[i] = j
starts = {}; segof = {}
if cands:
    i = max(range(len(cands)), key=lambda k: best[k])
    while i >= 0:
        n, tm, ss = cands[i]; starts[n] = max(0.0, tm - 0.6); segof[n] = ss; i = prev[i]

estimated = []
# Зарлал олдоогүй асуулт: extract.json дахь script-ийн эхний мөрийг ASR сегментүүдтэй тулгаж олно.
import os
ex = {}
xp = f"{WORK}/out/{tid}/extract.json"
if os.path.exists(xp):
    for q in json.load(open(xp, encoding="utf-8"))["questions"]:
        if q.get("script"): ex[q["q_no"]] = " ".join(l["ko"] for l in q["script"][:2])
def norm(t): return re.sub(r"[^가-힣0-9]", "", t)
def sim(a, b):
    a, b = norm(a), norm(b)
    if len(a) < 2 or len(b) < 2: return 0.0
    ga = {a[i:i+2] for i in range(len(a) - 1)}; gb = {b[i:i+2] for i in range(len(b) - 1)}
    return len(ga & gb) / max(1, len(ga))
# TOPIK I хос асуулт (25–30): «25번, 26번» зарлал нь бичлэгийн ДАРАА (хариулах завсар) дуугардаг → зарлалыг хэрэглэхгүй,
# эхлэлийг script-ээр олж, өмнөх «다음을 듣고 … 답하십시오» зааврыг оруулна.
PAIR_FIRST = [25, 27, 29] if N == 30 else list(range(21, 50, 2))
for n in PAIR_FIRST:
    starts.pop(n, None); starts.pop(n + 1, None); segof.pop(n, None); segof.pop(n + 1, None)
for n in range(1, N + 1):
    if n in starts: continue
    lo = max([starts[k] for k in starts if k < n], default=0.0) + 3
    hi = min([starts[k] for k in starts if k > n], default=total)
    best_t, best_v = None, 0.0
    if n in ex:
        for k, s in enumerate(segs):
            if not (lo <= s["s"] < hi): continue
            txt = s["t"] + (" " + segs[k + 1]["t"] if k + 1 < len(segs) else "")
            v = sim(txt, ex[n])
            if v > best_v: best_v, best_t = v, s["s"]
    if n - 1 in PAIR_FIRST and n in starts: continue
    if best_t is not None and best_v >= 0.3:
        starts[n] = max(0.0, best_t - 2.5)
        if n in PAIR_FIRST:   # өмнөх «읽겠습니다» / заавар сегментээс эхлүүлнэ (ойрхон байвал)
            win = 25 if N == 30 else 10
            for s in reversed(segs):
                if best_t - win < s["s"] < best_t and ("다음" in s["t"] or "답하" in s["t"] or "고르" in s["t"] or "읽겠" in s["t"]):
                    starts[n] = max(0.0, s["s"] - 1.0); break
            starts[n + 1] = starts[n]; estimated.append((n + 1, best_v)); 
    else:
        starts[n] = (lo + hi) / 2
    estimated.append((n, round(best_v, 2)))
# Хос асуулт («25번, 26번.» нэг сегментэд) → хоёулаа нэг цагаас эхэлнэ
for n in sorted(starts):
    adj = n in segof and n + 1 in segof and 0 <= segof[n + 1] - segof[n] <= 1
    is_pair = (N == 50 and n >= 21 and n % 2 == 1) or (N == 30 and n in PAIR_FIRST)
    if n + 1 in starts and ((adj and is_pair) or abs(starts[n + 1] - starts[n]) < 5):
        starts[n + 1] = starts[n]
cues = {}
for n in range(1, N + 1):
    nxt = next((starts[k] for k in range(n + 1, N + 1) if starts[k] > starts[n] + 8), total)
    cues[f"q{n:02d}.mp3"] = [round(starts[n], 2), round(nxt, 2)]
json.dump({"cues": cues, "estimated": estimated, "missing": [], "total": total}, open(f"{a}/cues.json", "w"), indent=1)
bad = [k for k, v in cues.items() if v[1] - v[0] < 8 or v[1] - v[0] > 320]
print(tid, "found", N - len(estimated), "estimated", estimated, "suspicious", bad)
