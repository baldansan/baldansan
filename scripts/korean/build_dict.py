"""Солонгос-монгол толийг аппын хэрэглэх жижиг файлууд болгоно.

Эх: 국립국어원 한국어기초사전 (krdict.korean.go.kr), CC BY-SA 2.0 KR.
  1) XML-ийг задалж нэг JSON болгоно (parse алхам — тусдаа, all.json гарна).
  2) python3 scripts/korean/build_dict.py <all.json> public/korean-dict
Гарах: k/<эхний гийгүүлэгч>.json (солонгосоор хайх), m/<үсэг>.json (монголоор хайх),
       d/<id % 200>.json (дэлгэрэнгүй: тайлбар, жишээ).
"""
import json, os, re, sys, shutil
src, out = sys.argv[1], sys.argv[2]
POS = ["", "명사", "동사", "형용사", "부사", "대명사", "수사", "관형사", "감탄사", "조사", "어미", "접사", "의존 명사", "보조 동사", "보조 형용사", "품사 없음"]
LV = ["", "초급", "중급", "고급"]
MN = "абвгдеёжзийклмноөпрстуүфхцчшщъыьэюя"
d = json.load(open(src, encoding="utf8"))
for sub in ("k", "m", "d"):
    shutil.rmtree(os.path.join(out, sub), ignore_errors=True)
    os.makedirs(os.path.join(out, sub))
K, M, D = {}, {}, {}
def code(lst, v):
    return lst.index(v) if v in lst else 0
def shard(w):
    for ch in w:
        c = ord(ch)
        if 0xAC00 <= c <= 0xD7A3:
            return str((c - 0xAC00) // 588)
        if 0x3131 <= c <= 0x314E:
            return "x"
    return "x"
n = 0
for e in d:
    senses = [s for s in e["senses"] if s["mn"]]
    w = e["w"].strip()
    if not senses or not w:
        continue
    n += 1
    uid = n  # эх id давхцдаг (хэлц үг эх үгийнхээ id-г авдаг) тул өөрийн дугаар
    lv = code(LV, e["lv"])
    mn = "; ".join(dict.fromkeys(s["mn"] for s in senses[:3]))
    K.setdefault(shard(w), []).append([uid, w, code(POS, e["pos"]), lv, mn])
    seen = set()
    for s in senses:
        for t in re.split(r"[,;]", s["mn"]):
            t = re.sub(r"\(.*?\)", "", t).strip().lower()
            if len(t) < 2 or t[0] not in MN or (t, uid) in seen:
                continue
            seen.add((t, uid))
            M.setdefault(str(MN.index(t[0])), []).append([t, uid, w, lv])
    ds = []
    for s in senses:
        ex = [x for t, x in s["ex"] if t == "구"][:1] + [x for t, x in s["ex"] if t == "문장"][:1]
        ds.append([s["mn"], s["mnDef"], ex])
    D.setdefault(str(uid % 200), {})[str(uid)] = [w, e["pos"], lv, e["pron"], e["unit"], ds]
def dump(sub, name, obj):
    with open(os.path.join(out, sub, name + ".json"), "w", encoding="utf8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
for k, rows in K.items():
    rows.sort(key=lambda r: (r[1], -1 if r[3] == 1 else r[3] or 9))
    dump("k", k, rows)
for k, rows in M.items():
    rows.sort(key=lambda r: (r[0], r[3] or 9))
    dump("m", k, rows)
for k, obj in D.items():
    dump("d", k, obj)
print(n, "үг;", len(K), "k,", len(M), "m,", len(D), "d файл")
