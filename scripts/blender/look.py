import bpy,json,math,sys,os
from mathutils import Vector
HERE=os.path.abspath('.')+'/'; bpy.ops.wm.open_mainfile(filepath=HERE+'b1.blend'); sc=bpy.context.scene; L=json.load(open('layout.json'))
V=lambda x,y,z:Vector((x,-z,y))
def light(g,t,x,y,z,e,c,r):
    d=bpy.data.lights.new('l',{'S':'SPOT','P':'POINT','A':'AREA'}[t]); d.energy=e; d.color=c
    if t=='A': d.size=r
    else: d.shadow_soft_size=r
    if t=='S': d.spot_size=math.radians(130); d.spot_blend=.8
    o=bpy.data.objects.new(g+'_l',d); o.location=V(x,y,z); o.visible_camera=False; sc.collection.objects.link(o)
mode=sys.argv[1]; 
for l in L['lamps']:
    if mode=='day' and l[0]=='N': l[5]*=.3
    light(*l)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
bg.inputs[0].default_value=(.55,.72,1,1) if mode=='day' else (.05,.08,.18,1); bg.inputs[1].default_value=2.2 if mode=='day' else .5
if mode=='day': s=bpy.data.lights.new('sun','SUN'); s.energy=9; s.color=(1,.82,.6); s.angle=.02; o=bpy.data.objects.new('sun',s); o.rotation_euler=(-Vector((V(.66,.52,.54)))).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
if mode=='day':
    for x,z in((-11,2.2),(-3.8,3.2),(3.4,-2.4),(4.2,5.6),(-4.2,-2.4)): light('D','A',x,5.35,z,170,(1,.95,.88),3.6)
# 지붕
me=bpy.data.meshes.new('r'); me.from_pydata([V(-16.4,5.65,-10.4),V(8.4,5.65,-10.4),V(8.4,5.65,10.4),V(-16.4,5.65,10.4)],[],[[0,1,2,3]]); r=bpy.data.objects.new('roof',me); m=bpy.data.materials.new('rf'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.2,.12,.07,1); me.materials.append(m); sc.collection.objects.link(r)
sc.render.engine='CYCLES'; c=sc.cycles; c.samples=int(sys.argv[2]); c.use_denoising=True; c.max_bounces=4; c.device='CPU'; c.sample_clamp_indirect=4
sc.render.resolution_x=int(sys.argv[5]); sc.render.resolution_y=int(int(sys.argv[5])*.64); sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Punchy'; sc.view_settings.exposure=float(sys.argv[3])
CAM={'hearth':((-9.8,2.2,6.4),(-15.2,1.0,3.4),55),'all':((6.8,4.9,9.0),(-7,.4,-2.5),75),'loft':((-3,2.6,2.6),(-10,1.9,-7),62),'sci':((-1.6,2.7,-.2),(3.6,1.6,-9),62),'count':((-6.4,2.0,4.6),(-9.8,1.1,9.8),58),'cafe':((-.4,2.3,3.2),(6,.9,6.6),62),'study':((-12.7,2.6,9.6),(-15,.7,6.6),75),'front':((-1.5,2.2,4.4),(-4.6,.8,9.6),55),'up':((-1.4,4.9,-2),(-9,3.2,-8),70),'aisle':((-12.0,1.7,-5.0),(-12.1,1.1,-9.6),65),'desk':((-4.6,2.3,6.6),(-8.6,.6,2.9),50)}
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.clip_start=.05
for n in sys.argv[4].split(','):
    p,t,f=CAM[n]; co.location=V(*p); co.rotation_euler=(V(*t)-V(*p)).to_track_quat('-Z','Y').to_euler(); cam.angle=math.radians(f); sc.render.filepath=HERE+f'lk_{mode}_{n}.png'; bpy.ops.render.render(write_still=True)
