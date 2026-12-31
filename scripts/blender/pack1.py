import bpy,os,sys,json,math,numpy as np
HERE=os.path.abspath('.')+'/'; Q=sys.argv[1]; exec(open('mats.py').read())
bpy.ops.wm.open_mainfile(filepath=HERE+'p1.blend'); sc=bpy.context.scene; vl=bpy.context.view_layer; S,P=sc.objects['static'],sc.objects['props']; GR=json.load(open('groups.json')); meta=json.load(open('meta.json')) if os.path.exists('meta.json') else {}
for o in list(sc.objects):
    if o not in(S,P): bpy.data.objects.remove(o)
# 책 자리의 빛 지도 좌표
me=S.data; pi=[i for i,m in enumerate(me.materials) if m.name=='S:bookproxy'][0]; uv=me.uv_layers['LM'].data; prox=json.load(open('layout.json'))['prox']; v=lambda i:np.array(me.vertices[i].co)
F=[p for p in me.polygons if p.material_index==pi]; assert len(F)==len(prox)*2
cen={}
for p in F: c=np.mean([v(i) for i in p.vertices],0); cen[tuple(np.round((c[0],c[2],-c[1]),3))]=p
keys=np.array(list(cen)); ps=list(cen.values())
for q in prox:
    c,n,u=map(np.array,(q['c'],q['n'],q['u'])); w,h,d=q['w'],q['h'],q['d']; y=np.array((0,1,0)); a,b=c-n*.012-u*w/2,c-n*.012+u*w/2
    for nm,cs in(('f',[a,b,b+y*h,a+y*h]),('t',[a+y*h,b+y*h,b+y*h-n*d,a+y*h-n*d])):
        m=np.mean(cs,0); j=int(np.argmin(((keys-m)**2).sum(1))); p=ps[j]; assert ((keys[j]-m)**2).sum()<1e-4
        out=[]
        for cc in cs:
            k=min(p.loop_indices,key=lambda l:((np.array(v(me.loops[l].vertex_index))-np.array((cc[0],-cc[2],cc[1])))**2).sum()); out+= [round(float(uv[k].uv[0]),5),round(1-float(uv[k].uv[1]),5)]
        q[nm]=out
json.dump(prox,open('out/shelf.json','w'),separators=(',',':'))
# 옆 물건의 빛 → 꼭짓점
sc_={}
pr=json.load(open('probe.json')); nx,ny,nz=pr['n']; mn,mx=np.array(pr['min']),np.array(pr['max']); co=np.empty(len(P.data.vertices)*3,'f4'); P.data.vertices.foreach_get('co',co); co=co.reshape(-1,3); co=np.stack([co[:,0],co[:,2],-co[:,1]],1); ix=np.clip(np.rint((co-mn)/(mx-mn)*(np.array((nx,ny,nz))-1)),0,np.array((nx,ny,nz))-1).astype(int)
leaf=np.zeros(len(co),bool); lm_=[i for i,m in enumerate(P.data.materials) if any(k in m.name for k in('leaves','calathea','anthurium'))]
for p_ in P.data.polygons:
    if p_.material_index in lm_: leaf[list(p_.vertices)]=True
for g in 'FND':
    x=np.maximum(np.load(f'pv_{g}.npy'),0); q=np.maximum(np.load(f'pg_{g}.npy'),0).reshape(nz,ny,nx,6,3).mean(3)[ix[:,2],ix[:,1],ix[:,0]]; x[leaf]=.45*x[leaf]+.95*q[leaf]; s=float(np.percentile(x.max(1),99.7)); sc_[g]=s; e=np.sqrt(np.clip(x/s,0,1)); a=P.data.attributes.new('_b'+g.lower(),'FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',e.astype('f4').ravel())
