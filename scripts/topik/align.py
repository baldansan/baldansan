#!/usr/bin/env python3
"""align.py <TID> — бүтэн сонсголын бичлэг (audio/full.mp3) дээр асуулт бүрийн эхлэх/дуусах секундийг олно → audio/cues.json.

Арга: асуулт бүрийн script-ийн эхний мөрүүдийг (out/<TID>/extract.json) whisper ASR сегментүүдтэй (audio/asr.json)
тулгаж, дарааллыг хадгалан (өмнөх асуултаас хойш) хамгийн эрт сайн тохирох сегментийг олно. Тэгээд тэр сегментийн
өмнө байгаа «N번» зарлал (20с дотор) эсвэл «읽겠습니다»/заавар сегментийг эхлэл болгоно.
Script байхгүй асуултад зөвхөн «N번» зарлалыг (өмнөх эхлэлээс хойш) хэрэглэнэ.
Хос асуулт (TOPIK I 25–30, TOPIK II 21–50): нэг бичлэг → хоёулаа нэг эхлэлтэй; зарлал нь бичлэгийн дараа дуугардаг
тул зарлалыг эхлэл болгодоггүй."""
import json, os, re, sys
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; a = f"{WORK}/src/{tid}/audio"
N = 30 if tid[1] == "1" else 50
PAIR_FIRST = [25, 27, 29] if N == 30 else list(range(21, 50, 2))
PAIRS_ALL = set(PAIR_FIRST) | {n + 1 for n in PAIR_FIRST}
segs = json.load(open(f"{a}/asr.json", encoding="utf-8"))
total = segs[-1]["e"]

def norm(t): return re.sub(r"[^가-힣0-9]", "", t)
def bigrams(t):
    t = norm(t); return {t[i:i + 2] for i in range(len(t) - 1)}

# «N번» зарлалууд: (n, time) — «정답은 N번», «1번부터», «50번까지» хасаад
marks = []
for s in segs:
    t = s["t"]
    for m in re.finditer(r"(\d{1,2})\s*번", t):
        pre = t[max(0, m.start() - 6):m.start()]; post = t[m.end():m.end() + 3]
        if "정답" in pre or "답은" in pre or post.startswith(("부터", "까지", "에서", "이나", "째")): continue
        n = int(m.group(1))
        if not 1 <= n <= N: continue
        frac = m.start() / max(1, len(t)); tm = s["s"] + frac * (s["e"] - s["s"])
        if len(norm(t)) <= 4 and s["e"] - s["s"] > 4: tm = s["e"] - 2.0   # чимээгүй хэсэг сегментэд орсон
        marks.append((n, tm))

# Чимээгүй завсрууд (ffmpeg silencedetect) — whisper-ийн сегментийн эхлэл заримдаа өмнөх чимээгүйг багтаадаг тул
# асуултын жинхэнэ эхлэл = тохирсон сегментийн өмнөх сүүлийн урт (≥4с) чимээгүйн төгсгөл («N번» зарлал тэндээс эхэлнэ).
import subprocess
sp = f"{a}/silence.json"
if os.path.exists(sp):
    sil = json.load(open(sp))
