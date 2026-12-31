// 옛 1층과 새 1층에서 같은 카메라 · 같은 화면 자리를 눌렀을 때 같은 것이 눌리는지
const {chromium}=require('playwright');const fs=require('fs');const next=process.argv[2]==='1',q=process.argv[3]||'hi';
const VW=[[-11.4,0,4.6,1.9,.28,5.2],[-6,0,-3.4,.15,.25,6],[2.6,0,-3.4,.05,.3,6.5],[4.4,0,3.4,-2.6,.36,6.5],[-9.2,0,7.2,3.34,.3,5],[-14,0,7.6,1.3,.5,4.5],[-8,2.7,-6.6,.3,.35,5],[-4,0,2,.6,.6,14],[-13.7,0,-7,.0,.3,3]];
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:480,height:300}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://localhost:8790/?look=plain&q=${q}${next?'&next=1':''}`);await p.waitForFunction(()=>window.shop&&(!location.search.includes('next=1')||window.shop.next),null,{timeout:150000});
await p.evaluate(()=>localStorage.setItem('guide','"off"'));await p.fill('input[type=text], #nameInput, #name','손님');await p.evaluate(()=>[...document.querySelectorAll('button')].find(x=>/들어가기/.test(x.textContent)).click());await p.waitForFunction(()=>window.shop.me.entered,null,{timeout:60000});
const out=[];
for(const v of VW){await p.evaluate(v=>{const s=window.shop;s.me.pos.set(v[0],v[1],v[2]);s.cam.target.set(v[0],v[1]+.6,v[2]);s.cam.yaw=v[3];s.cam.pitch=v[4];s.cam.dist=v[5];},v);await p.waitForTimeout(6000);
out.push(await p.evaluate(v=>{const s=window.shop,c=s.camera;for(const w of s.room.walls){w.opacity=Math.round(w.opacity);w.group.scale.y=Math.max(.001,w.opacity);w.group.visible=w.opacity>.02;}
const d=v[5]*.9,cp=Math.cos(v[4]);c.position.set(v[0]+Math.sin(v[3])*cp*d,v[1]+1+Math.sin(v[4])*d,v[2]+Math.cos(v[3])*cp*d);c.lookAt(v[0],v[1]+.8,v[2]);c.updateMatrixWorld(true);s.scene.updateMatrixWorld(true);
s.me.avatar.root.visible=false;const r=[];for(let y=0;y<14;y++)for(let x=0;x<22;x++){const h=s.pick(480*(x+.5)/22,300*(y+.5)/14);r.push(h?[h.kind,h.id||h.field||h.key||h.slot||'',...(h.point?h.point.toArray().map(k=>+k.toFixed(2)):[])]:null);}return r;},v));}
fs.writeFileSync(`picks_${next?q:'old'}.json`,JSON.stringify(out));await b.close()})()
