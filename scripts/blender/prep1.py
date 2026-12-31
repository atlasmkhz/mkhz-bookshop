import bpy,os,math,json,numpy as np
HERE=os.path.abspath('.')+'/'; bpy.ops.wm.open_mainfile(filepath=HERE+'b1.blend'); sc=bpy.context.scene; vl=bpy.context.view_layer
O=[o for o in sc.objects if o.type=='MESH']; GR=sorted({o.name.split('|')[0] for o in O}); json.dump(GR,open('groups.json','w'))
def join(sel,name):
    for o in sel:
        g,k,w=o.name.split('|'); w=float(w); me=o.data
        a=me.attributes.new('grp','INT','FACE'); a.data.foreach_set('value',[GR.index(g)]*len(me.polygons))
        a=me.attributes.new('orig','FLOAT_VECTOR','POINT'); v=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',v); a.data.foreach_set('vector',v); me.vertices.foreach_set('co',v*w)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in sel]; vl.objects.active=sel[0]; bpy.ops.object.join(); s=vl.objects.active; s.name=name; return s
occ=[o for o in O if o.name.startswith('occ')]; lm=[o for o in O if '|LM|' in o.name and o not in occ]; pb=[o for o in O if '|PB|' in o.name]
S=join(lm,'static'); uv=S.data.uv_layers.new(name='LM'); S.data.uv_layers.active=uv
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.0005,area_weight=0,scale_to_bounds=False); bpy.ops.uv.pack_islands(rotate=True,rotate_method='CARDINAL',scale=True,margin_method='FRACTION',margin=.0003,shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
def restore(s): v=np.empty(len(s.data.vertices)*3,'f4'); s.data.attributes['orig'].data.foreach_get('vector',v); s.data.vertices.foreach_set('co',v); s.data.update()
n=len(S.data.loops); q=np.empty(n*2,'f4'); S.data.uv_layers['LM'].data.foreach_get('uv',q); q=q.reshape(-1,2); ls=np.empty(len(S.data.polygons),'i4'); lt=ls.copy(); S.data.polygons.foreach_get('loop_start',ls); S.data.polygons.foreach_get('loop_total',lt); ar=0
for a,b in zip(ls,lt): x,y=q[a:a+b,0],q[a:a+b,1]; ar+=abs(np.dot(x,np.roll(y,1))-np.dot(y,np.roll(x,1)))/2
print('POLYS',len(S.data.polygons),'uvcover',round(float(ar),3),'range',q.min(),q.max())
restore(S); P=join(pb,'props'); restore(P)
for o,c in((S,'static'),(P,'props')): print(c,len(o.data.vertices),len(o.data.polygons),len(o.data.materials))
bpy.ops.wm.save_as_mainfile(filepath=HERE+'p1.blend',compress=False)
