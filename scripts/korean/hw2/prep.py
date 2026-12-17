import numpy as np, cv2
from skimage.morphology import skeletonize
K=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9))
def prep(img, line=True):
    """сканнердсан гар бичмэл (хар бэх, цагаан цаас) -> аппын зурааснаас гардаг 32x32 зурагтай ижил хэлбэр"""
    b=(img<128).astype(np.uint8)
    ys,xs=np.nonzero(b)
    if len(xs)<8: return None
    b=b[ys.min():ys.max()+1,xs.min():xs.max()+1]
    h,w=b.shape; k=102/max(h,w); nw,nh=max(1,round(w*k)),max(1,round(h*k))
    b=cv2.resize(b*255,(nw,nh),interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_LINEAR)>100
    big=np.zeros((128,128),np.uint8); y0=(128-nh)//2; x0=(128-nw)//2
    big[y0:y0+nh,x0:x0+nw]=b
    sk=skeletonize(big>0).astype(np.uint8)*255
    big=cv2.dilate(sk,K)
    return cv2.resize(big,(32,32),interpolation=cv2.INTER_AREA)
