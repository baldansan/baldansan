#!/usr/bin/env python3
"""build_topik.py <TID> → out/<TID>/<TID>.zip (importer багц: <TID>.json + audio/ + images/)
Импорт: /admin/import/mock-test (zip) — аудио, зураг Storage (test-assets)-д, асуултууд mock_tests-д.
"""
import json, os, shutil, sys, zipfile
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; d = f"{WORK}/out/{tid}"; src = f"{WORK}/src/{tid}"
x = json.load(open(f"{d}/extract.json", encoding="utf-8"))
ex = json.load(open(f"{d}/explain.json", encoding="utf-8")) if os.path.exists(f"{d}/explain.json") else {}
level = int(x["level"]); rnd = int(x["round"])
roman = "II" if level == 2 else "I"
SEC_MIN = {1: {"listening": 40, "reading": 60}, 2: {"listening": 60, "writing": 50, "reading": 70}}[level]

qs = x["questions"]
# sections / parts
sections = []
for skill in ("listening", "writing", "reading"):
    sq = [q for q in qs if q["skill"] == skill]
    if not sq: continue
    parts = {}
    for q in sq:
        p = parts.setdefault(q["part"], {"part": q["part"], "q_type": q.get("q_type", "choice"), "range": [q["q_no"], q["q_no"]], "desc": q.get("instruction") or ""})
        p["range"][0] = min(p["range"][0], q["q_no"]); p["range"][1] = max(p["range"][1], q["q_no"])
    sections.append({"skill": skill, "time_min": SEC_MIN[skill], "parts": [parts[k] for k in sorted(parts)]})

def tags(q):
    return [f"ko.{q['skill']}.part{q['part']}", f"topik{level}"]

def tutor(q, e):
    tn = (e or {}).get("tutor_note")
    if not tn: return None
    out = {}
    if tn.get("transcript"):
        out["transcript"] = [{"zh": l["ko"], **({"mn": l["mn"]} if l.get("mn") else {})} for l in tn["transcript"]]
    for k in ("key", "keyMn", "why", "wrong", "trap", "trapType", "tip", "say"):
        if tn.get(k): out[k] = tn[k]
    if tn.get("words"):
        out["words"] = [{"zh": w["ko"], "pinyin": "", "mn": w["mn"]} for w in tn["words"]]
    return out

assets = set()
rows = []
for q in qs:
    e = ex.get(str(q["q_no"])) or {}
    stem = q.get("stem") or ""
    if q.get("passage"):
        stem = f"{q['passage']}\n\n{stem}".strip()
    opts = None
    if q.get("options"):
        opts = []
        for o in q["options"]:
            item = {"key": o["key"], "text": o.get("text") or ""}
            if o.get("image"):
                item["image_url"] = "images/" + os.path.basename(o["image"]); assets.add(o["image"])
            opts.append(item)
    audio_url = None
    if q["skill"] == "listening":
        af = q.get("audio")
        if q.get("audio_pair_first"):
            first = next(p for p in qs if p["q_no"] == q["audio_pair_first"])
            af = first.get("audio")
        if af:
            audio_url = "audio/" + af; assets.add("audio/" + af)
    image_url = None
    if q.get("stem_image"):
        image_url = "images/" + os.path.basename(q["stem_image"]); assets.add(q["stem_image"])
    script = q.get("script") or []
    transcript = "\n".join((f"{l['spk']}: " if l.get("spk") else "") + l["ko"] for l in script) if script else None
    rows.append({
        "skill": q["skill"], "part": q["part"], "q_no": q["q_no"], "q_type": q.get("q_type", "choice"),
        "stem": stem or None, "options": opts, "correct_answer": q.get("correct_answer"),
        "autograde": q.get("autograde", "auto"), "points": q.get("points", 1),
        "audio_url": audio_url, "image_url": image_url, "needs_image": bool(image_url),
        "tags": tags(q), "target_lesson_id": None,
        "explanation_mn": e.get("explanation_mn"),
        "audio_start_sec": None, "audio_end_sec": None,
        "audio_transcript": transcript, "tutor_note": tutor(q, e),
    })

pkg = {
    "test_id": tid, "hsk_level": level, "language": "ko",
    "title": f"TOPIK {roman} — {rnd}-р шалгалт (жинхэнэ шалгалт)",
    "total_questions": len(rows), "time_limit_min": sum(SEC_MIN.values()),
    "has_writing": any(r["skill"] == "writing" for r in rows),
    "sections": sections, "questions": rows,
}
zp = f"{d}/{tid}.zip"
with zipfile.ZipFile(zp, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr(f"{tid}.json", json.dumps(pkg, ensure_ascii=False, indent=1))
    for a in sorted(assets):
        if a.startswith("audio/"):
            z.write(f"{src}/{a}", a)
        else:
            z.write(f"{d}/{a}", "images/" + os.path.basename(a))
json.dump(pkg, open(f"{d}/{tid}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(zp, f"{os.path.getsize(zp)/1e6:.1f}MB", "questions", len(rows), "assets", len(assets),
      "explained", sum(1 for r in rows if r["tutor_note"]))
