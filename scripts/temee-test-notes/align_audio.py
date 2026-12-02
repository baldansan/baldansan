import json,sys,re,subprocess,os,difflib,urllib.request,time
from faster_whisper import WhisperModel
tid=sys.argv[1]
d=json.load(open(f'h/{tid}.json')); rows=d if isinstance(d,list) else d.get('questions',d)
mp3=f'align/{tid}.mp3'
url=[r['audio_url'] for r in rows if r.get('audio_url') and r['audio_url']!='None'][0]
if not os.path.exists(mp3): subprocess.run(['curl','-s','-o',mp3,url],check=True)
m=WhisperModel('small',device='cpu',compute_type='int8')
P=re.compile(r'[^一-鿿0-9A-Za-z]')
out={};t0=time.time()
for r in rows:
    tn=r.get('tutor_note')
    if isinstance(tn,str):
        try: tn=json.loads(tn)
        except Exception: tn=None
    lines=(tn or {}).get('transcript') or []
    try: s=float(r['audio_start_sec']); e=float(r['audio_end_sec'])
    except Exception: continue
    if r['skill']!='listening' or not lines or e<=s: continue
    wav=f'align/seg.wav'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-ss',str(s),'-t',str(e-s),'-i',mp3,'-ar','16000','-ac','1',wav],check=True)
    import numpy as np,wave
    wf=wave.open(wav);au=np.frombuffer(wf.readframes(wf.getnframes()),dtype=np.int16).astype(np.float32)/32768;wf.close()
    segs,_=m.transcribe(au,language='zh',word_timestamps=True,beam_size=1,initial_prompt='以下是普通话的句子。')
    rc=[];rt=[]
    for sg in segs:
        for w in sg.words or []:
            txt=P.sub('',w.word)
            if not txt: continue
            for i,ch in enumerate(txt):
                rc.append(ch); rt.append((w.start+(w.end-w.start)*i/len(txt), w.start+(w.end-w.start)*(i+1)/len(txt)))
    tc=[];tl=[]
    for li,l in enumerate(lines):
        z=re.sub(r'^\s*(男|女|问|男的|女的)\s*[:：]','',l.get('zh',''))
        for ch in P.sub('',z): tc.append(ch); tl.append(li)
    sm=difflib.SequenceMatcher(None,tc,rc,autojunk=False)
    span={}
    for a,b,n in sm.get_matching_blocks():
        for k in range(n):
            li=tl[a+k]; st,en=rt[b+k]
            lo,hi=span.get(li,(1e9,-1)); span[li]=(min(lo,st),max(hi,en))
    cov=sum(n for _,_,n in sm.get_matching_blocks())/max(1,len(tc))
    res=[]
    for li in range(len(lines)):
        if li in span: res.append([round(float(s+max(0,span[li][0]-0.2)),2), round(float(min(e,s+span[li][1]+0.3)),2)])
        else: res.append(None)
    # эмх цэгц: дараалал зөрсөн бол хүчингүй
    ok=all(res[i] is None or res[j] is None or res[i][0]<=res[j][0] for i in range(len(res)) for j in range(i+1,len(res)))
    out[str(r['q_no'])]={'t':res,'cov':round(cov,2),'ok':ok}
    print(r['q_no'],round(cov,2),ok,res,flush=True)
json.dump(out,open(f'align/{tid}.json','w'))
print('DONE',round(time.time()-t0),flush=True)
