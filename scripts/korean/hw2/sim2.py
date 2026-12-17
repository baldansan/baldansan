import sys; sys.path.insert(0,'/tmp/hw')
from sim import *
import pickle, itertools, os
def precompute(canvas,strokes,net,cut=0.25,maxw=1.8):
    N=len(strokes); a,b,t,bt=bbox(strokes); H=max(20,bt-t)
    ok=[False]*(N+1); ok[0]=ok[N]=True; R=-1e9; gapv=[0]*(N+1)
    for k in range(N-1):
        R=max(R,strokes[k]['b']); nx=strokes[k+1]; cx=(nx['a']+nx['b'])/2
        if cx>R-cut*H: ok[k+1]=True; gapv[k+1]=(nx['a']-R)/H
    runs=[]
    for i in range(N):
        if not ok[i]: continue
        for j in range(i+1,min(N,i+16)+1):
            if not ok[j]: continue
            ra,rb,rt,rbt=bbox(strokes[i:j])
            if (rb-ra)>maxw*H and j>i+1: break
            runs.append((i,j,(rb-ra)/H,(rbt-rt)/H))
    imgs=[run_img(canvas,[s['id'] for s in strokes[i:j]]) for i,j,_,_ in runs]
    keep=[k for k,im in enumerate(imgs) if im is not None]
    rec=recog(net,[imgs[k] for k in keep]) if keep else []
    return dict(N=N,ok=ok,gapv=gapv,runs={(runs[k][0],runs[k][1]):(runs[k][2],runs[k][3],r[0],r[1],r[2]) for k,r in zip(keep,rec)})
def dp(pc,P):
    N=pc['N']; best=[(-1e9,None)]*(N+1); best[0]=(0,None)
    for j in range(1,N+1):
        if not pc['ok'][j]: continue
        for i in range(max(0,j-16),j):
            r=pc['runs'].get((i,j))
            if r is None or best[i][0]<-1e8: continue
            w,h,conf,_,val=r; s=conf*P['k']-P['c']+P['v']*val-(P.get('vp',0) if val<P.get('vth',-99) else 0)
            if max(w,h)<0.3 or w>1.55: s=-40
            if h<P['flath']: s-=P['flat']*(P['flath']-h)+P['flat0']
            if max(w,h)<P['fragsz']: s-=P['frag']
            if w>P['widew']: s-=P['wide']*(w-P['widew'])
            if w<P['narw']: s-=P['nar']*(P['narw']-w)
            if i>0:
                g=pc['gapv'][i]; s+= P['gapb'] if g>0.12 else (-P['ovl'] if g<-0.1 else 0)
            v=best[i][0]+s
            if v>best[j][0]: best[j]=(v,i)
    path=[]; j=N
    while j>0 and best[j][1] is not None: i=best[j][1]; path.append((i,j)); j=i
    path.reverse(); return path
def decode(pc,path,words):
    cl=[pc['runs'][p][3] for p in path]; beam=[('',0.0)]
    for c in cl:
        beam=sorted(((w+ch,s+sc) for w,s in beam for ch,sc in c),key=lambda t:-t[1])[:40]
    top=beam[0][0]
    for w,s in beam:
        if w in words and s>beam[0][1]-DM: return top,w
    return top,top
DM=8.0
if __name__=='__main__':
    n=int(sys.argv[1]); net=load_net(); fn=f'/tmp/hw/pc_{n}.pkl'
    off=int(sys.argv[2]) if len(sys.argv)>2 else 0
    data=[(w,)+make_word(w) for w in cand[off:off+n]]
    if os.path.exists(fn): pcs=pickle.load(open(fn,'rb'))
    else:
        pcs=[(w,truth_of(st),precompute(cv,st,net)) for w,cv,st in data]; pickle.dump(pcs,open(fn,'wb'))
    def ev(P):
        s=t=d=0
        for w,tr,pc in pcs:
            path=dp(pc,P); s+=path==tr
            if path:
                a,b=decode(pc,path,WORDS); t+=a==w; d+=b==w
        return round(s/len(pcs),3),round(t/len(pcs),3),round(d/len(pcs),3)
    import itertools
    res=[]
    for vth,vp,widew,wide,c in itertools.product([-3,-4,-5],[0,2,4,8],[1.1,1.2,1.3],[8,12],[0,0.25]):
        P=dict(v=0,vth=vth,vp=vp,flat=0,flath=0.45,flat0=0,k=0.5,c=c,frag=2,fragsz=0.5,wide=wide,widew=widew,nar=0,narw=0.4,gapb=0,ovl=1.5)
        res.append((ev(P),dict(vth=vth,vp=vp,widew=widew,wide=wide,c=c)))
    res.sort(key=lambda r:-(r[0][0]+r[0][2]))
    for r in res[:6]: print(r)
    for ww in (1.2,1.3):
        print('--- widew',ww)
        for r in [r for r in res if r[1]['widew']==ww][:5]: print(r)
