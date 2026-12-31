from PIL import Image, ImageDraw, ImageFilter
import numpy as np
def load(f): return np.asarray(Image.open(f).convert('RGB')).astype(float)/255
def sv(a,f,q=92): Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(f,quality=q)
g=load('../bl/ph/rough_linen_diff.jpg').mean(2,keepdims=True); g=g/g.mean(); sv(np.repeat(.62*(g*.8+.2),3,2),'tx/t_linen.jpg')
w=load('../bl/ph/wool_boucle_diff.jpg').mean(2,keepdims=True); w/=w.mean(); sv(np.repeat(.62*(w*.75+.25),3,2),'tx/t_wool.jpg')
o=load('../bl/ph2/oak_veneer_01_diff_2k.jpg'); g=o.mean(2,keepdims=True); o=o*.65+g*.35; o/=o.mean((0,1),keepdims=True)
sv(o*np.array((.60,.42,.26)),'tx/t_oak.jpg'); sv(o*np.array((.62,.60,.57)),'tx/t_paintwood.jpg')
def kilim(f,W,H,bg,c1,c2,c3,style):
    im=Image.new('RGB',(W,H),bg); d=ImageDraw.Draw(im)
    m=0
    for c,wd in((c1,14),(bg,18),(c2,34),(c1,10),(c3,30),(c1,8)): d.rectangle([m,m,W-1-m,H-1-m],outline=c,width=wd); m+=wd
    # 테두리 무늬
    n=int((W-160)/44)
    for i in range(n):
        x=80+(W-160)*(i+.5)/n
        for y in(49,H-49): d.polygon([(x-15,y),(x,y-11),(x+15,y),(x,y+11)],fill=c1)
    n=int((H-160)/44)
    for i in range(n):
        y=80+(H-160)*(i+.5)/n
        for x in(49,W-49): d.polygon([(x-11,y),(x,y-15),(x+11,y),(x,y+15)],fill=c1)
    A,B,C,D=m+20,m+20,W-m-20,H-m-20
    if style==0:
        nx=5; ny=max(3,round(nx*(D-B)/(C-A)))
        for j in range(ny):
            for i in range(nx):
                x=A+(C-A)*(i+.5)/nx; y=B+(D-B)*(j+.5)/ny; s=.42*(C-A)/nx; k=(i+j)%2
                d.polygon([(x,y-s),(x+s,y),(x,y+s),(x-s,y)],fill=c1 if k else c2); d.polygon([(x,y-s*.68),(x+s*.68,y),(x,y+s*.68),(x-s*.68,y)],fill=c3 if k else bg); d.polygon([(x,y-s*.3),(x+s*.3,y),(x,y+s*.3),(x-s*.3,y)],fill=c1)
    elif style==1:   # 큰 가운데 메달리온
        cx,cy=W/2,H/2
        for r,c in((.44,c2),(.39,c1),(.36,c3),(.27,bg),(.23,c1),(.19,c2),(.09,c1)):
            a,b=r*(C-A),r*(D-B); d.polygon([(cx,cy-b),(cx+a*.55,cy-b*.55),(cx+a,cy),(cx+a*.55,cy+b*.55),(cx,cy+b),(cx-a*.55,cy+b*.55),(cx-a,cy),(cx-a*.55,cy-b*.55)],fill=c)
        for sx in(-1,1):
            for sy in(-1,1):
                for t in range(3): x=cx+sx*(C-A)*(.44-.07*t); y=cy+sy*(D-B)*(.44-.07*t); s=17-3*t; d.polygon([(x,y-s),(x+s,y),(x,y+s),(x-s,y)],fill=c1 if t%2==0 else c2)
    else:           # 줄무늬
        y=B; k=0; seq=[(c2,26),(c1,8),(bg,40),(c3,18),(c1,8),(bg,30)]
        while y<D: c,h=seq[k%6]; d.rectangle([A,y,C,min(D,y+h)],fill=c); y+=h; k+=1
        for j in range(int((D-B)/130)):
            yy=B+54+j*130
            for i in range(int((C-A)/40)): x=A+20+i*40; d.polygon([(x-13,yy),(x,yy-13),(x+13,yy),(x,yy+13)],fill=c1)
    a=np.asarray(im.filter(ImageFilter.GaussianBlur(1.3))).astype(float)/255; rng=np.random.default_rng(3)
    big=np.asarray(Image.fromarray((rng.random((9,9))*255).astype('uint8')).resize((W,H),Image.BICUBIC)).astype(float)/255
    a*=(.84+.24*rng.random((H,W,1)))*(.94+.08*np.sin(np.arange(H)*1.3)[:,None,None])*(.88+.2*big[:,:,None]); sv(a,f,90)
