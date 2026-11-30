# -*- coding: utf-8 -*-
"""Номын паспорт: HSK 3.0 (2021 стандарт) үг/дүрмийн жагсаалттай ном бүрийн багцыг тулгаж
хамрах хувийг тооцно → lib/course-passport.data.json (Оршил картанд харагдана).

Хэрэглээ:  python3 scripts/passport/build-course-passport.py
Эх жагсаалт: content/open/hsk30-standard/ (krmanik/HSK-3.0 «New HSK (2025)», CC BY-SA 4.0) — аппын hsk_words хүснэгттэй ижил
"""
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STD = os.path.join(ROOT, "content", "open", "hsk30-standard")

COURSES = {
    "xinhsk1": {"level": 1, "dir": "content/xinhsk1-packages", "prefix": "xinhsk1-l"},
    "xinhsk2": {"level": 2, "dir": "content/xinhsk2-packages", "prefix": "xinhsk2-l"},
    "xinhsk3": {"level": 3, "dir": "content/xinhsk3-packages", "prefix": "xinhsk3-l"},
    "xinhsk4a": {"level": 4, "dir": "content/xinhsk4a-packages", "prefix": "xinhsk4a-l"},
    "xinhsk4b": {"level": 4, "dir": "content/xinhsk4a-packages", "prefix": "xinhsk4b-l"},
}
# Хоёр дэвтэртэй түвшин — нийлбэрийг нь бас харуулна.
COMBINED = {"xinhsk4": ["xinhsk4a", "xinhsk4b"]}


def norm_point(s):
    return (
        str(s)
        .replace("“", "")
        .replace("”", "")
        .replace('"', "")
        .replace("……", "…")
        .replace("、", " ")
        .replace("，", " ")
    )


def load_words(level):
    out = set()
    with open(os.path.join(STD, f"words-{level}.txt"), encoding="utf-8") as f:
        for ln in f:
            w = ln.strip()
            if not w:
                continue
            w = re.sub(r"[（(].*?[)）]", "", w)
            for v in re.split(r"[｜|/]", w):
                v = v.strip()
                if v:
                    out.add(v)
                    if v.endswith("儿") and len(v) > 1:
                        out.add(v[:-1])
    return out


def load_grammar(level):
    """2025 大纲 дүрмийн жагсаалт (json): 语法内容-ийн үгсийг түлхүүр болгоно."""
    pts = []
    data = json.load(open(os.path.join(STD, f"grammar2025-{level}.json"), encoding="utf-8"))
    for i, it in enumerate(data):
        content = re.sub(r"[（(]\d+[)）]", "", str(it.get("语法内容", "")))
        keys = [k.strip() for k in re.split(r"[、，,：:；;/ ]", norm_point(content)) if k.strip()]
        pts.append({"id": f"{level}-{i + 1}", "title": content, "category": it.get("细目") or it.get("类别名称"), "keys": keys})
    return pts


LEVEL_WORDS = {lv: load_words(lv) for lv in range(1, 7)}
LEVEL_GRAMMAR = {lv: load_grammar(lv) for lv in range(1, 7)}


def vocab_forms(w):
    zh = str(w.get("chinese") or w.get("zh") or "").strip()
    zh = re.sub(r"[（(].*?[)）]", "", zh).strip()
    forms = set()
    for v in re.split(r"[｜|/、,，]", zh):
        v = v.strip()
        if v and re.fullmatch(r"[一-鿿]{1,8}", v):
            forms.add(v)
            if v.endswith("儿") and len(v) > 1:
                forms.add(v[:-1])
    return forms


