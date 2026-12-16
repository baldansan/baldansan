import numpy as np, glob, os, sys
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
S=32; B=28
def norm(im):
    bb=im.getbbox()
    if not bb: return None
    im=im.crop(bb); w,h=im.size; k=B/max(w,h)
    nw,nh=max(1,round(w*k)),max(1,round(h*k))
    im=im.resize((nw,nh),Image.LANCZOS)
    out=Image.new('L',(S,S),0); out.paste(im,((S-nw)//2,(S-nh)//2)); return np.asarray(out)
X=[];Y=[];F=[];names=[]
for fn in sorted(glob.glob('fonts/*.ttf')):
    try:
        cmap=TTFont(fn,lazy=True).getBestCmap()
    except Exception as e: print('skip',fn,e); continue
    codes=[c for c in range(0xAC00,0xD7A4) if c in cmap]
    if len(codes)<2000: print('skip',fn,len(codes)); continue
    f=ImageFont.truetype(fn,96); fi=len(names); names.append(os.path.basename(fn)); n=0
    for c in codes:
        im=Image.new('L',(160,160),0); ImageDraw.Draw(im).text((80,80),chr(c),font=f,fill=255,anchor='mm')
        a=norm(im)
        if a is None: continue
        X.append(a);Y.append(c-0xAC00);F.append(fi);n+=1
    print(fi,names[-1],n,flush=True)
np.savez_compressed('out/glyphs.npz',X=np.stack(X),Y=np.array(Y,dtype=np.int32),F=np.array(F,dtype=np.int16),names=np.array(names))
print(len(X))
