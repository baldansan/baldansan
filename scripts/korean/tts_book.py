"""Номын хичээлийн JSON (components/hangul/book<key>/lNN.json)-оос бүх дууг үүсгэнэ.
  pip install supertonic ;  python scripts/korean/tts_book.py <номын key: 2, 3a, …> <хичээл…>
Id-ийн дүрэм components/hangul/book1-build.ts-тэй адил: u<i>, g<дүрэм>-<i>, w<бүлэг>-<i>, s<бүлэг>-<i>, d<i>, q<i>, r<i>.
  --new: зөвхөн байхгүй клипийг үүсгэнэ (хичээлд талбар нэмсэн үед).
"""
import json, os, re, subprocess, sys, tempfile
from supertonic import TTS

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
tts = TTS()
F, M = tts.get_voice_style("F1"), tts.get_voice_style("M1")
TRIM = "silenceremove=start_periods=1:start_threshold=-45dB"

def make(text, style, out):
    n = len(re.sub(r"[^가-힣]", "", text))
    speed = 0.8 if n <= 1 else 0.85 if n <= 4 else 0.9
    wav, _ = tts.synthesize(text, voice_style=style, lang="ko", speed=speed, total_steps=12)
    tmp = os.path.join(tempfile.gettempdir(), f"b1tts-{os.getpid()}.wav")
    tts.save_audio(wav, tmp)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-af",
                    f"{TRIM},areverse,{TRIM},areverse,adelay=150,apad=pad_dur=0.25,loudnorm=I=-18:TP=-2",
                    "-ac", "1", "-ar", "32000", "-b:a", "48k", out], check=True)

def items(spec):
    for i, u in enumerate(spec.get("warmup", [])):
        yield f"u{i+1}", u[0], F
    for gi, g in enumerate(spec["grammar"]):
        for i, e in enumerate(g.get("examples", [])):
            yield f"g{gi+1}-{i+1}", e[1], M if e[0] == "나" else F
    for gi, g in enumerate(spec["words"]):
        for i, w in enumerate(g["items"]):
            yield f"w{gi+1}-{i+1}", w[0], F
    for gi, g in enumerate(spec["sentences"]):
        for i, s in enumerate(g["items"]):
            yield f"s{gi+1}-{i+1}", s[0], F
    for i, d in enumerate(spec["dialogue"]["items"]):
        yield f"d{i+1}", d[1], M if d[0] == "m" else F
    for i, q in enumerate(spec["replies"]):
        yield f"q{i+1}", q[0], F
    for i, r in enumerate(spec["reading"]["items"]):
        yield f"r{i+1}", r[0], F

ARGS = [a for a in sys.argv[1:] if a != "--new"]
ONLY_NEW = "--new" in sys.argv
BOOK = ARGS[0]
for n in ARGS[1:]:
    spec = json.load(open(os.path.join(ROOT, f"components/hangul/book{BOOK}", f"l{int(n):02d}.json"), encoding="utf8"))
    out = os.path.join(ROOT, f"public/korean{BOOK}", f"l{int(n)}")
    os.makedirs(out, exist_ok=True)
    for key, text, style in items(spec):
        if ONLY_NEW and os.path.exists(os.path.join(out, key + ".mp3")):
            continue
        make(text, style, os.path.join(out, key + ".mp3"))
        print(n, key, text, flush=True)
