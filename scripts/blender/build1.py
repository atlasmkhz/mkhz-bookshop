import sys; sys.path.insert(0,'.')
from kitb import *
bpy.ops.wm.read_factory_settings(use_empty=True)
REC=json.load(open('rec.json'))['rec']; H=5.6; X0,X1,Z0,Z1=-16,8,-10,10; LY=2.7
PROX=[]      # 책이 놓이는 칸 (책은 화면에서 실시간으로 꽂고, 빛만 여기서 굽는다)
LAMP=[]      # (묶음, 종류, x,y,z, 세기, 색, 반지름)
# ---------------- 바닥 · 벽
def plane(x0,x1,z0,z1,y,mat,ts=2.0,up=True,n=1):
    q=[(x0,y,z1),(x1,y,z1),(x1,y,z0),(x0,y,z0)]; u=[(p[2]/ts,p[0]/ts) for p in q]; add(q,[[0,1,2,3] if up else [3,2,1,0]],[u if up else u[::-1]],mat)
plane(X0,X1,Z0,Z1,0,'floor')
def lining(grp,along,at_,inw,a0,a1,holes,mat='log',y1=H,flat=.105):
    P=.28; r=.165; nrow=round(y1/P)
    with use(g=grp,w=.6):
        for j in range(nrow):
            lo,hi=j*P,(j+1)*P; yc=(lo+hi)/2
            segs=[(a0,a1)]; cut=sorted([h for h in holes if h['y0']<hi-.01 and h['y1']>lo+.01],key=lambda h:h['a0']); runs=[]; s=a0
            for h in cut:
                runs.append((s,h['a0'],lo,hi))
                if h['y0']>lo+.02: runs.append((h['a0'],h['a1'],lo,h['y0']))
                if h['y1']<hi-.02: runs.append((h['a0'],h['a1'],h['y1'],hi))
                s=h['a1']
            runs.append((s,a1,lo,hi)); sd=R()*50
            for (u,v,ya,yb) in runs:
                if v-u<.01: continue
                n=max(1,round((v-u)/1.0)); ta,tb=math.asin(max(-1,(ya-yc)/r)),math.asin(min(1,(yb-yc)/r)); m=7; V=[];F=[];U=[]
                for i in range(n+1):
                    a=u+(v-u)*i/n
                    for k in range(m+1):
                        t=ta+(tb-ta)*k/m; e=0 if k in(0,m) else .010*noise.noise(Vector((a*.7+sd,t*1.3,j))); d=(math.cos(t)*(r+e)-r+flat)*inw; yy=yc+math.sin(t)*r
                        V.append((a,yy,at_+d) if along=='x' else (at_+d,yy,a))
                for i in range(n):
                    for k in range(m): q=[(i,k),(i+1,k),(i+1,k+1),(i,k+1)]; F.append([p[0]*(m+1)+p[1] for p in q]); U.append([((p[1]/m*(tb-ta)*r)+sd,(u+(v-u)*p[0]/n)/1.3+sd) for p in q])
                cen=(0,yc,at_-inw*3) if along=='x' else (at_-inw*3,yc,0); V=np.array(V); c=V.mean(0); c=np.array((c[0],yc,at_-inw*3) if along=='x' else (at_-inw*3,yc,c[2])); F,U=orient(V,F,U,c); add(V,F,U,mat)
W=[r for r in REC if r[0]=='windowFrame']; G=dict(zip(sorted({r[1] for r in W},key=[r[1] for r in W].index),['back','west','east','front']))
HO={g:[r[4] for r in W if G[r[1]]==g] for g in G.values()}
HO['front']=HO['front']+[dict(a0=-2.4,a1=-1.1,y0=0,y1=2.3)]; HO['east']=HO['east']+[dict(a0=-.9,a1=.9,y0=0,y1=2.4)]
e_=.075; lining('back','x',Z0,1,X0-e_,X1+e_,HO['back']); lining('front','x',Z1,-1,X0-e_,X1+e_,HO['front']); lining('west','z',X0,1,Z0-e_,Z1+e_,HO['west']); lining('east','z',X1,-1,Z0-e_,Z1+e_,HO['east'])
def trim(grp,along,at_,inw,h,door=False,curt=None,mat='shelf'):
    a0,a1,y0,y1=h['a0'],h['a1'],h['y0'],h['y1']; ry={('x',1):0,('x',-1):math.pi,('z',1):math.pi/2,('z',-1):-math.pi/2}[(along,inw)]
    c=(a0+a1)/2; w=a1-a0; hh=y1-y0
    pos=(c,y0,at_) if along=='x' else (at_,y0,c)
    with at(*pos,ry,g=grp,w=.8):    # 안쪽이 +z
        T=.09
        for s in(-1,1): box(T,hh+(.0 if door else .06),.38,s*(w/2+T/2-.02),hh/2,-.055,mat,.012)
        box(w+2*T+.06,T+.02,.40,0,hh+T/2-.01,-.055,mat,.014)
        if door: return
        box(w+2*T+.12,.05,.46,0,-.02,-.02,mat,.014); box(w+2*T,.09,.05,0,-.09,.115,mat,.012)
        n=max(1,round(w/.85))
        for i in range(1,n): box(.045,hh,.06,-w/2+w*i/n,hh/2,-.10,mat,.008)
        box(w,.04,.055,0,hh*.62,-.10,mat,.008)
        for s in(-1,1): box(.05,hh,.07,s*(w/2-.02),hh/2,-.10,mat,.008)
        for yy in(.025,hh-.025): box(w,.05,.07,0,yy,-.10,mat,.008)
        if curt:
            top=hh+.16; drop=curt; cyl(.013,w+.8,0,top,.20,'iron',8,'x')
            for s in(-1,1): ball(.026,s*(w/2+.41),top,.20,'iron',10,6)
            with use(k='PB'):
                for s in(-1,1):
                    sd=R()*9; cw=.34
                    def fn(u,v,s=s,sd=sd): 
                        t=1-v; amp=.028+.022*t; yy=top-.02-drop*t; q=u-.5
                        return (s*(w/2+.17)+q*cw*(1-.16*math.sin(t*3.1)),yy,.20+amp*math.sin(u*math.pi*2*4.4+sd+.6*noise.noise(Vector((u*3,t*2,sd))))+.02*noise.noise(Vector((u*5,t*3,sd))))
                    sheet(fn,36,10,'linen',(1.0,drop*1.6),col=(1.25,1.12,.92))
WI={'back':('x',Z0,1),'west':('z',X0,1),'east':('z',X1,-1),'front':('x',Z1,-1)}
CU={('east',-8.4):1.75,('front',-6.2):1.5,('back',-3.3):1.45,('west',-2.6):1.45,('east',5):1.7}
for g,hs in HO.items():
    for h in hs: trim(g,*WI[g],h,door=h['y0']==0,curt=CU.get((g,h['a0'])))
# 벽 아래 걸레받이 · 위 도리
for g,(al,a_,inw) in WI.items():
    L0,L1=(X0,X1) if al=='x' else (Z0,Z1); s=L0
    with use(g=g,w=.6):
        for h in sorted([h for h in HO[g] if h['y0']==0],key=lambda h:h['a0'])+[dict(a0=L1,a1=L1)]:
            c,l=(s+h['a0'])/2,h['a0']-s; d=a_+inw*.065
            box(l,.15,.13,c,.075,d,'beam',.01,skip='BK' if inw>0 else 'BF') if al=='x' else box(.13,.15,l,d,.075,c,'beam',.01,skip='BL' if inw>0 else 'BR'); s=h['a1']
        c,l=(L0+L1)/2,L1-L0+.44
        box(l,.16,.34,c,H+.05,a_-inw*.11,'beam',.02) if al=='x' else box(.34,.16,l,a_-inw*.11,H+.05,c,'beam',.02)