meta['pv']=sc_
# 단색 재료는 세 가지로 모은다
def solid(o):
    me=o.data; ca=me.color_attributes['Col']; C=np.empty(len(me.loops)*4,'f4'); ca.data.foreach_get('color',C); C=C.reshape(-1,4); mi=np.empty(len(me.polygons),'i4'); me.polygons.foreach_get('material_index',mi); lt=mi*0; me.polygons.foreach_get('loop_total',lt); lm=np.repeat(mi,lt); names=[m.name for m in me.materials]
    cats={}
    for i,n in enumerate(names):
        k=n[2:]
        if n.startswith('S:') and k in MC and k not in EM and k not in('glass','bookproxy','occ'):
            c,ro,mt=MC[k]; C[lm==i,:3]*=np.array(c); cat='metal' if mt else 'gloss' if ro<.5 else 'matte'
            if cat not in cats: m=bpy.data.materials.new('S:'+cat); m.use_nodes=True; me.materials.append(m); cats[cat]=len(me.materials)-1
            mi[mi==i]=cats[cat]
    me.polygons.foreach_set('material_index',mi); C[:,:3]=np.clip(C[:,:3]/2.5,0,1); C[:,3]=1; ca.data.foreach_set('color',C.ravel())
solid(S); solid(P)
for o in(S,P):     # 재료: 색 그림 + 요철만 남기고 알파는 색 그림에 합친다
    for m in o.data.materials:
        t=m.node_tree
        if not t: continue
        d,a=t.nodes.get('DIF'),t.nodes.get('ALP'); b=[n for n in t.nodes if n.type=='BSDF_PRINCIPLED'][0]; k=m.name[2:]
        for l in list(b.inputs['Base Color'].links): t.links.remove(l)
        for l in list(b.inputs['Alpha'].links): t.links.remove(l)
        b.inputs['Alpha'].default_value=1; b.inputs['Emission Strength'].default_value=0; b.inputs['Base Color'].default_value=(*MC[k][0],1) if k in MC and k in EM else (1,1,1,1)
        if d: t.links.new(d.outputs[0],b.inputs['Base Color'])
        if d and a:
            i,j=d.image,a.image; w,h=i.size; j.scale(w,h); x=np.empty(w*h*4,'f4'); y=x.copy(); i.pixels.foreach_get(x); j.pixels.foreach_get(y); x[3::4]=y[0::4]; n=bpy.data.images.new(k+'_rgba',w,h,alpha=True); n.pixels.foreach_set(x); n.filepath_raw=HERE+f'out/{k}_rgba.png'; n.file_format='PNG'; n.save(); d.image=n; t.links.new(d.outputs[1],b.inputs['Alpha'])
if Q=='lo': vl.objects.active=P; P.select_set(True); m=P.modifiers.new('d','DECIMATE'); m.ratio=.42; bpy.ops.object.modifier_apply(modifier='d')
# 감추는 무리별로 나누기
def split(o,pre):
    out=[]
    for gi,g in enumerate(GR):
        if g in('occ','proxy'): continue
        me=o.data.copy(); a=np.empty(len(me.polygons),'i4'); me.attributes['grp'].data.foreach_get('value',a)
        if not (a==gi).any(): continue
        import bmesh; bm=bmesh.new(); bm.from_mesh(me); lay=bm.faces.layers.int['grp']; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f[lay]!=gi],context='FACES'); bm.to_mesh(me); bm.free()
        for n in('grp','orig'): 
            if n in me.attributes: me.attributes.remove(me.attributes[n])
        q=bpy.data.objects.new(f'{pre}_{g}',me); sc.collection.objects.link(q); out.append(q)
    return out
A=split(S,'lm'); B=split(P,'pv')
for o in A+B:
    while len(o.data.color_attributes)>1: o.data.color_attributes.remove([c for c in o.data.color_attributes if c.name!='Col'][0])
    o.data.color_attributes.active_color=o.data.color_attributes['Col']; o.data.uv_layers.active=o.data.uv_layers['UVMap']; o.data.uv_layers['UVMap'].active_render=True
    if o.name.startswith('pv') and 'LM' in o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers['LM'])
bpy.data.objects.remove(S); bpy.data.objects.remove(P)
print(Q,{o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in A+B})
bpy.ops.export_scene.gltf(filepath=HERE+f'out/raw_{Q}.glb',export_format='GLB',export_image_format='AUTO',export_lights=False,export_cameras=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_attributes=True,export_animations=False)
json.dump(meta,open('meta.json','w')) if Q=='hi' else None
print('GLB',round(os.path.getsize(f'out/raw_{Q}.glb')/1e6,1))
