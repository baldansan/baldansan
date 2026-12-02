#!/usr/bin/env python3
"""Agent-ийн бичсэн файлыг цэгцэлнэ: хэл найруулгын жижиг засвар → хичээл холбох → шалгах.
   python3 scripts/temee-test-notes/finalize.py H41001 [...]"""
import json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
def fix(s):
    s = re.sub(r"» -(?=[а-яөүё])", "»-", s)
    s = s.replace("Скриптийн", "Ярианы").replace("скриптийн", "ярианы").replace("Скриптэд", "Яриан дотор").replace("скриптэд", "яриан дотор").replace("Скрипт", "Яриа").replace("скрипт", "яриа")
    return s.replace(" — ", ", ").replace("—", ",")
def walk(o):
    if isinstance(o, str): return fix(o)
    if isinstance(o, list): return [walk(x) for x in o]
    if isinstance(o, dict): return {k: (v if k in ("transcript", "stem", "options", "answer") else walk(v)) for k, v in o.items()}
    return o
bad = []
for tid in sys.argv[1:]:
    p = os.path.join(ROOT, "content/temee-test-notes", tid + ".json")
    d = json.load(open(p, encoding="utf8"))
    json.dump(walk(d), open(p, "w", encoding="utf8"), ensure_ascii=False, indent=2)
    subprocess.run([sys.executable, os.path.join(HERE, "link_lessons.py"), tid], stdout=subprocess.DEVNULL)
    r = subprocess.run([sys.executable, os.path.join(HERE, "check.py"), tid], capture_output=True, text=True)
    if r.returncode: bad.append(tid); print(tid, r.stdout[-400:])
print("OK" if not bad else "АЛДААТАЙ: " + " ".join(bad), len(sys.argv) - 1)
