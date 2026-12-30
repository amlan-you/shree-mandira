# finished pictures and one geometry file for the page
import numpy as np,json,os,struct,sys
from PIL import Image
from scipy.ndimage import distance_transform_edt as EDT
sys.path.insert(0,'/home/claude/sanc')
import oidn; O='/home/claude/temple3d/sanctum/'; os.makedirs(O,exist_ok=True)
SC=2.0   # brightest value kept
def fill(a,m): i=EDT(~m,return_distances=False,return_indices=True); return a[i[0],i[1]]
import ctypes,glob
def den(c,al=None):
    c=np.ascontiguousarray(c,np.float32); h,w,_=c.shape; o=np.zeros_like(c); d=oidn.NewDevice(); oidn.CommitDevice(d); f=oidn.NewFilter(d,'RT'); L=[('color',c)]+([('albedo',np.ascontiguousarray(al,np.float32))] if al is not None else [])+[('output',o)]
    for n,x in L: oidn.SetSharedFilterImage(f,n,x,oidn.FORMAT_FLOAT3,w,h)
    lib=[v for v in vars(oidn).values() if isinstance(v,ctypes.CDLL)]; lib=lib[0] if lib else ctypes.CDLL(glob.glob(os.path.dirname(oidn.__file__)+'/lib.linux.x64/libOpenImageDenoise.so*')[0]); fn=getattr(lib,'oidnSetFilterBool',None) or lib.oidnSetFilter1b; fn.argtypes=[ctypes.c_void_p,ctypes.c_char_p,ctypes.c_bool]; fn.restype=None; fn(f,b'hdr',True)
    oidn.CommitFilter(f); oidn.ExecuteFilter(f); e=oidn.GetDeviceError(d); oidn.ReleaseFilter(f); oidn.ReleaseDevice(d); assert o.any(),e; return o
def load(n): a=np.load(n).astype(np.float32); m=a[...,3]>.5; return np.maximum(a[...,:3],0),m
enc=lambda c,s:(np.sqrt(np.clip(c/s,0,1))*255+.5).astype('uint8')
def out(c,n,s,q=90): Image.fromarray(enc(c,s)[::-1]).save(O+n+'.webp',quality=q,method=6)
G=['Balabhadra','Subhadra','Jagannath','Others','Ratna']; meta={'scale':SC,'groups':{}}
for g in G:
    if not os.path.exists(f'bk_{g}.npy'): continue
    c,m=load(f'bk_{g}.npy'); al=None
    if os.path.exists(f'bk_{g}_a.npy'): al,ma=load(f'bk_{g}_a.npy'); al=fill(np.clip(al,0,1),ma)
    c=np.minimum(c,6); c=fill(c,m); d=den(c,al); c=d*.97+c*.03 if al is not None else c; s=SC if g!='Ratna' else .5; out(c,g.lower(),s,90); meta['groups'][g]={'s':s}
    if os.path.exists(f'bk_{g}_d.npy'): d,md=load(f'bk_{g}_d.npy'); d=den(fill(d,md)); sd=float(np.percentile(d.max(-1),99.9)); out(d,g.lower()+'_d',sd,85); meta['groups'][g]['d']=sd
    print(g,meta['groups'][g],os.path.getsize(O+g.lower()+'.webp'),flush=True)
lin=lambda x:np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4)
fm={}
for w,src in (('Balabhadra','im3'),('Subhadra','im8'),('Jagannath','jag_face.png')):
    L,m=load(f'bk_face_{w}.npy'); L=den(fill(L,m)); l=L.mean(-1); z=np.load(f'face_{w}.npz')
    p=Image.open(src).convert('RGBA').resize((2048,2048),Image.LANCZOS); pa=np.asarray(p).astype(np.float32)/255; rgb,a=lin(pa[...,:3]),pa[...,3]
    if w!='Jagannath': rgb=fill(rgb,a>.6)          # colour runs under the cut edge, so no fringe
    mid=float(np.median(l[m])); tint=np.median(L[m],0)/mid; k=l/mid; KEEP=.75      # even lamp-light, with a little of the real light for form
    k=np.clip(1+(k-1)*KEEP,.42,1.32); k=np.asarray(Image.fromarray(k.astype(np.float32)).resize((2048,2048),Image.BICUBIC))[::-1]
    t=(tint*.45+.55); y=np.linspace(0,1,2048); br=1.0
    c=rgb*k[...,None]*t*{'Balabhadra':.90,'Subhadra':.95,'Jagannath':1.05}[w]
    im=np.concatenate([enc(c,1.4),(a[...,None]*255).astype('uint8') if w!='Jagannath' else np.full((2048,2048,1),255,'uint8')],-1); Image.fromarray(im).save(O+'face_'+w.lower()+'.webp',quality=93,method=6,exact=True,alpha_quality=90) if w!='Jagannath' else Image.fromarray(im[...,:3]).save(O+'face_'+w.lower()+'.webp',quality=93,method=6)
    print(w,mid,tint,os.path.getsize(O+'face_'+w.lower()+'.webp'),flush=True)