# ---------------- 벽난로 (서쪽 벽)
FZ=3.7
with at(X0,0,FZ,math.pi/2):   # 안쪽이 +z, 가로가 x
    d=.92; ow=1.06; oh=.86; bw=2.2
    for s in(-1,1): stone((bw-ow)/2,1.12,d,s*(ow/2+(bw-ow)/4),.56,d/2,'stone',skip='BK',seed=s)
    stone(bw,.42,d,0,1.27,d/2,'stone',skip='K',seed=5)
    stone(1.24,H-1.48,.62,0,1.48+(H-1.48)/2,.31,'stone',skip='BTK',seed=9)
    sheet(lambda u,v:(-ow/2+ow*u,oh*v*1.05,.16),4,4,'soot',(1,1)); sheet(lambda u,v:(-ow/2+ow*u,oh+.18*0,.16+(d-.2)*v),4,4,'soot',(1,1),flip=False)
    for s in(-1,1): sheet(lambda u,v,s=s:(s*ow/2*.995,oh*v*1.05,.16+(d-.18)*u),4,4,'soot',(1,1),flip=s<0)
    stone(2.5,.10,1.22,0,.05,.61,'stone',.012,seed=3,skip='BK')
    box(2.56,.13,1.10,0,1.545,.52,'beam',.022,ts=1.0); 
    for s in(-1,1): box(.14,.24,.42,s*.98,1.36,.86,'beam',.02)
    # 장작 · 받침쇠
    for i,(x,y,z,a) in enumerate([(-.12,.20,.42,.25),(.13,.20,.55,-.3),(0,.33,.48,.06)]):
        with at(x,y,z,a,k='PB',c=(.55,.42,.36)): lathe([(.055,-.33),(.066,-.1),(.06,.15),(.064,.33)],0,0,0,'bark',14,'x',ts=.4)
    for s in(-1,1): tube([(s*.26,.03+.09,.24),(s*.26,.13,.74),(s*.26,.30,.80)],.012,'iron'); 
    # 선반 위
    with use(k='PB'):
        prop('mantel_clock_01',s=1.25,ratio=.3,x=0,y=1.61,z=.72); prop('ceramic_vase_02',x=.62,y=1.61,z=.70,s=.85); prop('brass_candleholders',parts=['holder_02'],ratio=.5,x=-.72,y=1.61,z=.72,s=.85,ry=.1)
        prop('potted_plant_04',x=1.05,y=1.61,z=.70,s=1.25)
        prop('Lantern_01',x=-1.02,y=.10,z=1.02,s=1.25,ry=.4,ratio=.3)
        for i,(xx,h,t,c) in enumerate([(-1.12,.24,.035,'#7a3b2a'),(-1.075,.21,.03,'#1f2c4d'),(-1.03,.25,.045,'#1f6f6b')]): box(t,h,.17,xx,1.61+h/2,.66,'linen',.006,.4,col=tuple(1.6*q for q in hexc(c)))
    with at(0,2.55,.645): 
        with use(k='PB'): prop('fancy_picture_frame_02',no=('canvas',),ratio=.3,s=1.45,center=True,y=-.56)
        add([(-.3,-.37,.035),(.3,-.37,.035),(.3,.37,.035),(-.3,.37,.035)],[[0,1,2,3]],[[(0,0),(1,0),(1,1),(0,1)]],'pic')
    # 꼬마전구 줄
    P=[]; 
    for i in range(49): t=i/48; k=(t*5)%1; P.append((-1.2+2.4*t,1.50-.09*4*k*(1-k),1.09))
    with use(k='PB'):
        tube(P,.002,'iron',4)
        for i in range(1,48,3): ball(.011,P[i][0],P[i][1]-.014,P[i][2],'bulb',8,6,1.35)
LAMP+= [('F','P',-15.42,.42,FZ,260,(1,.45,.17),.16),('F','P',-14.98,.23,FZ+1.02,5,(1,.55,.22),.03)]
# ---------------- 다락 틀 · 기둥 · 계단
lx0,lx1,lz0,lz1=-15.95,-1.0,-9.95,-5.3
with use(g='loft'):
    plane(lx0,lx1,lz0,lz1,LY,'floor')
    with use(w=.4): plane(lx0,lx1,lz0,lz1,LY-.06,'shelf',1.0,False)
    x=lx0+.35
    while x<lx1: box(.09,.13,lz1-lz0-.1,x,LY-.125,(lz0+lz1)/2,'beam',.01,skip='T'); x+=.86
    box(lx1-lx0+.1,.26,.24,(lx0+lx1)/2,LY-.14,lz1+.02,'beam',.02); box(.2,.26,lz1-lz0,lx1-.08,LY-.14,(lz0+lz1)/2,'beam',.02)
    # 난간
    rx0=-14.9; box(lx1-rx0,.07,.10,(lx1+rx0)/2,LY+.90,lz1-.02,'beam',.018); box(lx1-rx0,.05,.06,(lx1+rx0)/2,LY+.10,lz1-.02,'beam',.01)
    BAL=[(.021,0),(.021,.10),(.013,.14),(.024,.30),(.013,.46),(.017,.60),(.021,.68),(.021,.78)]
    x=rx0+.12
    while x<lx1-.06: lathe(BAL,x,LY+.11,lz1-.02,'beam',7,cap=(False,False)); x+=.19
    box(.10,.07,lz1-lz0,lx1-.02,LY+.90,(lz0+lz1)/2,'beam',.018); box(.06,.05,lz1-lz0,lx1-.02,LY+.10,(lz0+lz1)/2,'beam',.01); z=lz0+.12
    while z<lz1-.06: lathe(BAL,lx1-.02,LY+.11,z,'beam',7,cap=(False,False)); z+=.19
    for (x,z) in((rx0,lz1-.02),(lx1-.02,lz1-.02),(-10.3,lz1-.02),(-5.6,lz1-.02)): box(.12,1.06,.12,x,LY+.53,z,'beam',.014); ball(.06,x,LY+1.10,z,'beam',12,8)
    for x in(-13.5,-11.0,-8.6,-6.2,-3.8,-1.2):    # 까치발
        for s in(-1,1):
            if x+s*.5>lx1: continue
            with at(x+s*.29,LY-.50,lz1+.05,0,0,-s*math.pi/4): box(.09,.74,.10,0,0,0,'beam',.012)
for x in(-13.5,-11.0,-8.6,-6.2,-3.8,-1.2): box(.2,LY-.26,.2,x,(LY-.26)/2,lz1+.05,'beam',.022); box(.26,.14,.26,x,.07,lz1+.05,'beam',.02)
def stairs():
    N=14; zb,zt=1.0,-5.3; L=zb-zt; sx=-15.4
    for i in range(N): y=LY*(i+1)/N; box(1.0,.05,L/N+.05,sx,y-.025,zb-L*(i+.5)/N,'shelf',.012,grain=0)
    a=math.atan2(LY,L); sl=math.hypot(LY,L)
    for xx in(-15.87,-14.93):
        with at(xx,LY/2-.10,(zb+zt)/2,0,a): box(.06,.30,sl,0,0,0,'beam',.012)
    with at(-14.93,LY/2+.87,(zb+zt)/2,0,a): box(.075,.06,sl,0,0,0,'beam',.016)
    n=15
    for i in range(n): t=(i+.5)/n; lathe([(r,h*1.03) for r,h in BAL],-14.93,LY*t+.06,zb-L*t,'beam',7,cap=(False,False))
    for t in(0,1): z=zb-L*t; box(.12,1.05,.12,-14.93,LY*t+.52,z,'beam',.014) if t==0 else None
    ball(.06,-14.93,1.09,zb,'beam',12,8)
