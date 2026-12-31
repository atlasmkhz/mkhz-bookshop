const {chromium}=require('playwright');const fs=require('fs');const R='/home/user/mkhz-bookshop/js/';
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:500,height:300}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/\/js\/(furniture|cabin|shelves|main)\.js/,r=>{const f=r.request().url().match(/js\/(\w+)\.js/)[1];let s=fs.readFileSync(R+f+'.js','utf8');
 s=s.replace(/^(export )?function (armchair|cushion|beanbag|stool|bench|floorLamp|deskLamp|rug|lowTable|chair|stairZ|pendant|plant|catalogBoard|loftCatalog|toolCart|logBasket|toyBasket|storeStand|supportStand|readingTent|bookcase|displayTable|endSign|signBoard|swingDoor|windowFrame|frontDoor|namePlate|secretStudy|shelfLabel|clubRoom|buildRooftop)\((.*)\) \{$/gm,(m,e,n,a)=>m+` (window.REC ||= []).push(['${n}', ...[...arguments].map(v => { if (v && v.isObject3D) return v.isScene ? 'SCENE' : (v.uuid.slice(0,6)); if (v && v.seats && v.obstacles) return 'ROOM'; try { return JSON.parse(JSON.stringify(v, (k, q) => (q && q.isObject3D) || k === 'books' || k==='rowSpec' || k==='mat' ? undefined : q)); } catch { return null; } })]);`);
 if(f==='shelves') s+='\nwindow.BK={real,fillers};';
 if(f==='main') s=s.replace('buildForest(scene, room, program);','window.CAB=scene.children.slice(); buildForest(scene, room, program);');
 r.fulfill({contentType:'text/javascript',body:s});});
await p.goto('http://localhost:8790/');await p.waitForFunction(()=>window.shop&&window.BK,null,{timeout:90000});
const d=await p.evaluate(()=>{const room=window.shop.room||null;return {rec:REC,real:BK.real.map(r=>[r.book.id,[...r.matrix.elements].map(v=>+v.toFixed(4)),r.w,r.h,r.d,!!r.host]),fill:BK.fillers.length,nCab:CAB.length,shop:Object.keys(shop)}});
fs.writeFileSync('rec.json',JSON.stringify(d));console.log(d.rec.length,d.real.length,d.fill,d.nCab,d.shop.join(' '));
const c={};d.rec.forEach(r=>c[r[0]]=(c[r[0]]||0)+1);console.log(JSON.stringify(c));
await b.close()})()
