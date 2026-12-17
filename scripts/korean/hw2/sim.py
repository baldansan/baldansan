import sys; sys.path.insert(0,'/tmp/hw')
import numpy as np, torch, cv2, glob, json, random, torch.nn.functional as Fn
from hgu import *; from prep import prep
random.seed(1); np.random.seed(1)
# ---- test handwriting by char
BYCH={}
for f in sorted(glob.glob('/tmp/hw/data/handb_test/**/*.hgu1',recursive=True)):
    r=read_hgu1(f); ch=code_to_char(r[0][0]) if r else None
    if ch: BYCH[ch]=[img for _,img in r[:-3]]
# ---- dictionary words
WORDS=set()
for f in glob.glob('/home/claude/baldansan/public/korean-dict/k/*.json'):
    for row in json.load(open(f,encoding='utf8')): WORDS.add(row[1])
cand=[w for w in WORDS if 2<=len(w)<=4 and all(c in BYCH for c in w)]
random.shuffle(cand)
def make_word(w,H=120):
    """returns list of strokes: each = dict(mask coords) on a label canvas, in writing order"""
    canvas=np.zeros((H*2,H*8),np.int32); x=20; sid=0; strokes=[]; truth=[]
    for ch in w:
        img=random.choice(BYCH[ch]); b=(img<128).astype(np.uint8)
        ys,xs=np.nonzero(b); b=b[ys.min():ys.max()+1,xs.min():xs.max()+1]
        k=H*random.uniform(0.75,1.0)/max(b.shape); b=cv2.resize(b*255,(max(2,round(b.shape[1]*k)),max(2,round(b.shape[0]*k))),interpolation=cv2.INTER_LINEAR)>100
        b=b.astype(np.uint8); n,lab=cv2.connectedComponents(b,connectivity=8)
        y0=int(H*0.5+random.uniform(-0.08,0.08)*H+(H-b.shape[0])/2)
        comps=[]
        for i in range(1,n):
            m=lab==i
            if m.sum()<6: continue
            yy,xx=np.nonzero(m); comps.append((xx.min()*0.5+yy.min()*0.5+xx.mean()*0.2,m))
        comps.sort(key=lambda t:t[0])
        for _,m in comps:
            sid+=1; reg=canvas[y0:y0+b.shape[0],x:x+b.shape[1]]; reg[m&(reg==0)]=sid
            yy,xx=np.nonzero(canvas==sid)
            if len(xx)==0: continue
            strokes.append(dict(id=sid,a=xx.min(),b=xx.max(),t=yy.min(),bt=yy.max())); truth.append(len(truth) and 0)
        strokes[-1]['end']=True
        x+=b.shape[1]+int(random.uniform(-0.04,0.22)*H)
    return canvas,strokes
def run_img(canvas,ids):
    m=np.isin(canvas,ids); img=np.where(m,0,255).astype(np.uint8); return prep(img)

# ---- model
C1,C2,C3,FC=32,64,128,256
import torch.nn as nn
class Net(nn.Module):
    def __init__(s):
        super().__init__()
        s.c1=nn.Conv2d(1,C1,3,padding=1); s.b1=nn.BatchNorm2d(C1)
        s.c2=nn.Conv2d(C1,C2,3,padding=1); s.b2=nn.BatchNorm2d(C2)
        s.c3=nn.Conv2d(C2,C3,3,padding=1); s.b3=nn.BatchNorm2d(C3)
        s.fc=nn.Linear(C3*16,FC); s.h=nn.Linear(FC,68); s.dp=nn.Dropout(0.3)
    def forward(s,x):
        x=Fn.max_pool2d(Fn.relu(s.b1(s.c1(x))),2); x=Fn.max_pool2d(Fn.relu(s.b2(s.c2(x))),2); x=Fn.max_pool2d(Fn.relu(s.b3(s.c3(x))),2)
        f=Fn.relu(s.fc(x.flatten(1))); s.last_valid=Fn.logsigmoid(s.vh(f)).squeeze(1) if hasattr(s,'vh') else None
        return s.h(f)
def load_net(fn='/tmp/hw/hangul2_snap.pt'):
    n=Net(); n.load_state_dict(torch.load(fn,map_location='cpu')); n.vh=nn.Linear(256,1); n.vh.load_state_dict(torch.load('/tmp/hw/valid_head.pt')); n.eval(); return n
def recog(net,imgs,k=5):
    """-> list of (conf, [(ch,score)...])"""
    with torch.no_grad():
        o=net(torch.tensor(np.stack(imgs)).float()[:,None]/255)
    la=Fn.log_softmax(o[:,:19],1); lb=Fn.log_softmax(o[:,19:40],1); lc=Fn.log_softmax(o[:,40:],1)
    sc=(la[:,:,None,None]+lb[:,None,:,None]+lc[:,None,None,:]).flatten(1); v,i=sc.topk(k,1)
    return [(v[r,0].item(),[(chr(0xAC00+int(i[r,c])),v[r,c].item()) for c in range(k)],net.last_valid[r].item()) for r in range(len(imgs))]

