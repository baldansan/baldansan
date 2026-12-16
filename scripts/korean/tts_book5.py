"""5A / 5B номын хичээлийн JSON (components/hangul/book5/aNN.json, bNN.json)-оос бүх дууг үүсгэнэ.
  pip install supertonic ;  python scripts/korean/tts_book5.py a 1 2 3     (5A-гийн 1–3)   |   … b 7   (5B-гийн 7)
Гарах хавтас: public/korean5a/lN, public/korean5b/lN.
Id-ийн дүрэм components/hangul/book5-build.ts-тэй адил:
  t<i> бодох асуулт, w<бүлэг>-<i> үг, e<бүлэг>-<i> жишээ өгүүлбэр, r<i> унших эх, c<i> ойлгосноо шалгах асуулт,
  s<бүлэг>-<i> хэлбэрийн жишээ, d<i> харилцан яриа, q<i> хариулах асуулт.
Анхаар: хоёр процессыг зэрэг ажиллуулж болно (түр файл процессоор ялгагдана), гэхдээ дараа нь тоог нь шалга.
"""
import json, os, re, subprocess, sys, tempfile
from supertonic import TTS

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
tts = TTS()
F, M = tts.get_voice_style("F1"), tts.get_voice_style("M1")
TRIM = "silenceremove=start_periods=1:start_threshold=-45dB"

def make(text, style, out):
    text = re.sub(r"\s*/\s*", ", ", text)
    n = len(re.sub(r"[^가-힣]", "", text))
    speed = 0.8 if n <= 1 else 0.85 if n <= 4 else 0.9 if n <= 25 else 0.95
    wav, _ = tts.synthesize(text, voice_style=style, lang="ko", speed=speed, total_steps=12)
    tmp = os.path.join(tempfile.gettempdir(), f"b5tts-{os.getpid()}.wav")
    tts.save_audio(wav, tmp)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-af",
                    f"{TRIM},areverse,{TRIM},areverse,adelay=150,apad=pad_dur=0.25,loudnorm=I=-18:TP=-2",
                    "-ac", "1", "-ar", "44100", "-b:a", "64k", out], check=True)

def items(spec):
    for i, t in enumerate(spec["think"]):
        yield f"t{i+1}", t[0], F
    for gi, g in enumerate(spec["words"]):
        for i, w in enumerate(g["items"]):
            yield f"w{gi+1}-{i+1}", w[0], F
            yield f"e{gi+1}-{i+1}", w[2], F
    for i, r in enumerate(spec["reading"]["items"]):
        yield f"r{i+1}", r[0], F
    for i, q in enumerate(spec["check"]):
        yield f"c{i+1}", q[0], F
    for gi, g in enumerate(spec["sentences"]):
        for i, s in enumerate(g["items"]):
            yield f"s{gi+1}-{i+1}", s[0], F
    for i, d in enumerate(spec["dialogue"]["items"]):
        yield f"d{i+1}", d[1], M if d[0] == "m" else F
    for i, q in enumerate(spec["replies"]):
        yield f"q{i+1}", q[0], F

vol = sys.argv[1]
assert vol in ("a", "b"), "эхний аргумент: a эсвэл b"
for n in sys.argv[2:]:
    spec = json.load(open(os.path.join(ROOT, "components/hangul/book5", f"{vol}{int(n):02d}.json"), encoding="utf8"))
    out = os.path.join(ROOT, f"public/korean5{vol}", f"l{int(n)}")
    os.makedirs(out, exist_ok=True)
    want = set()
    for key, text, style in items(spec):
        want.add(key + ".mp3")
        make(text, style, os.path.join(out, key + ".mp3"))
        print(vol, n, key, text, flush=True)
    for f in os.listdir(out):  # JSON-оос хасагдсан хуучин клипийг цэвэрлэнэ
        if f not in want:
            os.remove(os.path.join(out, f))
