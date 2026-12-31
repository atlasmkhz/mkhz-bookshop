# 서점 좌표(three: x 오른쪽, y 위, z 앞)로 모양을 쌓아 두었다가 블렌더 메시로 바꾸는 도우미
import bpy, math, random, os, json, numpy as np
from mathutils import Vector, Matrix, noise
rnd=random.Random(7); R=rnd.random
HERE=os.path.abspath('.')+'/'
ACC={}; ST=[dict(M=np.eye(4),g='main',k='LM',w=1.0,c=(1,1,1))]
def cur(): return ST[-1]
class at:
    def __init__(s,x=0,y=0,z=0,ry=0,rx=0,rz=0,s_=1,**k): 
        M=Matrix.Translation((x,y,z))@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X')@Matrix.Rotation(rz,4,'Z')@(Matrix.Scale(s_,4) if not isinstance(s_,tuple) else Matrix.Diagonal((*s_,1)))
        s.d=dict(M=np.array(M)); s.k=k
    def __enter__(s): c=dict(cur()); c['M']=c['M']@s.d['M']; c.update(s.k); ST.append(c)
    def __exit__(s,*a): ST.pop()
class use(at):
    def __init__(s,**k): at.__init__(s,**k)
def hexc(h):
    h=h.lstrip('#'); v=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in v)
def add(v,f,uv,mat,col=None):
    c=cur(); M=c['M']; v=np.asarray(v,'f8'); w=v@M[:3,:3].T+M[:3,3]; key=(c['g'],c['k'],c['w'])
    if np.linalg.det(M[:3,:3])<0: f=[t[::-1] for t in f]; uv=[u[::-1] for u in uv]
    a=ACC.setdefault(key,dict(v=[],f=[],uv=[],m=[],c=[],n=0)); a['v'].append(w); n=a['n']
    a['f'].extend([[i+n for i in t] for t in f]); a['uv'].extend(uv); a['m'].extend([mat]*len(f)); a['c'].extend([col or c['c']]*len(f)); a['n']+=len(v)
def orient(v,f,uv,cen=None):
    v=np.asarray(v); cen=v.mean(0) if cen is None else np.asarray(cen); F=[];U=[]
    for t,u in zip(f,uv):
        p=v[t]; n=np.cross(p[1]-p[0],p[2]-p[0]); 
        if np.dot(n,p.mean(0)-cen)<0: t=t[::-1]; u=u[::-1]
        F.append(list(t)); U.append(list(u))
    return F,U
_f=[]
def _tmpl():
    vid={}; V=[]
    for s in[(a,b,c) for a in(-1,1) for b in(-1,1) for c in(-1,1)]:
        for a in range(3): vid[(s,a)]=len(V); V.append((s,a))
    F=[]
    for a in range(3):
        b,c=[i for i in range(3) if i!=a]
        for sg in(-1,1):
            q=[]
            for sb,sc in((-1,-1),(1,-1),(1,1),(-1,1)): s=[0,0,0]; s[a]=sg; s[b]=sb; s[c]=sc; q.append(vid[(tuple(s),a)])
            F.append((q,a))
    for c in range(3):
        a,b=[i for i in range(3) if i!=c]
        for sa in(-1,1):
            for sb in(-1,1):
                q=[]
                for sc,ax in((-1,a),(-1,b),(1,b),(1,a)): s=[0,0,0]; s[a]=sa; s[b]=sb; s[c]=sc; q.append(vid[(tuple(s),ax)])
                F.append((q,a))
    for s in[(a,b,c) for a in(-1,1) for b in(-1,1) for c in(-1,1)]: F.append(([vid[(s,0)],vid[(s,1)],vid[(s,2)]],0))
    return V,F
TV,TF=_tmpl()
def box(w,h,d,x,y,z,mat,ch=.006,ts=1.0,skip='',col=None,grain=None):
    """skip: 안 보이는 면 글자 (T위 B아래 L왼 R오 F앞 K뒤)"""
    D=np.array((w,h,d))/2; ch=min(ch,min(D)*.8); C=np.array((x,y,z)); V=[]
    for s,a in TV:
        p=[s[i]*(D[i]-(0 if i==a else ch)) for i in range(3)]; V.append(p)
    V=np.array(V); g=int(np.argmax(D)) if grain is None else grain; o=(R()*3,R()*3); F=[];U=[]
    kill={'L':(0,-1),'R':(0,1),'B':(1,-1),'T':(1,1),'K':(2,-1),'F':(2,1)}; ks=[kill[c] for c in skip]
    for q,a in TF:
        p=V[q]; m=p.mean(0)
        if any(abs(m[i]-s*D[i])<1e-6 for i,s in ks): continue
        ax=[i for i in range(3) if i!=a]; va=g if g in ax else ax[1]; ua=[i for i in ax if i!=va][0]
        F.append(q); U.append([(V[i][ua]/ts+o[0],V[i][va]/ts+o[1]) for i in q])
    F,U=orient(V,F,U,(0,0,0)); add(V+C,F,U,mat,col)