stairs()
# ---------------- 책장
def bookcase(o,grp,live=False):
    x,z,ry,w,h,d,rows,sides,fy=o['x'],o['z'],o.get('rotY',0),o['w'],o['h'],o['d'],o['rows'],o.get('sides',1),o.get('fy',0)
    with at(x,fy,z,ry,g=grp,w=.8):
        for s in(-1,1): box(.05,h,d,s*w/2,h/2,0,'shelf',.008,skip='B'); 
        for f in ((1,-1) if sides==2 else (1,)):
            for s in(-1,1): box(.075,h-.02,.018,s*(w/2+.004),h/2,f*(d/2+.005),'shelf',.006,skip='B')
            box(w+.10,.10,.03,0,.05,f*(d/2+.008),'shelf',.01,skip='B'); box(w+.08,.075,.024,0,h-.055,f*(d/2+.008),'shelf',.008)
        box(w+.16,.05,d+.10,0,h+.005,0,'shelf',.016); box(w+.12,.03,d+.06,0,h-.03,0,'shelf',.01); box(w,.08,d,0,.04,0,'shelf',.004,skip='B')
        box(w-.04,h-.1,.02,0,h/2,(-d/2+.11 if o['z']==-9.75 else -d/2+.01) if sides==1 else 0,'shelf',.002)
        rh=(h-.13)/rows
        for i in range(1,rows): box(w-.04,.032,d-.02,0,.08+i*rh,0,'shelf',.007,grain=0)
        M=cur()['M']
        for sd in range(sides):
            for i in range(rows):
                y0=.08+i*rh+.016; bh=min(rh-.05,.30); f=1 if sd==0 else -1; fr=d/2-.03; dp=min((d/2 if sides==2 else d)-.05,.22); n=M[:3,:3]@np.array((0,0,f)); u=M[:3,:3]@np.array((f,0,0))
                PROX.append(dict(c=[round(float(q),4) for q in (M[:3,:3]@np.array((0,y0,f*fr))+M[:3,3])],n=[round(float(q),4) for q in n],u=[round(float(q),4) for q in u],w=w-.1,h=bh,d=dp,hh=min(rh-.04,.45),loft=grp=='loft'))
for r in REC:
    if r[0]!='bookcase': continue
    o=r[3]
    if o.get('live'): continue
    bookcase(o,'loft' if o.get('fy') else 'main')
# 사다리와 봉
z0_,z1_,top,lx=-8.85,-9.42,4.65,4.4; ln=math.hypot(top,z0_-z1_); an=math.atan2(z0_-z1_,top)
for s in(-.24,.24):
    with at(lx+s,top/2,(z0_+z1_)/2,0,-an): box(.045,ln,.07,0,0,0,'oak',.01)
for i in range(1,13): t=i/13; cyl(.017,.48,lx,top*t,z0_+(z1_-z0_)*t,'oak',8,'x')
with use(k='PB'):
    cyl(.013,5.9,3.4,top+.05,-9.46,'brass',8,'x')
    for s in(-.24,.24): cyl(.045,.03,lx+s,.045,z0_-.01,'iron',12,'x'); tube([(lx+s,top-.02,z1_),(lx+s,top+.07,z1_-.02),(lx+s,top+.05,z1_-.07)],.008,'brass')
# ---------------- 가구
WOODT={'#c98f6b':(.62,.27,.15),'#a9bba0':(.26,.34,.25),'#e6cf9c':(.66,.45,.24),'#7f97a8':(.19,.27,.35),'#d9a07a':(.66,.33,.17),'#e7c58e':(.60,.38,.20),'#5a3a30':(.20,.09,.06)}
def fab(c,k=1.55): return tuple(min(2.2,k*q*1.0/.62*.72) for q in hexc(c))
def pillow(w,h,t,mat,col,seg=10):   # 폭신한 네모 (y 가 두께)
    for f in(1,-1):
        def fn(u,v,f=f):
            a,b=u*2-1,v*2-1; e=(1-a**4)*(1-b**4); k=1-.07*(1-abs(a)**3)*(b*b)*0; px=a*w/2*(1-.06*(1-b*b)*0-.05*b*b*a*a); pz=b*h/2*(1-.05*a*a*b*b); return (px,f*t/2*e**.5+.006*noise.noise(Vector((a*2,b*2,f))),pz)
        sheet(fn,seg,seg,mat,(w*2.2,h*2.2),flip=f>0,col=col)
def cushion(x,z,ry,c,fy):
    with at(x,fy,z,ry+R()*.2-.1): 
        with at(0,.062,0): pillow(.56,.56,.125,'linen',fab(c))
        with use(k='PB'): ball(.018,0,.118,0,'linen',8,6,.5,col=fab(c,1.0))
def beanbag(x,z,ry,c,fy):
    with at(x,fy,z,ry,w=.8):
        def fn(u,v):
            t=u*2*math.pi; p=v*math.pi; rr=math.sin(p)**.75; cx,cz=math.sin(t)*rr,math.cos(t)*rr; hh=(1-math.cos(p))/2
            bk=min(1,max(0,(-cz+.25)/1.0)); bk=bk*bk*(3-2*bk); back=.5+.5*bk; y=hh*(.33+.36*bk); wr=1+.035*math.sin(t*6+p*3)+.05*noise.noise(Vector((cx*2,hh*2,cz*2)))
            sit=math.exp(-((cx/.5)**2+((cz-.22)/.42)**2)*1.4)*.055*min(1,max(0,hh*2-1)); return (cx*.43*wr,max(0,y-sit),cz*.44*wr-.02-.10*hh*bk)
        sheet(fn,28,16,'linen',(5,3),flip=False,col=fab(c))
def throw(ry,c):   # 팔걸이에 걸친 담요
    def fn(u,v):
        s=(v-.5)*1.15; r=.062; L=math.pi*r/2; a=abs(s)
        if a<L: t=s/r; p=(math.sin(t)*r,.685+math.cos(t)*r-r*.2)
        else: p=(math.copysign(r+.018*math.sin(a*9),s),.685-r*.2-(a-L))
        zz=(u-.5)*.46*(1+.06*math.sin(v*9)); return (.345+p[0]+.012*math.sin(u*14+v*3)*min(1,a/.12),p[1]+.004*math.sin(u*20),zz+.04)
    sheet(fn,16,30,'wool',(1.0,2.2),flip=True,col=fab(c,1.25))
ARM={'#8a5a44':(1.25,.62,.42),'#5f6b4e':(.62,.74,.46),'#7f97a8':(.62,.80,.98),'#a7865f':(1.25,.98,.66),'#5a3a30':(.85,.34,.26),'#3b4660':(.36,.46,.74)}
def armchair(x,z,ry,c,o,fy):
    with at(x,fy,z,ry,w=.8):
        prop('ArmChair_01',s=(.95,.95,.95),ratio=.42,tint=ARM.get(c,(1,1,1)))
        if o.get('blanket'):
            with use(k='PB'): throw(0,o['blanket'])
        elif R()<.75:
            with use(k='PB'):
                with at(.04,.60,-.10,.2,1.15): pillow(.38,.38,.13,'linen',fab(rnd.choice(['#c98f6b','#a9bba0','#e6cf9c','#b65d4c','#d9a07a'])),8)
def chair(x,z,ry,c,o,fy):
    with at(x,fy,z,ry,w=.8):
        prop('painted_wooden_chair_01',s=(1.0,.93,.88),tint=WOODT.get(c,(.8,.5,.3)))
        with at(0,.455,.03): pillow(.36,.34,.05,'linen',fab('#efe0c7' if c!='#5a3a30' else '#c9a24a'),6)
def stool(x,z,h,c,fy):
    with at(x,fy,z,R()*6,w=.8): prop('metal_stool_01',s=(1.0,h/.88,1.0),ratio=.35)
def cup(x,y,z,s=1,ry=0):
    with use(k='PB'): prop('tea_set_01',parts=['saucer_circular_04'],s=s,x=x,y=y,z=z,ratio=.35); prop('tea_set_01',parts=['cup_small_02'],s=s,x=x,y=y+.008,z=z,ry=ry,ratio=.35)
def book1(x,y,z,ry,c,w=.17,d=.24,t=.032):
    with at(x,y+t/2,z,ry,k='PB'):
        col=tuple(1.5*q for q in hexc(c)); box(w,t*.16,d,0,t*.42,0,'linen',.002,.3,col=col); box(w,t*.16,d,0,-t*.42,0,'linen',.002,.3,col=col); box(t*.2,t,d,-w/2,0,0,'linen',.003,.3,col=col); box(w*.94,t*.7,d*.95,0,0,0,'paper',.001,.3)
