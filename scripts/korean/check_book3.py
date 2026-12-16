"""3A/3B номын хичээлийн JSON-ыг шалгана:  python scripts/korean/check_book3.py [--full] 1 2 ...  (дугааргүй бол бүгд)
--full: багшийн аргын талбарууд (warmup, жишээ яриа, үгийн жишээ, check, can) бүрэн эсэхийг мөн шалгана."""
import json, os, re, sys, glob
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def path(n):
    n = int(n)
    return os.path.join(ROOT, "components/hangul", "book3a" if n <= 10 else "book3b", f"l{n:02d}.json")
HG = re.compile(r"[가-힣]"); CY = re.compile(r"[А-Яа-яЁёӨөҮү]")
def check(path):
    e = []
    try: s = json.load(open(path, encoding="utf8"))
    except Exception as x: return [f"JSON уншигдсангүй: {x}"]
    def ko(v, w):
        if not isinstance(v, str) or not HG.search(v): e.append(f"{w}: солонгос бичвэр алга: {v!r}")
        elif CY.search(v): e.append(f"{w}: солонгос талд кирилл орсон: {v!r}")
    def mn(v, w):
        if not isinstance(v, str) or not CY.search(v): e.append(f"{w}: монгол бичвэр алга: {v!r}")
    for k in ("n", "title", "mn", "lead", "grammar", "words", "sentences", "dialogue", "replies", "reading", "done"):
        if k not in s: e.append(f"талбар алга: {k}")
    if e: return e
    ko(s["title"], "title"); mn(s["mn"], "mn"); mn(s["lead"], "lead")
    if not 3 <= len(s["grammar"]) <= 4: e.append(f"grammar 3–4 байх ёстой (одоо {len(s['grammar'])})")
    for i, g in enumerate(s["grammar"]):
        ko(g.get("glyph"), f"grammar[{i}].glyph"); mn(g.get("title"), f"grammar[{i}].title"); mn(g.get("text"), f"grammar[{i}].text")
        if len(g.get("glyph", "")) > 14: e.append(f"grammar[{i}].glyph 14 тэмдэгтээс урт")
        if not 120 <= len(g.get("text", "")) <= 420: e.append(f"grammar[{i}].text урт {len(g.get('text',''))} (120–420)")
    seen = set(); nw = 0
    if not 2 <= len(s["words"]) <= 3: e.append("words 2–3 бүлэг")
    for gi, g in enumerate(s["words"]):
        mn(g.get("title"), f"words[{gi}].title")
        if not 8 <= len(g["items"]) <= 12: e.append(f"words[{gi}] {len(g['items'])} үг (8–12)")
        for w in g["items"]:
            nw += 1
            if len(w) not in (2, 3, 5): e.append(f"үгийн мөр буруу: {w}"); continue
            ko(w[0], "word"); mn(w[1], f"word {w[0]}")
            if w[0] in seen: e.append(f"давхардсан үг: {w[0]}")
            seen.add(w[0])
    if "choices" in s: e.append("choices талбар байх ёсгүй — дасгал нь grammar[i].practice дотор")
    for ci, g in enumerate(s["grammar"]):
        c = g.get("practice")
        if not c: e.append(f"grammar[{ci}].practice алга"); continue
        mn(c.get("title"), f"practice[{ci}].title"); mn(c.get("ask"), f"practice[{ci}].ask")
        if not 6 <= len(c["rounds"]) <= 8: e.append(f"practice[{ci}] {len(c['rounds'])} мөр (6–8)")
        shows = set()
        for r in c["rounds"]:
            if len(r) != 4: e.append(f"practice[{ci}] мөр 4 зүйлтэй байх ёстой: {r}"); continue
            for x in r: ko(x, f"practice[{ci}]")
            if len(set(r[1:])) != 3: e.append(f"practice[{ci}] сонголт давхардсан: {r}")
            if r[0] in shows: e.append(f"practice[{ci}] асуулт давхардсан: {r[0]}")
            shows.add(r[0])
            if max(len(x) for x in r[1:]) > 16: e.append(f"practice[{ci}] сонголт 16 тэмдэгтээс урт: {r}")
            if len(r[0]) > 34: e.append(f"practice[{ci}] асуулт 34 тэмдэгтээс урт: {r[0]}")
        ex = g.get("examples")
        if FULL or ex is not None:
            if not ex or len(ex) not in (4, 6): e.append(f"grammar[{ci}].examples 4 эсвэл 6 мөр байх ёстой"); continue
            for i, it in enumerate(ex):
                if len(it) != 3 or it[0] != ("가" if i % 2 == 0 else "나"): e.append(f"grammar[{ci}].examples[{i}] нь [가/나 ээлжлэн, солонгос, монгол] байх ёстой: {it}"); continue
                ko(it[1], "example"); mn(it[2], f"example {it[1]}")
                if len(it[1]) > 44: e.append(f"жишээ яриа 44 тэмдэгтээс урт: {it[1]}")
    if FULL:
        w = s.get("warmup")
        if not w or len(w) != 2: e.append("warmup яг 2 асуулт")
        else:
            for it in w: ko(it[0], "warmup"); mn(it[1], f"warmup {it[0]}")
        for gi, g in enumerate(s["words"]):
            for it in g["items"]:
                if len(it) != 5: e.append(f"үг {it[0]}: [солонгос, монгол, зураг эсвэл \"\", жишээ, жишээний монгол] 5 зүйл байх ёстой"); continue
                ko(it[3], f"үгийн жишээ {it[0]}"); mn(it[4], f"үгийн жишээ {it[0]}")
                if len(it[3]) > 30: e.append(f"үгийн жишээ 30 тэмдэгтээс урт: {it[3]}")
                if CY.search(it[2]) or HG.search(it[2]): e.append(f"үг {it[0]}: 3-р зүйл нь emoji эсвэл хоосон байх ёстой")
        for key in ("dialogue", "reading"):
            ch = s[key].get("check")
            if not ch or not 2 <= len(ch) <= 3: e.append(f"{key}.check 2–3 асуулт"); continue
            for r in ch:
                if len(r) != 4 or len(set(r[1:])) != 3: e.append(f"{key}.check мөр [асуулт, зөв, буруу, буруу]: {r}"); continue
                for x in r: mn(x, f"{key}.check")
                if max(len(x) for x in r[1:]) > 40: e.append(f"{key}.check сонголт 40 тэмдэгтээс урт: {r}")
        can = s["done"].get("can")
        if not can or len(can) != 3: e.append("done.can яг 3 зүйл")
        else:
            for x in can: mn(x, "done.can")
    ns = 0; sset = set()
    if not 2 <= len(s["sentences"]) <= 4: e.append("sentences 2–4 бүлэг")
    for gi, g in enumerate(s["sentences"]):
        mn(g.get("title"), f"sentences[{gi}].title")
        if not 4 <= len(g["items"]) <= 6: e.append(f"sentences[{gi}] {len(g['items'])} өгүүлбэр (4–6)")
        for it in g["items"]:
            ns += 1; ko(it[0], "sentence"); mn(it[1], f"sentence {it[0]}")
            if it[0] in sset: e.append(f"давхардсан өгүүлбэр: {it[0]}")
            sset.add(it[0])
            if len(it[0]) > 38: e.append(f"өгүүлбэр 38 тэмдэгтээс урт ({len(it[0])}): {it[0]}")
    d = s["dialogue"]; mn(d.get("title"), "dialogue.title")
    if not 6 <= len(d["items"]) <= 8: e.append(f"dialogue {len(d['items'])} мөр (6–8)")
    for it in d["items"]:
        if it[0] not in ("m", "f"): e.append(f"dialogue хэн нь m/f биш: {it}")
        ko(it[1], "dialogue"); mn(it[2], f"dialogue {it[1]}")
        if len(it[1]) > 48: e.append(f"dialogue мөр 48 тэмдэгтээс урт: {it[1]}")
    if not 4 <= len(s["replies"]) <= 5: e.append("replies 4–5")
    for r in s["replies"]:
        if len(r) != 4: e.append(f"replies мөр 4 зүйлтэй: {r}"); continue
        for x in r: ko(x, "replies")
        if len(set(r[1:])) != 3: e.append(f"replies сонголт давхардсан: {r}")
        if max(len(x) for x in r) > 34: e.append(f"replies 34 тэмдэгтээс урт: {r}")
    rd = s["reading"]; mn(rd.get("lead"), "reading.lead")
    if not 6 <= len(rd["items"]) <= 8: e.append(f"reading {len(rd['items'])} өгүүлбэр (6–8)")
    for it in rd["items"]:
        ko(it[0], "reading"); mn(it[1], f"reading {it[0]}")
        if len(it[0]) > 44: e.append(f"reading өгүүлбэр 44 тэмдэгтээс урт: {it[0]}")
    mn(s["done"].get("title"), "done.title"); mn(s["done"].get("lead"), "done.lead")
    txt = json.dumps(s, ensure_ascii=False)
    for bad in ("багш шалгана", "TODO", "???"):
        if bad in txt: e.append(f"хориотой бичвэр: {bad}")
    return e
FULL = "--full" in sys.argv
ns = [a for a in sys.argv[1:] if a != "--full"] or list(range(1, 21))
bad = 0
for n in ns:
    p = path(n)
    errs = check(p) if os.path.exists(p) else ["файл алга"]
    bad += bool(errs)
    print(f"l{int(n):02d}:", "OK" if not errs else "")
    for x in errs: print("   -", x)
sys.exit(1 if bad else 0)
