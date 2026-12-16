import numpy as np, torch, torch.nn as nn, torch.nn.functional as Fn, time, sys, math
torch.manual_seed(0); np.random.seed(0); torch.set_num_threads(2)
EP=int(sys.argv[1]); HOLD=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 and sys.argv[2] else []
d=np.load('out/glyphs.npz'); X=torch.from_numpy(d['X']); Y=torch.from_numpy(d['Y']).long(); F=torch.from_numpy(d['F'].astype(np.int64))
te=torch.zeros(len(F),dtype=torch.bool)
for h in HOLD: te|=(F==h)
Xtr,Ytr=X[~te],Y[~te]; Xte,Yte,Fte=X[te],Y[te],F[te]
def split(y): return y//588,(y%588)//28,y%28
class Net(nn.Module):
    def __init__(s):
        super().__init__()
        s.c1=nn.Conv2d(1,24,3,padding=1); s.b1=nn.BatchNorm2d(24)
        s.c2=nn.Conv2d(24,48,3,padding=1); s.b2=nn.BatchNorm2d(48)
        s.c3=nn.Conv2d(48,96,3,padding=1); s.b3=nn.BatchNorm2d(96)
        s.fc=nn.Linear(96*16,192); s.h=nn.Linear(192,19+21+28); s.dp=nn.Dropout(0.3)
    def forward(s,x):
        x=Fn.max_pool2d(Fn.relu(s.b1(s.c1(x))),2)
        x=Fn.max_pool2d(Fn.relu(s.b2(s.c2(x))),2)
        x=Fn.max_pool2d(Fn.relu(s.b3(s.c3(x))),2)
        return s.h(s.dp(Fn.relu(s.fc(x.flatten(1)))))
def aug(x):
    n=x.shape[0]; x=x.float()/255
    # stroke thickness: erode / dilate / thin-line
    r=torch.rand(n)
    xd=Fn.max_pool2d(x,3,1,1); xe=-Fn.max_pool2d(-x,3,1,1); xe2=-Fn.max_pool2d(-xe,3,1,1)
    x=torch.where((r<0.2)[:,None,None,None],xd,x); x=torch.where(((r>=0.2)&(r<0.5))[:,None,None,None],xe,x)
    use2=((r>=0.5)&(r<0.6))&(xe2.flatten(1).sum(1)>12)
    x=torch.where(use2[:,None,None,None],xe2,x)
    # affine + elastic
    ang=(torch.rand(n)-.5)*2*0.16; sx=1+(torch.rand(n)-.5)*0.3; sy=1+(torch.rand(n)-.5)*0.3; sh=(torch.rand(n)-.5)*0.3
    th=torch.zeros(n,2,3); c,s_=torch.cos(ang),torch.sin(ang)
    th[:,0,0]=c*sx; th[:,0,1]=-s_*sy+sh; th[:,1,0]=s_*sx; th[:,1,1]=c*sy; th[:,:,2]=(torch.rand(n,2)-.5)*0.16
    g=Fn.affine_grid(th,(n,1,32,32),align_corners=False)
    disp=Fn.interpolate((torch.rand(n,2,4,4)-.5)*0.22,size=(32,32),mode='bicubic',align_corners=False).permute(0,2,3,1)
    x=Fn.grid_sample(x,g+disp,align_corners=False)
    # contrast / binarize some
    b=torch.rand(n)<0.4
    x=torch.where(b[:,None,None,None],(x>0.4).float(),x)
    return x
def prep(x): return x.float()/255
net=Net(); opt=torch.optim.AdamW(net.parameters(),2e-3,weight_decay=1e-4)
BS=256; steps=EP*math.ceil(len(Xtr)/BS); sched=torch.optim.lr_scheduler.OneCycleLR(opt,4e-3,total_steps=steps)
def loss_fn(o,y):
    a,b,c=split(y); return Fn.cross_entropy(o[:,:19],a)+Fn.cross_entropy(o[:,19:40],b)+Fn.cross_entropy(o[:,40:],c)
def evalset(Xs,Ys,thin=False):
    net.eval(); top1=top8=0
    with torch.no_grad():
        for i in range(0,len(Xs),1024):
            x=prep(Xs[i:i+1024])[:,None]
            if thin: x=-Fn.max_pool2d(-x,3,1,1)
            o=net(x); la=Fn.log_softmax(o[:,:19],1); lb=Fn.log_softmax(o[:,19:40],1); lc=Fn.log_softmax(o[:,40:],1)
            sc=(la[:,:,None,None]+lb[:,None,:,None]+lc[:,None,None,:]).flatten(1)
            r=sc.topk(8,1).indices; y=Ys[i:i+1024]
            top1+=(r[:,0]==y).sum().item(); top8+=(r==y[:,None]).any(1).sum().item()
    net.train(); return top1/len(Xs),top8/len(Xs)
t0=time.time()
for ep in range(EP):
    perm=torch.randperm(len(Xtr)); tot=0
    for i in range(0,len(perm),BS):
        idx=perm[i:i+BS]; x=aug(Xtr[idx][:,None]); o=net(x); l=loss_fn(o,Ytr[idx])
        opt.zero_grad(); l.backward(); opt.step(); sched.step(); tot+=l.item()*len(idx)
    msg=f'ep {ep} loss {tot/len(perm):.4f} t {time.time()-t0:.0f}s'
    if len(Xte):
        for h in HOLD:
            m=Fte==h; msg+=f' | f{h} {evalset(Xte[m],Yte[m])} thin {evalset(Xte[m],Yte[m],True)}'
    print(msg,flush=True); torch.save(net.state_dict(),'out/hangul.pt')
