#!/usr/bin/env python3
import json,re,sys
tid=sys.argv[1]
x=json.load(open(f"out/{tid}/extract.json",encoding="utf-8")); e=json.load(open(f"out/{tid}/explain.json",encoding="utf-8"))
TYPES={"opposite","who","time","sameword","guess","literal","extreme","collocation","order","link"}
errs=[];warns=[]
RUS=re.compile(r"\b(магазин|стол\b|больниц|аптек|вокзал|поезд|самолёт|остановк|учитель|студент|машин[аы]\b)",re.I)
SUSP=re.compile(r"\b(огуулбэр|хуухэд|зовхон|оорийн|бурэн|угс|унэн|угуй|урхи\w*)\b",re.I)
for q in x["questions"]:
    k=str(q["q_no"]); r=e.get(k)
    if not r: errs.append(f"q{k} missing"); continue
    if len(r.get("explanation_mn") or "")<15: errs.append(f"q{k} explanation_mn short")
    tn=r.get("tutor_note") or {}
    if len(tn.get("why") or "")<15: errs.append(f"q{k} why missing")
    say=tn.get("say") or ""
    if not say or len(say)>200: errs.append(f"q{k} say missing/too long ({len(say)})")
    if not (tn.get("trap") or tn.get("tip")): errs.append(f"q{k} needs trap or tip")
    if tn.get("trap") and tn.get("trapType") not in TYPES: errs.append(f"q{k} trapType {tn.get('trapType')!r}")
    if tn.get("trapType") and tn["trapType"] not in TYPES: errs.append(f"q{k} bad trapType")
    if q["skill"]=="listening":
        tr=tn.get("transcript") or []
        n=len(q["script"])+(1 if q.get("question_zh") else 0)
        if len(tr)!=n: errs.append(f"q{k} transcript lines {len(tr)} != {n}")
        for l in tr:
            if not (isinstance(l,dict) and l.get("zh") and l.get("pinyin") and l.get("mn")): errs.append(f"q{k} transcript line incomplete"); break
            if re.search(r"[一-鿿]",l["mn"]): warns.append(f"q{k} transcript mn has hanzi")
        src="".join(l["zh"] for l in q["script"])
        got="".join(re.sub(r"^[男女问]：","",l.get("zh","")) for l in tr if isinstance(l,dict))
        if src not in got and src.replace(" ","") not in got.replace(" ",""): warns.append(f"q{k} transcript zh differs from script")
    for w in tn.get("words") or []:
        if not (isinstance(w,dict) and w.get("zh") and w.get("pinyin") and w.get("mn")): errs.append(f"q{k} words incomplete")
    if len(tn.get("words") or [])<2: errs.append(f"q{k} words <2")
    for kk,vv in (tn.get("wrong") or {}).items():
        if not isinstance(vv,str): errs.append(f"q{k} wrong[{kk}] not string")
    blob=json.dumps({a:b for a,b in tn.items() if a!="transcript"},ensure_ascii=False)+r.get("explanation_mn","")
    if "—" in blob: errs.append(f"q{k} has long dash —")
    if RUS.search(blob): warns.append(f"q{k} russian loan: {RUS.search(blob).group(0)}")
    if SUSP.search(blob): errs.append(f"q{k} bad word: {SUSP.search(blob).group(0)}")
    if len(blob)>2400: warns.append(f"q{k} long ({len(blob)})")
    # say must not leak answer letter
    a=q.get("correct_answer") or ""
    if q["q_type"] in("complete","fill_char") and a.strip("。？！") and a.strip("。？！") in say: errs.append(f"q{k} say leaks answer")
    if r.get("flag"): print("FLAG",k,r["flag"])
extra=set(e)-{str(q["q_no"]) for q in x["questions"]}
if extra: errs.append(f"extra keys {sorted(extra)}")
for s in errs: print("ERR",s)
for s in warns: print("WARN",s)
print("OK" if not errs else f"{len(errs)} errors")
