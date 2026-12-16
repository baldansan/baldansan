#!/usr/bin/env python3
"""crop.py <TID> <kind> <page> <x0> <y0> <x1> <y1> <out.webp>
kind = exam | exam2 | script | ans. Координат нь 110-dpi хуудасны зураг (src/<TID>/pages/<kind>-NN.png) дээрх;
чанарын тулд 220-dpi render-ээс тайрна. out нь ихэвчлэн out/<TID>/img/qNN_1.webp."""
import sys,os,subprocess,glob
from PIL import Image
WORK="/home/claude/work/topik"
tid,kind,page=sys.argv[1],sys.argv[2],int(sys.argv[3]); x0,y0,x1,y1=map(float,sys.argv[4:8]); out=sys.argv[8]
d=f"{WORK}/src/{tid}"; os.makedirs(f"{d}/hi",exist_ok=True)
cache=f"{d}/hi/{kind}-{page:02d}.png"
if not os.path.exists(cache):
    tmp=f"/tmp/crop_{os.getpid()}"
    subprocess.run(["pdftoppm","-r","220","-f",str(page),"-l",str(page),"-png",f"{d}/{kind}.pdf",tmp],check=True)
    os.rename(glob.glob(tmp+"*.png")[0],cache)
im=Image.open(cache).convert("RGB"); s=220/110
box=tuple(int(round(v*s)) for v in (x0,y0,x1,y1))
c=im.crop(box); c.thumbnail((900,900))
os.makedirs(os.path.dirname(out) or ".",exist_ok=True); c.save(out,"WEBP",quality=84); print(out,c.size)
