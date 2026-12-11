#!/usr/bin/env python3
import json,os,re,sys
tid=sys.argv[1]; d=f"out/{tid}"; errs=[];warns=[]
x=json.load(open(f"{d}/extract.json",encoding="utf-8"))
qs=x["questions"]; NOAUDIO=tid=="H31438"
want=list(range(41,81)) if NOAUDIO else list(range(1,81))
if [q["q_no"] for q in qs]!=want: errs.append(f"q_no must be {want[0]}..80, got {len(qs)}")
def spec(n):
    if n<=10: return("listening",1,"match")
    if n<=20: return("listening",2,"judge")
    if n<=30: return("listening",3,"choice")
    if n<=40: return("listening",4,"choice")
    if n<=50: return("reading",1,"match")
    if n<=60: return("reading",2,"fill_word")
    if n<=70: return("reading",3,"choice")
    if n<=75: return("writing",1,"complete")
    return("writing",2,"fill_char")
HZ=re.compile(r"[一-鿿]")
for q in qs:
    n=q["q_no"]; s=spec(n)
    if (q.get("skill"),q.get("part"),q.get("q_type"))!=s: errs.append(f"q{n}: skill/part/type {(q.get('skill'),q.get('part'),q.get('q_type'))} != {s}")
    a=q.get("correct_answer"); o=q.get("options"); st=q.get("stem")
    if st is None: errs.append(f"q{n}: stem null")
    if s[2] in("match","choice","fill_word"):
        if not o: errs.append(f"q{n}: options missing"); continue
        keys=[k["key"] for k in o]
        if a not in keys: errs.append(f"q{n}: answer {a!r} not in {keys}")
        exp=5 if s[2]!="choice" else 3
        if len(keys)!=exp: errs.append(f"q{n}: expected {exp} options, got {len(keys)}")
        for k in o:
            if n<=10:
                if not k.get("image") or not os.path.exists(f"{d}/{k['image']}"): errs.append(f"q{n}: image missing {k.get('image')}")
            elif not re.search(r"[\u4e00-\u9fff0-9]", k.get("text") or ""): errs.append(f"q{n}: option {k['key']} empty")
            if re.search(r"[A-Za-z]{4,}",k.get("text") or ""): warns.append(f"q{n}: option {k['key']} latin garbage?")
    if s[2]=="judge":
        if a not in("√","×"): errs.append(f"q{n}: judge answer {a!r}")
        if not (st or "").startswith("★"): errs.append(f"q{n}: judge stem must start with ★")
    if s[2]=="fill_word" and "（     ）" not in (st or ""): errs.append(f"q{n}: stem lacks （     ）")
    if 61<=n<=70 and "\n★" not in (st or ""): errs.append(f"q{n}: stem needs passage\\n★ question")
    if 41<=n<=50 and not HZ.search(st or ""): errs.append(f"q{n}: stem empty")
    if s[2]=="complete":
        if not (st or "").startswith("Үгсийг эрэмбэлж зөв өгүүлбэр зохио: ") or " / " not in st: errs.append(f"q{n}: complete stem format")
        else:
            toks="".join(st.split(": ",1)[1].split(" / ")); P=re.compile(r"[\s。？！，、：“”,.?!]")
            if sorted(P.sub("",toks))!=sorted(P.sub("",a or "")): errs.append(f"q{n}: tokens != answer chars ({toks} vs {a})")
    if s[2]=="fill_char":
        if not re.match(r"Пиньинь \[[^\]]+\] — тохирох ханзыг бич: .*___",st or ""): errs.append(f"q{n}: fill_char stem format")
        if not a or not HZ.fullmatch(a): errs.append(f"q{n}: fill_char answer {a!r}")
    if s[0]=="listening":
        sc=q.get("script")
        if not sc or not all(isinstance(l,dict) and HZ.search(l.get("zh","")) for l in sc): errs.append(f"q{n}: script missing")
        if n>=21 and not q.get("question_zh"): errs.append(f"q{n}: question_zh missing")
        if n>=21 and (q.get("question_zh") or "").startswith("问"): errs.append(f"q{n}: question_zh must not start with 问")
    if re.search(r"[A-Za-z]{5,}",re.sub(r"Пиньинь \[[^\]]+\]","",st or "")): warns.append(f"q{n}: stem latin garbage? {st[:50]!r}")
for g,r in (("g1",range(1,6)),("g2",range(6,11)),("r1",range(41,46)),("r2",range(46,51)),("w1",range(51,56)),("w2",range(56,61))):
    grp=[q for q in qs if q["q_no"] in r]
    if not grp: continue
    if len({json.dumps(q.get("options"),sort_keys=True,ensure_ascii=False) for q in grp})!=1: errs.append(f"group {g}: options differ between questions")
    ans=[q.get("correct_answer") for q in grp]
    if len(set(ans))!=5: warns.append(f"group {g}: answers not a permutation {ans}")
for e in errs: print("ERR",e)
for w in warns: print("WARN",w)
print("OK" if not errs else f"{len(errs)} errors")
