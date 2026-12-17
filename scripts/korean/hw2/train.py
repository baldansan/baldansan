import numpy as np, torch, torch.nn as nn, torch.nn.functional as Fn, time, sys, math
torch.manual_seed(0); np.random.seed(0); torch.set_num_threads(2)
EP=int(sys.argv[1]); C1,C2,C3,FC=32,64,128,256
a=np.load('/tmp/hw/train.npz'); b=np.load('/tmp/hw/fonts.npz')
X=torch.from_numpy(np.concatenate([a['X'],b['X']])); Y=torch.from_numpy(np.concatenate([a['Y'],b['Y']])).long()
t=np.load('/tmp/hw/test_small.npz'); Xte=torch.from_numpy(t['X']); Yte=torch.from_numpy(t['Y']).long()
print(len(X),len(Xte),flush=True)
def split(y): return y//588,(y%588)//28,y%28
class Net(nn.Module):
    def __init__(s):
        super().__init__()
        s.c1=nn.Conv2d(1,C1,3,padding=1); s.b1=nn.BatchNorm2d(C1)
        s.c2=nn.Conv2d(C1,C2,3,padding=1); s.b2=nn.BatchNorm2d(C2)
        s.c3=nn.Conv2d(C2,C3,3,padding=1); s.b3=nn.BatchNorm2d(C3)
        s.fc=nn.Linear(C3*16,FC); s.h=nn.Linear(FC,68); s.dp=nn.Dropout(0.3)
    def forward(s,x):
        x=Fn.max_pool2d(Fn.relu(s.b1(s.c1(x))),2)
        x=Fn.max_pool2d(Fn.relu(s.b2(s.c2(x))),2)
        x=Fn.max_pool2d(Fn.relu(s.b3(s.c3(x))),2)
        return s.h(s.dp(Fn.relu(s.fc(x.flatten(1)))))
def aug(x):
    n=x.shape[0]; x=x.float()/255
    r=torch.rand(n)
    xd=Fn.max_pool2d(x,3,1,1); xe=-Fn.max_pool2d(-x,3,1,1)
    x=torch.where((r<0.15)[:,None,None,None],xd,x)
    ok=((r>=0.15)&(r<0.35))&(xe.flatten(1).sum(1)>10)
    x=torch.where(ok[:,None,None,None],xe,x)
    ang=(torch.rand(n)-.5)*2*0.14; sx=1+(torch.rand(n)-.5)*0.24; sy=1+(torch.rand(n)-.5)*0.24; sh=(torch.rand(n)-.5)*0.3
    th=torch.zeros(n,2,3); c,s_=torch.cos(ang),torch.sin(ang)
    th[:,0,0]=c*sx; th[:,0,1]=-s_*sy+sh; th[:,1,0]=s_*sx; th[:,1,1]=c*sy; th[:,:,2]=(torch.rand(n,2)-.5)*0.12
    g=Fn.affine_grid(th,(n,1,32,32),align_corners=False)
    disp=Fn.interpolate((torch.rand(n,2,4,4)-.5)*0.16,size=(32,32),mode='bicubic',align_corners=False).permute(0,2,3,1)
    return Fn.grid_sample(x,g+disp,align_corners=False)
net=Net(); opt=torch.optim.AdamW(net.parameters(),2e-3,weight_decay=1e-4)
BS=256; steps=EP*math.ceil(len(X)/BS); sched=torch.optim.lr_scheduler.OneCycleLR(opt,3e-3,total_steps=steps)
def loss_fn(o,y):
    a,b,c=split(y); ls=0.05
    return Fn.cross_entropy(o[:,:19],a,label_smoothing=ls)+Fn.cross_entropy(o[:,19:40],b,label_smoothing=ls)+Fn.cross_entropy(o[:,40:],c,label_smoothing=ls)
def evalset():
    net.eval(); t1=t5=0
    with torch.no_grad():
        for i in range(0,len(Xte),2048):
            o=net(Xte[i:i+2048].float()[:,None]/255); la=Fn.log_softmax(o[:,:19],1); lb=Fn.log_softmax(o[:,19:40],1); lc=Fn.log_softmax(o[:,40:],1)
            sc=(la[:,:,None,None]+lb[:,None,:,None]+lc[:,None,None,:]).flatten(1); r=sc.topk(5,1).indices; y=Yte[i:i+2048]
            t1+=(r[:,0]==y).sum().item(); t5+=(r==y[:,None]).any(1).sum().item()
    net.train(); return round(t1/len(Xte),4),round(t5/len(Xte),4)
t0=time.time()
for ep in range(EP):
    perm=torch.randperm(len(X)); tot=0
    for k,i in enumerate(range(0,len(perm),BS)):
        idx=perm[i:i+BS]; o=net(aug(X[idx][:,None])); l=loss_fn(o,Y[idx])
        opt.zero_grad(); l.backward(); opt.step(); sched.step(); tot+=l.item()*len(idx)
        if ep==0 and k==100: print('100 steps',round(time.time()-t0),'s',flush=True)
    print(f'ep {ep} loss {tot/len(perm):.4f} t {time.time()-t0:.0f}s test {evalset()}',flush=True); torch.save(net.state_dict(),'/tmp/hw/hangul2.pt')
