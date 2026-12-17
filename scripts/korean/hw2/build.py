import sys; sys.path.insert(0,'/tmp/hw')
import numpy as np, glob
from multiprocessing import Pool
from hgu import *; from prep import prep
CAP=420
def work(f):
    r=read_hgu1(f); r=r[:-3] if len(r)>20 else r   # сүүлийн хэдэн буруу шошготой дээжийг хасна
    if len(r)>CAP:
        idx=np.linspace(0,len(r)-1,CAP).astype(int); r=[r[i] for i in idx]
    X=[];Y=[]
    for code,img in r:
        ch=code_to_char(code)
        if not ch or not ('가'<=ch<='힣'): continue
        a=prep(img)
        if a is not None: X.append(a);Y.append(ord(ch)-0xAC00)
    return X,Y
if __name__=='__main__':
    fs=sorted(glob.glob('/tmp/hw/data/handb_train/**/*.hgu1',recursive=True)); X=[];Y=[]
    with Pool(2) as p:
        for i,(x,y) in enumerate(p.imap(work,fs,chunksize=8)):
            X+=x;Y+=y
            if i%200==0: print(i,len(X),flush=True)
    np.savez('/tmp/hw/train.npz',X=np.stack(X),Y=np.array(Y,dtype=np.int32)); print('done',len(X))
