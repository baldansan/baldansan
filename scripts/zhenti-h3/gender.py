import sys,json,subprocess,numpy as np
def f0_med(x,sr=16000):
    fl=int(0.04*sr); hop=int(0.02*sr); out=[]
    for i in range(0,len(x)-fl,hop):
        fr=x[i:i+fl]; 
        if np.sqrt((fr**2).mean())<0.02: continue
        fr=fr-fr.mean(); ac=np.correlate(fr,fr,'full')[fl-1:]
        lo,hi=sr//350,sr//75
        if ac[0]<=0: continue
        k=lo+int(np.argmax(ac[lo:hi]))
        if ac[k]/ac[0]>0.45: out.append(sr/k)
    return float(np.median(out)) if len(out)>=4 else None
for t in sys.argv[1:]:
    seg=json.load(open(f'audio/{t}.json'))
    raw=subprocess.run(['ffmpeg','-loglevel','error','-i',f'audio/{t}.mp3','-f','s16le','-ac','1','-ar','16000','-'],capture_output=True).stdout
    a=np.frombuffer(raw,np.int16).astype(np.float32)/32768.0
    lines=[]
    for s in seg:
        f=f0_med(a[int(s['s']*16000):int(s['e']*16000)])
        g='?' if f is None else ('男' if f<160 else '女')
        lines.append(f"[{int(s['s'])//60}:{int(s['s'])%60:02d}] ({g} {0 if f is None else round(f)}Hz) {s['t']}")
    open(f'audio/{t}.txt','w').write('\n'.join(lines)); print(t,len(lines))
