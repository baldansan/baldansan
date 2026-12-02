#!/usr/bin/env python3
"""Асуулт бүрийн түлхүүр үг аль хичээлд гардгийг олж `lesson` талбар нэмнэ.
   python3 scripts/temee-test-notes/link_lessons.py M42601 [M42602 ...]
   HSK 4: 新HSK教程4 (xinhsk4a/4b) → олдохгүй бол HSK标准教程4; HSK 5, 6: HSK标准教程."""
import glob, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from sqlrows import parse

def index(level):
    idx = {}
    def add(word, lesson):
        if word and word not in idx: idx[word] = lesson
    if level == 4:
        for d in sorted(glob.glob(os.path.join(ROOT, "content/xinhsk4a-packages/*/"))):
            try:
                lid = json.load(open(d + "manifest.json", encoding="utf8"))["lessonId"]
                for w in json.load(open(d + "vocabulary.json", encoding="utf8")): add(w.get("chinese"), lid)
            except Exception: pass
    for f in sorted(glob.glob(os.path.join(ROOT, f"content/hsk-source/hsk{level}/*.json"))):
        lid = os.path.basename(f)[:-5]
        try:
            for t in json.load(open(f, encoding="utf8"))["textbook"]["texts"]:
                for w in t.get("new_words", []): add(w.get("zh"), lid)
        except Exception: pass
    return idx

for tid in sys.argv[1:]:
    level = int(tid[1]); idx = index(level)
    path = os.path.join(ROOT, "content/temee-test-notes", tid + ".json")
    notes = json.load(open(path, encoding="utf8")); n = 0
    for row in parse(os.path.join(ROOT, "scripts/hsk30-moni/sql", tid + ".sql")):
        e = notes.get(str(row["q_no"]))
        if not e: continue
        e.pop("lesson", None)
        tn = row["tutor_note"] if isinstance(row["tutor_note"], dict) else {}
        for w in tn.get("words", []):
            if w.get("zh") in idx:
                e["lesson"] = idx[w["zh"]]; n += 1; break
    json.dump(notes, open(path, "w", encoding="utf8"), ensure_ascii=False, indent=2)
    print(tid, "хичээлтэй холбогдсон:", n, "/", len(notes))
