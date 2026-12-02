#!/usr/bin/env python3
"""content/temee-test-notes/<TID>.json-ийг шалгана: python3 scripts/temee-test-notes/check.py M42601"""
import json, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TYPES = {"opposite","who","time","sameword","guess","literal","extreme","collocation","order","link"}
def rows(tid):
    s = open(os.path.join(ROOT, "scripts/hsk30-moni/sql", tid + ".sql"), encoding="utf8").read()
    out = {}
    for m in re.finditer(r"\('%s','(\w+)',(\d+),(\d+),'(\w+)'," % tid, s):
        out[m.group(3)] = (m.group(1), m.group(4))
    return out
def main(tid):
    qs = rows(tid); d = json.load(open(os.path.join(ROOT, "content/temee-test-notes", tid + ".json"), encoding="utf8"))
    errs = []; dist = {}
    for no, (skill, qtype) in qs.items():
        e = d.get(no)
        if not e: errs.append(f"{no}: байхгүй"); continue
        say = e.get("say", "")
        if not say or len(say) > 200: errs.append(f"{no}: say хоосон/урт ({len(say)})")
        if not (e.get("trap") or e.get("tip") or e.get("trapType")): errs.append(f"{no}: trap/tip алга")
        if e.get("trapType") and e["trapType"] not in TYPES: errs.append(f"{no}: trapType {e['trapType']}")
        for k in ("say", "trap", "tip"):
            if "—" in e.get(k, ""): errs.append(f"{no}: {k} урт зураастай")
        writing = skill == "writing"
        a = e.get("again")
        if writing:
            if a: errs.append(f"{no}: бичих асуултад again хэрэггүй")
            continue
        if not a: errs.append(f"{no}: again алга"); continue
        keys = [o.get("key") for o in a.get("options", [])]
        if len(keys) < 3 or len(set(keys)) != len(keys): errs.append(f"{no}: again сонголт")
        if a.get("answer") not in keys: errs.append(f"{no}: again хариу сонголтод алга")
        if not a.get("explain"): errs.append(f"{no}: again explain алга")
        if skill == "listening":
            if not a.get("transcript") or "问" not in a["transcript"]: errs.append(f"{no}: again transcript/问 алга")
        elif not a.get("stem"): errs.append(f"{no}: again stem алга")
        dist[a.get("answer")] = dist.get(a.get("answer"), 0) + 1
    extra = set(d) - set(qs)
    if extra: errs.append(f"илүү түлхүүр: {sorted(extra)}")
    print("again хариуны тархалт:", dist)
    if errs:
        print("\n".join(errs)); print(f"АЛДАА {len(errs)}"); sys.exit(1)
    print(f"OK {tid}: {len(qs)} асуулт")
if __name__ == "__main__":
    main(sys.argv[1])