def openbook(x,y,z,ry):
    with at(x,y,z,ry,k='PB'):
        for s in(-1,1): sheet(lambda u,v,s=s:(s*u*.15,.006+.022*math.sin(min(1,u*1.25)*math.pi)**.7*(1-u*.5),(v-.5)*.21),8,1,'paper',(1,1),flip=s<0); box(.155,.006,.22,s*.078,.003,0,'linen',.002,.3,col=(.25,.10,.07))
def banker(x,y,z,ry=0,e=13):    # 초록 갓 책상 등
    with at(x,y,z,ry,k='PB'):
        lathe([(.075,0),(.078,.008),(.05,.018),(.016,.03),(.010,.05),(.013,.13),(.009,.16),(.009,.27)],0,0,0,'brass',16)
        def fn(u,v): t=(v-.5)*math.pi*1.06; return ((u-.5)*.25,.255+math.cos(t)*.052,.03+math.sin(t)*.062)
        sheet(fn,1,12,'greenglass',(1,1),flip=False); 
        cyl(.014,.17,0,.262,.03,'lampglow',8,'x'); tube([(0,.24,0),(0,.30,.01),(0,.31,.03)],.006,'brass')
        p=cur()['M']@np.array((0,.235,.035,1)); LAMP.append(('N','P',*p[:3],e,(1,.70,.40),.03))
def floorlamp(x,z,fy,e=150):
    with at(x,fy,z,0,k='PB'):
        lathe([(.15,0),(.15,.014),(.06,.03),(.02,.05),(.012,.08),(.012,1.42)],0,0,0,'brassdark',20); 
        lathe([(.225,1.36),(.13,1.64)],0,0,0,'shade',32,cap=(False,False)); 
    LAMP.append(('N','P',x,fy+1.47,z,e,(1,.64,.34),.06))
def pendant(x,y,z,g='main',e=85):
    with at(x,y,z,0,k='PB',g=g):
        lathe([(.17,-.10),(.165,-.085),(.12,-.02),(.05,.045),(.028,.06),(.026,.10),(.012,.12)],0,0,0,'enamel',24,cap=(False,False)); lathe([(.045,.038),(.118,-.024),(.166,-.099)],0,0,0,'enamelin',24,cap=(False,False)); ball(.038,0,-.045,0,'lampglow',12,8); cyl(.004,.42,0,.32,0,'iron',5)
    LAMP.append(('N','S',x,y-.10,z,e*(1.5 if z<-8 else 1),(1,.66,.36),.035))
def table4(x,z,ry,w,d,h,fy,mat='oak'):
    with at(x,fy,z,ry,w=.8):
        box(w,.035,d,0,h-.0175,0,mat,.012); box(w-.10,.07,.02,0,h-.07,d/2-.05,mat,.004); box(w-.10,.07,.02,0,h-.07,-d/2+.05,mat,.004); 
        for s in(-1,1): box(.02,.07,d-.10,s*(w/2-.05),h-.07,0,mat,.004)
        for a in(-1,1):
            for b in(-1,1): lathe([(.016,0),(.020,.05),(.014,.08),(.026,h*.55),(.026,h-.05)],a*(w/2-.05),0,b*(d/2-.05),mat,10,cap=(False,False))
def lowtable(x,z,ry,w,d,h,o,fy):
    if w>2: 
        with at(x,fy,z,ry): prop('WoodenTable_01',s=(w/1.8,h/.55,d/.66),tint=(1.0,.80,.62))
    elif h>.7:
        with at(x,fy,z,ry): prop('wooden_table_02',s=(w/1.13,h/.8,d/.71),tint=(.85,.72,.62))
    elif w>.8:
        with at(x,fy,z,ry): prop('small_wooden_table_01',s=(w/.92,h/.53,d/.44),tint=(1.1,.85,.65))
    else: table4(x,z,ry,w,d,h,fy)
    with at(x,fy,z,ry):
        if o.get('cup'): cup(w*.2,h,.0,1,1.0)
        if o.get('book'): book1(-w*.18,h,0,.35,o['book'])
def rug(x,z,w,d,i,fy,fr='x'):
    with at(x,fy,z,(R()-.5)*.03):
        def fn(u,v): e=max(abs(u*2-1),abs(v*2-1)); return ((u-.5)*w,.004+.012*(1-max(0,(e-.96)/.04))+.004*noise.noise(Vector((u*4,v*4,i))),(.5-v)*d)
        sheet(fn,30,24,f'rug{i}',(1,1))
        with use(k='PB'):
            for s in(-1,1):
                n=int((d if fr=='x' else w)/.022)
                V=[];F=[];U=[]
                for k in range(n):
                    a=-(d if fr=='x' else w)/2+(k+.5)*(d if fr=='x' else w)/n; b=s*(w if fr=='x' else d)/2; L=.06+.02*R(); j=(R()-.5)*.02; q=[(b,.008,a-.005),(b+s*L,.003,a+j-.004),(b+s*L,.003,a+j+.004),(b,.008,a+.005)]
                    if fr!='x': q=[(p[2],p[1],p[0]) for p in q]
                    i0=len(V); V+=q; f=[i0,i0+1,i0+2,i0+3]; F.append(f); U.append([(.1,.1)]*4)
                V=np.array(V); F,U=orient(V,F,U,(0,-9,0)); add(V,F,U,'linen',(1.2,1.0,.76))
def frame(w,h,x,y,z,mat='shelf',t=.05,d=.03):
    for s in(-1,1): box(t,h+t,d,x+s*w/2,y,z,mat,.008); box(w-t,t,d,x,y+s*h/2,z,mat,.008)
def easel(h,w,lean=0):   # 도서목록 판 다리
    for s in(-1,1): box(.045,h,.03,s*(w/2-.02),h/2,-.03,'shelf',.008)
    with at(0,h*.5,-.18,0,.24): box(.045,h*1.02,.03,0,0,0,'shelf',.008)
inC=lambda x,z:X0-.1<x<X1+.1 and Z0-.1<z<Z1+.1
rugi=iter([0,4,5,1,2,3])
for r in REC:
    n=r[0]; o=next((q for q in r[1:] if isinstance(q,dict) and not {'x','z'}<=q.keys()),{}) if n in('rug','chair','armchair','cushion','beanbag','stool','lowTable','floorLamp') else {}
    fy=o.get('fy',0); g='loft' if fy==LY else 'main'
    if fy>LY+.1: continue
    if n=='rug' and inC(r[2],r[3]):
        with use(g=g): rug(r[2],r[3],r[4],r[5],next(rugi),fy)
    elif n in('chair','armchair','cushion','beanbag') and inC(r[3],r[4]):
        with use(g=g):
            if n=='chair': chair(r[3],r[4],r[5],r[6],o,fy)
            elif n=='armchair': armchair(r[3],r[4],r[5],r[6],o,fy)
            elif n=='cushion': cushion(r[3],r[4],r[5],r[6],fy)
            else: beanbag(r[3],r[4],r[5],r[6],fy)
    elif n=='stool' and inC(r[3],r[4]): stool(r[3],r[4],r[6],r[7],fy)
    elif n=='lowTable' and inC(r[3],r[4]):
        with use(g=g): lowtable(r[3],r[4],r[5],r[6],r[7],r[8],o,fy)
    elif n=='floorLamp' and inC(r[3],r[4]): floorlamp(r[3],r[4],fy)
    elif n=='pendant' and inC(r[3],r[5]): pendant(r[3],r[4],r[5])
