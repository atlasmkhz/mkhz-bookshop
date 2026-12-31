import sys,json,ctypes,numpy as np,glob,os
from PIL import Image
import oidn
L=[l for l in glob.glob('v/lib/python3.13/site-packages/oidn/lib.linux.x64/libOpenImageDenoise.so*')]; lib=ctypes.CDLL(sorted(L)[0])
try: hd=lib.oidnSetFilterBool
except AttributeError: hd=lib.oidnSetFilter1b
hd.argtypes=[ctypes.c_void_p,ctypes.c_char_p,ctypes.c_bool]
N=int(sys.argv[1]); meta={}
def fill(o,e):   # 빈 틈을 옆 색으로 메워 이음새에 검은 줄이 안 생기게
    e=e.copy()
    for _ in range(6):
        w=(~e).astype('f4'); a=np.zeros_like(o); c=np.zeros_like(w)
        for ax,sh in((0,1),(0,-1),(1,1),(1,-1)): a+=np.roll(o*w[:,:,None],sh,ax); c+=np.roll(w,sh,ax)
        k=e&(c>0); o[k]=a[k]/c[k][:,None]; e[k]=False
    return o
d=oidn.NewDevice(); oidn.CommitDevice(d)
for g in 'FND':
    a=np.ascontiguousarray(np.load(f'lm_{g}_{N}.npy').astype('f4')); a=np.minimum(a,np.percentile(a,99.97)); o=np.zeros_like(a); f=oidn.NewFilter(d,'RTLightmap'); oidn.SetSharedFilterImage(f,'color',a,oidn.FORMAT_FLOAT3,N,N); oidn.SetSharedFilterImage(f,'output',o,oidn.FORMAT_FLOAT3,N,N); oidn.CommitFilter(f); oidn.ExecuteFilter(f); e=oidn.GetDeviceError(d); print(g,'denoise',e,o.mean(),a.mean())
    if not(o.mean()>0): o=a
    empty=a.max(2)<=0; o[empty]=0; s=float(np.percentile(o[~empty].max(1),99.8)); o=fill(o,empty); meta[g]=s; x=np.clip(o/s,0,1); x=np.where(x<=.0031308,x*12.92,1.055*x**(1/2.4)-.055); im=Image.fromarray((x*255+.5).astype('uint8'))
    im.save(f'out/lm{g}-hi.webp',quality=90,method=4); im.resize((min(N,2048),)*2,Image.LANCZOS).save(f'out/lm{g}-lo.webp',quality=84,method=4)
json.dump(meta,open('out/lm.json','w')); print(meta,[ (f,os.path.getsize(f)) for f in glob.glob('out/lm*')])
