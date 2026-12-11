import re,json,sys,subprocess
def fetch(tid):
    h=subprocess.run(['curl','-s','-m','40',f'https://surtsgaay.buunduu.mn/review/practice/{tid}'],capture_output=True).stdout.decode('utf-8','ignore')
    parts=re.findall(r'self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)',h)
    s=''.join(json.loads('"'+p+'"') for p in parts)
    j=s.find('"questions":[')
    if j<0: return None
    start=j+len('"questions":'); depth=0;instr=False;esc=False
    for k in range(start,len(s)):
        c=s[k]
        if instr:
            if esc: esc=False
            elif c=='\\': esc=True
            elif c=='"': instr=False
        else:
            if c=='"': instr=True
            elif c in '[{': depth+=1
            elif c in ']}':
                depth-=1
                if depth==0: return json.loads(s[start:k+1])
if __name__=='__main__':
    for t in sys.argv[1:]:
        q=fetch(t); json.dump(q,open(f'ref_{t}.json','w'),ensure_ascii=False,indent=1); print(t,len(q or []))
