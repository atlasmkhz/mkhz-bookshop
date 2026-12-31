const {chromium}=require('playwright');const fs=require('fs');const R='/home/user/mkhz-bookshop/js/';
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:300,height:200}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/\/js\/main\.js/,r=>{let s=fs.readFileSync(R+'main.js','utf8').replace('buildForest(scene, room, program);',`
 scene.updateMatrixWorld(true); { const out=[],rest={}; const doorSet=new Set(); for(const d of room.doors) for(const k of Object.values(d)) if(k&&k.isObject3D) doorSet.add(k); window.DK=room.doors.map(d=>Object.keys(d));
 const v=new THREE.Vector3(),bx=new THREE.Box3();
 scene.traverse(o=>{ if(!o.isMesh||!o.geometry||(o.material&&o.material.visible===false)) return; bx.setFromObject(o); bx.getCenter(v); if(v.x<-16.4||v.x>8.4||v.z<-10.4||v.z>10.4||v.y>5.65) return;
  let prod=null,door=false,chain=[]; for(let q=o;q;q=q.parent){ if(q.userData.product) prod=q.userData.product; if(doorSet.has(q)) door=true; if(q.name) chain.push(q.name);} 
  const g=o.geometry,m=Array.isArray(o.material)?o.material[0]:o.material, text=m.map&&m.map.isCanvasTexture&&g.type==='PlaneGeometry'; const s=bx.getSize(new THREE.Vector3());
  const cls=prod?'prod':door?'door':o.userData.bookId?'cover':text?'text':m.transparent?'transp':'rest';
  const key=[cls,g.type,m.color?'#'+m.color.getHexString():'',m.map?'map':'',s.toArray().map(q=>q.toFixed(2)).join('x'),v.toArray().map(q=>q.toFixed(1)).join(',')].join(' ');
  (rest[cls]||=[]).push(key+(Object.keys(o.userData).length?' '+Object.keys(o.userData).join('/'):''));
  if(cls==='prod'||cls==='door'){ const P=g.attributes.position,I=g.index; const a=[]; const n=I?I.count:P.count; for(let i=0;i<n;i++){ v.fromBufferAttribute(P,I?I.getX(i):i).applyMatrix4(o.matrixWorld); a.push(+v.x.toFixed(3),+v.y.toFixed(3),+v.z.toFixed(3)); } if(m.transparent!==true) out.push([cls,a]); }
 }); window.OCC=out; window.REST=rest; }
 buildForest(scene, room, program);`);r.fulfill({contentType:'text/javascript',body:s});});
await p.goto('http://localhost:8790/');await p.waitForFunction(()=>window.shop&&window.OCC,null,{timeout:90000});
const d=await p.evaluate(()=>({o:OCC,r:REST,dk:DK}));fs.writeFileSync('occ.json',JSON.stringify(d.o));fs.writeFileSync('rest.txt',Object.entries(d.r).map(([k,v])=>v.join('\n')).join('\n'));console.log(JSON.stringify(d.dk),Object.entries(d.r).map(([k,v])=>k+':'+v.length).join(' '),d.o.reduce((s,q)=>s+q[1].length/9,0));await b.close()})()
