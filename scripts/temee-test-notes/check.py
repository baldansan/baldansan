#!/usr/bin/env python3
"""content/temee-test-notes/<TID>.json-ийг шалгана: python3 scripts/temee-test-notes/check.py M42601"""
import json, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TYPES = {"opposite","who","time","sameword","guess","literal","extreme","collocation","order","link"}
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sqlrows import load
def rows(tid):
    out = {}
    for r in load(tid, ROOT):
        tn = r.get("tutor_note") if isinstance(r.get("tutor_note"), dict) else {}
        has_opts = isinstance(r.get("options"), list) and len(r["options"]) >= 2 or r["q_type"] == "judge"
        out[str(r["q_no"])] = (r["skill"], r["q_type"], bool(tn.get("trap") or tn.get("tip")), has_opts)
    return out
def main(tid):
    qs = rows(tid); d = json.load(open(os.path.join(ROOT, "content/temee-test-notes", tid + ".json"), encoding="utf8"))
    errs = []; dist = {}
    for no, (skill, qtype, db_has, has_opts) in qs.items():
        e = d.get(no)
        if not e: errs.append(f"{no}: байхгүй"); continue
        say = e.get("say", "")
        if not say or len(say) > 200: errs.append(f"{no}: say хоосон/урт ({len(say)})")
        if not (db_has or e.get("trap") or e.get("tip") or e.get("trapType")): errs.append(f"{no}: trap/tip алга")
        if e.get("trapType") and e["trapType"] not in TYPES: errs.append(f"{no}: trapType {e['trapType']}")
        for k in ("say", "trap", "tip"):
            if "—" in e.get(k, ""): errs.append(f"{no}: {k} урт зураастай")
        writing = skill == "writing" or not has_opts or qtype in ("essay", "essay_picture", "summary", "translation", "fill_char")
        a = e.get("again")
        if writing:
            continue
        if not a: errs.append(f"{no}: again алга"); continue
        keys = [o.get("key") for o in a.get("options", [])]
        if len(keys) < 2 or len(set(keys)) != len(keys): errs.append(f"{no}: again сонголт")
        if a.get("answer") not in keys: errs.append(f"{no}: again хариу сонголтод алга")
        if not a.get("explain"): errs.append(f"{no}: again explain алга")
        if skill == "listening":
            if not a.get("transcript"): errs.append(f"{no}: again transcript алга")
            elif "问" not in a["transcript"] and not a.get("stem"): errs.append(f"{no}: again 问/stem алга")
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
