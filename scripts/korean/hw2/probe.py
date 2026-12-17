import sys; sys.path.insert(0,'/tmp/hw')
import numpy as np, torch, torch.nn as nn, torch.nn.functional as Fn
from sim import Net
torch.manual_seed(0); torch.set_num_threads(2)
d=np.load('/tmp/hw/valid.npz'); X=np.concatenate([d['pos'],d['neg']]); y=np.concatenate([np.ones(len(d['pos'])),np.zeros(len(d['neg']))]).astype(np.float32)
net=Net(); net.load_state_dict(torch.load('/tmp/hw/hangul2.pt',map_location='cpu')); net.eval()
def feats(x):
    out=[]
    with torch.no_grad():
        for i in range(0,len(x),2048):
            t=torch.tensor(x[i:i+2048]).float()[:,None]/255
            t=Fn.max_pool2d(Fn.relu(net.b1(net.c1(t))),2); t=Fn.max_pool2d(Fn.relu(net.b2(net.c2(t))),2); t=Fn.max_pool2d(Fn.relu(net.b3(net.c3(t))),2)
            out.append(Fn.relu(net.fc(t.flatten(1))))
    return torch.cat(out)
F=feats(X); Y=torch.tensor(y); perm=torch.randperm(len(F)); n=int(len(F)*0.9); tr,te=perm[:n],perm[n:]
lin=nn.Linear(256,1); opt=torch.optim.Adam(lin.parameters(),2e-3,weight_decay=1e-4)
for ep in range(30):
    p=tr[torch.randperm(n)]
    for i in range(0,n,512):
        idx=p[i:i+512]; l=Fn.binary_cross_entropy_with_logits(lin(F[idx]).squeeze(1),Y[idx]); opt.zero_grad(); l.backward(); opt.step()
    if ep%5==4:
        with torch.no_grad(): o=lin(F[te]).squeeze(1); acc=((o>0).float()==Y[te]).float().mean().item(); rp=((o>0)&(Y[te]==1)).sum().item()/(Y[te]==1).sum().item(); rn=((o<=0)&(Y[te]==0)).sum().item()/(Y[te]==0).sum().item()
        print(ep,round(acc,4),'pos ok',round(rp,4),'neg ok',round(rn,4),flush=True)
torch.save(lin.state_dict(),'/tmp/hw/valid_head.pt')
