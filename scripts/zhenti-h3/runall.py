import json,os,subprocess,sys
ts=sys.argv[1:] or sorted(os.listdir('out'))
for t in ts:
    if not os.path.exists(f'out/{t}/explain.json'): print(t,'no explain'); continue
    a=subprocess.run(['python3','check_extract_h3.py',t],capture_output=True,text=True).stdout.strip().split('\n')[-1]
    b=subprocess.run(['python3','check_explain_h3.py',t],capture_output=True,text=True).stdout.strip().split('\n')[-1]
    if a!='OK' or b!='OK': print(t,'CHECK FAIL',a,b); continue
    note=''
    if os.path.exists(f'audio/{t}.mp3'):
        if not os.path.exists(f'audio/{t}.json'): print(t,'waiting whisper'); continue
        r=subprocess.run(['python3','align.py',t,t],capture_output=True,text=True).stdout.strip()
        tm=json.load(open(f'out/{t}/times.json')); v=[tm.get(str(i)) for i in range(1,41)]
        if None in v: print(t,'ALIGN MISSING',r); continue
        d=[round(b-a) for a,b in v]; mono=all(v[i][0]<v[i+1][0] for i in range(39))
        odd=[(i+1,x) for i,x in enumerate(d) if x<13 or x>100]
        note=f"align: {r.splitlines()[0].split(': ')[1]} mono={mono} odd={odd}"
    r=subprocess.run(['python3','build_h3.py',t],capture_output=True,text=True)
    print((r.stdout.strip() or r.stderr[-300:]),'|',note)