cr=(214,192,150)
kilim('tx/rug0.jpg',900,1050,(126,44,34),cr,(44,54,74),(158,84,48),1)   # 벽난로 앞
kilim('tx/rug1.jpg',1100,794,(206,186,150),(122,72,48),(166,104,66),(92,104,92),0)  # 캣타워 코너
kilim('tx/rug2.jpg',1000,654,(168,120,70),cr,(62,78,96),(122,58,42),2)  # 소파
kilim('tx/rug3.jpg',900,960,(72,30,30),(196,152,76),(32,36,52),(112,46,38),1)  # 비밀 서재
kilim('tx/rug4.jpg',1100,582,(66,84,104),cr,(128,62,46),(92,112,128),0)  # 다락 1
kilim('tx/rug5.jpg',900,654,(150,82,54),cr,(70,84,76),(176,126,76),2)  # 다락 2
kilim('tx/rug6.jpg',1200,860,(112,40,34),cr,(40,50,66),(148,92,54),0)  # 긴 책상
kilim('tx/rug7.jpg',1400,980,(42,58,74),cr,(134,54,42),(164,112,66),1)   # 가운데 평대 아래 큰 깔개
kilim('tx/rug8.jpg',1500,440,(150,116,78),(222,204,168),(110,58,42),(74,84,80),2)   # 동쪽 문 안 긴 깔개
im=Image.new('RGB',(1024,1024),(206,190,158)); d=ImageDraw.Draw(im)
for r,c in((506,(96,62,44)),(486,(206,190,158)),(470,(66,86,92)),(420,(206,190,158)),(404,(150,82,54)),(384,(206,190,158)),(250,(66,86,92)),(236,(206,190,158)),(120,(150,82,54)),(104,(206,190,158)),(60,(66,86,92))): d.ellipse([512-r,512-r,512+r,512+r],fill=c)
import math
for n,r0,s,c in((40,445,20,(222,206,172)),(24,318,34,(150,82,54)),(24,318,16,(222,206,172)),(14,178,26,(66,86,92))):
    for i in range(n):
        a=i/n*6.2832; x,y=512+r0*math.cos(a),512+r0*math.sin(a); u,v=(math.cos(a),math.sin(a)),(-math.sin(a),math.cos(a)); d.polygon([(x+u[0]*s,y+u[1]*s),(x+v[0]*s*.7,y+v[1]*s*.7),(x-u[0]*s,y-u[1]*s),(x-v[0]*s*.7,y-v[1]*s*.7)],fill=c)
a=np.asarray(im.filter(ImageFilter.GaussianBlur(1.3))).astype(float)/255; rng=np.random.default_rng(5); yy,xx=np.mgrid[0:1024,0:1024]; rr=np.hypot(xx-512,yy-512); a*=(.86+.2*rng.random((1024,1024,1)))*(.94+.08*np.sin(rr*1.2)[:,:,None]); sv(a,'tx/rug9.jpg',90)
sv(o*np.array((.80,.65,.46)),'tx/t_ply.jpg')
f=load('../bl/ph2/wood_floor_diff_2k.jpg'); g=f.mean(2,keepdims=True); m=f.mean((0,1),keepdims=True); f=m+(f-m)*1.35; sv(f*np.array((1.0,.97,.92)),'tx/wood_floor_diff_2k.jpg')
S=[Image.open(f'tx/rug{i}.jpg').resize((300,300)) for i in range(10)]; oo=Image.new('RGB',(3000,300)); [oo.paste(s,(300*i,0)) for i,s in enumerate(S)]; oo.save('rugs.png')