if os.path.exists('bk_room.npy'):
    c,m=load('bk_room.npy'); c=den(fill(c,m)); sr=float(np.percentile(c.max(-1),99.7)); out(c,'room',sr,92); d,md=load('bk_room_d.npy'); d=den(fill(d,md)); sd=float(np.percentile(d.max(-1),99.5)); Image.fromarray(enc(d,sd)[::-1]).resize((512,512),Image.LANCZOS).save(O+'room_d.webp',quality=88); meta['room']={'s':sr,'d':sd}
# ---- geometry: position (3 floats), normal (3 bytes)+shine (1), picture place (2 shorts), indices
Y=lambda v:np.stack([v[:,0],v[:,2],-v[:,1]],1).astype(np.float32)
blob=bytearray(); parts={}
def put(a): 
    global blob
    o=len(blob); b=a.tobytes(); blob+=b+bytes(-len(b)%4); return [o,a.size]
def vn(v,f):
    q,inv=np.unique(np.round(v,5),axis=0,return_inverse=True); inv=inv.reshape(-1); t=v[f]; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); N=np.zeros((len(q),3)); 
    for k in range(3): np.add.at(N,inv[f[:,k]],n)
    N=N[inv]; return N/np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]
def geo(name,v,f,uv,shine,n=None,uv2=None):
    n=vn(v,f) if n is None else n; V=Y(v); N=Y(n); o=np.zeros((len(v),4),np.int8); o[:,:3]=np.clip(N*127,-127,127).round(); o[:,3]=shine
    import meshoptimizer as mo
    parts[name]={'p':put(V.ravel()),'n':put(o.ravel()),'u':put((np.clip(uv,0,1)*65535).round().astype(np.uint16).ravel()) if uv is not None else None,'i':put(f.astype(np.uint16 if len(v)<65536 else np.uint32).ravel()),'w':len(v)>=65536}
    if uv2 is not None: parts[name]['f']=put(uv2.astype(np.float32).ravel())
tot=0
for g in G:
    V=[];F=[];U=[];N=[];S=[];k=0
    for i in range(json.load(open(f'low_{g}.json'))):
        z=np.load(f'low_{g}_{i}.npz',allow_pickle=True); v,f,nm=z['v'],z['f'].astype(np.int64),str(z['name']); V.append(v);F.append(f+k);U.append(z['uv']);N.append(vn(v,f)); k+=len(v)
        S.append(np.full(len(v),90 if nm in('body','topknot','Small_Madhava_body','Small_Madhava_topknot') else 127 if nm in('Small_Sridevi','Small_Bhudevi') else 60 if nm=='ratna' else 0,np.int8))
    geo(g,np.concatenate(V),np.concatenate(F),np.concatenate(U),np.concatenate(S),np.concatenate(N)); tot+=sum(map(len,F))
for w in('Balabhadra','Subhadra','Jagannath'):
    z=np.load(f'face_{w}.npz'); f=z['f'].astype(np.int64); src=vn(z['v'],f); geo('face_'+w,z['v'],f,z['uv'],100,src); tot+=len(f)
z=np.load('room_low.npz'); geo('room',z['v'],z['f'].astype(np.int64),z['l'],0,None,z['u']); geo('floor',z['fv'],np.array([[0,1,2],[0,2,3]]),z['fl'],40)
# gold, gems and thread, as in the page
s=json.load(open('exp/l_scene.json')); GP=[]
for e in s['out']:
    m=e['mats'][0]; nm=m['name']; 
    if e['top'] in(9,11,13,15) and (nm.startswith('Gold') or nm.startswith('Gem') or nm=='Thread'):
        k=e['k']; p=np.fromfile(f'exp/l_{k}.p',np.float32).reshape(-1,3); n=np.fromfile(f'exp/l_{k}.n',np.float32).reshape(-1,3); i=np.fromfile(f'exp/l_{k}.i',np.uint32).reshape(-1,3).astype(np.int64); M=np.fromfile(f'exp/l_{k}.m',np.float32).reshape(4,4); P=p@M[:3,:3]+M[3,:3]; n=n@M[:3,:3]; n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]
        if nm=='Thread' and len(i)>1500: import fast_simplification as fs; 
        bl=lambda a:np.stack([a[:,0],-a[:,2],a[:,1]],1); u=np.fromfile(f'exp/l_{k}.u',np.float32).reshape(-1,2) if os.path.exists(f'exp/l_{k}.u') else None; r=m['rep']; chit='chitta_' in e['name']
        geo('m%d'%k,bl(P),i,None,0,bl(n),np.stack([r[2]+r[0]*u[:,0],r[3]+r[1]*u[:,1]],1) if chit and u is not None else None); parts['m%d'%k].update(kind='thread' if nm=='Thread' else 'gem' if nm.startswith('Gem') else 'gold',color=m['color'] if not nm.startswith('Gold') else [.72,.44,.13],who=e['topn'],tex=chit); tot+=len(i)
for i,w in((0,'Balabhadra'),(5,'Jagannath'),(7,'Subhadra'),(9,'Sudarshan')): Image.open(f'im{i}').convert('RGB').resize((512,512),Image.LANCZOS).save(O+'gold_'+w.lower()+'.webp',quality=88)
meta['parts']=parts; open(O+'sanctum.bin','wb').write(bytes(blob)); json.dump(meta,open(O+'meta.json','w'),separators=(',',':')); print('tris',tot,'bin',len(blob))
