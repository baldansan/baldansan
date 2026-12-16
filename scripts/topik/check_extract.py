#!/usr/bin/env python3
"""check_extract.py <TID> → OK / алдааны жагсаалт. out/<TID>/extract.json-ийг шалгана."""
import json, os, re, sys
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; d = f"{WORK}/out/{tid}"
x = json.load(open(f"{d}/extract.json", encoding="utf-8"))
errs = []
lvl = int(x.get("level", 0))
exp = 70 if lvl == 1 else 104
qs = x.get("questions", [])
if x.get("test_id") != tid: errs.append(f"test_id {x.get('test_id')} != {tid}")
# Сонсголын бичлэггүй TOPIK II багц (48/54/57): зөвхөн 쓰기 51–54 + 읽기 55–104, "no_listening": true
first = 51 if (lvl == 2 and x.get("no_listening")) else 1
if first == 51: exp = 54
if len(qs) != exp: errs.append(f"асуулт {len(qs)} (хүлээсэн {exp})")
nos = [q.get("q_no") for q in qs]
if nos != list(range(first, first + len(qs))): errs.append(f"q_no {first}..N дараалал биш")
durs = json.load(open(f"{WORK}/src/{tid}/audio/durations.json")) if os.path.exists(f"{WORK}/src/{tid}/audio/durations.json") else {}
if "full.mp3" in durs:   # бүтэн бичлэг → cues.json-ийн түлхүүрүүд (align.py), эсвэл qNN.mp3 бүгд зөвшөөрөгдөнө
    cp = f"{WORK}/src/{tid}/audio/cues.json"
    durs = json.load(open(cp))["cues"] if os.path.exists(cp) else {f"q{i:02d}.mp3": None for i in range(1, 51)}
KEYS = ["①", "②", "③", "④"]
for q in qs:
    n = q.get("q_no"); sk = q.get("skill")
    if q.get("omit"): continue
    if sk not in ("listening", "reading", "writing"): errs.append(f"q{n}: skill {sk}")
    if lvl == 1:
        want = "listening" if n <= 30 else "reading"
    else:
        want = "listening" if n <= 50 else ("writing" if n <= 54 else "reading")
    if sk != want: errs.append(f"q{n}: skill {sk}, хүлээсэн {want}")
    if not isinstance(q.get("part"), int) or q["part"] < 1: errs.append(f"q{n}: part")
    pts = q.get("points")
    if not isinstance(pts, (int, float)) or pts <= 0: errs.append(f"q{n}: points")
    if sk == "writing":
        if q.get("autograde") != "manual": errs.append(f"q{n}: writing autograde=manual байх ёстой")
        if not q.get("stem") and not q.get("stem_image"): errs.append(f"q{n}: writing stem хоосон")
        if n in (51, 52) and not q.get("correct_answer"): errs.append(f"q{n}: 모범 답안 (correct_answer) хоосон")
        continue
    opts = q.get("options") or []
    if [o.get("key") for o in opts] != KEYS: errs.append(f"q{n}: options key ①②③④ биш")
    for o in opts:
        if not (o.get("text") or o.get("image")): errs.append(f"q{n}: option {o.get('key')} хоосон")
        if o.get("image") and not os.path.exists(f"{d}/{o['image']}"): errs.append(f"q{n}: зураг {o['image']} байхгүй")
    if q.get("correct_answer") not in KEYS: errs.append(f"q{n}: correct_answer {q.get('correct_answer')}")
    if q.get("stem_image") and not os.path.exists(f"{d}/{q['stem_image']}"): errs.append(f"q{n}: stem_image байхгүй")
    if sk == "reading" and not (q.get("stem") or q.get("passage") or q.get("stem_image")): errs.append(f"q{n}: reading stem/passage хоосон")
    if sk == "listening":
        sc = q.get("script")
        if not isinstance(sc, list) or not sc or not all(isinstance(l, dict) and l.get("ko") for l in sc): errs.append(f"q{n}: script хоосон/буруу")
        a = q.get("audio")
        if durs and a not in durs: errs.append(f"q{n}: audio {a} durations.json-д алга")
        pf = q.get("audio_pair_first")
        if pf is not None and (not isinstance(pf, int) or pf >= n or pf < n - 1): errs.append(f"q{n}: audio_pair_first {pf}")
    for s in (q.get("stem") or "", q.get("passage") or ""):
        if re.search(r"[一-鿿]", s): errs.append(f"q{n}: stem/passage дотор ханз байна")
# 쓰기-гүй TOPIK I
if lvl == 1 and any(q.get("skill") == "writing" for q in qs): errs.append("TOPIK I-д writing байх ёсгүй")
if errs:
    print("\n".join(errs[:60])); print(f"FAIL ({len(errs)})")
else:
    print("OK")
