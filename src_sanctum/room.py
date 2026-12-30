import numpy as np,xatlas,json
def ld(k):
    p=np.fromfile(f'exp/l_{k}.p',np.float32).reshape(-1,3);i=np.fromfile(f'exp/l_{k}.i',np.uint32).reshape(-1,3).astype(np.int64);m=np.fromfile(f'exp/l_{k}.m',np.float32).reshape(4,4);u=np.fromfile(f'exp/l_{k}.u',np.float32).reshape(-1,2);P=p@m[:3,:3]+m[3,:3];return np.stack([P[:,0],-P[:,2],P[:,1]],1),i,u
V=[];F=[];U=[];k0=0
for k in list(range(13,20))+list(range(35,40)): v,f,u=ld(k); V.append(v);F.append(f+k0);U.append(u);k0+=len(v)
V=np.concatenate(V);F=np.concatenate(F);U=np.concatenate(U); xL,xR,zB,zF=-6.01,5.29,None,None
q=V[F]; n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]); n/=np.linalg.norm(n,axis=1)[:,None]; c=q.mean(1)
inside=np.array([-.36,-3.,2.]); ok=((inside-c)*n).sum(1)>.05; keep=ok&(abs(n[:,2])<.5)&(c[:,1]>-7.32)&(c[:,0]>-6.12); print('wall tris',keep.sum()); F=F[keep]
# cut the walls at 10.9 m: above that they are lost in smoke
a=V[:,2]>10.9; U=U.copy(); tl=2.4; U[a,1]=10.9/tl; V=V.copy(); V[a,2]=10.9
b=V[F].reshape(-1,3); print(b.min(0),b.max(0))
fl=np.array([[b[:,0].min(),b[:,1].min(),0],[b[:,0].max(),b[:,1].min(),0],[b[:,0].max(),b[:,1].max(),0],[b[:,0].min(),b[:,1].max(),0]],np.float32)
W=dict(v=V,f=F,u=U); uv=np.zeros((0,2)); ov=[];of=[];ou=[];ol=[]; import math
# every wall face its own rectangle in the picture, 512 across, about 5 cm a point
rects=[]; faces=[F[i:i+2] for i in range(0,len(F),2)]
for g in faces:
    ids=np.unique(g); p=V[ids]; ax=0 if np.ptp(p[:,0])>np.ptp(p[:,1]) else 1; rects.append((ids,g,ax,p[:,ax].min(),np.ptp(p[:,ax]),p[:,2].min(),np.ptp(p[:,2])))
SC=30.; x=y=2; row=0; R=1024
for ids,g,ax,a0,aw,z0,zh in sorted(rects,key=lambda r:-r[6])+['floor']*1 if False else sorted(rects,key=lambda r:-r[6]):
    w,h=max(4,aw*SC),max(4,zh*SC)
    if x+w+2>R: x=2;y+=row+4;row=0
    l=np.stack([(x+.5+(V[ids][:,ax]-a0)/max(aw,1e-6)*(w-1))/R,(y+.5+(V[ids][:,2]-z0)/max(zh,1e-6)*(h-1))/R],1); m={int(t):j+sum(map(len,ov)) for j,t in enumerate(ids)}; ov.append(V[ids]);ou.append(U[ids]);ol.append(l);of.append(np.vectorize(m.get)(g)); x+=w+4; row=max(row,h)
w,h=np.ptp(fl[:,0])*SC,np.ptp(fl[:,1])*SC; 
if x+w+2>R: x=2;y+=row+4;row=0
print('used',y+h); fv=fl; ful=np.stack([(x+.5+(fl[:,0]-fl[:,0].min())/np.ptp(fl[:,0])*(w-1))/R,(y+.5+(fl[:,1]-fl[:,1].min())/np.ptp(fl[:,1])*(h-1))/R],1); assert y+h<R
np.savez('room_low.npz',v=np.concatenate(ov),f=np.concatenate(of),u=np.concatenate(ou),l=np.concatenate(ol),fv=fv,fl=ful)
