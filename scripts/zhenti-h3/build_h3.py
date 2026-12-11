#!/usr/bin/env python3
"""build_h3.py <TID> → repo public/mock-tests/<tid>/ (listening.mp3 + img), content/temee-test-notes/<TID>.json, out/<TID>/<TID>.zip (importer)"""
import json,os,re,shutil,sys,glob,zipfile
tid=sys.argv[1]; REPO="/home/claude/baldansan"; d=f"out/{tid}"
x=json.load(open(f"{d}/extract.json",encoding="utf-8")); ex=json.load(open(f"{d}/explain.json",encoding="utf-8"))
times=json.load(open(f"{d}/times.json")) if os.path.exists(f"{d}/times.json") else {}
slug=tid.lower(); BASE=f"/mock-tests/{slug}"; pub=f"{REPO}/public{BASE}"; os.makedirs(f"{pub}/img",exist_ok=True)
HAS_AUDIO=os.path.exists(f"audio/{tid}.mp3")
AUDIO=None
REF=f"ref_{tid}.json"
if not HAS_AUDIO and os.path.exists(REF):
    ref=[q for q in json.load(open(REF,encoding="utf-8")) if q["skill"]=="listening"]
    AUDIO=ref[0]["audio_url"]; times={str(q["q_no"]):[q["audio_start_sec"],q["audio_end_sec"]] for q in ref if q.get("audio_start_sec") is not None}; HAS_AUDIO=True
elif HAS_AUDIO:
    shutil.copy(f"audio/{tid}.mp3",f"{pub}/listening.mp3"); AUDIO=f"{BASE}/listening.mp3"
for f in glob.glob(f"{d}/img/*.webp"): shutil.copy(f,f"{pub}/img/{os.path.basename(f)}")
def img(rel): return f"{BASE}/img/{os.path.basename(rel)}" if rel else None
def tags(n):
    if n<=10: return["sk.listening.picture_match"]
    if n<=20: return["sk.listening.judge"]
    if n<=40: return["sk.listening.dialogue"]
    if n<=50: return["sk.reading.match"]
    if n<=60: return["sk.reading.cloze","voc.hsk3"]
    if n<=70: return["sk.reading.comprehension"]
    if n<=75: return["sk.writing.order"]
    return["sk.writing.char","voc.hsk3"]
# lesson index: 新HSK教程3 first, then HSK标准教程3
idx={}
for p in sorted(glob.glob(f"{REPO}/content/xinhsk3-packages/*/vocabulary.json")):
    try:
        lid=json.load(open(os.path.dirname(p)+"/manifest.json",encoding="utf8"))["lessonId"]
        for w in json.load(open(p,encoding="utf8")): idx.setdefault(w.get("chinese"),lid)
    except Exception: pass
for f in sorted(glob.glob(f"{REPO}/content/hsk-source/hsk3/*.json")):
    lid=os.path.basename(f)[:-5]
    try:
        for t in json.load(open(f,encoding="utf8"))["textbook"]["texts"]:
            for w in t.get("new_words",[]): idx.setdefault(w.get("zh"),lid)
    except Exception: pass
def fix(s):
    return s.replace(" — ",", ").replace("—",",") if isinstance(s,str) else s
rows=[]; notes={}
for q in x["questions"]:
    n=q["q_no"]; e=ex[str(n)]; tn=dict(e["tutor_note"])
    note={"say":fix(tn.pop("say"))}
    if tn.get("trapType"): note["trapType"]=tn.pop("trapType")
    else: tn.pop("trapType",None)
    for w in tn.get("words",[]):
        if w.get("zh") in idx: note["lesson"]=idx[w["zh"]]; break
    notes[str(n)]=note
    for k in("why","trap","tip","keyMn"):
        if k in tn: tn[k]=fix(tn[k])
    if tn.get("wrong"): tn["wrong"]={k:fix(v) for k,v in tn["wrong"].items()}
    opts=None
    if q.get("options"):
        opts=[{"key":o["key"],"text":o.get("text","") or "","image_url":img(o.get("image"))} for o in q["options"]]
    tr=None
    if q["skill"]=="listening":
        lines=[(f"{l['spk']}：{l['zh']}" if l.get("spk") else l["zh"]) for l in q["script"]]
        if q.get("question_zh"): lines.append(f"问：{q['question_zh']}")
        tr="\n".join(lines)
    t=times.get(str(n))
    rows.append(dict(skill=q["skill"],part=q["part"],q_no=n,q_type=q["q_type"],stem=q.get("stem") or "",options=opts,correct_answer=q["correct_answer"],
        autograde="auto",points=1,audio_url=AUDIO if (q["skill"]=="listening" and t) else None,image_url=None,needs_image=n<=10,tags=tags(n),
        explanation_mn=fix(e["explanation_mn"]),audio_start_sec=t[0] if t else None,audio_end_sec=t[1] if t else None,audio_transcript=tr,tutor_note=tn))
L={"skill":"listening","time_min":35,"audio_url":AUDIO,"parts":[{"part":1,"q_type":"match","range":[1,10],"desc":"Яриа ↔ зураг"},{"part":2,"q_type":"judge","range":[11,20],"desc":"★ өгүүлбэр зөв/буруу"},{"part":3,"q_type":"choice","range":[21,30],"desc":"2 хүний яриа → хариу"},{"part":4,"q_type":"choice","range":[31,40],"desc":"4-5 өгүүлбэрт яриа → хариу"}]}
R={"skill":"reading","time_min":30,"audio_url":None,"parts":[{"part":1,"q_type":"match","range":[41,50],"desc":"Өгүүлбэр ↔ хариу тааруулах"},{"part":2,"q_type":"fill_word","range":[51,60],"desc":"选词填空 — өгөгдсөн үгнээс нөхөх"},{"part":3,"q_type":"choice","range":[61,70],"desc":"Унших → асуултын хариу"}]}
W={"skill":"writing","time_min":15,"audio_url":None,"parts":[{"part":1,"q_type":"complete","range":[71,75],"desc":"Үг эрэмбэлж өгүүлбэр зохиох"},{"part":2,"q_type":"fill_char","range":[76,80],"desc":"Дутуу ханз бичих (пиньинээр)"}]}
secs=[L,R,W] if HAS_AUDIO else [R,W]
sample=tid=="H30000"
title=("HSK 3 · Албан загвар шалгалт (样卷)" if sample else f"HSK 3 · Жинхэнэ шалгалт №{tid[2:]}")+("" if HAS_AUDIO else " (унших, бичих)")
pkg=dict(test_id=tid,hsk_level=3,title=title,total_questions=len(rows),time_limit_min=90 if HAS_AUDIO else 45,has_writing=True,sections=secs,questions=rows)
json.dump(pkg,open(f"{d}/package.json","w",encoding="utf-8"),ensure_ascii=False,indent=1)
json.dump(notes,open(f"{REPO}/content/temee-test-notes/{tid}.json","w",encoding="utf8"),ensure_ascii=False,indent=2)
with zipfile.ZipFile(f"{d}/{tid}.zip","w",zipfile.ZIP_DEFLATED) as z: z.write(f"{d}/package.json",f"{tid}.json")
nl=sum(1 for r in rows if r["skill"]=="listening"); nt=sum(1 for r in rows if r["audio_start_sec"] is not None)
print(f"{tid}: {len(rows)} q, audio {nt}/{nl}, lesson-linked {sum(1 for v in notes.values() if v.get('lesson'))}/{len(notes)}, zip {os.path.getsize(f'{d}/{tid}.zip')//1024} KB")
