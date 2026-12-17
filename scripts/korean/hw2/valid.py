import sys; sys.path.insert(0,'/tmp/hw')
import numpy as np, cv2, torch, random, torch.nn.functional as Fn
from multiprocessing import Pool
from prep import prep
from sim import Net
random.seed(0); np.random.seed(0)
a=np.load('/tmp/hw/train.npz'); X=a['X']; N=len(X)
def renorm(img32):
    big=cv2.resize(img32,(128,128),interpolation=cv2.INTER_LINEAR); return prep(255-np.where(big>90,255,0).astype(np.uint8))
def partial(i):
    x=X[i]; b=(x>90).astype(np.uint8); n,lab=cv2.connectedComponents(b,connectivity=8)
    comps=[c for c in range(1,n) if (lab==c).sum()>=4]
    if len(comps)<2:
        # нэг бүхэл дүрс: хагасыг нь тайрна
        h=random.choice(['l','r','t','b']); y=x.copy()
        if h=='l': y[:,16:]=0
        elif h=='r': y[:,:16]=0
        elif h=='t': y[16:,:]=0
        else: y[:16,:]=0
        return renorm(y)
    k=random.randint(1,len(comps)-1); keep=random.sample(comps,k); y=np.where(np.isin(lab,keep),x,0).astype(np.uint8)
    if (y>90).sum()<6: return None
    return renorm(y)
def merged(i):
    j=random.randrange(N); c=np.zeros((32,64),np.uint8); c[:, :32]=X[i]; c[:,32:]=X[j]
    if random.random()<0.4:
        # бүтэн үе + дараагийн үеийн хэсэг
        p=partial(j)
        if p is not None: c[:,32:]=p; c=c[:, :random.randint(44,60)]
    sq=np.zeros((max(c.shape),max(c.shape)),np.uint8); y0=(sq.shape[0]-32)//2; sq[y0:y0+32,:c.shape[1]]=c
    return renorm(cv2.resize(sq,(32,32),interpolation=cv2.INTER_AREA))
def job(t):
    kind,i=t; random.seed(i*7+kind); r=partial(i) if kind==0 else merged(i); return r
if __name__=='__main__':
    idx=np.random.permutation(N)
    pos=X[idx[:70000]]
    jobs=[(0,int(i)) for i in idx[70000:115000]]+[(1,int(i)) for i in idx[115000:150000]]
    with Pool(2) as p: neg=[r for r in p.imap(job,jobs,chunksize=256) if r is not None]
    neg=np.stack(neg); print(len(pos),len(neg),flush=True)
    from PIL import Image; Image.fromarray(np.vstack([np.hstack(list(neg[:24])),np.hstack(list(neg[-24:]))])).resize((1536,128)).save('/tmp/hw/neg.png')
    np.savez('/tmp/hw/valid.npz',pos=pos,neg=neg)
