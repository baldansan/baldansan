#!/usr/bin/env python3
"""transcribe_q.py <TID> — асуулт бүрийн mp3 (audio/qNN.mp3) → audio/asr_q.json {"q01": "...", ...} + asr_q.txt.
Сонсголын бичвэрийн дэвтэргүй тестэд (script байхгүй) ASR сэжүүр болгоно. АЛДААТАЙ байж болно."""
import glob, json, os, subprocess, sys, numpy as np
from faster_whisper import WhisperModel
WORK = "/home/claude/work/topik"
tid = sys.argv[1]; a = f"{WORK}/src/{tid}/audio"
m = WhisperModel("small", device="cpu", compute_type="int8")
out = {}
for f in sorted(glob.glob(f"{a}/q*.mp3")):
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ar", "16000", "-ac", "1", "-f", "s16le", "-"], capture_output=True).stdout
    audio = np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768
    segs, _ = m.transcribe(audio, language="ko", vad_filter=True, beam_size=3)
    out[os.path.basename(f)[:-4]] = " ".join(s.text.strip() for s in segs)
json.dump(out, open(f"{a}/asr_q.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
with open(f"{a}/asr_q.txt", "w", encoding="utf-8") as fh:
    for k, v in out.items(): fh.write(f"## {k}\n{v}\n\n")
print(tid, "transcribed", len(out))
