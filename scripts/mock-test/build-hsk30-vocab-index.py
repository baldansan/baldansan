"""HSK 3.0 номуудын (xinhsk*) хичээл бүрийн үгийн индекс → public/_imp/hsk30-vocab-index.json
Хэрэглээ: загвар шалгалтын (M…) асуулт бүрийг хамгийн ойр хичээлд (target_lesson_id) холбоход.
"""
import json, glob, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
COURSES = {1: ["xinhsk1"], 2: ["xinhsk2"], 3: ["xinhsk3"], 4: ["xinhsk4a", "xinhsk4b"]}
out = {}
for level, courses in COURSES.items():
    out[str(level)] = {}
    for c in courses:
        base = f"content/xinhsk4a-packages" if c == "xinhsk4b" else f"content/{c}-packages"
        for d in sorted(glob.glob(os.path.join(ROOT, base, f"{c}-l*"))):
            if not os.path.isdir(d):
                continue
            lid = os.path.basename(d)
            vp = os.path.join(d, "vocabulary.json")
            if not os.path.exists(vp):
                continue
            vocab = json.load(open(vp, encoding="utf-8"))
            words = []
            for w in vocab:
                zh = str(w.get("chinese") or w.get("zh") or "").strip()
                zh = re.sub(r"[（(].*?[)）]", "", zh).strip()
                if zh and re.fullmatch(r"[一-鿿]{1,6}", zh):
                    words.append(zh)
            # дүрмийн цэгийн ханз хэлбэр ч нэмнэ (ж: 不但…而且)
            gp = os.path.join(d, "grammar.json")
            if os.path.exists(gp):
                try:
                    g = json.load(open(gp, encoding="utf-8"))
                    items = g if isinstance(g, list) else g.get("points") or g.get("items") or []
                    for it in items:
                        t = str(it.get("point") or "")
                        # «指示代词“任何”» → хашилт доторх хэсгийг л авна
                        for part in re.findall(r"[“\"]([^”\"]{1,8})[”\"]", t):
                            for piece in re.findall(r"[\u4e00-\u9fff]{2,4}", part):
                                words.append(piece)
                except Exception:
                    pass
            out[str(level)][lid] = sorted(set(words))
dst = os.path.join(ROOT, "public", "_imp", "hsk30-vocab-index.json")
json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False)
print({k: len(v) for k, v in out.items()}, sum(len(w) for lv in out.values() for w in lv.values()), "words")
