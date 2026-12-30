# light copies of everything the visitor can see, unwrapped for baking
import sys; sys.path.insert(0,'/home/claude/sanc')
import bpy,numpy as np,json,os,trimesh,xatlas,fast_simplification as fs
from scene import ob,co,tri
bpy.ops.wm.open_mainfile(filepath='/home/claude/sanc/look.blend')
def weld(v,f):
    q,ix,inv=np.unique(np.round(v,5),axis=0,return_index=True,return_inverse=True); f=inv.reshape(-1)[f]; ok=(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2]); return v[ix],f[ok]
def simp(v,f,n):
    v,f=weld(v.astype(np.float32),f)
    if len(f)>n: v,f=fs.simplify(v,f.astype(np.int32),target_count=n,agg=4)
    return np.asarray(v,np.float32),np.asarray(f,np.int64)
def grab(p): o=ob(p); return co(o),tri(o)
P={}   # group -> [(part, high names, v, f)]
def part(g,name,highs,n):
    V=[];F=[];k=0
    for h in highs: v,f=grab(h); V.append(v);F.append(f+k);k+=len(v)
    v,f=simp(np.concatenate(V),np.concatenate(F),n); P.setdefault(g,[]).append([name,highs,v,f])
for w,L in (('Balabhadra',[('dhoti',13000),('uttariya1',11000),('uttariya2',4000),('neckrope',2400),('body',12000)]),('Subhadra',[('dhoti',10000),('pallu',6000),('neckrope',2200),('body',9000)]),('Jagannath',[('dhoti',13000),('uttariya1',11000),('uttariya2',4000),('neckrope',2400),('body',14000),('topknot',210)])):
    for s,n in L: part(w,s,[w+'_'+s+('' if s in('body','topknot') else '_face')],n)
sw=[o.name for o in bpy.data.objects if o.name.startswith('Sudarshan_wrap')]
for h in sw: part('Others',h,[h],9000 if 'wrap16' in h else 14000)
for h,n in (('Small_Sridevi',5000),('Small_Bhudevi',5000),('Small_Madhava_body',2500),('Small_Madhava_cloth',2500),('Small_Madhava_topknot',210),('Small_Madhava_face',896)): part('Others',h,[h],n)
rat=[o.name for o in bpy.data.objects if o.name.startswith('Ratna')]
V=[];F=[];k=0
for h in rat: v,f=grab(h); V.append(v);F.append(f+k);k+=len(v)
P['Ratna']=[['ratna',rat,np.concatenate(V),np.concatenate(F).astype(np.int64)]]
# what can be seen from anywhere a visitor can stand, at any height of eye
E=[(x,y,z) for x in np.linspace(-6.0,5.3,12) for y in np.linspace(-7.2,1.2,9) for z in(1.0,1.6,2.1) if not(-3.9<x<3.2 and y>-1.75)]; E=np.array(E); print('eyes',len(E))
allp=[p for g in P.values() for p in g]; face=[ob(w+'_face') for w in('Balabhadra','Subhadra','Jagannath')]
OV=[p[2] for p in allp]+[co(o) for o in face]; OF=[p[3] for p in allp]+[tri(o) for o in face]; k=0; A=[]
for v,f in zip(OV,OF): A.append(f+k); k+=len(v)
S=trimesh.Trimesh(np.concatenate(OV),np.concatenate(A),process=False); from trimesh.ray.ray_pyembree import RayMeshIntersector as R; I=R(S,scale_to_box=False); off=np.cumsum([0]+[len(a) for a in A])
T=S.vertices[S.faces]; nr=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); nr/=np.maximum(np.linalg.norm(nr,axis=1),1e-12)[:,None]; fr=np.zeros(len(T)); bk=np.zeros(len(T)); rng=np.random.default_rng(1)
bary=np.array([[1/3,1/3,1/3],[.8,.1,.1],[.1,.8,.1],[.1,.1,.8]])
for e in E:
    for b in bary[[0,rng.integers(1,4)]]:
        q=np.einsum('k,nkj->nj',b,T); d=e-q; L=np.linalg.norm(d,axis=1); d/=L[:,None]; s=np.sign((d*nr).sum(1)); s[s==0]=1; o=q+nr*s[:,None]*.0015
        h=I.intersects_any(o,d); g=~h; fr[g&(s>0)]+=1; bk[g&(s<0)]+=1
out={}
for n,(p,a,b) in enumerate(zip(allp,off,off[1:])):
    f=p[3]; vis=(fr+bk)[a:b]>0; flip=bk[a:b]>fr[a:b]
    # keep the neighbours of what is seen, so nothing opens at an edge
    vv=np.zeros(len(p[2]),bool); vv[f[vis].ravel()]=True; keep=vis|(vv[f].sum(1)>=2) if p[0]!='ratna' else vis
    f=f.copy(); f[flip]=f[flip][:,::-1]; print(p[0],len(f),'->',keep.sum(),'flipped',int(flip[vis].sum())); f=f[keep]; u,inv=np.unique(f,return_inverse=True); p[2]=p[2][u]; p[3]=inv.reshape(-1,3)
for g,L in P.items():
    L[:]=[p for p in L if len(p[3])]
    at=xatlas.Atlas(); V=np.concatenate([p[2] for p in L]); 
    for p in L: len(p[3]) and at.add_mesh(p[2].astype(np.float32),p[3].astype(np.uint32))
    co_=xatlas.ChartOptions(); co_.max_iterations=2; po=xatlas.PackOptions(); po.resolution=2048; po.padding=4; po.bilinear=True; po.create_image=False; at.generate(co_,po); print(g,'atlas',at.width,at.height,'charts',at.chart_count,'util',at.utilization, 'n',at.atlas_count)
    for i,p in enumerate(L): m,ix,uv=at[i]; np.savez(f'low_{g}_{i}.npz',v=p[2][m],f=ix,uv=uv,highs=np.array(p[1]),name=p[0])
    json.dump(len(L),open(f'low_{g}.json','w'))
