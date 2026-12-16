#!/usr/bin/env python3
"""transcribe.py <TID> — бүтэн сонсголын бичлэгтэй (src/<TID>/audio/full.mp3) тестэд faster-whisper (small, ko).
Гаралт: audio/asr.json (segments), audio/asr.txt ([м:сс] текст)."""
import json, subprocess, sys, numpy as np
from faster_whisper import WhisperModel
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; a = f"{WORK}/src/{tid}/audio"
pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{a}/full.mp3", "-ar", "16000", "-ac", "1", "-f", "s16le", "-"], capture_output=True).stdout
audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768
m = WhisperModel("small", device="cpu", compute_type="int8")
segs, _ = m.transcribe(audio, language="ko", vad_filter=True, beam_size=3)
out = [{"s": round(s.start, 2), "e": round(s.end, 2), "t": s.text.strip()} for s in segs]
json.dump(out, open(f"{a}/asr.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
with open(f"{a}/asr.txt", "w", encoding="utf-8") as f:
    for s in out: f.write(f"[{int(s['s'])//60}:{int(s['s'])%60:02d}] {s['t']}\n")
print(tid, "segments", len(out), "dur", out[-1]["e"] if out else 0)
