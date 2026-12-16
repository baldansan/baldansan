"""6A/6B номын бүлгийн JSON (components/hangul/book6/a01.json … b10.json)-оос бүх дууг үүсгэнэ.
  pip install supertonic ;  python scripts/korean/tts_book6.py a1 a2 b10
Id-ийн дүрэм components/hangul/book1-build.ts-тэй адил: w<бүлэг>-<i>, s<бүлэг>-<i>, d<i>, q<i>, r<i>.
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
    tmp = os.path.join(tempfile.gettempdir(), f"b6tts-{os.getpid()}.wav")
    tts.save_audio(wav, tmp)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-af",
                    f"{TRIM},areverse,{TRIM},areverse,adelay=150,apad=pad_dur=0.25,loudnorm=I=-18:TP=-2",
                    "-ac", "1", "-ar", "44100", "-b:a", "80k", out], check=True)

def items(spec):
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
    for i, t in enumerate(spec.get("talk", [])):
        yield f"k{i+1}", t[0], F
    for i, t in enumerate(spec.get("task", {}).get("frames", [])):
        yield f"tf{i+1}", t[0], F
    for i, t in enumerate(spec.get("task", {}).get("model", [])):
        yield f"tm{i+1}", t[0], F

for key in [a for a in sys.argv[1:] if not a.startswith("--")]:
    book, n = key[0], int(key[1:])
    spec = json.load(open(os.path.join(ROOT, "components/hangul/book6", f"{book}{n:02d}.json"), encoding="utf8"))
    out = os.path.join(ROOT, "public/korean6", f"{book}{n}")
    os.makedirs(out, exist_ok=True)
    for cid, text, style in items(spec):
        dst = os.path.join(out, cid + ".mp3")
        if os.path.exists(dst) and "--force" not in sys.argv:
            continue
        make(text, style, dst)
        print(key, cid, text, flush=True)
