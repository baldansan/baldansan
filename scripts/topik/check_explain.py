#!/usr/bin/env python3
"""check_explain.py <TID> → OK / алдаа. out/<TID>/explain.json-ийг extract.json-той тулгана."""
import json, re, sys
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; d = f"{WORK}/out/{tid}"
x = json.load(open(f"{d}/extract.json", encoding="utf-8"))
ex = json.load(open(f"{d}/explain.json", encoding="utf-8"))
errs = []
TRAPS = {"opposite", "who", "time", "sameword", "guess", "literal", "extreme", "collocation", "order", "link"}
RU = re.compile(r"\b(магазин|стол|больница|остановка|вокзал|подъезд|пока|ладно|конечно|остановк|пакет|аптек)", re.I)
HANGUL = re.compile(r"[가-힣]")
for q in x["questions"]:
    if q.get("omit"): continue
    n = str(q["q_no"]); e = ex.get(n)
    if not e: errs.append(f"q{n}: explain байхгүй"); continue
    if not (e.get("explanation_mn") or "").strip(): errs.append(f"q{n}: explanation_mn хоосон")
    tn = e.get("tutor_note") or {}
    if not (tn.get("why") or "").strip(): errs.append(f"q{n}: why хоосон")
    if not (tn.get("say") or "").strip(): errs.append(f"q{n}: say хоосон")
    elif len(tn["say"]) > 200: errs.append(f"q{n}: say урт ({len(tn['say'])})")
    if not (tn.get("trap") or tn.get("tip")): errs.append(f"q{n}: trap/tip аль нь ч алга")
    if tn.get("trap") and tn.get("trapType") not in TRAPS: errs.append(f"q{n}: trapType {tn.get('trapType')}")
    words = tn.get("words") or []
    if len(words) < 2: errs.append(f"q{n}: words < 2")
    for w in words:
        if not (w.get("ko") and w.get("mn")): errs.append(f"q{n}: word {w} дутуу")
    if q["skill"] == "listening":
        tr = tn.get("transcript") or []
        if not tr: errs.append(f"q{n}: transcript хоосон")
        for l in tr:
            if not HANGUL.search(l.get("ko", "")): errs.append(f"q{n}: transcript ko хангыл биш")
            if not (l.get("mn") or "").strip(): errs.append(f"q{n}: transcript mn хоосон")
    if q["skill"] != "writing" and q.get("options"):
        wrong = tn.get("wrong") or {}
        ca = q.get("correct_answer")
        if ca in wrong: errs.append(f"q{n}: wrong дотор зөв хариу {ca} байна")
        miss = [o["key"] for o in q["options"] if o["key"] != ca and o["key"] not in wrong]
        if miss: errs.append(f"q{n}: wrong дутуу {miss}")
    blob = " ".join(str(v) for k, v in tn.items() if k not in ("transcript", "words")) + " " + (e.get("explanation_mn") or "")
    if "урхи" in blob.lower(): errs.append(f"q{n}: «урхи» → «занга»")
    if "—" in blob: errs.append(f"q{n}: урт зураас")
    m = RU.search(blob)
    if m: errs.append(f"q{n}: орос үг «{m.group(0)}»")
    # Хангыл дээр pinyin маягийн галиг орсон эсэх (латин галиг бүхэл үгээр)
    if re.search(r"\b[a-z]{2,}(eo|eu|ae|yeo|ng)\b", blob): errs.append(f"q{n}: галиг байж магадгүй")
flags = [(n, e.get("flag")) for n, e in ex.items() if isinstance(e, dict) and e.get("flag")]
if errs:
    print("\n".join(errs[:80])); print(f"FAIL ({len(errs)})")
else:
    print("OK", f"flags={flags}" if flags else "")