rug(-8.0,3.6,4.0,2.9,6,0)
rug(-3.2,2.4,4.4,3.1,7,0); rug(5.0,0,4.6,1.35,8,0)
with at(2.6,0,-5.8):    # 둥근 독서 탁자 아래 둥근 깔개
    V_=[(0,.016,0)]; U_=[(.5,.5)]; n=56
    for r in(.6,1.2,1.75,1.86,1.88):
        for i in range(n): a=i/n*2*math.pi; V_.append((r*math.sin(a),.016 if r<1.8 else .012 if r<1.87 else .002,r*math.cos(a))); U_.append((.5+r/3.76*math.sin(a),.5+r/3.76*math.cos(a)))
    F_=[[0,1+i,1+(i+1)%n] for i in range(n)]+[[1+k*n+i,1+(k+1)*n+i,1+(k+1)*n+(i+1)%n,1+k*n+(i+1)%n] for k in range(4) for i in range(n)]
    add(V_,F_,[[U_[q] for q in f] for f in F_],'rug9')
# 책상 위 등
for x,y,z,f,ry in((-2.3+.35,LY+.74,-9.4,'loft',0),(2.6,.755,-5.8,'main',.6),(7.70,.762,1.95,'main',-math.pi/2),(7.70,.762,2.9,'main',-math.pi/2),(7.70,.762,3.85,'main',-math.pi/2),(-8.7,.76,3.6,'main',0),(-7.3,.76,3.6,'main',0),(-13.95,.76,9.05,'main',.2)):
    with use(g=f): banker(x,y,z,ry)
openbook(-8.05,.762,3.35,0); openbook(2.95,.757,-5.45,.6); openbook(-14.45,.762,9.1,math.pi); openbook(-2.4,LY+.742,-9.2,math.pi) if False else None
# 둥근 독서 탁자 · 카페 테이블
with at(2.6,0,-5.8): prop('round_wooden_table_01',s=(1.08,.757/1.01,1.08),ratio=.6,tint=(1.15,.85,.7))
book1(2.2,.757,-6.05,.5,'#1f6f6b'); book1(2.21,.789,-6.04,.8,'#7a3b2a',.16,.23,.026); cup(2.35,.757,-5.35)
for x,z in((3.0,5.6),(5.6,4.2)):
    with at(x,0,z): prop('round_wooden_table_02',s=(1.0,1.0,1.0),tint=(2.3,1.75,1.3))
    cup(x-.17,.75,z+.12); 
    with use(k='PB'): prop('ceramic_vase_01',x=x+.08,y=.75,z=z-.06,s=.42)
with use(k='PB'): prop('croissant',x=3.2,y=.765,z=5.72,s=.8,ry=.6); lathe([(.05,0),(.085,.012),(.088,.016)],3.2,.75,5.72,'porcelain',20)
# 독서 칸막이
for i in range(3):
    z=1.95-.25+i*.95; x=X1-.42
    box(.6,.04,.88,x,.74,z,'oak',.01); box(.03,.52,.90,x+.29,1.0,z,'oak',.006)
    for s in(-1,1): box(.6,.52,.03,x,1.0,z+s*.445,'oak',.01); box(.05,.72,.05,x-.26,.36,z+s*.38,'oak',.008)
    box(.18,.025,.84,x+.20,1.20,z,'oak',.006)
    with use(k='PB'):
        for q in range(5): h=.13+.05*R(); box(.026,h,.12,0,0,0,'linen',.003) if False else None
box(.05,.72,.05,X1-.1,.36,1.27,'oak',.008)
# ---------------- 평대
with at(-3.2,0,2.4,0,w=.9):
    box(1.9,.05,1.0,0,.755,0,'oak',.014); box(1.76,.06,.86,0,.70,0,'shelf',.008); box(1.70,.52,.80,0,.36,0,'shelf',.01); box(1.80,.10,.90,0,.05,0,'shelf',.012,skip='B')
    for f in(-1,1):
        for q in(-.56,0,.56): box(.46,.36,.014,q,.37,f*.405,'shelf',.012)
    for s in(-1,1): box(.014,.36,.60,s*.855,.37,0,'shelf',.012)
# ---------------- 소파
with at(-4.6,0,9.40,math.pi):
    prop('Sofa_01',s=(1.53,1.13,1.20),ratio=.6,tint=(.62,.76,.52))
    with use(k='PB'):
        with at(-.92,.63,.02,.25,1.2): pillow(.42,.42,.15,'linen',fab('#e7c58e'))
        with at(.95,.62,.02,-.3,1.2): pillow(.40,.40,.14,'linen',fab('#b65d4c'))
# ---------------- 카운터
with at(-9.6,0,9.5):
    L,D_,Hh=3.0,.62,1.02
    box(L,Hh-.06,D_,0,(Hh-.06)/2,0,'shelf',.01,skip='B'); box(L+.14,.055,D_+.16,0,Hh-.0275,0,'oak',.018); box(L+.06,.10,D_+.05,0,.05,0,'beam',.012,skip='B'); box(L+.05,.05,D_+.04,0,Hh-.085,0,'shelf',.012)
    for i in range(5):
        x=-L/2+.3+i*.6; fz=-D_/2-.006
        for s in(-1,1): box(.05,.70,.022,x+s*.235,.50,fz,'shelf',.008); box(.42,.05,.022,x,.50+s*.325,fz,'shelf',.008)
    tube([(-1.45,.17,-.46),(1.45,.17,-.46)],.016,'brass',8) if False else None
    with use(k='PB'):
        prop('CashRegister_01',s=.62,ratio=.35,x=.62,y=Hh,z=.06,ry=math.pi)
        # 커피 기계
        with at(-.62,Hh,.05,math.pi):
            box(.46,.10,.36,0,.05,0,'steel',.02); box(.46,.16,.30,0,.36,-.02,'steel',.03); box(.44,.22,.10,0,.18,-.13,'steelred',.02); box(.40,.012,.20,0,.106,.06,'iron',.004)
            for s in(-1,1): cyl(.032,.05,s*.11,.255,.06,'steel',16); cyl(.012,.12,s*.11,.235,.14,'beam',10,'z'); tube([(s*.21,.33,.08),(s*.215,.25,.12),(s*.205,.15,.13)],.005,'steel')
            for a in range(4): 
                for b in range(2): lathe([(.024,0),(.034,.05),(.033,.05),(.022,.006)],-.15+a*.1,.44,-.08+b*.1,'porcelain',12,cap=(True,False))
            lathe([(.05,.44),(.05,.445)],.17,0,0,'steel',12)
        # 유리 덮개 케이크
        with at(-.10,Hh,.02): lathe([(.07,0),(.075,.012),(.02,.03),(.018,.09),(.15,.105),(.152,.112)],0,0,0,'porcelain',24); prop('carrot_cake',s=1.05,ratio=.25,y=.112); lathe([(.138,.112),(.138,.20),(.115,.26),(.05,.29),(.012,.295),(.012,.31),(.022,.325),(.012,.34),(0,.342)],0,0,0,'glass',24,cap=(False,False))
        for i,c in enumerate(((1.1,.55,.08),(.75,.08,.09),(.5,.24,.08))): 
            with at(.98+i*.135,Hh,-.10): lathe([(.048,0),(.05,.01),(.05,.12),(.036,.14)],0,0,0,'glass',14,cap=(True,False)); lathe([(.044,.006),(.045,.10)],0,0,0,'porcelain',12,col=c); lathe([(.040,.14),(.040,.165),(.02,.172)],0,0,0,'shelf',12)
