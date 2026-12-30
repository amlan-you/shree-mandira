# Jagannath's painting, same shapes, clean edges: every pixel is black, vermilion or white, with the soft tones inside each colour kept
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G, zoom
a=np.asarray(Image.open('im6').convert('RGB')).astype(np.float32)/255; H,W,_=a.shape
s=G(a,(2.0,2.0,0)); r,g,b=s[...,0],s[...,1],s[...,2]
white=(np.minimum(np.minimum(r,g),b)); red=r-np.maximum(g,b); s2=G(a,(5,5,0)); red2=s2[...,0]-np.maximum(s2[...,1],s2[...,2]); mx2=s2.max(-1)
K=2; up=lambda x:np.asarray(Image.fromarray(np.asarray(x,np.float32)).resize((W*K,H*K),Image.BICUBIC))
w=up(white); rd=up(np.where(white>.2,red,red2)); mx=up(np.where(white>.2,np.maximum(np.maximum(r,g),b),mx2))
# white where bright in all three; red where red leads, else black
sm=lambda x,c,k:np.clip((x-c)/k+.5,0,1)
Wm=sm(w,.60,.10); rfar=up(np.where((white<.25)&(red>.25),1.,0.).astype(np.float32)); 
Rm=sm(rd/(np.maximum(mx,.05)+.12),.34,.10)*(1-Wm); edge=sm(w,.33,.10)*(1-Wm)*sm(up(red2),.06,.05)
Rm=np.maximum(Rm,edge)*(1-Wm); Bm=1-Wm-Rm
def tone(sel,sig=14):
    m=sel.astype(np.float32); d=G(m,sig)+1e-4; return np.stack([up(G(a[...,k]*m,sig)/d) for k in range(3)],-1)
MK=[((red2>.22)&(white<.30),Rm),((red2<.10)&(white<.62)&(mx2<.75),Bm)]; out=[]
for k in range(3):
    o=Wm*[.965,.955,.93][k]
    for sel,ms in MK: m=sel.astype(np.float32); o1=G(a[...,k]*m,9); d1=G(m,9); o2=G(a[...,k]*m,60); d2=G(m,60)+1e-6; o=o+up((o1+.02*o2/d2)/(d1+.02))*ms
    out.append(np.asarray(Image.fromarray(np.clip(o,0,1).astype(np.float32)).resize((2048,2048),Image.LANCZOS)))
o=np.stack(out,-1); Image.fromarray((np.clip(o,0,1)*255).astype('uint8')).save('jag_face.png'); Image.open('jag_face.png').crop((500,300,1500,1200)).save('/tmp/jf.png')
