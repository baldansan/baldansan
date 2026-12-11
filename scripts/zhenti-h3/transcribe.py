import sys,json,os,subprocess,time
from faster_whisper import WhisperModel
import numpy as np
SMALL=['H31331','H31335','H31446','H31447','H31448','H31550','H31332']
allt=sorted(f[:-4] for f in os.listdir('audio') if f.endswith('.mp3'))
order=[t for t in SMALL]+[t for t in allt if t not in SMALL]
models={}
for t in order:
    out=f'audio/{t}.json'
    if os.path.exists(out): continue
    name='small' if t in SMALL else 'base'
    if name not in models: models[name]=WhisperModel(name,device='cpu',compute_type='int8',cpu_threads=2)
    t0=time.time()
    raw=subprocess.run(['ffmpeg','-loglevel','error','-i',f'audio/{t}.mp3','-f','s16le','-ac','1','-ar','16000','-'],capture_output=True).stdout
    arr=np.frombuffer(raw,np.int16).astype(np.float32)/32768.0
    segs,_=models[name].transcribe(arr,language='zh',word_timestamps=True,vad_filter=True,beam_size=1,condition_on_previous_text=False,initial_prompt='以下是普通话的句子。HSK三级听力考试。')
    res=[{'s':round(s.start,2),'e':round(s.end,2),'t':s.text,'w':[{'s':round(w.start,2),'e':round(w.end,2),'w':w.word} for w in (s.words or [])]} for s in segs]
    json.dump(res,open(out,'w'),ensure_ascii=False)
    open(f'audio/{t}.txt','w').write('\n'.join(f"[{int(r['s'])//60}:{int(r['s'])%60:02d}] {r['t']}" for r in res))
    print('done',t,name,len(res),round(time.time()-t0),'s',flush=True)
print('ALLDONE')
