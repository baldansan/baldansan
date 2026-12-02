import re,json,sys
def parse(path):
    s=open(path,encoding='utf8').read()
    i=s.index('insert into public.mock_test_questions'); i=s.index(' values',i)+7
    rows=[];n=len(s)
    while i<n:
        while i<n and s[i] in ' \n,': i+=1
        if i>=n or s[i]!='(': break
        i+=1; vals=[]; cur=''
        while True:
            c=s[i]
            if c=="'":
                i+=1; buf=''
                while True:
                    if s[i]=="'":
                        if s[i+1]=="'": buf+="'"; i+=2; continue
                        i+=1; break
                    buf+=s[i]; i+=1
                cur=('S',buf)
            elif c==',' :
                vals.append(cur); cur=''; i+=1
            elif c==')':
                vals.append(cur); i+=1; break
            elif c=='[':  # array[...]
                j=s.index(']',i); cur=('R',(cur if isinstance(cur,str) else '')+s[i:j+1]); i=j+1
            else:
                if isinstance(cur,str): cur+=c
                i+=1
        rows.append(vals)
    cols="test_id skill part q_no q_type stem options correct_answer autograde points audio_url image_url needs_image tags explanation_mn audio_start_sec audio_end_sec audio_transcript tutor_note".split()
    out=[]
    for v in rows:
        d={}
        for k,x in zip(cols,v):
            d[k]=x[1] if isinstance(x,tuple) else x.strip()
        for k in ('options','tutor_note'):
            try: d[k]=json.loads(d[k])
            except Exception: pass
        d['q_no']=int(d['q_no']); d['part']=int(d['part'])
        out.append(d)
    return out
def load(tid, root):
    """Асуултын мөрүүд: HSK 3.0 (M…) бол repo дахь SQL-ээс; бусад нь TEMEE_SRC хавтас дахь <TID>.json (live-аас татсан)."""
    import os
    sql = os.path.join(root, "scripts/hsk30-moni/sql", tid + ".sql")
    if os.path.exists(sql): return parse(sql)
    src = os.path.join(os.environ.get("TEMEE_SRC", "/home/claude/work/h"), tid + ".json")
    return json.load(open(src, encoding="utf8"))["questions"]

if __name__=='__main__':
    r=parse(sys.argv[1]); print(len(r))
    for d in r:
        tn=d['tutor_note'] if isinstance(d['tutor_note'],dict) else {}
        print(f"\n#{d['q_no']} {d['skill']}{d['part']} {d['q_type']} ans={d['correct_answer'][:60]}")
        if d['stem']: print(' stem:',d['stem'][:500])
        if isinstance(d['options'],list): print(' opts:',' | '.join(f"{o['key']}.{o.get('text','')}" for o in d['options']))
        if d['skill']=='listening': print(' audio:',d['audio_transcript'].replace('\n',' / ')[:400])
        print(' why:',tn.get('why'))
        if tn.get('trap'): print(' TRAP:',tn['trap'])
        if tn.get('tip'): print(' TIP:',tn['tip'])
