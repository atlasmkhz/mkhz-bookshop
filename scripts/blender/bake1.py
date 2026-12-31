import bpy,os,sys,json,math,time,numpy as np
from mathutils import Vector
HERE=os.path.abspath('.')+'/'; N,sp,what,G=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3],sys.argv[4]
bpy.ops.wm.open_mainfile(filepath=HERE+'p1.blend'); sc=bpy.context.scene; vl=bpy.context.view_layer; L=json.load(open('layout.json')); V=lambda x,y,z:Vector((x,-z,y))
def light(g,t,x,y,z,e,c,r):
    d=bpy.data.lights.new('l',{'S':'SPOT','P':'POINT','A':'AREA'}[t]); d.energy=e; d.color=c
    if t=='A': d.size=r
    else: d.shadow_soft_size=r
    if t=='S': d.spot_size=math.radians(130); d.spot_blend=.8
    o=bpy.data.objects.new(g+'_l',d); o.location=V(x,y,z); sc.collection.objects.link(o)
for l in L['lamps']: light(*l)
for x,z in((-11,2.2),(-3.8,3.2),(3.4,-2.4),(4.2,5.6),(-4.2,-2.4)): light('D','A',x,5.35,z,170,(1,.95,.88),3.6)
s=bpy.data.lights.new('sun','SUN'); s.energy=9; s.color=(1,.82,.6); s.angle=.02; o=bpy.data.objects.new('D_sun',s); o.rotation_euler=(-Vector((V(.66,.52,.54)))).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
me=bpy.data.meshes.new('r'); me.from_pydata([V(-16.4,5.65,-10.4),V(8.4,5.65,-10.4),V(8.4,5.65,10.4),V(-16.4,5.65,10.4)],[],[[0,1,2,3]]); r=bpy.data.objects.new('roof',me); m=bpy.data.materials.new('rf'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.2,.12,.07,1); me.materials.append(m); sc.collection.objects.link(r)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=sp; c.use_denoising=False; c.max_bounces=5; c.sample_clamp_indirect=4; b=sc.render.bake; b.use_pass_direct=True; b.use_pass_indirect=True; b.use_pass_color=False; b.margin=4; b.use_clear=True
EMS={m:m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value for m in bpy.data.materials if m.node_tree and 'Principled BSDF' in m.node_tree.nodes}
S,P=sc.objects['static'],sc.objects['props']
def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); vl.objects.active=o
if 'L' in what:
    im=bpy.data.images.new('LM',N,N,float_buffer=True); im.colorspace_settings.name='Linear Rec.709'; S.data.uv_layers.active=S.data.uv_layers['LM']
    for m in S.data.materials: n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=im; m.node_tree.nodes.active=n
if 'V' in what:
    nx,ny,nz=40,12,34; X=np.linspace(-15.85,7.85,nx); Y=.2+.46*np.arange(ny); Z=np.linspace(-9.85,9.85,nz); D=np.array([(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)],'f4')
    gz,gy,gx=np.meshgrid(Z,Y,X,indexing='ij'); C=np.stack([gx,gy,gz],-1).reshape(-1,3); v=(C[:,None]+D[None]*.006).reshape(-1,3); v=np.stack([v[:,0],-v[:,2],v[:,1]],1); F=np.array([(0,2,4),(2,1,4),(1,3,4),(3,0,4),(2,0,5),(1,2,5),(3,1,5),(0,3,5)])
    f=(np.arange(len(C))[:,None,None]*6+F[None]).reshape(-1,3); pm=bpy.data.meshes.new('probe'); pm.from_pydata(v.tolist(),[],f.tolist()); pm.polygons.foreach_set('use_smooth',[True]*len(f)); Q=bpy.data.objects.new('probe',pm); sc.collection.objects.link(Q); mm=bpy.data.materials.new('pm'); mm.use_nodes=True; pm.materials.append(mm); json.dump(dict(n=[nx,ny,nz],min=[X[0],Y[0],Z[0]],max=[X[-1],Y[-1],Z[-1]]),open('probe.json','w'))
    # 벽 · 가구 속에 묻힌 점 찾기
    dg=bpy.context.evaluated_depsgraph_get()
    if G[0]=='F':
        bad=np.zeros(len(C),bool)
        from mathutils.bvhtree import BVHTree
        T=BVHTree.FromObject(S,dg)
        for i,p in enumerate(C):
            q=V(*p); k=0
            for d in((1,.03,.02),(-1,.02,.03),(.02,1,.03),(.03,-1,.02),(.02,.03,1),(.03,.02,-1)):
                h=T.ray_cast(q,Vector(d),4); k+=1 if h[0] is not None and h[1].dot(Vector(d))>0 else 0
            bad[i]=k>=3
        np.save('probe_bad.npy',bad); print('probe bad',bad.sum())
for g in G:
    for o in sc.objects:
        if o.type=='LIGHT': o.hide_render=o.name[0]!=g
    for m,e in EMS.items(): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=e if g=='N' else 0
    bg.inputs[1].default_value={'F':0,'N':.5,'D':2.2}[g]; bg.inputs[0].default_value={'F':(0,0,0,1),'N':(.05,.08,.18,1),'D':(.55,.72,1,1)}[g]
    if 'V' in what:
        c.samples=128
        for o,nm in((P,'pv'),(Q,'pg')):
            t=time.time(); act(o); a=o.data.color_attributes.new('BK'+g,'FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=a; b.target='VERTEX_COLORS'; bpy.ops.object.bake(type='DIFFUSE'); a=o.data.color_attributes['BK'+g]; x=np.empty(len(o.data.vertices)*4,'f4'); a.data.foreach_get('color',x); np.save(f'{nm}_{g}.npy',x.reshape(-1,4)[:,:3]); print(nm,g,round(time.time()-t),'s',x.max(),flush=True); o.data.color_attributes.remove(a)
    if 'V' in what: Q.hide_render=True
    if 'L' in what:
        c.samples=sp; act(S); b.target='IMAGE_TEXTURES'; t=time.time(); bpy.ops.object.bake(type='DIFFUSE'); a=np.empty(N*N*4,'f4'); im.pixels.foreach_get(a); np.save(f'lm_{g}_{N}.npy',a.reshape(N,N,4)[::-1,:,:3]); print('LM',g,round(time.time()-t),'s',a.max(),np.percentile(a,[50,95,99.5]),flush=True)
    if 'V' in what: Q.hide_render=False
