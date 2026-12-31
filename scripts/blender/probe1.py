import numpy as np,json
m=json.load(open('probe.json')); nx,ny,nz=m['n']; bad=np.load('probe_bad.npy').reshape(nz,ny,nx); meta=json.load(open('meta.json')); out=[]; meta['pg']={}
for g in 'FND':
    a=np.maximum(np.load(f'pg_{g}.npy'),0).reshape(nz,ny,nx,6,3); a=np.minimum(a,np.percentile(a,99.9)); v=a.mean(3); ok=~bad
    for _ in range(12):
        if ok.all(): break
        s=np.zeros_like(v); w=np.zeros(ok.shape)
        for ax in range(3):
            for d in(-1,1):
                r=np.roll(v,d,ax); o=np.roll(ok,d,ax).copy(); ix=[slice(None)]*3; ix[ax]=0 if d==1 else -1; o[tuple(ix)]=False
                if ax==1:   # 다락 바닥 위아래는 섞지 않는다
                    y=[slice(None)]*3; y[1]=6 if d==1 else 5; o[tuple(y)]=False
                s+=r*o[...,None]; w+=o
        n=(~ok)&(w>0); v[n]=s[n]/w[n][:,None]; ok|=n
    s=float(np.percentile(v.max(-1),99.8)); meta['pg'][g]=s; out.append((np.sqrt(np.clip(v/s,0,1))*255+.5).astype('u1')); print(g,s,v.mean((0,1,2)))
rgba=[np.concatenate([o,np.full(o.shape[:3]+(1,),255,'u1')],-1) for o in out]; open('out/probe.bin','wb').write(b''.join(r.tobytes() for r in rgba)); meta['probe']=m; json.dump(meta,open('meta.json','w'))
