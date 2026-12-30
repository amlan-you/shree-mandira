import bpy,numpy as np,math,sys
sys.path.insert(0,'/home/claude/sanc'); from mats import *
def ob(p): return next((o for o in bpy.data.objects if o.name.startswith(p)),None)
def co(o): a=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
def setco(o,a): o.data.vertices.foreach_set('co',a.astype(np.float32).ravel()); o.data.update()
def vnoise(seed,x,y):
    r=np.random.default_rng(seed).random((64,64)); xi=np.floor(x).astype(int);yi=np.floor(y).astype(int);xf=x-xi;yf=y-yi;u=xf*xf*(3-2*xf);v=yf*yf*(3-2*yf);g=lambda a,b:r[b%64,a%64]; return (g(xi,yi)*(1-u)+g(xi+1,yi)*u)*(1-v)+(g(xi,yi+1)*(1-u)+g(xi+1,yi+1)*u)*v-.5
def tri(o): n=len(o.data.loops); a=np.empty(n,np.int32); o.data.loops.foreach_get('vertex_index',a); return a.reshape(-1,3)
def mk(name,v,f,uv=None,col=None):
    me=bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,3,dtype=np.int32)); me.update(calc_edges=True)
    if uv is not None: l=me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',uv.astype(np.float32).ravel())
    if col is not None: c=me.color_attributes.new('Color','FLOAT_COLOR','CORNER'); c.data.foreach_set('color',col.astype(np.float32).ravel())
    return me
def split(o):   # every triangle into four
    m=o.data; f=tri(o); v=co(o); e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1).astype(np.int64); k=e[:,0]*len(v)+e[:,1]; u,ix,inv=np.unique(k,return_index=True,return_inverse=True); mid=(v[e[ix,0]]+v[e[ix,1]])/2; n=len(f); M=inv.reshape(3,n).T+len(v)
    F=np.concatenate([np.stack([f[:,0],M[:,0],M[:,2]],1),np.stack([M[:,0],f[:,1],M[:,1]],1),np.stack([M[:,2],M[:,1],f[:,2]],1),M])
    def q(a): a=a.reshape(n,3,-1); m0,m1,m2=(a[:,0]+a[:,1])/2,(a[:,1]+a[:,2])/2,(a[:,2]+a[:,0])/2; return np.concatenate([np.stack([a[:,0],m0,m2],1),np.stack([m0,a[:,1],m1],1),np.stack([m2,m1,a[:,2]],1),np.stack([m0,m1,m2],1)])
    uv=np.empty(n*6,np.float32); m.uv_layers[0].data.foreach_get('uv',uv); c=np.empty(n*12,np.float32); m.color_attributes[0].data.foreach_get('color',c); o.data=mk(o.name,np.concatenate([v,mid]),F,q(uv),q(c))
