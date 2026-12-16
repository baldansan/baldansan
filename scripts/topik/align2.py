#!/usr/bin/env python3
"""align2.py <TID> — бүтэн бичлэгийг чимээгүй завсраар (≥6с) блок болгон хувааж, блок бүрийн эхний 4 секундийг
whisper-ээр уншиж («N번» зарлал / заавар) асуулт бүрийн эхлэлийг олно → audio/cues.json.
Бүтэн ASR-ийн цаг заримдаа 30с зөрдөг (whisper) тул блокийн хил (ffmpeg silencedetect) нь найдвартай эх.
- Ганц асуулт: «N번» зарлалаар эхэлсэн блок = асуулт N-ийн эхлэл (зарлал + асуулт + хариулах завсар нэг блок).
- Хос асуулт (TOPIK I 25–30, TOPIK II 21–50): зарлал «N번, N+1번» бичлэгийн ДАРАА (хариулах завсар) дуугардаг тул
  хосын эхлэл = өмнөх асуултын төгсгөлийн дараах, зөвхөн заавар биш эхний блок («두 번 읽겠습니다» + эх).
Гаралт: cues.json {"cues": {"qNN.mp3": [start, end]}, "labels": [...]}."""
import json, os, re, subprocess, sys
import numpy as np
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; a = f"{WORK}/src/{tid}/audio"
N = 30 if tid[1] == "1" else 50
PAIR_FIRST = [25, 27, 29] if N == 30 else list(range(21, 50, 2))
PAIRS = set(PAIR_FIRST) | {n + 1 for n in PAIR_FIRST}
MIN_SIL = 6.0

sp = f"{a}/silence.json"
if not os.path.exists(sp):
    out = subprocess.run(["ffmpeg", "-v", "info", "-i", f"{a}/full.mp3", "-af", "silencedetect=noise=-35dB:d=1.0", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    sil = []; cur = None
    for m in re.finditer(r"silence_(start|end): ([\d.]+)", out):
        if m.group(1) == "start": cur = float(m.group(2))
        elif cur is not None: sil.append([cur, float(m.group(2))]); cur = None
    json.dump(sil, open(sp, "w"))
sil = json.load(open(sp))
total = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"{a}/full.mp3"],
                             capture_output=True, text=True).stdout.strip())
long_sil = [(b, e) for b, e in sil if e - b >= MIN_SIL]
# блокууд: урт чимээгүйн төгсгөлөөс дараагийн урт чимээгүйн эхлэл хүртэл
blocks = []; pos = 0.0
for b, e in long_sil:
    if b - pos > 1.0: blocks.append([pos, b])
    pos = e
if total - pos > 1.0: blocks.append([pos, total])

lp = f"{a}/block_labels.json"
if os.path.exists(lp) and len(json.load(open(lp))) == len(blocks):
    labels = json.load(open(lp))
else:
    from faster_whisper import WhisperModel
    m = WhisperModel("small", device="cpu", compute_type="int8")
    labels = []
    for b, e in blocks:
        dur = min(4.5, e - b)
        pcm = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{b:.2f}", "-t", f"{dur:.2f}", "-i", f"{a}/full.mp3",
                              "-ar", "16000", "-ac", "1", "-f", "s16le", "-"], capture_output=True).stdout
        audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768
        segs, _ = m.transcribe(audio, language="ko", beam_size=3, vad_filter=False)
        labels.append(" ".join(s.text.strip() for s in segs))
    json.dump(labels, open(lp, "w", encoding="utf-8"), ensure_ascii=False, indent=0)

def nums(t):
    out = []
    for mm in re.finditer(r"(\d{1,2})\s*번", t):
        pre = t[max(0, mm.start() - 6):mm.start()]; post = t[mm.end():mm.end() + 3]
        if "정답" in pre or "답은" in pre or post.startswith(("부터", "까지", "에서", "이나", "째")): continue
        out.append(int(mm.group(1)))
    return out
def is_instr(t):
    return any(k in t for k in ("고르십시오", "답하십시오", "보기", "다음은", "다음을", "듣고", "문제입니다", "읽겠습니다"))

starts = {}; how = {}
expect = 1; last_end_block = -1   # өмнөх асуултын сүүлийн блокийн индекс
i = 0
while i < len(blocks) and expect <= N:
    lab = labels[i]; ns = nums(lab)
    if expect in PAIR_FIRST:
        # хосын эхлэл: өмнөх асуултын төгсгөлөөс хойших, заавар биш эхний блок
        j = i
        while j < len(blocks) and is_instr(labels[j]) and not labels[j].strip().startswith(tuple(f"{k}번" for k in range(1, 51))) and "읽겠" not in labels[j]:
            j += 1
        if j >= len(blocks): break
        starts[expect] = blocks[j][0]; starts[expect + 1] = blocks[j][0]; how[expect] = how[expect + 1] = f"pair@{j}:{labels[j][:20]}"
        # хосын төгсгөл = «N번, N+1번» зарлалтай блок (эсвэл дараагийн зарлал/зааврын өмнө)
        k = j + 1
        while k < len(blocks):
            nk = nums(labels[k])
            if nk and (expect in nk or expect + 1 in nk): break
            if nk and nk[0] > expect + 1: k -= 1; break
            k += 1
        i = min(k + 1, len(blocks)); expect += 2; continue
    if ns and ns[0] == expect:
        starts[expect] = blocks[i][0]; how[expect] = f"num@{i}"; expect += 1; i += 1; continue
    if ns and ns[0] == expect + 1 and (expect - 1) in starts:
        # зарлал алдагдсан (whisper) — энэ блокийн өмнөх, заавар биш блок = expect
        print(f"!! q{expect}: зарлал олдсонгүй, өмнөх блокийг авав")
        prev_blk = i - 1
        while prev_blk > last_end_block and is_instr(labels[prev_blk]): prev_blk -= 1
        if prev_blk > last_end_block and prev_blk not in [int(h.split('@')[1].split(':')[0]) for h in how.values() if '@' in h]:
            starts[expect] = blocks[prev_blk][0]; how[expect] = f"guess@{prev_blk}"
        else:
            starts[expect] = blocks[i][0] - 1; how[expect] = "GUESS"
        expect += 1; continue
    i += 1
missing = [n for n in range(1, N + 1) if n not in starts]
for n in missing:
    lo = max([starts[k] for k in starts if k < n], default=0.0); hi = min([starts[k] for k in starts if k > n], default=total)
    starts[n] = lo + 8 if n - 1 in starts else (lo + hi) / 2; how[n] = "GUESS"
cues = {}
for n in range(1, N + 1):
    nxt = next((starts[k] for k in range(n + 1, N + 1) if starts[k] > starts[n] + 8), total)
    cues[f"q{n:02d}.mp3"] = [round(starts[n], 2), round(nxt, 2)]
bad = [k for k, v in cues.items() if v[1] - v[0] < 8 or v[1] - v[0] > 330]
json.dump({"cues": cues, "how": {str(k): v for k, v in how.items()}, "missing": missing, "total": total,
           "labels": [[round(b), round(e), l] for (b, e), l in zip(blocks, labels)]}, open(f"{a}/cues.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(tid, "blocks", len(blocks), "missing", missing, "suspicious", bad)
