import bpy,numpy as np,math
from mathutils import Vector
D=bpy.data
class N:   # small helper for node trees
    def __init__(s,name): s.m=D.materials.new(name); s.t=s.m.node_tree; s.t.nodes.clear(); s.o=s('ShaderNodeOutputMaterial')
    def __call__(s,ty,inp={},**k):
        n=s.t.nodes.new(ty)
        for a,b in k.items(): setattr(n,a,b)
        for a,b in inp.items():
            i=n.inputs[a]
            if hasattr(b,'is_output') or isinstance(b,bpy.types.NodeSocket): s.t.links.new(b,i)
            else: i.default_value=b
        return n
    def math(s,op,a,b=0.,c=0.,clamp=False): return s('ShaderNodeMath',{0:a,1:b,2:c},operation=op,use_clamp=clamp).outputs[0]
    def noise(s,vec,scale,detail=4,rough=.55,dist=0): return s('ShaderNodeTexNoise',{'Vector':vec,'Scale':scale,'Detail':detail,'Roughness':rough,'Distortion':dist}).outputs[0]
    def ramp(s,f,st):
        n=s('ShaderNodeValToRGB',{0:f}); e=n.color_ramp.elements
        while len(e)<len(st): e.new(.5)
        for q,(p,c) in zip(e,st): q.position=p; q.color=(*c,1) if len(c)==3 else c
        return n.outputs[0]
    def mix(s,f,a,b,bt='MIX'): n=s('ShaderNodeMix',{},data_type='RGBA',blend_type=bt); s.set(n.inputs[0],f); s.set(n.inputs[6],a); s.set(n.inputs[7],b); return n.outputs[2]
    def set(s,i,b):
        if isinstance(b,bpy.types.NodeSocket): s.t.links.new(b,i)
        else: i.default_value=b if not isinstance(b,tuple) or len(b)==4 else (*b,1)
    def map(s,vec,sc,rot=(0,0,0)): return s('ShaderNodeMapping',{'Vector':vec,'Scale':sc,'Rotation':rot}).outputs[0]
    def bump(s,h,dist,st=1.,nrm=None):
        n=s('ShaderNodeBump',{'Height':h,'Distance':dist,'Strength':st}); 
        if nrm: s.t.links.new(nrm,n.inputs['Normal'])
        return n.outputs[0]
    def out(s,sh): s.t.links.new(sh,s.o.inputs['Surface']); return s.m
def wood(name,cx,half,cy=0):
    """old seasoned daru: rings round an upright heart in the trunk, grain along the arms, fine pores, hairline drying cracks, oil in the hollows"""
    n=N(name); P=n('ShaderNodeNewGeometry').outputs['Position']; sp=n('ShaderNodeSeparateXYZ',{0:P}); x,y,z=sp.outputs
    X=n.math('SUBTRACT',x,cx); arm=n.math('MULTIPLY_ADD',n.math('SUBTRACT',n.math('ABSOLUTE',X),half),9.,.0,clamp=True)
    L=n('ShaderNodeCombineXYZ',{0:X,1:n.math('SUBTRACT',y,cy),2:z}).outputs[0]; LA=n('ShaderNodeCombineXYZ',{0:n.math('SUBTRACT',z,2.8),1:n.math('SUBTRACT',y,cy),2:X}).outputs[0]
    V=n('ShaderNodeMix',{0:arm,4:L,5:LA},data_type='VECTOR').outputs[1]
    wob=n('ShaderNodeTexNoise',{'Vector':n.map(V,(1.6,1.6,.42)),'Scale':1.6,'Detail':3}).outputs[1]; W=n('ShaderNodeVectorMath',{0:V,1:n('ShaderNodeVectorMath',{0:wob,1:(.16,.16,.0)},operation='MULTIPLY').outputs[0]},operation='ADD').outputs[0]
    q=n('ShaderNodeSeparateXYZ',{0:W}).outputs; r=n.math('SQRT',n.math('ADD',n.math('POWER',n.math('SUBTRACT',q[0],.13),2),n.math('POWER',n.math('ADD',q[1],.06),2)))
    ph=n.math('MULTIPLY',r,60.); ring=n.math('FRACT',ph); ring=n.math('POWER',ring,2.2)                       # pale early wood into a dark late line, about 16 mm apart
    fib=n.noise(n.map(V,(190,190,5)),1.,3,.6); pore=n.noise(n.map(V,(420,420,14)),1.,2,.7); big=n.noise(V,1.7,4); streak=n.noise(n.map(V,(26,26,1.1)),1.,3)
    cr=n('ShaderNodeTexVoronoi',{'Vector':n.map(W,(9,9,.62)),'Scale':1.},feature='DISTANCE_TO_EDGE').outputs[0]; crack=n.math('MULTIPLY',n.math('LESS_THAN',cr,.0125),n.math('GREATER_THAN',n.noise(n.map(V,(2.2,2.2,1.1)),1.,2),.66))
    c=n.ramp(n.math('ADD',n.math('MULTIPLY',streak,.55),n.math('MULTIPLY',big,.45)),[(.30,(.27,.130,.050)),(.5,(.375,.198,.082)),(.72,(.49,.285,.128))])
    c=n.mix(n.math('MULTIPLY',ring,.55),c,(.20,.088,.030)); c=n.mix(n.math('MULTIPLY',n.math('SUBTRACT',.62,fib,clamp=True),1.25,clamp=True),c,(.17,.075,.027)); c=n.mix(n.math('MULTIPLY',n.math('LESS_THAN',pore,.37),.5),c,(.09,.036,.014)); c=n.mix(n.math('MULTIPLY',crack,.85),c,(.022,.009,.004))
    ao=n('ShaderNodeAmbientOcclusion',{'Distance':.10},samples=6,only_local=False).outputs[1]; c=n.mix(n.math('MULTIPLY',n.math('SUBTRACT',1.,ao,clamp=True),.55),c,(.10,.042,.016))
    tool=n.noise(n.map(V,(16,16,5)),1.,1); h=n.math('ADD',n.math('ADD',n.math('MULTIPLY',ring,-.30),n.math('MULTIPLY',fib,.45)),n.math('ADD',n.math('MULTIPLY',crack,-2.2),n.math('MULTIPLY',tool,1.6)))
    b=n.bump(h,.0022,.9); return n.out(n('ShaderNodeBsdfPrincipled',{'Base Color':c,'Roughness':.55,'Normal':b,'Specular IOR Level':0.}).outputs[0])