def lathe(prof,x,y,z,mat,seg=20,axis='y',ts=.5,cap=(True,True),col=None,arc=None):
    """prof: [(r,h)...] 아래에서 위로"""
    V=[];F=[];U=[]; L=[0]
    for a,b in zip(prof,prof[1:]): L.append(L[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
    rm=max(p[0] for p in prof)
    for r,h in prof:
        for j in range(seg): t=2*math.pi*j/seg; V.append((r*math.sin(t),h,r*math.cos(t)))
    for i in range(len(prof)-1):
        for j in range(seg):
            k=(j+1)%seg; q=[i*seg+j,i*seg+k,(i+1)*seg+k,(i+1)*seg+j]; uq=[(j/seg*6.28*rm/ts,L[i]/ts),((j+1)/seg*6.28*rm/ts,L[i]/ts),((j+1)/seg*6.28*rm/ts,L[i+1]/ts),(j/seg*6.28*rm/ts,L[i+1]/ts)]
            if prof[i][0]<1e-5: q=q[1:]; uq=uq[1:]; 
            elif prof[i+1][0]<1e-5: q=q[:3]; uq=uq[:3]
            F.append(q);U.append(uq)
    for e,(i,on) in enumerate(((0,cap[0]),(len(prof)-1,cap[1]))):
        if on and prof[i][0]>1e-5:
            q=[i*seg+j for j in range(seg)]; q=q[::-1] if e==0 else q; F.append(q); U.append([(V[a][0]/ts,V[a][2]/ts) for a in q])
    V=np.array(V)
    if axis=='x': V=V[:,[1,2,0]]
    elif axis=='z': V=V[:,[2,0,1]]
    add(V+np.array((x,y,z)),F,U,mat,col)
def cyl(r,h,x,y,z,mat,seg=16,axis='y',r2=None,**k): lathe([(r,-h/2),(r if r2 is None else r2,h/2)],x,y,z,mat,seg,axis,**k)
def ball(r,x,y,z,mat,seg=16,rings=10,sy=1,**k): lathe([(r*math.sin(math.pi*i/rings),-r*sy*math.cos(math.pi*i/rings)) for i in range(rings+1)],x,y,z,mat,seg,**k)
def tube(P,r,mat,seg=6,ts=.3,col=None):
    P=[np.array(p,'f8') for p in P]; V=[];F=[];U=[]; up=np.array((0,1,.013)); L=0
    for i,p in enumerate(P):
        d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]); d/=np.linalg.norm(d); a=np.cross(d,up); 
        if np.linalg.norm(a)<1e-3: a=np.cross(d,(1,0,0))
        a/=np.linalg.norm(a); b=np.cross(d,a)
        for j in range(seg): t=2*math.pi*j/seg; V.append(p+r*(math.cos(t)*a+math.sin(t)*b))
    for i in range(len(P)-1):
        l=np.linalg.norm(P[i+1]-P[i])
        for j in range(seg):
            k=(j+1)%seg; F.append([i*seg+j,i*seg+k,(i+1)*seg+k,(i+1)*seg+j]); U.append([(j/seg,L/ts),((j+1)/seg,L/ts),((j+1)/seg,(L+l)/ts),(j/seg,(L+l)/ts)])
        L+=l
    v=np.array(V); q=F[0]; n=np.cross(v[q[1]]-v[q[0]],v[q[2]]-v[q[0]])
    if np.dot(n,v[q].mean(0)-P[0]*.5-P[1]*.5)<0: F=[f[::-1] for f in F]; U=[u[::-1] for u in U]
    add(v,F,U,mat,col)
def sheet(fn,nu,nv,mat,uvs=(1,1),flip=False,col=None):
    V=[fn(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)]; F=[];U=[]
    for j in range(nv):
        for i in range(nu):
            q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]; q=q[::-1] if flip else q; F.append([b*(nu+1)+a for a,b in q]); U.append([(a/nu*uvs[0],b/nv*uvs[1]) for a,b in q])
    add(V,F,U,mat,col)
