"""Номд бичлэггүй солонгос үг, өгүүлбэрийг mp3 болгоно (төлбөргүй, түлхүүргүй).
Загвар: Supertone Supertonic (OpenRAIL-M), компьютер дээрээ ажиллана.
  pip install supertonic
  python scripts/korean/tts.py public/korean1/l2 w-hoesa=회사 "s1=저는 회사원이 아니에요."
"""
import subprocess, sys, tempfile, os
from supertonic import TTS

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
tts = TTS()
style = tts.get_voice_style("F1")
for pair in sys.argv[2:]:
    key, text = pair.split("=", 1)
    wav, _ = tts.synthesize(text, voice_style=style, lang="ko",
                            speed=0.88 if len(text) > 4 else 0.8, total_steps=12)
    tmp = os.path.join(tempfile.gettempdir(), key + ".wav")
    tts.save_audio(wav, tmp)
    trim = "silenceremove=start_periods=1:start_threshold=-45dB"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-af",
                    f"{trim},areverse,{trim},areverse,adelay=150,apad=pad_dur=0.25,loudnorm=I=-18:TP=-2",
                    "-ac", "1", "-ar", "44100", "-b:a", "80k", os.path.join(out, key + ".mp3")], check=True)
    print(key, text)
