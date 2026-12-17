import sys; sys.path.insert(0,'/tmp/hw')
import numpy as np, glob, os
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from prep import prep
def work(fn):
    try: cmap=TTFont(fn,lazy=True).getBestCmap()
    except Exception as e: return [],[]
    codes=[c for c in range(0xAC00,0xD7A4) if c in cmap]
    if len(codes)<2000: return [],[]
    f=ImageFont.truetype(fn,96); X=[];Y=[]
    for c in codes:
        im=Image.new('L',(176,176),255); ImageDraw.Draw(im).text((88,88),chr(c),font=f,fill=0,anchor='mm')
        a=prep(np.asarray(im))
        if a is not None: X.append(a);Y.append(c-0xAC00)
    print(os.path.basename(fn),len(X),flush=True); return X,Y
if __name__=='__main__':
    X=[];Y=[]
    with Pool(2) as p:
        for x,y in p.imap(work,sorted(glob.glob('/tmp/hw/fonts/*.ttf'))): X+=x;Y+=y
    np.savez('/tmp/hw/fonts.npz',X=np.stack(X),Y=np.array(Y,dtype=np.int32)); print('done',len(X))