WHO={'Balabhadra':(-2.324,.50),'Subhadra':(-.657,.38),'Jagannath':(1.117,.60)}
def build():
    bpy.ops.wm.open_mainfile(filepath='/home/claude/sanc/base.blend'); D=bpy.data
    import json
    UT=json.load(open('/home/claude/sanc/uvt.json'))
    for o in D.objects:   # the picture coordinates as the page reads them
        k=o.name.split('.')[0]
        if o.type=='MESH' and k in UT and UT[k][0]==0 and o.data.uv_layers:
            l=o.data.uv_layers[0]; a=np.empty(len(l.data)*2,np.float32); l.data.foreach_get('uv',a); a=a.reshape(-1,2); of,sc=UT[k][1],UT[k][2]; a[:,0]=of[0]+sc[0]*a[:,0]; a[:,1]=1-(of[1]+sc[1]*(1-a[:,1])); l.data.foreach_set('uv',a.ravel()); 
    imgs={'Balabhadra':'im3','Jagannath':'jag_face.png','Subhadra':'im8'}; ut=D.images.load('/home/claude/sanc/im4')
    M={'dh':cloth('dhoti'),'rope':cloth('rope',mask=False,vert=False),'ut':cloth('utt',stripes=ut,mask=True),'red':cloth('red',mask=False,cream=(.42,.055,.045),thru=.08,vert=False),'th':plain('th',(.85,.83,.76)),'stone':plain('stone',(.016,.015,.015),0,.5),'brick':plain('brick',(.05,.032,.022)),'floor':plain('floor',(.018,.018,.019)),'small':plain('small',(.35,.24,.10),0,.4),'ropeS':cloth('ropeS',mask=False,vert=False,cream=(.74,.67,.54))}
    for w,(cx,h) in WHO.items():
        rope=ob(w+'_neckrope'); zr=co(rope)[:,2]; b=ob(w+'_body'); v=co(b); n=len(b.data.polygons); idx=np.empty(n*3,int); b.data.loops.foreach_get('vertex_index',idx); idx=idx.reshape(-1,3); low=(v[idx][:,:,2].max(1)<zr.min()+.0)
        kp=idx[~low]; us,inv=np.unique(kp,return_inverse=True); me=bpy.data.meshes.new('b_'+w); me.from_pydata([],[],[]); vv=v[us]; ii=inv.reshape(-1).astype(np.int32)
        me.vertices.add(len(vv)); me.vertices.foreach_set('co',vv.ravel()); me.loops.add(len(ii)); me.loops.foreach_set('vertex_index',ii); me.polygons.add(len(kp)); me.polygons.foreach_set('loop_start',np.arange(0,len(ii),3,dtype=np.int32)); me.update(calc_edges=True); b.data=me
        b.data.materials.clear(); b.data.materials.append(wood('wood_'+w,cx,h,-float(v[:,1].mean())*0+float(np.median(v[:,1]))))
        im=D.images.load('/home/claude/sanc/'+imgs[w]); im.alpha_mode='CHANNEL_PACKED'; f=ob(w+'_face'); f.data.materials.clear(); f.data.materials.append(face('face_'+w,im))
        d=ob(w+'_dhoti'); split(d)
        p=co(d); c=(p.max(0)+p.min(0))/2; a=np.arctan2(p[:,1]-c[1],p[:,0]-c[0]); r=np.hypot(p[:,1]-c[1],p[:,0]-c[0]); z0,z1=p[:,2].min(),p[:,2].max(); t=(z1-p[:,2])/(z1-z0)
        circ=a/(2*np.pi); sd=len(w)
        def folds(N,warp,seed): 
            ph=circ*N+warp*vnoise(seed,circ*9+9,t*1.7)*2+vnoise(seed+1,circ*31+40,t*.8)*1.1; f=ph-np.floor(ph); return 1-np.abs(2*f-1)**1.6         # round ridges, narrow valleys
        top=np.clip(1-t/.34,0,1)**1.2; dep=.55+.9*(vnoise(sd+5,circ*13+3,t*1.3)+.5)
        s1=folds(58,.8,sd); s2=folds(27,1.1,sd+7)
        inn=.012*top*(1-s1)*dep+(.004+.024*np.clip(t*1.25,0,1)**1.3)*(1-s2)*dep*(1-top*.6)+.005*(1-s1)*(1-top)*.8
        k=(r-inn)/np.maximum(r,1e-5); p[:,0]=c[0]+(p[:,0]-c[0])*k; p[:,1]=c[1]+(p[:,1]-c[1])*k; setco(d,p); d.data.materials.clear(); d.data.materials.append(M['dh'])
    for o in list(D.objects):
        n=o.name; ms=None
        if '_neckrope' in n: ms='rope'
        elif '_pallu' in n: ms='dh'
        elif '_uttariya' in n: ms='ut'
        elif 'thread' in n: ms='th'
        elif n.startswith('Sudarshan_wrap'): ms='red' if len(o.data.polygons)>150000 and False else None
        elif n.startswith('Ratna') or n.startswith('Stand'): ms='stone'
        elif n.startswith('Room'): ms='brick'
        elif n.startswith('Floor'): ms='floor'
        elif n.startswith('Small'): ms='small'
        if ms: o.data.materials.clear(); o.data.materials.append(M[ms])
    sw=sorted([o for o in D.objects if o.name.startswith('Sudarshan_wrap')],key=lambda o:len(np.unique(co(o)[:,2].round(3))));
    for o in sw: 
        o.data.materials.clear(); isred=(len(o.data.vertices)==167241); o.data.materials.append(M['red' if isred else 'ropeS'])
    for w in list(WHO)+['Sudarshan']:
        for suf in('_band_face','_chitta_face'):
            o=ob(w+suf)
            if o:
                tx=D.images.load('/home/claude/sanc/im%d'%{'Balabhadra':0,'Jagannath':5,'Subhadra':7,'Sudarshan':9}[w]) if 'chitta' in suf else None
                o.data.materials[0]=gold('gold_'+w+suf,tx)
    ob('Jagannath_topknot').data.materials.clear(); ob('Jagannath_topknot').data.materials.append(bpy.data.materials['wood_Jagannath'])
    for nm,k in (('Sridevi',44),('Bhudevi',46),('Madhava_face',None),('Madhava_cloth',48)):
        o=ob('Small_'+nm); o.data.materials.clear(); im=D.images.load('/home/claude/sanc/'+('exp/l_img%d.png'%k if k else 'jag_face.png')); 
        if nm=='Madhava_face':
            l=o.data.uv_layers[0]; a=np.empty(len(l.data)*2,np.float32); l.data.foreach_get('uv',a); a=a.reshape(-1,2); of,sc=UT['Jagannath_face'][1],UT['Jagannath_face'][2]; a=np.stack([of[0]+sc[0]*a[:,0],1-(of[1]+sc[1]*a[:,1])],1); l.data.foreach_set('uv',a.astype(np.float32).ravel())
        o.data.materials.append(photo('p_'+nm,im,nm in('Sridevi','Bhudevi')))
    for nm in('Small_Madhava_body','Small_Madhava_topknot'): o=ob(nm); o.data.materials.clear(); o.data.materials.append(wood('wood_mad',2.63,.2,-.83) if 'body' in nm else D.materials['wood_mad'])
    for o in D.objects:
        if o.type=='MESH': o.data.shade_smooth() if not o.name.startswith(('Room','Floor')) else None
    lights(); return M
