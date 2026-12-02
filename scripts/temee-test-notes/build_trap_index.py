"""Урхины төрлөөр жинхэнэ асуултуудын индекс: content/temee-trap-index/<түвшин>.json
{ trapType: [[testId, qNo], ...] } — «ижил урхитай өөр жинхэнэ асуулт» холбоост хэрэглэнэ.
Ажиллуулах: python3 scripts/temee-test-notes/build_trap_index.py
"""
import glob, json, os, collections

ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "content")
out = collections.defaultdict(lambda: collections.defaultdict(list))
for path in sorted(glob.glob(os.path.join(ROOT, "temee-test-notes", "*.json"))):
    tid = os.path.basename(path)[:-5]
    family = tid[:2]
    for q_no, note in json.load(open(path, encoding="utf8")).items():
        t = note.get("trapType")
        if t:
            out[family][t].append([tid, int(q_no)])
os.makedirs(os.path.join(ROOT, "temee-trap-index"), exist_ok=True)
for family, data in out.items():
    for t in data:
        data[t].sort(key=lambda x: (x[1], x[0]))
    with open(os.path.join(ROOT, "temee-trap-index", family + ".json"), "w", encoding="utf8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(family, {k: len(v) for k, v in data.items()})
