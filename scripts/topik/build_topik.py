#!/usr/bin/env python3
"""build_topik.py <TID> → out/<TID>/<TID>.zip (importer багц: <TID>.json + audio/ + images/)
Импорт: /admin/import/mock-test (zip) — аудио, зураг Storage (test-assets)-д, асуултууд mock_tests-д.
"""
import json, os, shutil, sys, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from instr_mn import desc as instr_desc
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; d = f"{WORK}/out/{tid}"; src = f"{WORK}/src/{tid}"
x = json.load(open(f"{d}/extract.json", encoding="utf-8"))
ex = json.load(open(f"{d}/explain.json", encoding="utf-8")) if os.path.exists(f"{d}/explain.json") else {}
level = int(x["level"]); rnd = int(x["round"])
roman = "II" if level == 2 else "I"
SEC_MIN = {1: {"listening": 40, "reading": 60}, 2: {"listening": 60, "writing": 50, "reading": 70}}[level]

qs = [q for q in x["questions"] if not q.get("omit")]  # omit = 저작권 비공개 эхгүй асуулт
import subprocess as _sp
durs0 = json.load(open(f"{src}/audio/durations.json")) if os.path.exists(f"{src}/audio/durations.json") else {}
HAS_AUDIO = bool(durs0) or os.path.exists(f"{src}/audio/cues.json")
# sections / parts
sections = []
for skill in ("listening", "writing", "reading"):
    sq = [q for q in qs if q["skill"] == skill]
    if not sq: continue
    parts = {}
    for q in sq:
        p = parts.setdefault(q["part"], {"part": q["part"], "q_type": q.get("q_type", "choice"), "range": [q["q_no"], q["q_no"]], "desc": instr_desc(q.get("instruction") or "")})
        p["range"][0] = min(p["range"][0], q["q_no"]); p["range"][1] = max(p["range"][1], q["q_no"])
    sec = {"skill": skill, "time_min": SEC_MIN[skill], "parts": [parts[k] for k in sorted(parts)]}
    if skill == "listening" and HAS_AUDIO: sec["audio_url"] = "audio/listening.mp3"
    sections.append(sec)

def tags(q):
    # Түр хоосон: skill_tags-д монгол нэргүй тул аппд «ko.listening.part5» мэт түүхий чип гардаг байсан.
    return []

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

# Сонсголын бүтэн бичлэг: intro + q01..qNN дарааллаар нийлүүлж listening.mp3; асуулт бүрийн эхлэх/дуусах сек.
import subprocess
durs = json.load(open(f"{src}/audio/durations.json")) if os.path.exists(f"{src}/audio/durations.json") else {}
order = (["intro.mp3"] if "intro.mp3" in durs else []) + [f"q{n:02d}.mp3" for n in range(1, 200) if f"q{n:02d}.mp3" in durs]
cue = {}
LISTEN = f"{src}/audio/listening.mp3"
if order:
    t = 0.0
    for f in order:
        cue[f] = (round(t, 2), round(t + durs[f], 2)); t += durs[f]
    if not os.path.exists(LISTEN) or os.path.getmtime(LISTEN) < max(os.path.getmtime(f"{src}/audio/{f}") for f in order):
        lst = f"{src}/audio/concat.txt"
        open(lst, "w").write("".join(f"file '{src}/audio/{f}'\n" for f in order))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", LISTEN], check=True)
elif os.path.exists(f"{src}/audio/cues.json"):
    # Бүтэн бичлэг + whisper/align цаг (align.py)
    cj = json.load(open(f"{src}/audio/cues.json"))
    cue = {k: tuple(v) for k, v in cj["cues"].items()}
    order = sorted(cue)
    shutil.copy(f"{src}/audio/full.mp3", LISTEN)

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
    audio_url = None; a_start = a_end = None
    if q["skill"] == "listening" and order:
        af = q.get("audio")
        audio_url = "audio/listening.mp3"; assets.add("audio/listening.mp3")
        if af in cue:
            a_start, a_end = cue[af]
            if q.get("audio_pair_first"):
                first = next(p for p in qs if p["q_no"] == q["audio_pair_first"])
                if first.get("audio") in cue: a_start = cue[first["audio"]][0]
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
        "audio_start_sec": a_start, "audio_end_sec": a_end,
        "audio_transcript": transcript, "tutor_note": tutor(q, e),
    })

pkg = {
    "test_id": tid, "hsk_level": level, "language": "ko",
    "title": f"TOPIK {roman} — {rnd}-р шалгалт (жинхэнэ шалгалт)" + ("" if HAS_AUDIO else " — сонсголгүй"),
    "total_questions": len(rows), "time_limit_min": sum(s["time_min"] for s in sections),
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
