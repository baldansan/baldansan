import json,re,sys,glob
REP=[(r'Стемтэй','Өгүүлбэртэй'),(r'стемтэй','өгүүлбэртэй'),(r'Стемийн','Өгүүлбэрийн'),(r'стемийн','өгүүлбэрийн'),(r'Стемд','Өгүүлбэрт'),(r'стемд','өгүүлбэрт'),(r'Стем','Өгүүлбэр'),(r'стем','өгүүлбэр'),(r'\bstem\b','өгүүлбэр'),
     (r'Текстийн','Эхийн'),(r'текстийн','эхийн'),(r'Текстэд','Эхэд'),(r'текстэд','эхэд'),(r'Текст','Эх'),(r'текст','эх'),
     (r'логикоор','утгаар'),(r'Логикоор','Утгаар'),(r'логик','утга'),(r'Логик','Утга'),(r'контекстоор','утгын уялдаагаар'),(r'контекст','утгын уялдаа'),
     (r'Скриптэд','Яриан дотор'),(r'скриптэд','яриан дотор'),(r'Скрипт','Яриа'),(r'скрипт','яриа'),(r' — ',', '),(r'—',','),(r'[Уу]рхи','занга')]
def fx(s):
    for a,b in REP: s=re.sub(a,b,s)
    return s
for t in sys.argv[1:]:
    p=f'out/{t}/explain.json'; e=json.load(open(p,encoding='utf-8')); n=0
    for r in e.values():
        tn=r.get('tutor_note',{})
        for holder,keys in ((r,['explanation_mn']),(tn,['why','trap','tip','say','keyMn'])):
            for k in keys:
                if isinstance(holder.get(k),str):
                    v=fx(holder[k]); n+=v!=holder[k]; holder[k]=v
        if isinstance(tn.get('wrong'),dict):
            for k,v in tn['wrong'].items():
                if isinstance(v,str): tn['wrong'][k]=fx(v)
    json.dump(e,open(p,'w',encoding='utf-8'),ensure_ascii=False,indent=1); print(t,'fixed',n)