# 카운터 뒤 벽 선반 (앞벽 무리)
with at(-9.6,0,9.91,math.pi,g='front'):
    for y in(1.62,1.98,2.34): box(3.0,.035,.24,0,y,.13,'oak',.008); [box(.03,.14,.18,s*1.2,y-.085,.10,'oak',.008) for s in(-1,1)]
    with use(k='PB'):
        for i in range(8): prop('tea_set_01',parts=['cup_small_02'],s=1.15,x=-1.32+i*.15,y=1.638,z=.14,ry=R()*6,ratio=.35)
        for i in range(5):
            c=rnd.choice([(.9,.5,.2),(.5,.3,.16),(.3,.36,.2),(.8,.7,.5)])
            with at(.15+i*.24,1.638,.13): lathe([(.055,0),(.058,.01),(.058,.17),(.042,.19)],0,0,0,'glass',14,cap=(True,False)); lathe([(.05,.006),(.051,.09+.06*R())],0,0,0,'porcelain',12,col=c); cyl(.045,.03,0,.205,0,'oak',12)
        prop('tea_set_01',parts=['teapot_01','teapot_01_lid'],x=-1.1,y=1.998,z=.14,s=1.3,ry=.6,ratio=.4); prop('brass_vase_02',x=-.7,y=1.998,z=.13,s=.45,ratio=.4); prop('jug_01',x=-.35,y=1.998,z=.13,s=.9,ry=1,ratio=.5); prop('wooden_bowl_01',x=.05,y=1.998,z=.13,s=.75,ratio=.2); prop('ceramic_vase_03',x=.4,y=1.998,z=.13,s=.6); prop('potted_plant_04',x=.75,y=1.998,z=.13,s=1.3)
        for i in range(6): h=.2+.05*R(); box(.035+.015*R(),h,.17,1.0+i*.052,1.998+h/2,.12,'linen',.004,.3,col=tuple(1.5*q for q in hexc(rnd.choice(['#7a3b2a','#1f2c4d','#1f6f6b','#8a4b6b','#5f6b2e','#c9a24a']))))
        prop('potted_plant_04',x=-1.25,y=2.358,z=.12,s=1.6); prop('wicker_basket_01',x=.2,y=2.358,z=.13,s=.85,ratio=.35); prop('ceramic_vase_01',x=1.1,y=2.358,z=.13,s=.6)
# 장난감 바구니
with at(-10.85,1.02,9.5,.2,k='PB'):
    prop('wicker_basket_01',s=(.95,1.3,.95),ratio=.5)
    for x,z,y,r,i in((-.06,.02,.075,.055,0),(.06,-.02,.075,.05,1),(0,.04,.12,.045,2)): ball(r,x,y,z,f'yarn{i}',18,12,ts=.35)
# ---------------- 도구 손수레 · 건의함 · 장작 바구니
with at(.9,0,8.3,.3):
    box(1.3,.045,.6,0,.78,0,'oak',.012); box(1.24,.035,.54,0,.38,0,'oak',.01)
    for s in(-1,1):
        box(1.3,.09,.02,0,.84,s*.30,'oak',.006); box(.02,.09,.6,s*.65,.84,0,'oak',.006)
        for t in(-1,1): box(.045,.72,.045,s*.6,.45,t*.25,'shelf',.008)
    with use(k='PB'):
        for s in(-1,1):
            for t in(-1,1): cyl(.085,.03,s*.6,.085,t*.285,'iron',20,'z'); cyl(.03,.045,s*.6,.085,t*.285,'brass',12,'z')
        # 지구본
        with at(-.42,.803,0): lathe([(.09,0),(.09,.015),(.03,.03),(.012,.05),(.012,.08)],0,0,0,'shelf',18); ball(.125,0,.235,0,'globe',24,16); tube([(.0+.14*math.sin(t),.235-.14*math.cos(t),0) for t in [i/10*math.pi for i in range(11)]],.006,'brass')
        for i,(x,z,l,c) in enumerate(((.05,-.15,.5,(1.3,1.15,.85)),(.1,-.05,.46,(1.15,.95,.7)),(.02,.06,.42,(1.35,1.25,1.0)))): cyl(.036,l,x,.84,z,'linen',12,'x',col=c)
        box(.3,.14,.24,.42,.872,.05,'linen',.012,.4,col=fab('#1f6f6b')); box(.28,.02,.22,.42,.952,.05,'linen',.006,.4,col=fab('#f0b93a'))
        prop('wooden_crate_01',no=('lid',),s=(.62,.55,.95),x=-.28,y=.40,z=0,ratio=.6); prop('cardboard_box_01',s=(.8,.7,.75),x=.34,y=.40,z=0,ry=1.6,ratio=.2)
with at(-6.6,0,9.65):    # 건의함 (빨간 우편함) — 앞면은 방 쪽
    lathe([(.16,0),(.16,.02),(.05,.05),(.03,.08),(.03,1.0)],0,0,0,'iron',18); 
    with use(k='LM'): box(.42,.36,.32,0,1.18,0,'redpaint',.03); box(.47,.05,.37,0,1.385,0,'redpaint',.018)
    with use(k='PB'):
        for f in(1,-1): box(.22,.016,.012,0,1.27,f*.163,'iron',.003); box(.27,.05,.008,0,1.27,f*.16,'brass',.006)
