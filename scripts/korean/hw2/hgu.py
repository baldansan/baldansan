import numpy as np, struct, glob, os
def read_hgu1(fn):
    b=open(fn,'rb').read(); assert b[:4]==b'HGU1'; p=8; out=[]
    while p+6<=len(b):
        code=b[p:p+2]; w=b[p+2]; h=b[p+3]; p+=6
        if w==0 or h==0 or p+w*h>len(b): break
        img=np.frombuffer(b,dtype=np.uint8,count=w*h,offset=p).reshape(h,w); p+=w*h
        out.append((code,img))
    return out
def code_to_char(code):
    for enc in ('euc-kr',):
        try: return code.decode(enc)
        except Exception: pass
    return None
