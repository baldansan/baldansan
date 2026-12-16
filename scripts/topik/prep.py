#!/usr/bin/env python3
"""prep.py <TID> <src_dir>
TOPIK 真题 эх хавтсыг ажлын бүтэц болгоно (work dir: /home/claude/work/topik).
  <TID>     K10102 (TOPIK I, 102-р) / K20102 (TOPIK II, 102-р)
  <src_dir> эх хавтас (uploads доторх «102届TOPIK Ⅰ» г.м.) — PDF + сонсголын mp3 хавтас

Гаралт: src/<TID>/
  exam.pdf, script.pdf, ans.pdf (+ exam2.pdf: TOPIK II-д унших дэвтэр тусдаа)
  pages/exam-NN.png, pages/exam2-NN.png, pages/script-NN.png, pages/ans-NN.png (110 dpi)
  audio/qNN.mp3 (mono 48k) — асуулт бүрийн бичлэг; audio/intro.mp3 (NN=00 байвал)
  audio/durations.json
"""
import glob, json, os, re, shutil, subprocess, sys

WORK = "/home/claude/work/topik"

def classify(name):
    n = name
    if "答案" in n or "评分" in n: return "ans"
    if "阅读" in n and "听力" not in n: return "exam2"   # TOPIK II: 읽기 тусдаа дэвтэр («阅读文本» ч мөн)
    if "文本" in n or "原文" in n or "听力文本" in n: return "script"
    if "听力" in n or "试卷" in n or "写作" in n or "阅读" in n or "真题" in n: return "exam"
    return None

def main():
    tid, src = sys.argv[1], sys.argv[2]
    d = f"{WORK}/src/{tid}"
    os.makedirs(f"{d}/pages", exist_ok=True); os.makedirs(f"{d}/audio", exist_ok=True)
    pdfs = sorted(glob.glob(f"{src}/*.pdf"))
    kinds = {}
    for p in pdfs:
        k = classify(os.path.basename(p))
        if not k: print("?? skip", p); continue
        if k in kinds:  # хоёр дахь хариу/дэвтэр → ans2, exam2 …
            i = 2
            while f"{k}{i}" in kinds: i += 1
            k = f"{k}{i}"
        kinds[k] = p
        shutil.copy(p, f"{d}/{k}.pdf")
    for k in kinds:
        if not glob.glob(f"{d}/pages/{k}-*.png"):
            subprocess.run(["pdftoppm", "-r", "110", "-png", f"{d}/{k}.pdf", f"{d}/pages/{k}"], check=True)
    # аудио: хавтас доторх NN.mp3 / 1-NN.mp3 / 2-NN.mp3
    mp3s = sorted(glob.glob(f"{src}/**/*.mp3", recursive=True))
    def qnum(m):
        """Файлын нэрний эхний 2 оронтой тоо: 1-07.mp3 → 7, 07.mp3 → 7, «01 트랙 1.mp3» → 1."""
        g = re.search(r"(?<!\d)(\d{2})(?!\d)", os.path.basename(m))
        return int(g.group(1)) if g else None
    # Ганц mp3 = бүтэн бичлэг (нэрэнд нь 35/41 г.м. шалгалтын дугаар байсан ч асуултын дугаар биш).
    per_q = [m for m in mp3s if qnum(m) is not None] if len(mp3s) > 1 else []
    full = [m for m in mp3s if m not in per_q]
    durs = {}
    nums = sorted(qnum(m) for m in per_q)
    # Зарим багц 01..31 / 01..51 гэж дугаарласан (01 = оршил) → нэгээр шилжүүлнэ.
    shift = 1 if (nums and nums[0] == 1 and len(nums) in (31, 51)) else 0
    if shift: print("audio numbering starts at 01 with", len(nums), "files -> treating 01 as intro")
    for m in per_q:
        n = qnum(m) - shift
        out = f"{d}/audio/{'intro' if n == 0 else f'q{n:02d}'}.mp3"
        if not os.path.exists(out):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", m, "-ac", "1", "-ar", "32000", "-b:a", "48k", out], check=True)
        dur = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out], capture_output=True, text=True).stdout.strip()
        durs[os.path.basename(out)] = round(float(dur), 2)
    if full and not per_q:
        out = f"{d}/audio/full.mp3"
        if not os.path.exists(out):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", full[0], "-ac", "1", "-ar", "32000", "-b:a", "48k", out], check=True)
        durs["full.mp3"] = None
    json.dump(durs, open(f"{d}/audio/durations.json", "w"), indent=1)
    print(tid, "pdf:", {k: os.path.basename(v) for k, v in kinds.items()}, "pages:", len(glob.glob(f"{d}/pages/*.png")), "audio:", len(durs))

if __name__ == "__main__":
    main()
