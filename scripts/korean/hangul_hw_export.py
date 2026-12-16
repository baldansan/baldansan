import torch, json, struct, sys, numpy as np
sd=torch.load('out/hangul.pt',map_location='cpu')
def fold(c,b):
    w=sd[c+'.weight']; bias=sd[c+'.bias']; g=sd[b+'.weight']; beta=sd[b+'.bias']; m=sd[b+'.running_mean']; v=sd[b+'.running_var']
    k=g/torch.sqrt(v+1e-5); return w*k[:,None,None,None],(bias-m)*k+beta
layers=[('c1',)+fold('c1','b1'),('c2',)+fold('c2','b2'),('c3',)+fold('c3','b3'),('fc',sd['fc.weight'],sd['fc.bias']),('h',sd['h.weight'],sd['h.bias'])]
head={'layers':[]}; body=b''
for name,w,b in layers:
    w=w.numpy().astype(np.float32).ravel(); b=b.numpy().astype(np.float32)
    scale=float(np.abs(w).max()/127); q=np.clip(np.round(w/scale),-127,127).astype(np.int8)
    head['layers'].append({'name':name,'wLen':int(q.size),'bLen':int(b.size),'scale':scale}); body+=q.tobytes()+b.tobytes()
hj=json.dumps(head).encode()
hj+=b' '*((-(4+len(hj)))%4)
# pad so float32 biases stay readable regardless of alignment (JS slices buffers)
open(sys.argv[1],'wb').write(struct.pack('<I',len(hj))+hj+body); print(len(body)+len(hj)+4,'bytes')
