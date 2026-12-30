import sys; sys.argv=[sys.argv[0],sys.argv[1],sys.argv[2],*sys.argv[3:]]
src=open('/home/claude/sanc/bake.py').read(); i=src.index("tag='_d' if DIYA"); exec(src[:i]); tag='_d' if DIYA else ''
from scipy.spatial import cKDTree
img=image('b',512 if DIYA else 2048); any_=False
if G=='Ratna': c=D.cameras.new('c'); q=D.objects.new('c',c); S.collection.objects.link(q); q.location=(-.366,-5.2,1.7); S.camera=q; B.view_from='ACTIVE_CAMERA'
def nm(v,f): t=v[f]; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); return t.mean(1),n/np.maximum(np.linalg.norm(n,axis=1),1e-12)[:,None]
for i in range(json.load(open(f'low_{G}.json'))):
    z=np.load(f'low_{G}_{i}.npz',allow_pickle=True); hs=[(D.objects.get(str(h)) or ob(str(h))) for h in z['highs']]; C=[];N=[]
    for h in hs: a,b=nm(co(h),tri(h)); C.append(a);N.append(b)
    C=np.concatenate(C);N=np.concatenate(N); c0,n0=nm(z['v'],z['f']); d,j=cKDTree(C).query(c0,k=min(6,len(C))); s=(n0[:,None]*N[j]).sum(-1); s=np.take_along_axis(s,abs(s).argmax(1)[:,None],1)[:,0]; fl=s<-.2; name=str(z['name'])
    print(name,'inward',fl.sum(),'of',len(fl),flush=True)
    if fl.sum()<20: continue
    for h in hs: h.data.flip_normals()
    f=z['f'][fl]; u,inv=np.unique(f,return_inverse=True); full=low('t',z['v'],z['f'],z['uv']); o=low('fx%d'%i,z['v'][u],inv.reshape(-1,3),z['uv'][u]); D.objects.remove(full); e=(.004,.012) if name.startswith('Small') else (.010,.028)
    bk(o,[h.name for h in hs],img,'COMBINED',*e); any_=True
    for h in hs: h.data.flip_normals()
if any_:
    R=img.size[0]; a=np.empty(R*R*4,np.float32); img.pixels.foreach_get(a); a=a.reshape(R,R,4); b=np.load(f'bk_{G}{tag}.npy').astype(np.float32); m=a[...,3]>.5; b[m]=a[m]; np.save(f'bk_{G}{tag}.npy',b.astype(np.float16)); print('fixed',G,m.sum(),flush=True)