def lights(diya_only=False):
    D=bpy.data; S=bpy.context.scene
    for o in list(D.objects):
        if o.type=='LIGHT': D.objects.remove(o)
    def L(ty,loc,col,e,**k):
        l=D.lights.new('l',ty); l.color=col; l.energy=e
        for a,b in k.items():
            if a!='aim': setattr(l,a,b)
        o=D.objects.new('l',l); S.collection.objects.link(o); o.location=loc
        if 'aim' in k: o.rotation_euler=(Vector(k['aim'])-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if not diya_only:
        L('AREA',(-.366,-4.9,4.35),(1,.82,.60),560,shape='RECTANGLE',size=2.4,size_y=.7,aim=(-.366,0,2.3))
        L('AREA',(-4.6,-3.2,4.4),(1,.70,.42),95,shape='DISK',size=1.0,aim=(-1.2,0,2.4)); L('AREA',(3.9,-3.2,4.4),(1,.70,.42),95,shape='DISK',size=1.0,aim=(.6,0,2.4))
        L('AREA',(-.366,-2.0,9.5),(.85,.88,1),130,shape='DISK',size=3.,aim=(-.366,-.5,0))
    for s in(-2.73,2.73): L('POINT',(-.366+s,-1.683,.16),(1,.50,.17),16,shadow_soft_size=.03)
    w=bpy.data.worlds.new('w'); S.world=w; w.color=(.0,.0,.0); 
    try: w.node_tree.nodes['Background'].inputs[0].default_value=(.012,.011,.013,1) if not diya_only else (0,0,0,1)
    except Exception as e: pass
def cyc(spp,thr=0.02):
    S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=spp; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=thr; S.cycles.max_bounces=5; S.cycles.diffuse_bounces=3; S.cycles.transmission_bounces=4; S.cycles.caustics_reflective=False; S.view_settings.view_transform='Raw'; S.render.threads_mode='AUTO'; return S
def film(c,ex=1.05/.6):   # three.js ACES
    c=np.maximum(c,0)*ex; a=np.array([[.59719,.35458,.04823],[.076,.90834,.01566],[.0284,.13383,.83777]]); b=np.array([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]]); v=c@a.T; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); v=np.clip(v@b.T,0,1); return np.where(v<.0031308,v*12.92,1.055*np.maximum(v,1e-9)**(1/2.4)-.055)
def shot(name,E,A,fov,w=800,h=700,spp=48):
    S=cyc(spp); S.cycles.use_denoising=True; cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); S.collection.objects.link(o); o.location=E; o.rotation_euler=(Vector(A)-Vector(E)).to_track_quat('-Z','Y').to_euler(); cam.angle=math.radians(fov); S.camera=o; S.render.resolution_x=w; S.render.resolution_y=h; S.render.image_settings.file_format='OPEN_EXR'; S.render.filepath='/tmp/'+name+'.exr'; bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load('/tmp/'+name+'.exr'); a=np.array(im.pixels[:]).reshape(h,w,-1)[::-1,:,:3]; from PIL import Image; Image.fromarray((film(a)*255).astype('uint8')).save('/tmp/'+name+'.jpg',quality=93)