with at(-15.55,0,5.3): 
    with use(k='PB'):
        prop('wicker_basket_01',s=(1.75,2.6,1.5),ratio=.5)
        for i in range(8):
            with at((i%4-1.5)*.125,.20+(i//4)*.11,(R()-.5)*.05,(R()-.5)*.15,c=(.85,.72,.62)): lathe([(.048,-.24),(.055,0),(.05,.24)],0,0,0,'bark',10,'z',ts=.4); cyl(.044,.485,0,0,0,'oak',10,'z')
# ---------------- 도서목록 판 다리와 틀
for r in REC:
    if r[0]=='catalogBoard':
        with at(r[3],0,r[4],r[5]): 
            for s in(-1,1): box(.05,1.62,.035,s*.43,.81,-.035,'shelf',.008)
            for y in(.42,1.55): box(.86,.05,.035,0,y,-.035,'shelf',.008)
            for s in(-1,1): box(.07,.05,.34,s*.43,.025,0,'shelf',.01)
# ---------------- 비밀 서재 안쪽 벽
sx1=-12.2; sz0=5.8
lining('gN','x',sz0-.09,-1,X0,sx1-.09,[],flat=.0); lining('gN','x',sz0+.09,1,X0,sx1-.09,[],flat=.0)
for (a,b) in((sz0-.09,7.1),(8.4,Z1)):
    lining('gE','z',sx1+.07,1,a,b,[],flat=0); lining('gE','z',sx1-.07,-1,a,b,[],flat=0)
H_=[dict(a0=7.1,a1=8.4,y0=-1,y1=2.36)]
with use(g='gE'):
    box(.30,.14,1.6,sx1,2.42,7.75,'beam',.014); box(.20,H-2.49,1.3,sx1,2.49+(H-2.49)/2,7.75,'log',.0,1.3)
    for z in(7.08,8.42): box(.26,2.36,.09,sx1,1.18,z,'beam',.012)
    box(.24,.1,Z1-sz0,sx1,H+.03,(Z1+sz0)/2,'beam',.012)
with use(g='gN'): box(sx1-X0,.1,.24,(X0+sx1)/2,H+.03,sz0,'beam',.012)
with at(-14.85,.76,9.2,k='PB'): lathe([(.09,0),(.09,.015),(.03,.03),(.012,.05),(.012,.07)],0,0,0,'shelf',18); ball(.14,0,.24,0,'globe',24,16); tube([(.155*math.sin(t),.24-.155*math.cos(t),0) for t in [i/10*math.pi for i in range(11)]],.006,'brass')
for x,z in((-12.9,9.5),(-15.6,9.4)):
    with at(x,0,z): lathe([(.15,0),(.15,.02),(.04,.05),(.03,.3),(.05,.42),(.03,.60),(.05,.72),(.15,.735),(.155,.76)],0,0,0,'shelf',20)
    with at(x,.76,z,k='PB'): lathe([(.05,0),(.05,.008),(.02,.014),(.02,.02)],0,0,0,'brass',14); cyl(.022,.15,0,.095,0,'wax',12); ball(.010,0,.19,0,'lampglow',8,8,2.0)
    LAMP.append(('N','P',x,.99,z,7,(1,.60,.26),.02))
with at(-14.1,2.2,5.9): box(1.5,1.15,.02,0,0,.0,'shelf',.004); frame(1.44,1.09,0,0,.018,'shelf',.07,.035)
LAMP.append(('N','P',-14.1,2.0,7.9,40,(1,.66,.36),.12))
with use(g='west',k='PB'): pass
# ---------------- 화분
def pot(s,c,r=.2,h=.34): lathe([(r*.72,0),(r*.78,.01),(r,h*.9),(r*1.06,h*.9),(r*1.06,h),(r*.93,h),(r*.9,h*.86)],0,0,0,'terra',24,cap=(True,False),col=c); lathe([(r*.92,h*.86),(0,h*.87)],0,0,0,'soil',18,cap=(False,False))
PL=[(7.6,1.5,1,'p'),(7.6,-1.5,.9,'t'),(-.4,9.55,.8,'t'),(-7.6,-6.4,.9,'c'),(-15.6,-2.2,.9,'p'),(1.2,-4.9,.8,'c'),(-11.6,6.0,1,'p')]
for i,(x,z,s,k) in enumerate(PL):
    with at(x,0,z,i*1.7,s_=s,k='PB'):
        if k=='t': prop('potted_plant_01',no=('pebbles',),ratio=.45,s=.92)
        elif k=='p': pot(1,rnd.choice([(.62,.60,.56),(.30,.36,.34),(.80,.44,.28)]),.21,.36); prop('pachira_aquatica_01',parts=['leaves_c','bark_c'],ratio=dict(leaves_c=.22,bark_c=.4),s=1.25,y=.28)
        else: pot(1,(.72,.62,.50),.19,.30); prop('calathea_orbifolia_01',parts=['_a'],ratio=.7,s=1.15,y=.22); prop('anthurium_botany_01',parts=['_c'],s=.9,y=.2,ry=2) if i==5 else None
# ---------------- 고양이 상자 · 밥그릇 · 공
with at(1.4,0,-1.6,.3): 
    prop('cardboard_box_01',s=(1.15,.95,1.5),ratio=.3,ry=math.pi/2) if False else None
    c=(1.35,.98,.62)
    with use(k='LM',c=c):
        for s in(-1,1): box(.6,.32,.012,0,.16,s*.219,'paper',.002); box(.012,.32,.45,s*.294,.16,0,'paper',.002)
        box(.58,.012,.43,0,.008,0,'paper',.002)
        with at(0,.32,.225,0,.9): box(.58,.008,.16,0,0,.08,'paper',.002)
        with at(0,.32,-.225,0,-.7): box(.58,.008,.16,0,0,-.08,'paper',.002)
with use(k='PB'):
    with at(0,.05,0): pass
    for x in(6.8,6.45): lathe([(.10,0),(.115,.01),(.10,.055),(.09,.055),(.08,.02),(0,.018)],x,0,8.2,'porcelain',24,cap=(True,False)); lathe([(.084,.034),(0,.036)],x,0,8.2,'soil' if x>6.6 else 'glass',18,cap=(False,False))
    ball(.06,1.8,.06,7.4,'yarn0',18,12,ts=.35)
# ---------------- 다락: 담요 굴 · 천막 · 망원경
with use(g='loft'):
    with at(-15.2,LY,-8.6,w=.8): 
        with at(0,.07,0): pillow(1.35,2.35,.16,'linen',(1.25,1.10,.86),14)
    with use(k='PB'):
        cyl(.014,2.6,-14.4,LY+1.92,-8.5,'iron',8,'z')
        for a,b in((-9.8,-9.15),(-7.75,-7.25)): 
            sd=R()*9; sheet(lambda u,v,a=a,b=b,sd=sd:(-14.4+.045*math.sin(u*28+sd)*(1.1-v*.4),LY+.03+1.88*v,a+(b-a)*u),30,8,'linen',(1.4,3),col=(.92,.78,1.1))
        P=[(-15.85,LY+1.62-math.sin(i/24*math.pi*3)**2*.16,-9.8+i*.11) for i in range(25)]; tube(P,.002,'iron',4); [ball(.011,p[0],p[1]-.014,p[2],'bulb',8,6,1.35) for p in P[1::2]]
        # 천막
        with at(-10.2,LY,-7.6,.4):
            seg=7; Rr=.95; Ht=1.75; A=[.45+(math.pi*2-.9)*i/6 for i in range(7)]
            for a,b in zip(A,A[1:]): sheet(lambda u,v,a=a,b=b:(lambda t,r:(math.sin(t)*r*(1-.05*math.sin(u*math.pi)*math.sin(v*math.pi)),Ht*v,math.cos(t)*r))(a+(b-a)*u,Rr*(1-v*.96)),8,8,'linen',(1,2),col=(1.2,1.05,.82))
            for a in A: tube([(math.sin(a)*Rr*1.01,0,math.cos(a)*Rr*1.01),(-math.sin(a)*.10,Ht*1.12,-math.cos(a)*.10)],.016,'oak',6)
            with at(0,.06,0): pillow(1.1,1.1,.12,'linen',fab('#c98f6b'))
        with at(-5.5,LY,-8.9):
            for i in range(3): a=i*2.094; tube([(math.cos(a)*.34,0,math.sin(a)*.34),(0,1.02,0)],.014,'oak',6)
            with at(0,1.08,0,0,-.5): lathe([(.045,-.42),(.05,-.40),(.05,0),(.062,.02),(.062,.40),(.07,.42)],0,0,0,'brass',20,'z'); lathe([(.052,-.06),(.052,.0)],0,0,0,'iron',20,'z')
for x in(-12,-5.5): LAMP.append(('N','P',x,LY+2.0,-7.4,60,(1,.68,.40),.15))
# ---------------- 벽등 (놋쇠 등잔) · 책장 위 등
def sconce(g,x,y,z,ry,e=48):
    with at(x,y,z,ry,g=g,k='PB'):
        lathe([(0,0),(.05,.002),(.055,.012),(.03,.022)],0,0,.01,'brass',18,'z'); tube([(0,0,.03),(0,-.05,.09),(0,-.045,.15),(0,.0,.165)],.008,'brass'); lathe([(.012,0),(.04,.01),(.042,.02),(.02,.03)],0,.0,.165,'brass',18)
        lathe([(.034,.02),(.052,.06),(.046,.12),(.030,.17)],0,0,.165,'glass',18,cap=(False,False)); lathe([(.010,.025),(.017,.055),(.012,.09),(0,.125)],0,0,.165,'lampglow',10)
        p=cur()['M']@np.array((0,.09,.30,1)); LAMP.append(('N','P',*p[:3],e,(1,.62,.32),.05))
for g,x,y,z,ry in(('west',X0+.11,2.15,1.75,math.pi/2),('west',X0+.11,2.15,5.52,math.pi/2),('west',X0+.11,4.35,-3.6,math.pi/2),('east',X1-.11,2.1,-1.35,-math.pi/2),('east',X1-.11,2.1,1.28,-math.pi/2),('east',X1-.11,2.6,4.45,-math.pi/2),('front',-7.0,2.15,Z1-.11,math.pi),('front',-2.8,2.1,Z1-.11,math.pi),('front',-.72,2.1,Z1-.11,math.pi),('front',1.6,2.3,Z1-.11,math.pi),('front',6.4,2.1,Z1-.11,math.pi),('back',-.2,2.3,Z0+.11,0),('back',7.2,3.1,Z0+.11,0)): sconce(g,x,y,z,ry)
for x in(1.3,3.4,5.5):   # 높은 과학 서가 위 그림등
    with at(x,4.86,-9.55,0,k='PB'): tube([(0,0,0),(0,.10,.05),(0,.14,.22),(0,.10,.34)],.009,'brass'); lathe([(.03,-.17),(.034,0),(.03,.17)],0,.09,.36,'brass',14,'x'); cyl(.018,.30,0,.066,.365,'lampglow',8,'x')
    LAMP.append(('N','P',x,4.84,-9.12,46,(1,.68,.40),.05))
for x,z in((-11,2.2),(-3.8,3.2),(3.4,-2.4),(4.2,5.6),(-4.2,-2.4)): LAMP.append(('N','A',x,5.35,z,95,(1,.66,.42),3.6))
for i,p in enumerate(PROX):
    c,n,u=map(np.array,(p['c'],p['n'],p['u'])); w,h,d=p['w'],p['h'],p['d']; y=np.array((0,1,0)); a,b=c-n*.012-u*w/2,c-n*.012+u*w/2
    with use(g='proxy',w=.9):
        add([a,b,b+y*h,a+y*h],[[0,1,2,3]],[[(0,0),(1,0),(1,1),(0,1)]],'bookproxy'); add([a+y*h,b+y*h,b+y*h-n*d,a+y*h-n*d],[[0,1,2,3]],[[(0,0),(1,0),(1,1),(0,1)]],'bookproxy')
for cls,a in json.load(open('occ.json')):
    v=np.array(a).reshape(-1,3)
    with use(g='occ'): add(v,[[i,i+1,i+2] for i in range(0,len(v),3)],[[(0,0)]*3]*(len(v)//3),'occ')
# ================= 블렌더 메시로
def I(f,srgb=True): i=bpy.data.images.load(HERE+'tx/'+f,check_existing=True); i.colorspace_settings.name='sRGB' if srgb else 'Non-Color'; return i
OK='oak_veneer_01_nor_gl_2k.jpg'; LN='rough_linen_nor_gl.jpg'
MD=dict(floor=('wood_floor_diff_2k.jpg','wood_floor_nor_gl_2k.jpg',.62),log=('t_log.jpg',OK,.62),shelf=('t_shelf.jpg',OK,.5),beam=('t_beam.jpg',OK,.55),oak=('t_oak.jpg',OK,.5),stone=('t_stone.jpg','stone_wall_nor_gl_2k.jpg',.9),soot=('t_soot.jpg','stone_wall_nor_gl_2k.jpg',1),
 linen=('t_linen.jpg',LN,1),wool=('t_wool.jpg','wool_boucle_nor_gl.jpg',1),bark=('bark_brown_02_diff.jpg',None,1),pic=('pic.jpg',None,.6),yarn0=('y0.jpg','wool_boucle_nor_gl.jpg',1),yarn1=('y1.jpg','wool_boucle_nor_gl.jpg',1),yarn2=('y2.jpg','wool_boucle_nor_gl.jpg',1),**{f'rug{i}':(f'rug{i}.jpg',LN,1) for i in range(10)})
MC=dict(bookproxy=((.20,.13,.09),.9,0),occ=((.45,.30,.17),.7,0),iron=((.03,.028,.026),.45,.8),brass=((.62,.42,.14),.32,1),brassdark=((.20,.13,.06),.4,1),porcelain=((.80,.76,.68),.25,0),paper=((.72,.64,.50),.95,0),steel=((.70,.68,.65),.28,1),steelred=((.50,.05,.03),.3,0),redpaint=((.62,.075,.045),.45,0),terra=((.8,.8,.8),.85,0),soil=((.045,.03,.02),1,0),enamel=((.045,.10,.085),.35,0),enamelin=((.85,.78,.62),.5,0),globe=((.16,.30,.30),.4,0),wax=((.85,.76,.60),.6,0),glass=((.8,.9,.9),.05,0),greenglass=((.03,.22,.10),.15,0),shade=((.85,.68,.46),.9,0),bulb=((1,.6,.25),.5,0),lampglow=((1,.75,.42),.5,0))
EM=dict(shade=((1,.52,.2),2.4),bulb=((1,.55,.2),6),lampglow=((1,.62,.28),10),enamelin=((1,.6,.3),.8),greenglass=((.05,.6,.2),.5),wax=((1,.4,.1),.25))
def mkmat(n):
    m=bpy.data.materials.new('S:'+n if not n.startswith('P:') else n); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; ca=t.nodes.new('ShaderNodeVertexColor'); ca.layer_name='Col'; mx=t.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; mx.name='MIX'
    A,B_=[s for s in mx.inputs if s.type=='RGBA'][:2]; out=[s for s in mx.outputs if s.type=='RGBA'][0]; t.links.new(ca.outputs[0],B_); t.links.new(out,b.inputs['Base Color']); dif=nor=alp=None; ro=.6; me_=0
    if n.startswith('P:'):
        src=bpy.data.materials[n[2:]]; im=[q.image for q in src.node_tree.nodes if q.type=='TEX_IMAGE' and q.image]
        for i in im:
            f=i.filepath.replace('\\','/').split('/')[-1]
            if os.path.exists(HERE+'m/textures/'+f): i.filepath=HERE+'m/textures/'+f
            l=f.lower()
            if '_diff' in l: dif=i
            elif 'nor_gl' in l: nor=i
            elif 'alpha' in l or 'opacity' in l: alp=i
        ro=.55; me_=1 if any(k in n for k in('brass','clock','Lantern_01_brass')) else 0
        if 'leaves' in n or 'calathea' in n or 'anthurium' in n: ro=.6
        if nor: nor.colorspace_settings.name='Non-Color'
        if alp: alp.colorspace_settings.name='Non-Color'
        if any(k in n.lower() for k in('armchair','sofa','pillow')): ro=.9
        if 'glass' in n.lower(): dif=None; ro=.05; b.inputs['Alpha'].default_value=.2
    elif n in MD: d_,n_,ro=MD[n]; dif=I(d_); nor=I(n_,False) if n_ else None
    else: c,ro,me_=MC[n]; A.default_value=(*c,1)
    if n in('glass',): b.inputs['Alpha'].default_value=.18
    b.inputs['Roughness'].default_value=ro; b.inputs['Metallic'].default_value=me_*.9
    if dif: q=t.nodes.new('ShaderNodeTexImage'); q.image=dif; q.name='DIF'; t.links.new(q.outputs[0],A)
    if nor: q=t.nodes.new('ShaderNodeTexImage'); q.image=nor; k=t.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value=1.6 if n=='stone' else 1; t.links.new(q.outputs[0],k.inputs['Color']); t.links.new(k.outputs[0],b.inputs['Normal'])
    if alp: q=t.nodes.new('ShaderNodeTexImage'); q.image=alp; q.name='ALP'; t.links.new(q.outputs[0],b.inputs['Alpha'])
    if n in EM: b.inputs['Emission Color'].default_value=(*EM[n][0],1); b.inputs['Emission Strength'].default_value=EM[n][1]
    return m
MM={}; sc=bpy.context.scene; tot=0
for (g,k,w),a in ACC.items():
    V=np.concatenate(a['v']); V=np.stack([V[:,0],-V[:,2],V[:,1]],1); me=bpy.data.meshes.new(f'{g}|{k}|{w}'); me.from_pydata(V.tolist(),[],a['f']); ms=sorted(set(a['m']))
    if len(me.polygons)!=len(a['f']): print('POLY?',len(me.polygons),len(a['f']))
    for n in ms:
        if n not in MM: MM[n]=mkmat(n)
        me.materials.append(MM[n])
    ix={n:i for i,n in enumerate(ms)}; me.polygons.foreach_set('material_index',[ix[n] for n in a['m']]); me.polygons.foreach_set('use_smooth',[True]*len(a['f']))
    u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',np.array([c for f in a['uv'] for c in f],'f4').ravel())
    ca=me.color_attributes.new('Col','FLOAT_COLOR','CORNER'); C=np.array([(*c,1.0) for c,f in zip(a['c'],a['f']) for _ in f],'f4'); ca.data.foreach_set('color',C.ravel())
    me.validate(); me.set_sharp_from_angle(angle=math.radians(42)); o=bpy.data.objects.new(f'{g}|{k}|{w}',me); sc.collection.objects.link(o); tr=sum(len(f)-2 for f in a['f']); tot+=tr; print(g,k,w,'tris',tr,'mats',len(ms))
print('TOTAL',tot,'prox',len(PROX),'lamps',len(LAMP))
json.dump(dict(prox=PROX,lamps=LAMP),open('layout.json','w'))
for m in list(bpy.data.materials):
    if not m.users: bpy.data.materials.remove(m)
bpy.ops.wm.save_as_mainfile(filepath=HERE+'b1.blend',compress=False)