else:
    out = subprocess.run(["ffmpeg", "-v", "info", "-i", f"{a}/full.mp3", "-af", "silencedetect=noise=-35dB:d=1.0", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    sil = []; cur = None
    for m in re.finditer(r"silence_(start|end): ([\d.]+)", out):
        if m.group(1) == "start": cur = float(m.group(2))
        elif cur is not None: sil.append([cur, float(m.group(2))]); cur = None
    json.dump(sil, open(sp, "w"))
# Ярианы блокууд (≥6с чимээгүйгээр хуваасан). Асуултын эхлэл = anchor (зарлал/эхийн цаг) агуулсан блокийн эхлэл;
# anchor блокийн эхнээс 6с-ээс хол (заавар+жишээ нэг блокт) бол anchor өөрөө.
blocks = []; pos = 0.0
for b, e in sil:
    if e - b >= 6:
        if b - pos > 1.0: blocks.append((pos, b))
        pos = e
if total - pos > 1.0: blocks.append((pos, total))
used_blocks = {}   # блокийн индекс → тэр блок дахь сүүлийн асуултын эхлэл
def snap(anchor, tol=6):
    for i, (b, e) in enumerate(blocks):
        if b - 1.0 <= anchor <= e or anchor < b:
            crowded = i in used_blocks and anchor - used_blocks[i] < 9   # өмнөх асуулттай нэг блокт хэт ойр (whisper цаг зөрсөн)
            if anchor < b - 1.0 or crowded:
                j = i if (anchor < b - 1.0 and not crowded and i not in used_blocks) else i + 1
                while j in used_blocks: j += 1
                if j >= len(blocks): return anchor
                used_blocks[j] = blocks[j][0]; return blocks[j][0]
            st = b if (anchor - b < tol and i not in used_blocks) else anchor
            used_blocks[i] = st; return st
    return anchor
# Блок бүрийн эхний 4.5с-ийн whisper шошго («N번» зарлал блокийн эхэнд байдаг → хамгийн найдвартай эх).
lp = f"{a}/block_labels.json"
labels = json.load(open(lp, encoding="utf-8")) if os.path.exists(lp) else None
if not labels or len(labels) != len(blocks):
    import numpy as np
    from faster_whisper import WhisperModel
    wm = WhisperModel("small", device="cpu", compute_type="int8")
    labels = []
    for b, e in blocks:
        pcm = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{b:.2f}", "-t", f"{min(4.5, e - b):.2f}", "-i", f"{a}/full.mp3",
                              "-ar", "16000", "-ac", "1", "-f", "s16le", "-"], capture_output=True).stdout
        au = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768
        sg, _ = wm.transcribe(au, language="ko", beam_size=3, vad_filter=False)
        labels.append(" ".join(x.text.strip() for x in sg))
    json.dump(labels, open(lp, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
def label_nums(t):
    out = []
    for mm in re.finditer(r"(\d{1,2})\s*번", t):
        pre = t[max(0, mm.start() - 6):mm.start()]; post = t[mm.end():mm.end() + 3]
        if "정답" in pre or "답은" in pre or post.startswith(("부터", "까지", "에서", "이나", "째")): continue
        out.append(int(mm.group(1)))
    return out
block_of_num = {}   # n → блокийн эхлэл (шошгонд N번 байгаа, хосын биш)
for (b, e), lab in zip(blocks, labels):
    ns = label_nums(lab)
    if ns and ns[0] not in PAIRS_ALL and ns[0] not in block_of_num: block_of_num[ns[0]] = b

ex = {}
xp = f"{WORK}/out/{tid}/extract.json"
if os.path.exists(xp):
    for q in json.load(open(xp, encoding="utf-8"))["questions"]:
        if q.get("script"): ex[q["q_no"]] = " ".join(l["ko"] for l in q["script"][:3])
seg_bg = [bigrams(s["t"] + " " + (segs[i + 1]["t"] if i + 1 < len(segs) else "")) for i, s in enumerate(segs)]

starts = {}; how = {}
prev = 0.0
for n in range(1, N + 1):
    if n - 1 in PAIR_FIRST and n - 1 in starts:
        starts[n] = starts[n - 1]; how[n] = how[n - 1]; continue
    lo = prev + 4
    hi0 = lo + (420 if (n in PAIR_FIRST or n - 2 in PAIR_FIRST or n - 1 in PAIR_FIRST) else 150) + (400 if n - 2 in PAIR_FIRST else 0)
    if n == 1: hi0 = 420   # оршил, заавар урт
    hi0 += 150 * sum(1 for k in range(1, n) if how.get(k) == "GUESS")   # өмнөх таамаг бол цонхыг тэлнэ
    if n in ex and n not in PAIR_FIRST:
        # Блокийн шошго (эхний 4.5с) нь энэ асуултын эхний мөртэй таарвал тэр блокоос эхэлнэ (хамгийн найдвартай)
        gb = bigrams(ex[n]); hit = None
        for (b, e), lab in zip(blocks, labels):
            if not (lo <= b <= hi0): continue
            ga = bigrams(re.sub(r"\d+\s*번", " ", lab))
            if len(ga) >= 3 and len(ga & gb) / len(ga) >= 0.5: hit = b; break
        if hit is not None:
            starts[n] = hit; how[n] = "label-script"; prev = hit
            used_blocks[next(i for i, (b, e) in enumerate(blocks) if b == hit)] = hit; continue
    if n in block_of_num and lo <= block_of_num[n] <= hi0:
        starts[n] = block_of_num[n]; how[n] = "label"; prev = starts[n]
        used_blocks[next(i for i, (b, e) in enumerate(blocks) if b == starts[n])] = starts[n]; continue
    # Өмнөх асуултаас хэт хол сегментийг авахгүй (нэг асуулт ≤150с, хос ≤420с, өмнөх нь хос бол түүний уртыг нэмнэ)
    hi = hi0
    st = None
    if n in ex:
        gb = bigrams(ex[n])
        best = 0.0; best_i = None
        for i, s in enumerate(segs):
            if s["s"] < lo or s["s"] > hi: continue
            ga = seg_bg[i]
            if len(ga) < 3: continue
            v = len(ga & gb) / len(ga)
            if v > best + 0.08: best, best_i = v, i   # эрт тохирсныг (эхний уншилт) хадгална
        if best_i is not None and best >= 0.3:
            t0 = segs[best_i]["s"]
            anchor = max(0.0, t0 - 2.5); how[n] = f"script {best:.2f}"
            if n not in PAIR_FIRST:
                mk = [tm for (k, tm) in marks if k == n and t0 - 20 <= tm <= t0 + 1]
                if mk: anchor = max(0.0, min(mk) - 0.6); how[n] = "marker"
            tol = 6
            if n in PAIR_FIRST:
                # хосын блок «두 번 읽겠습니다/다음을 듣고…»-оор эхэлдэг → блокийн эхлэлийг авна
                tol = 12
                for (b, e), lab in zip(blocks, labels):
                    if b - 1.0 <= anchor <= e and any(k in lab for k in ("다음", "읽겠", "듣고", "답하")): tol = 10 ** 6; break
            st = snap(anchor, tol)
    if st is None:
        mk = [tm for (k, tm) in marks if k == n and lo <= tm <= hi]
        if mk: st = snap(max(0.0, mk[0] - 0.6)); how[n] = "marker-only"
    if st is None:
        st = lo; how[n] = "GUESS"
    starts[n] = st; prev = st

cues = {}
for n in range(1, N + 1):
    nxt = next((starts[k] for k in range(n + 1, N + 1) if starts[k] > starts[n] + 8), total)
    cues[f"q{n:02d}.mp3"] = [round(starts[n], 2), round(nxt, 2)]
bad = [k for k, v in cues.items() if v[1] - v[0] < 8 or v[1] - v[0] > 330]
guess = [n for n in how if how[n] == "GUESS"]
json.dump({"cues": cues, "how": how, "guess": guess, "total": total}, open(f"{a}/cues.json", "w"), indent=1)
print(tid, "guess", guess, "suspicious", bad)
