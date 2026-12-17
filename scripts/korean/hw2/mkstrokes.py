import sys, json, numpy as np, cv2, random
from PIL import Image, ImageDraw, ImageFont
from skimage.morphology import skeletonize
random.seed(3)
def trace(sk):
    """skeleton -> polylines (greedy walk; break on jumps)"""
    pts=set(zip(*np.nonzero(sk))); lines=[]
    def nb(p): return [(p[0]+dy,p[1]+dx) for dy in (-1,0,1) for dx in (-1,0,1) if (dy or dx) and (p[0]+dy,p[1]+dx) in pts]
    while pts:
        ends=[p for p in pts if len(nb(p))==1]
        start=min(ends or pts,key=lambda p:(p[0]+p[1]))
        line=[start]; pts.discard(start); cur=start
        while True:
            n=[q for q in nb(cur)]
            if not n: break
            # шулуун үргэлжлэлийг илүүд үзнэ
            if len(line)>1:
                d=(cur[0]-line[-2][0],cur[1]-line[-2][1]); n.sort(key=lambda q:-( (q[0]-cur[0])*d[0]+(q[1]-cur[1])*d[1]))
            cur=n[0]; pts.discard(cur); line.append(cur)
        if len(line)>=4: lines.append(line)
    return lines
def word_strokes(word,fontfile,H=110,W=340,CH=200):
    f=ImageFont.truetype(fontfile,H); strokes=[]; x=14
    for ch in word:
        im=Image.new('L',(H*2,H*2),0); ImageDraw.Draw(im).text((H,H),ch,font=f,fill=255,anchor='mm')
        a=np.asarray(im)>100; ys,xs=np.nonzero(a)
        if len(xs)==0: continue
        a=a[ys.min():ys.max()+1,xs.min():xs.max()+1]
        sk=skeletonize(a); lines=trace(sk)
        lines.sort(key=lambda l:(min(p[0] for p in l)*0.5+min(p[1] for p in l)*0.5))
        y0=(CH-a.shape[0])/2+random.uniform(-6,6)
        for l in lines: strokes.append([[round(float(x+p[1]),1),round(float(y0+p[0]),1)] for p in l[::3]+[l[-1]]])
        x+=a.shape[1]+random.uniform(2,14)
    # багтаах
    mx=max(p[0] for s in strokes for p in s)
    if mx>W-6:
        k=(W-12)/mx; strokes=[[[round(float(p[0]*k),1),round(float((p[1]-CH/2)*k+CH/2),1)] for p in s] for s in strokes]
    return strokes
if __name__=='__main__':
    words=sys.argv[2].split(','); fonts=sys.argv[1].split(',')
    out=[{'word':w,'font':fn.split('/')[-1],'strokes':word_strokes(w,fn,H=random.choice([70,85,100]))} for fn in fonts for w in words]
    json.dump(out,open('/tmp/hw/e2e.json','w'),ensure_ascii=False); print(len(out),sum(len(o['strokes']) for o in out))