def stone(w,h,d,x,y,z,mat,amp=.028,cut=.11,ts=1.3,skip='',seed=0):
    D=(w,h,d); C=cur()['M']
    kill={'L':(0,-1),'R':(0,1),'B':(1,-1),'T':(1,1),'K':(2,-1),'F':(2,1)}; ks=[kill[c] for c in skip]
    for a in range(3):
        b,c=[i for i in range(3) if i!=a]
        for s in(-1,1):
            if (a,s) in ks: continue
            nb,nc=max(1,round(D[b]/cut)),max(1,round(D[c]/cut)); V=[]
            for j in range(nc+1):
                for i in range(nb+1):
                    p=[0,0,0]; p[a]=s*D[a]/2; p[b]=(i/nb-.5)*D[b]; p[c]=(j/nc-.5)*D[c]; q=np.array(p)+(x,y,z); n=noise.noise_vector(Vector(q*4.3)+Vector((seed,0,0))); 
                    r=.02; k=[max(0,abs(p[t])-(D[t]/2-r)) for t in range(3)]; q=q-np.array([math.copysign(k[t],p[t]) if sum(1 for u in k if u>0)>1 else 0 for t in range(3)])*.4
                    V.append(q+np.array(n)*amp)
            F=[];U=[]; V=np.array(V); G=V@C[:3,:3].T+C[:3,3]; ga=int(np.argmax(np.abs(C[:3,:3]@np.eye(3)[a]))); gx=[t for t in range(3) if t!=ga]; ua,va=(gx[0],gx[1]) if gx[1]==1 else (gx[1],gx[0]) if gx[0]==1 else gx
            for j in range(nc):
                for i in range(nb): q=[j*(nb+1)+i,j*(nb+1)+i+1,(j+1)*(nb+1)+i+1,(j+1)*(nb+1)+i]; F.append(q); U.append([(G[t][ua]/ts,G[t][va]/ts) for t in q])
            F,U=orient(V,F,U,(x,y,z)); add(V,F,U,mat)
# ---- 폴리헤이븐 모형
CACHE={}; PM={}
def prop(name,parts=None,mats=None,ratio=1.0,s=1,tint=None,x=0,y=0,z=0,ry=0,rx=0,rz=0,center=True,no=()):
    key=(name,str(parts),str(ratio),str(no))
    if key not in CACHE:
        with bpy.data.libraries.load(HERE+f'm/{name}.blend') as (a,b): b.objects=[n for n in a.objects if not n.startswith(('wdg','rig','old','Sphere'))]
        out=[]
        obs=[o for o in b.objects if o and o.type=='MESH' and (parts is None or any(o.name.split('.')[0].endswith(p) for p in parts)) and not any(q in o.name for q in no)]
        tmp=bpy.context.scene.collection
        for o in obs:
            tmp.objects.link(o)
            for m in list(o.modifiers):
                if m.type in('ARMATURE','SUBSURF'): o.modifiers.remove(m)
            rr=ratio[o.name.split('.')[0].replace(name+'_','')] if isinstance(ratio,dict) else ratio
            if rr<1: m=o.modifiers.new('d','DECIMATE'); m.ratio=rr
        bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
        for o in obs:
            me=o.evaluated_get(dg).to_mesh(); Mw=np.array(o.matrix_world); V=np.array([v.co for v in me.vertices]); V=V@Mw[:3,:3].T+Mw[:3,3]; V=V[:,[0,2,1]]*np.array((1,1,-1))
            uvl=me.uv_layers.active or (me.uv_layers[0] if me.uv_layers else None); F=[list(p.vertices) for p in me.polygons]; U=[[tuple(uvl.data[l].uv) if uvl else (0,0) for l in p.loop_indices] for p in me.polygons]; mi=[p.material_index for p in me.polygons]
            if np.linalg.det(Mw[:3,:3])<0: F=[f[::-1] for f in F]; U=[u[::-1] for u in U]
            out.append((V,F,U,mi,[m.name.split('.')[0] if m else '' for m in o.data.materials]))
        for o in obs: bpy.data.objects.remove(o)
        A=np.concatenate([o[0] for o in out]); lo,hi=A.min(0),A.max(0); CACHE[key]=(out,lo,hi)
    out,lo,hi=CACHE[key]; off=np.array(((lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2)) if center else np.zeros(3)
    with at(x,y,z,ry,rx,rz,s):
        for V,F,U,mi,mn in out:
            for k,n in enumerate(mn or ['']):
                idx=[i for i,m in enumerate(mi) if m==k]
                if not idx: continue
                used=sorted({a for i in idx for a in F[i]}); re={a:i for i,a in enumerate(used)}
                PM[n]=name; add(V[used]-off,[[re[a] for a in F[i]] for i in idx],[U[i] for i in idx],(mats or {}).get(n,'P:'+n),tint)
    return hi-lo
