#!/usr/bin/env python3
"""blind.py <TID> make  → out/<TID>/blind.json (хариугүй асуултууд)
   blind.py <TID> cmp   → solved.json-ийг extract-тай тулгаж зөрүүг хэвлэнэ"""
import json, sys
WORK = "/home/claude/work/topik"
tid, mode = sys.argv[1], sys.argv[2]; d = f"{WORK}/out/{tid}"
x = json.load(open(f"{d}/extract.json", encoding="utf-8"))
if mode == "make":
    out = []
    for q in x["questions"]:
        if q["skill"] == "writing" or q.get("omit"): continue
        item = {"q_no": q["q_no"], "instruction": q.get("instruction"), "stem": q.get("stem"), "passage": q.get("passage"),
                "options": [{"key": o["key"], "text": o.get("text"), "image": o.get("image")} for o in q.get("options", [])]}
        if q.get("script"): item["script"] = q["script"]
        if q.get("stem_image"): item["stem_image"] = q["stem_image"]
        out.append(item)
    json.dump(out, open(f"{d}/blind.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(out))
else:
    s = json.load(open(f"{d}/solved.json", encoding="utf-8"))
    bad = []
    for q in x["questions"]:
        if q["skill"] == "writing" or q.get("omit"): continue
        a = s.get(str(q["q_no"]))
        if a != q["correct_answer"]: bad.append((q["q_no"], q["correct_answer"], a))
    print("mismatch:", bad); print("doubt:", s.get("_doubt"))
