import os,glob,subprocess,shutil,re,json
U='/mnt/user-data/uploads/BaiduNetdiskDownload/T-HSK003三级真题'
info={}
for d in sorted(os.listdir(U)):
    code=re.match(r'\d+[BCD]?',d).group(0); tid='H'+code
    s=f'src/{tid}'; os.makedirs(s,exist_ok=True)
    fs=os.listdir(f'{U}/{d}'); rec={'files':fs}
    for f in fs:
        p=f'{U}/{d}/{f}'; low=f.lower()
        if low.endswith(('.mp3','.wma')):
            dst=f'audio/{tid}.mp3'
            if not os.path.exists(dst):
                subprocess.run(['ffmpeg','-y','-loglevel','error','-i',p,'-ac','1','-ar','22050','-b:a','40k',dst],check=True)
            dur=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',dst],capture_output=True,text=True).stdout or 0)
            rec['audio_min']=round(dur/60,1)
            continue
        kind='test'
        if any(k in f for k in ('听力材料','听力文本','21548')): kind='script'
        elif any(k in f for k in ('答案','31572')): kind='ans'
        ext=low.rsplit('.',1)[1]
        dst=f'{s}/{kind}.{ext}'; shutil.copy(p,dst)
        if ext in('doc','docx'):
            subprocess.run(['libreoffice','--headless','--convert-to','txt:Text (encoded):UTF8','--outdir',s,dst],capture_output=True)
        else:
            subprocess.run(['pdftotext','-layout',dst,f'{s}/{kind}.txt'])
        t=open(f'{s}/{kind}.txt',encoding='utf-8',errors='ignore').read() if os.path.exists(f'{s}/{kind}.txt') else ''
        rec[kind]=len(re.findall(r'[一-鿿]',t))
        if ext=='pdf':
            rec[kind+'_pages']=int(re.search(r'Pages:\s+(\d+)',subprocess.run(['pdfinfo',dst],capture_output=True,text=True).stdout).group(1))
    info[tid]=rec
    print(tid,{k:v for k,v in rec.items() if k!='files'},flush=True)
json.dump(info,open('info.json','w'),ensure_ascii=False,indent=1)
