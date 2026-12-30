import sys,time; sys.path.insert(0,'/home/claude/sanc')
from scene import *; import json,os
G,SPP=sys.argv[1],int(sys.argv[2]); DIYA=len(sys.argv)>3 and sys.argv[3]=='diya'
bpy.ops.wm.open_mainfile(filepath='/home/claude/sanc/look.blend'); D=bpy.data; S=cyc(SPP); S.cycles.use_adaptive_sampling=False; S.cycles.use_denoising=False
if DIYA: lights(True)
im=D.images.get('jag_face.png'); im and im.reload()
B=S.render.bake; B.use_selected_to_active=True; B.use_clear=False; B.margin=0
def low(name,v,f,uv):
    me=mk(name,v,f,uv[f].reshape(-1,2)); me.shade_smooth(); o=D.objects.new(name,me); S.collection.objects.link(o)
    for a in('camera','diffuse','glossy','transmission','volume_scatter','shadow'): setattr(o,'visible_'+a,False)
    return o
def bk(o,highs,img,ty='COMBINED',ext=.012,mx=.03):
    m=D.materials.new('t'); nt=m.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; nt.nodes.active=t; o.data.materials.clear(); o.data.materials.append(m)
    for q in D.objects: q.select_set(False)
    for h in highs: (D.objects.get(h) or ob(h)).select_set(True)
    o.select_set(True); bpy.context.view_layer.objects.active=o; B.cage_extrusion=ext; B.max_ray_distance=mx; kw={}
    if ty=='DIFFUSE': B.use_pass_color=False; B.use_pass_direct=B.use_pass_indirect=True; kw=dict(pass_filter={'DIRECT','INDIRECT'})
    if ty=='ALB': ty='DIFFUSE'; B.use_pass_color=True; B.use_pass_direct=B.use_pass_indirect=False; kw=dict(pass_filter={'COLOR'})
    bpy.ops.object.bake(type=ty,use_clear=False,use_selected_to_active=True,cage_extrusion=ext,max_ray_distance=mx,margin=0,**kw)
def image(n,R): i=D.images.new(n,R,R,alpha=True,float_buffer=True); i.colorspace_settings.name='Non-Color'; i.generated_color=(0,0,0,0); return i
def save(img,n): R=img.size[0]; a=np.empty(R*R*4,np.float32); img.pixels.foreach_get(a); np.save(n,a.reshape(R,R,4).astype(np.float16))
tag='_d' if DIYA else ''; t0=time.time()
if G=='faces':
    s=json.load(open('exp/l_scene.json'))
    for k,w in((60,'Balabhadra'),(73,'Subhadra'),(85,'Jagannath')):
        p=np.fromfile(f'exp/l_{k}.p',np.float32).reshape(-1,3); i=np.fromfile(f'exp/l_{k}.i',np.uint32).reshape(-1,3).astype(np.int64); m=np.fromfile(f'exp/l_{k}.m',np.float32).reshape(4,4); u=np.fromfile(f'exp/l_{k}.u',np.float32).reshape(-1,2); r=next(e for e in s['out'] if e['k']==k)['mats'][0]['rep']
        P=p@m[:3,:3]+m[3,:3]; v=np.stack([P[:,0],-P[:,2],P[:,1]],1); uv=np.stack([r[2]+r[0]*u[:,0],1-(r[3]+r[1]*u[:,1])],1); np.savez(f'face_{w}.npz',v=v,f=i,uv=uv)
        img=image('f',256 if DIYA else 1024); h=ob(w+'_face')
        if w!='Jagannath': h.data.materials[0].node_tree.nodes  # light only
        o=low('lf_'+w,v,i,uv); bk(o,[h.name],img,'DIFFUSE',.01,.03); save(img,f'bk_face_{w}{tag}.npy'); print(w,time.time()-t0,flush=True)
elif G=='room':
    z=np.load('room_low.npz'); img=image('r',1024); W=[o.name for o in D.objects if o.name.startswith('Room')]
    o=low('lw',z['v'],z['f'],z['l']); bk(o,W,img,'DIFFUSE',.02,.05); fl=[o.name for o in D.objects if o.name.startswith('Floor')]; o=low('lf',z['fv'],np.array([[0,1,2],[0,2,3]]),z['fl']); bk(o,fl,img,'DIFFUSE',.02,.05); save(img,f'bk_room{tag}.npy'); print('room',time.time()-t0,flush=True)
elif DIYA==False and len(sys.argv)>3 and sys.argv[3]=='alb':
    img=image('b',2048)
    for i in range(json.load(open(f'low_{G}.json'))):
        z=np.load(f'low_{G}_{i}.npz',allow_pickle=True); o=low('lo_%d'%i,z['v'],z['f'],z['uv']); big=str(z['name']); e=(.004,.012) if big.startswith('Small') else {'body':(.012,.03),'topknot':(.02,.04),'ratna':(.012,.03)}.get(big,(.010,.028)); bk(o,[str(h) for h in z['highs']],img,'ALB',*e)
    save(img,f'bk_{G}_a.npy'); print('alb',G,time.time()-t0,flush=True)
else:
    img=image('b',512 if DIYA else 2048)
    if G=='Ratna':
        c=D.cameras.new('c'); co_=D.objects.new('c',c); S.collection.objects.link(co_); co_.location=(-.366,-5.2,1.7); S.camera=co_; B.view_from='ACTIVE_CAMERA'
    for i in range(json.load(open(f'low_{G}.json'))):
        z=np.load(f'low_{G}_{i}.npz',allow_pickle=True); o=low('lo_%d'%i,z['v'],z['f'],z['uv']); big=str(z['name']); e={'body':(.012,.03),'topknot':(.02,.04),'ratna':(.012,.03)}.get(big,(.010,.028)); 
        if big.startswith('Small'): e=(.004,.012)
        bk(o,[str(h) for h in z['highs']],img,'COMBINED',*e); print(big,len(z['f']),round(time.time()-t0),flush=True)
    save(img,f'bk_{G}{tag}.npy')