CORAL=(.86,.225,.125); CREAM=(.80,.725,.575)
def cloth(name,cream=CREAM,mask=True,col=None,thru=.32,stripes=None,vert=True):
    """fine cotton: cream with slubs and thread-to-thread tone, woven coral borders with a clean edge, light coming through"""
    n=N(name); P=n('ShaderNodeNewGeometry').outputs['Position']; V=n.map(P,(1,1,.12) if vert else (1,1,1))
    sl=n.noise(n.map(P,(70,70,520)),1.,2); wa=n.noise(n.map(P,(560,560,26)),1.,2); big=n.noise(P,3.2,4); c=cream
    c=n.mix(n.math('MULTIPLY',big,.30),c,tuple(k*q for k,q in zip(cream,(.90,.83,.70))))
    if stripes: 
        t=n('ShaderNodeTexImage',{},image=stripes); u=n('ShaderNodeUVMap').outputs[0]; n.t.links.new(u,t.inputs[0]); q=n('ShaderNodeSeparateColor',{0:t.outputs[0]}).outputs; m=n.math('MULTIPLY_ADD',n.math('SUBTRACT',q[0],q[2]),4.2,-1.25,clamp=True)
        c=n.mix(m,c,CORAL)
    if mask:
        a=n('ShaderNodeAttribute',{},attribute_name='Color').outputs[0]; q=n('ShaderNodeSeparateColor',{0:a}).outputs; e=n.math('ADD',q[1],n.math('MULTIPLY',n.math('SUBTRACT',wa,.5),.05)); m=n.math('SUBTRACT',1.,n.math('MULTIPLY_ADD',e,7.,-3.4,clamp=True),clamp=True)
        c=n.mix(m,c,CORAL)
    if col: c=col
    tone=n.math('ADD',.86,n.math('ADD',n.math('MULTIPLY',sl,.15),n.math('MULTIPLY',wa,.13))); c=n.mix(1.,c,n('ShaderNodeCombineColor',{0:tone,1:tone,2:tone}).outputs[0],'MULTIPLY')
    wr=n('ShaderNodeTexNoise',{'Vector':n.map(P,(30,30,5) if vert else (16,16,16)),'Scale':1.,'Detail':4,'Roughness':.6,'Distortion':.7}).outputs[0]; b=n.bump(n.math('ADD',wr,n.math('MULTIPLY',wa,.05)),.0052,.75)
    d=n('ShaderNodeBsdfDiffuse',{'Color':c,'Roughness':.8,'Normal':b}).outputs[0]; t=n('ShaderNodeBsdfTranslucent',{'Color':c,'Normal':b}).outputs[0]; return n.out(n('ShaderNodeMixShader',{0:thru,1:d,2:t}).outputs[0])
def face(name,img,flat=.45,rough=.5):
    """natural colours on primed cloth: a brush's faint drag, no change to the drawing. Mostly even light, as with the lamps held to Them"""
    n=N(name); u=n('ShaderNodeUVMap').outputs[0]; t=n('ShaderNodeTexImage',{'Vector':u},image=img,interpolation='Cubic'); P=n('ShaderNodeNewGeometry').outputs['Position']
    br=n.noise(n.map(P,(22,22,150),(.0,.5,0)),1.,4,.6,.6); tone=n.math('ADD',.93,n.math('MULTIPLY',br,.14)); c=n.mix(1.,t.outputs[0],n('ShaderNodeCombineColor',{0:tone,1:tone,2:tone}).outputs[0],'MULTIPLY')
    b=n.bump(br,.0012,.5); d=n('ShaderNodeBsdfDiffuse',{'Color':c,'Normal':b}).outputs[0]
    if name=='face_Jagannath': return n.out(d)
    return n.out(n('ShaderNodeMixShader',{0:t.outputs[1],1:n('ShaderNodeBsdfTransparent').outputs[0],2:d}).outputs[0])
def plain(name,col,metal=0,rough=.6): n=N(name); return n.out(n('ShaderNodeBsdfPrincipled',{'Base Color':(*col,1),'Metallic':metal,'Roughness':rough}).outputs[0])

def gold(name,img):
    n=N(name); c=(.74,.45,.14,1)
    if img: t=n('ShaderNodeTexImage',{'Vector':n('ShaderNodeUVMap').outputs[0]},image=img); c=t.outputs[0]
    return n.out(n('ShaderNodeBsdfPrincipled',{'Base Color':c,'Metallic':.9,'Roughness':.33}).outputs[0])
def photo(name,img,metal):
    n=N(name); t=n('ShaderNodeTexImage',{'Vector':n('ShaderNodeUVMap').outputs[0]},image=img); return n.out(n('ShaderNodeBsdfPrincipled',{'Base Color':t.outputs[0],'Metallic':.3 if metal else 0,'Roughness':.5}).outputs[0])