def course_passport(cid, cfg):
    level = cfg["level"]
    lvl_words = LEVEL_WORDS[level]
    lower = set()
    for lv in range(1, level):
        lower |= LEVEL_WORDS[lv]
    higher = set()
    for lv in range(level + 1, 7):
        higher |= LEVEL_WORDS[lv]

    lessons = []
    all_forms = set()
    book_points = []
    for d in sorted(glob.glob(os.path.join(ROOT, cfg["dir"], cfg["prefix"] + "*"))):
        if not os.path.isdir(d):
            continue
        lid = os.path.basename(d)
        vp = os.path.join(d, "vocabulary.json")
        if not os.path.exists(vp):
            continue
        vocab = json.load(open(vp, encoding="utf-8"))
        forms = set()
        for w in vocab:
            forms |= vocab_forms(w)
        new_forms = forms - all_forms
        all_forms |= forms
        gp = os.path.join(d, "grammar.json")
        pts = []
        if os.path.exists(gp):
            g = json.load(open(gp, encoding="utf-8"))
            items = g if isinstance(g, list) else g.get("points") or g.get("items") or []
            pts = [str(it.get("point") or it.get("title") or "") for it in items if isinstance(it, dict)]
        book_points.extend(pts)
        lessons.append(
            {
                "id": lid,
                "words": len(vocab),
                "levelWords": len(new_forms & lvl_words),
                "lowerWords": len((new_forms - lvl_words) & lower),
                "higherWords": len((new_forms - lvl_words - lower) & higher),
                "otherWords": len(new_forms - lvl_words - lower - higher),
                "grammar": len(pts),
            }
        )

    covered_words = sorted(all_forms & lvl_words)
    # Дүрэм: албан цэгийн түлхүүр үг номын цэгийн гарчигт байвал хамарсан гэж үзнэ (ойролцоо).
    norm_pts = [norm_point(p) for p in book_points]
    covered_g = []
    for pt in LEVEL_GRAMMAR[level]:
        hit = False
        for k in pt["keys"]:
            if len(k) < 1:
                continue
            kk = norm_point(k)
            # ганц ханзтай түлхүүр (ж: 得, 却) — бүхэл гарчигт биш, хашилттай хэлбэрт нь л тулгана
            if len(kk) == 1:
                if any(re.search(r"(^|[^一-鿿])" + re.escape(kk) + r"($|[^一-鿿])", p) for p in norm_pts):
                    hit = True
            elif any(kk in p for p in norm_pts):
                hit = True
            if hit:
                break
        if hit:
            covered_g.append(pt["id"])

    return {
        "level": level,
        "lessons": len(lessons),
        "wordsTotal": sum(l["words"] for l in lessons),
        "levelWords": {"covered": len(covered_words), "total": len(lvl_words)},
        "lowerWords": sum(l["lowerWords"] for l in lessons),
        "higherWords": sum(l["higherWords"] for l in lessons),
        "otherWords": sum(l["otherWords"] for l in lessons),
        "grammar": {"covered": len(covered_g), "total": len(LEVEL_GRAMMAR[level]), "bookPoints": len(book_points)},
        "byLesson": lessons,
        "_coveredWordSet": set(covered_words),
        "_coveredGrammar": set(covered_g),
    }


out = {}
for cid, cfg in COURSES.items():
    out[cid] = course_passport(cid, cfg)

for cid, parts in COMBINED.items():
    level = out[parts[0]]["level"]
    words = set()
    gram = set()
    for p in parts:
        words |= out[p]["_coveredWordSet"]
        gram |= out[p]["_coveredGrammar"]
    out[cid] = {
        "level": level,
        "lessons": sum(out[p]["lessons"] for p in parts),
        "wordsTotal": sum(out[p]["wordsTotal"] for p in parts),
        "levelWords": {"covered": len(words), "total": len(LEVEL_WORDS[level])},
        "lowerWords": sum(out[p]["lowerWords"] for p in parts),
        "higherWords": sum(out[p]["higherWords"] for p in parts),
        "otherWords": sum(out[p]["otherWords"] for p in parts),
        "grammar": {"covered": len(gram), "total": len(LEVEL_GRAMMAR[level]), "bookPoints": sum(out[p]["grammar"]["bookPoints"] for p in parts)},
        "byLesson": [],
        "parts": parts,
    }
    for p in parts:
        out[p]["combined"] = cid

for v in out.values():
    v.pop("_coveredWordSet", None)
    v.pop("_coveredGrammar", None)

dst = os.path.join(ROOT, "lib", "course-passport.data.json")
json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for cid, v in out.items():
    print(
        cid,
        f"L{v['level']}",
        f"{v['lessons']} хичээл",
        f"{v['wordsTotal']} үг",
        f"түвшний үг {v['levelWords']['covered']}/{v['levelWords']['total']}",
        f"доод {v['lowerWords']} дээд {v['higherWords']} бусад {v['otherWords']}",
        f"дүрэм {v['grammar']['covered']}/{v['grammar']['total']} (номд {v['grammar']['bookPoints']})",
    )