def bbox(strokes):
    return min(s['a'] for s in strokes),max(s['b'] for s in strokes),min(s['t'] for s in strokes),max(s['bt'] for s in strokes)
def seg_old(strokes):
    a,b,t,bt=bbox(strokes); height=max(20,bt-t); gap=max(6,height*0.08)
    bx=sorted(strokes,key=lambda s:s['a']); groups=[]
    for s in bx:
        if groups and s['a']<=groups[-1]['b']+gap: groups[-1]['st'].append(s); groups[-1]['b']=max(groups[-1]['b'],s['b'])
        else: groups.append(dict(st=[s],a=s['a'],b=s['b']))
    out=[]
    for g in groups:
        width=g['b']-g['a']; n=round(width/(height*0.9))
        if n<2 or width<height*1.3: out.append(g['st']); continue
        seg=width/n; parts=[[] for _ in range(n)]
        for s in g['st']:
            cx=(s['a']+s['b'])/2-g['a']; idx=min(n-1,int(cx//seg)); parts[idx].append(s)
        out+=[p for p in parts if p]
    return out
P=dict(c=1.0,frag=4.0,wide=6.0,gapb=1.5,ovl=1.5,maxw=1.7,cut=0.25)
def seg_new(canvas,strokes,net,P=P,want_alts=False):
    N=len(strokes); a,b,t,bt=bbox(strokes); H=max(20,bt-t)
    # allowed boundaries
    ok=[False]*(N+1); ok[0]=ok[N]=True; R=-1e9; gapv=[0]*(N+1)
    for k in range(N-1):
        R=max(R,strokes[k]['b']); nx=strokes[k+1]; cx=(nx['a']+nx['b'])/2
        if cx>R-P['cut']*H: ok[k+1]=True; gapv[k+1]=(nx['a']-R)/H
    runs=[]
    for i in range(N):
        if not ok[i]: continue
        for j in range(i+1,min(N,i+16)+1):
            if not ok[j]: continue
            ra,rb,rt,rbt=bbox(strokes[i:j])
            if (rb-ra)>P['maxw']*H and j>i+1: break
            runs.append((i,j,(rb-ra)/H,(rbt-rt)/H))
    imgs=[run_img(canvas,[s['id'] for s in strokes[i:j]]) for i,j,_,_ in runs]
    keep=[k for k,im in enumerate(imgs) if im is not None]
    rec=recog(net,[imgs[k] for k in keep]); sc={}
    for k,r in zip(keep,rec):
        i,j,w,h=runs[k]; s=r[0]
        if max(w,h)<0.5: s-=P['frag']
        if w>1.25: s-=P['wide']*(w-1.25)
        sc[(i,j)]=(s-P['c'],r[1])
    best=[(-1e9,None)]*(N+1); best[0]=(0,None)
    for j in range(1,N+1):
        if not ok[j]: continue
        for i in range(max(0,j-16),j):
            if (i,j) in sc and best[i][0]>-1e8:
                v=best[i][0]+sc[(i,j)][0]
                if i>0: v+= P['gapb'] if gapv[i]>0.12 else (-P['ovl'] if gapv[i]<-0.1 else 0)
                if v>best[j][0]: best[j]=(v,i)
    path=[]; j=N
    while j>0 and best[j][1] is not None: i=best[j][1]; path.append((i,j)); j=i
    path.reverse(); return path,[sc[p][1] for p in path]
def truth_of(strokes):
    out=[];i=0
    for k,s in enumerate(strokes):
        if s.get('end'): out.append((i,k+1)); i=k+1
    return out
if __name__=='__main__':
    net=load_net(); n=int(sys.argv[1]) if len(sys.argv)>1 else 300
    data=[(w,)+make_word(w) for w in cand[:n]]
    so=sn=wo=wn=0
    for w,canvas,strokes in data:
        tr=truth_of(strokes); ids=lambda g:sorted(s['id'] for s in g)
        old=seg_old(strokes); tset=sorted(ids(strokes[i:j]) for i,j in tr)
        if sorted(ids(g) for g in old)==tset: so+=1
        imgs=[run_img(canvas,ids(g)) for g in sorted(old,key=lambda g:min(s['a'] for s in g))]
        if all(im is not None for im in imgs):
            if ''.join(r[1][0][0] for r in recog(net,imgs))==w: wo+=1
        path,cands=seg_new(canvas,strokes,net)
        if path==tr: sn+=1
        if ''.join(c[0][0] for c in cands)==w: wn+=1
    print(f'n={len(data)} seg old {so/len(data):.3f} new {sn/len(data):.3f} | word top1 old {wo/len(data):.3f} new {wn/len(data):.3f}')
