// 새 1층 (시험판, 주소 끝에 ?next=1 을 붙였을 때만)
// - 블렌더로 지은 서점 안 모형(models/next/)을 옛 안쪽 물건 자리에 덮어 보여 준다. 자리 · 장애물 · 누르기 · 채팅은 옛 물건이 그대로 맡고,
//   옛 물건은 카메라에만 안 보이는 층(HIDE)으로 옮긴다 → 눌리기는 하고 그려지지는 않음.
// - 빛은 블렌더에서 미리 계산해 둔 것(빛 지도 · 꼭짓점 빛 · 공간 빛 격자) 세 벌: F 불 · N 등(밤) · D 낮. 화면에선 세기만 섞는다.
// - 움직이는 것(손님 · 고양이 · 문 · 캣타워)은 공간 빛 격자에서 제자리의 빛을 읽는다.
// - 메시지 0건. 모형을 못 받으면 옛 모습 그대로 둔다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { M, IS_MOBILE } from './kit.js';
import { CABIN } from './nav.js';
import { shelfParts } from './shelves.js';

export const HIDE = 5;
const BASE = './models/next/';
const Q = new URLSearchParams(location.search).get('q');
const HI = Q ? Q === 'hi' : !IS_MOBILE && !(navigator.deviceMemory < 8);   // 휴대폰 · 기억 용량이 작은 PC 는 가벼운 판
const H = CABIN.H;
const black3 = () => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; };
const U = {
  nxT: { value: 0 }, nxW: { value: new THREE.Vector3(1, 1, 0) }, nxOn: { value: 0 },
  pgF: { value: black3() }, pgN: { value: black3() }, pgD: { value: black3() },
  pgS: { value: new THREE.Vector3(1, 1, 1) }, pgMin: { value: new THREE.Vector3() }, pgMax: { value: new THREE.Vector3(1, 1, 1) }, pgCell: { value: new THREE.Vector3(1, 1, 1) },
};
const BOX = `const vec3 CB0 = vec3( ${CABIN.minX.toFixed(2)}, 0., ${CABIN.minZ.toFixed(2)} ), CB1 = vec3( ${CABIN.maxX.toFixed(2)}, ${H.toFixed(2)}, ${CABIN.maxZ.toFixed(2)} );`;
const COOL = 'vec3 nxCool( vec3 c ){ return mix( vec3( dot( c, vec3( .42, .42, .16 ) ) ), c, .58 ); }';
const PROBE = `${COOL} uniform highp sampler3D pgF, pgN, pgD; uniform vec3 nxW, pgS, pgMin, pgMax, pgCell; uniform float nxOn; ${BOX}
  vec3 nxProbe( vec3 p, vec3 n ){
    vec3 q = p + n * .42; q.y = p.y < 2.62 ? min( q.y, 2.5 ) : max( q.y, 2.96 );
    vec3 u = ( ( q - pgMin ) / ( pgMax - pgMin ) * ( pgCell - 1. ) + .5 ) / pgCell;
    vec3 f = texture( pgF, u ).rgb, l = texture( pgN, u ).rgb, d = texture( pgD, u ).rgb;
    return f * f * pgS.x * nxW.x + nxCool( l * l * pgS.y ) * nxW.y + d * d * pgS.z * nxW.z;
  }
  float nxInside( vec3 p ){ vec3 a = p - CB0 + .06, b = CB1 + .06 - p; vec3 k = min( a, b ); return nxOn * smoothstep( 0., .12, min( k.x, min( k.y, k.z ) ) ); }`;

// 서점 안에 들어온 모든 보통 재질에 「공간 빛」을 입힌다 (제 onBeforeCompile 이 있는 바깥 풀 · 나무는 그대로)
export function prepareNext() {
  // 색 마무리: 필름처럼 눌러 주는 AgX + 대비 · 채도 (견본과 같은 식)
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ){ vec3 c = AgXToneMapping( color ); c = pow( max( c, 0. ), vec3( 1. / 2.2 ) );
      c = mix( c, c * c * ( 3. - 2. * c ), .55 ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, 1.20 ); return pow( clamp( c, 0., 1. ), vec3( 2.2 ) ); }`);
  THREE.MeshStandardMaterial.prototype.onBeforeCompile = function (s) {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNx;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 nw = vec4( transformed, 1. );
      #ifdef USE_INSTANCING
        nw = instanceMatrix * nw;
      #endif
        vNx = ( modelMatrix * nw ).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNx; ${PROBE}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float nxI = nxInside( vNx );
        if( nxI > 0. ){
          vec3 wn = inverseTransformDirection( normal, viewMatrix );
          vec3 e = nxProbe( vNx, wn ) * ( .86 + .22 * wn.y );
          vec3 V = normalize( vViewPosition ); float rim = pow( 1. - max( 0., dot( normal, V ) ), 4. );
          reflectedLight.directDiffuse = mix( reflectedLight.directDiffuse, e * ( diffuseColor.rgb + rim * .10 ), nxI );
          reflectedLight.indirectDiffuse *= 1. - nxI; reflectedLight.directSpecular *= 1. - nxI; reflectedLight.indirectSpecular *= 1. - nxI;
        }`);
  };
}

const load = (l, u) => new Promise((ok, no) => l.load(u, ok, undefined, no));
const get = (u, t) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r[t](); });

// 구운 빛으로만 밝히는 재질. lm = 빛 지도(uv1), 없으면 꼭짓점 빛(_bf · _bn · _bd)
function baked(m, env, lm, S) {
  const n = m.name || '';
  const shiny = HI || m.roughness < 0.65 || m.metalness > 0.3;   // 가벼운 판: 거친 천 · 돌 · 나무는 반사 계산을 건너뜀
  m.envMap = shiny ? env : null; m.envMapIntensity = 1;
  if (/glass|bulb$/i.test(n) && !/green/.test(n) && /glass/i.test(n)) { m.transparent = true; m.opacity = 0.2; m.depthWrite = false; m.roughness = 0.06; }
  if (/leaves|calathea|anthurium/i.test(n)) { m.alphaTest = 0.45; m.transparent = false; m.depthWrite = true; m.side = THREE.DoubleSide; }
  const glow = { 'S:shade': [1, 0.56, 0.25, 1.5, 0.25], 'S:bulb': [1, 0.55, 0.2, 5, 1.2], 'S:lampglow': [1, 0.66, 0.32, 5, 0.9], 'S:enamelin': [1, 0.62, 0.3, 0.7, 0.05], 'S:greenglass': [0.03, 0.42, 0.12, 0.28, 0.06], 'S:wax': [1, 0.4, 0.1, 0.25, 0], 'P:brass_candleholders_flame': [1, 0.6, 0.2, 5, 1.5] }[n];
  const g = glow ? glow : [0, 0, 0, 0, 0];
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { nG: { value: new THREE.Vector3(g[0], g[1], g[2]) }, nK: { value: new THREE.Vector2(g[3], g[4]) }, nS: { value: new THREE.Vector3(S.F, S.N, S.D) } });
    if (lm) Object.assign(s.uniforms, { lmF: { value: lm.F }, lmN: { value: lm.N }, lmD: { value: lm.D } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vNx; ${lm ? 'varying vec2 vLm; attribute vec2 lmuv;' : 'attribute vec3 _bf, _bn, _bd; varying vec3 vF, vN, vD;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvNx = ( modelMatrix * vec4( transformed, 1. ) ).xyz; ${lm ? 'vLm = lmuv;' : 'vF = _bf; vN = _bn; vD = _bd;'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vNx; ${COOL} uniform vec3 nG, nxW, nS; uniform vec2 nK; ${BOX} ${lm ? 'varying vec2 vLm; uniform sampler2D lmF, lmN, lmD;' : 'varying vec3 vF, vN, vD;'}`)
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace(/reflectVec = inverseTransformDirection\( reflectVec, viewMatrix \);/,
        `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
         { vec3 a = ( CB1 - vNx ) / reflectVec, b = ( CB0 - vNx ) / reflectVec, c = max( a, b ); reflectVec = vNx + reflectVec * max( .2, min( min( c.x, c.y ), c.z ) ) - vec3( -4.2, 1.9, 2.6 ); }`))
      .replace('#include <lights_fragment_begin>', '#undef RE_Direct\n#include <lights_fragment_begin>')
      .replace('#include <lights_fragment_maps>', `
        ${lm ? 'vec3 bf = texture2D( lmF, vLm ).rgb * nS.x, bn = texture2D( lmN, vLm ).rgb * nS.y, bd = vec3( 0. ); if( nxW.z > .002 ) bd = texture2D( lmD, vLm ).rgb * nS.z;' : 'vec3 bf = vF * vF * nS.x, bn = vN * vN * nS.y, bd = vD * vD * nS.z;'}
        bf *= 1. / ( 1. + max( bf.r, bf.g ) * .16 );
        vec3 bk = ( bf * nxW.x + nxCool( bn ) * nxW.y + bd * nxW.z ) * PI;
        bk += vec3( .105, .078, .058 ) * ( nxW.y + nxW.z * .6 ) * ( 1. - smoothstep( 0., .35, dot( bk, vec3( .4, .5, .1 ) ) ) );   // 벽이 접혀 보이는 뒷면이 새까맣지 않게
        irradiance = bk; iblIrradiance = vec3( 0. );
        #ifdef USE_ENVMAP
        radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
        radiance *= clamp( dot( bk, vec3( .3, .5, .2 ) ) * .34, .03, .9 ) * ( 1. + 1.6 * metalnessFactor );
        #endif
        `)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += nG * ( nK.x * min( 1., nxW.y ) + nK.y * min( 1., nxW.z ) );');
  };
  m.customProgramCacheKey = () => (lm ? 'nxL' : 'nxV');
  m.needsUpdate = true;
  return m;
}

// ---------- 옛 안쪽 물건 감추기 ----------
function hideOld(room, kids) {
  const bx = new THREE.Box3(), c = new THREE.Vector3(), keep = new Set(), woods = new Map(), beams = new Set(room.beams.map((b) => b.m));
  for (const w of room.walls) w.group.userData.nxWall = w;
  if (room.secretDoor) keep.add(room.secretDoor);
  const photo = photoWood();
  const swap = (o, dark, prod) => {   // 남는 나무 물건(문 · 캣타워 · 들보)은 사진 나뭇결로
    const one = (m) => {
      if (!m || !m.map || !m.isMeshStandardMaterial) return m;
      const kind = m === M.woodDark() ? (dark ? 'beam' : 'dark') : prod && (m === M.wood() || m === M.woodLight() || m === M.woodMid()) ? 'ply' : m === M.wood() || m === M.woodLight() || m === M.woodMid() ? 'oak' : null;
      if (!kind) return m;
      if (!woods.has(kind)) { const k = m.clone(); k.map = photo[kind]; k.color.set('#ffffff'); k.roughness = 0.6; woods.set(kind, k); }
      return woods.get(kind);
    };
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
  };
  const walk = (o, st) => {
    if (o.userData.product || keep.has(o)) st = { ...st, keep: true, prod: !!o.userData.product };
    if (o.userData.nxWall) st = { ...st, wall: o.userData.nxWall };
    if (o.userData.nxDoor) st = { ...st, keep: true };
    if (o.isSprite && st.fire) o.layers.set(HIDE);
    if (o.isMesh && o.geometry && !(o.material && o.material.visible === false)) {
      bx.setFromObject(o).getCenter(c);
      const inn = c.x > CABIN.minX - 0.4 && c.x < CABIN.maxX + 0.4 && c.z > CABIN.minZ - 0.4 && c.z < CABIN.maxZ + 0.4 && c.y < H + 0.05;
      if (inn) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        const text = m.map && m.map.isCanvasTexture && o.geometry.type === 'PlaneGeometry';
        let show = st.keep || beams.has(o) || text || o.userData.bookId || o.userData.nxKeep;
        if (st.wall && st.wall.isCabin) { const n = st.wall.normal, s = ((Math.abs(n.x) ? c.x : c.z) - st.wall.at) * (n.x + n.z); show = s > 0.08 || s < -0.3 || m.transparent; }
        if (show) { if (!(st.wall && st.wall.isCabin) && !text) swap(o, beams.has(o), st.prod); } else if (!beams.has(o)) { o.layers.set(HIDE); o.castShadow = false; }
      }
    }
    for (const k of o.children) walk(k, st);
  };
  for (const k of kids) if (k !== room.roof) walk(k, {});
}
let photoC = null;
function photoWood() {
  if (photoC) return photoC;
  const l = new THREE.TextureLoader();
  const t = (n) => { const x = l.load(`${BASE}${n}.webp`); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; return x; };
  return (photoC = { oak: t('wood-oak'), dark: t('wood-dark'), beam: t('wood-beam'), ply: t('wood-ply') });
}

// ---------- 책: 옛 책과 같은 자리 · 같은 순서(누르기도 같음)에 모양만 곱게 ----------
const CLOTH = [['#6e2a24', '#d8b46a'], ['#23385a', '#d9c08a'], ['#2c4a3a', '#d8bf80'], ['#8a5a2c', '#f0dfb4'], ['#4a2c4a', '#dcc090'], ['#b08a4e', '#4a2c1c'], ['#1f4a50', '#e0c58c'], ['#7a3c28', '#ecd3a0'], ['#3b3a3c', '#cfae70'], ['#c2b08a', '#5a3524'], ['#5c6440', '#ead9a8'], ['#983c34', '#f2dcae']];
const SW = 48, SH = 320;
function spineAtlas(real) {
  const cols = Math.floor(2048 / SW), rows = Math.ceil((real.length + 1) / cols), W = 2048, Hh = Math.min(4096, rows * SH), c = document.createElement('canvas');
  c.width = W; c.height = Hh;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const hash = (s) => { let h = 7; for (const k of String(s)) h = (h * 31 + k.charCodeAt(0)) >>> 0; return h; };
  const paint = () => {
    const g = c.getContext('2d');
    real.forEach((r, i) => {
      const x = (i % cols) * SW, y = Math.floor(i / cols) * SH, h = hash(r.book.id), [bg, ink] = CLOTH[h % CLOTH.length];
      g.save(); g.beginPath(); g.rect(x, y, SW, SH); g.clip();
      g.fillStyle = bg; g.fillRect(x, y, SW, SH);
      for (let k = 0; k < 150; k++) { g.fillStyle = k % 2 ? 'rgba(255,240,210,.05)' : 'rgba(0,0,0,.08)'; const q = (h * (k + 3) * 2654435761) >>> 0; g.fillRect(x + (q % SW), y + ((q >>> 8) % SH), 1 + (q >>> 20) % 3, 1 + (q >>> 24) % 7); }
      const e = g.createLinearGradient(x, 0, x + SW, 0); e.addColorStop(0, 'rgba(0,0,0,.42)'); e.addColorStop(0.22, 'rgba(0,0,0,0)'); e.addColorStop(0.45, 'rgba(255,240,215,.13)'); e.addColorStop(0.8, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.42)');
      g.fillStyle = ink; const st = h >>> 5 & 3;
      if (st !== 1) { g.fillRect(x + 4, y + 18, SW - 8, 2); g.fillRect(x + 4, y + 23, SW - 8, 1); g.fillRect(x + 4, y + SH - 22, SW - 8, 2); g.fillRect(x + 4, y + SH - 26, SW - 8, 1); }
      if (st === 1) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y + 30, SW, SH - 98); g.fillStyle = ink; g.fillRect(x, y + 29, SW, 1.5); g.fillRect(x, y + SH - 69, SW, 1.5); }
      if (st === 2) for (const yy of [44, SH - 48]) { g.beginPath(); g.moveTo(x + SW / 2, y + yy - 7); g.lineTo(x + SW / 2 + 6, y + yy); g.lineTo(x + SW / 2, y + yy + 7); g.lineTo(x + SW / 2 - 6, y + yy); g.fill(); }
      const top = st === 2 ? 62 : 36, len = SH - top - (st === 1 ? 76 : st === 2 ? 66 : 44);
      g.save(); g.translate(x + SW / 2, y + top); g.rotate(Math.PI / 2); g.textBaseline = 'middle'; g.fillStyle = ink;
      let s = r.book.title, fs = 27; do { g.font = `700 ${fs}px "Gowun Batang", serif`; fs -= 1; } while (g.measureText(s).width > len && fs > 17);
      while (g.measureText(s).width > len && s.length > 2) s = s.slice(0, -2) + '…';
      g.fillText(s, 0, 1); g.restore();
      g.fillStyle = e; g.fillRect(x, y, SW, SH); g.restore();
    });
    t.needsUpdate = true;
  };
  paint(); document.fonts?.ready.then(paint);
  return { t, uv: (i, u, v) => [((i % cols) + 0.03 + u * 0.94) * SW / W, 1 - (Math.floor(i / cols) + 0.01 + (1 - v) * 0.98) * SH / Hh] };
}
// 책 한 권: 둥근 책등(세로 조각 여럿) + 겉장 두 장 + 속지
function bookGeo(w, h, d, seg, tilt) {
  const P = [], N = [], T = [], K = [];   // K: 0 책등 1 겉장 2 속지
  const t = Math.min(0.0035, w * 0.12), r = Math.min(w * 0.28, 0.012), y0 = -h / 2, y1 = h / 2, z1 = d / 2, z0 = -d / 2;
  const quad = (a, b, c, e, n, k, uv) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...[a, b, c, e][i]); N.push(...(Array.isArray(n[0]) ? n[i] : n)); T.push(...(uv || [[0, 0], [1, 0], [1, 1], [0, 1]])[i]); K.push(k); } };
  for (let i = 0; i < seg; i++) {
    const a = i / seg, b = (i + 1) / seg, f = (u) => [(u - 0.5) * w, z1 - r + r * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 2.4)))], [xa, za] = f(a), [xb, zb] = f(b), na = new THREE.Vector3((a - 0.5) * 1.5, 0, 0.8).normalize().toArray(), nb = new THREE.Vector3((b - 0.5) * 1.5, 0, 0.8).normalize().toArray();
    quad([xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za], [na, nb, nb, na], 0, [[a, 0], [b, 0], [b, 1], [a, 1]]);
    quad([xa, y1, za], [xb, y1, zb], [xb, y1, z1 - r - t], [xa, y1, z1 - r - t], [0, 1, 0], 1);
  }
  const zc = z1 - r * 0.4;
  for (const s of [-1, 1]) {
    const x = s * w / 2, xi = s * (w / 2 - t);
    const o = s > 0 ? [[x, y0, zc], [x, y0, z0], [x, y1, z0], [x, y1, zc]] : [[x, y0, z0], [x, y0, zc], [x, y1, zc], [x, y1, z0]];
    quad(...o, [s, 0, 0], 1);
    const [l, rr] = s > 0 ? [xi, x] : [x, xi]; quad([l, y1, zc], [rr, y1, zc], [rr, y1, z0], [l, y1, z0], [0, 1, 0], 1);
  }
  const yp = y1 - 0.005; quad([-w / 2 + t, yp, z1 - r - t], [w / 2 - t, yp, z1 - r - t], [w / 2 - t, yp, z0], [-w / 2 + t, yp, z0], [0, 1, 0], 2);
  if (tilt) { const c = Math.cos(tilt), s = Math.sin(tilt); for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1] - y0; P[i] = x * c + y * s; P[i + 1] = y0 + y * c - x * s + Math.abs(s) * w / 2; } }
  return { P, N, T, K };
}
function buildBooks(rows, env, lm, S) {
  const { real, fillers } = shelfParts(), A = spineAtlas(real), hosts = new Map(), v = new THREE.Vector3(), nn = new THREE.Vector3(), m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), col = new THREE.Color();
  const R = rows.map((q) => ({ q, c: new THREE.Vector3(...q.c), n: new THREE.Vector3(...q.n), u: new THREE.Vector3(...q.u) }));
  const lightUv = (p, r) => { v.copy(p).sub(r.c); const a = THREE.MathUtils.clamp(v.dot(r.u) / r.q.w + 0.5, 0.01, 0.99), back = -v.dot(r.n), y = v.y / r.q.h, f = r.q.f, t = r.q.t;
    const L = back > 0.03 && y > 0.8 ? t : f, b = L === t ? THREE.MathUtils.clamp((back - 0.012) / r.q.d, 0.05, 0.95) : THREE.MathUtils.clamp(y, 0.03, 0.97);
    return [(L[0] * (1 - a) + L[2] * a) * (1 - b) + (L[6] * (1 - a) + L[4] * a) * b, (L[1] * (1 - a) + L[3] * a) * (1 - b) + (L[7] * (1 - a) + L[5] * a) * b]; };
  const near = (p, fw) => { let best = null, bd = 0.6; for (const r of R) { if (r.n.dot(fw) < 0.7) continue; v.copy(p).sub(r.c); const a = Math.max(0, Math.abs(v.dot(r.u)) - r.q.w / 2), e = a + Math.abs(v.dot(r.n) + 0.1) + Math.abs(v.y - r.q.h / 2); if (e < bd) { bd = e; best = r; } } return best; };
  const put = (o, isReal, i) => {
    const kind = isReal ? 'real' : 'fill', key = o.host || null; if (!hosts.has(key)) hosts.set(key, {});
    let w = o.w, h = o.h, d = o.d; const mat = o.matrix.clone(); let c3 = null;
    if (!isReal) { const s = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion(); mat.decompose(p, q, s); w = s.x; h = s.y; d = s.z; mat.compose(p, q, s.set(1, 1, 1)); }
    const p0 = new THREE.Vector3().setFromMatrixPosition(mat), fw = new THREE.Vector3().setFromMatrixColumn(mat, 2), row = near(p0, fw), k = row ? kind : kind + 'P', set = hosts.get(key);
    const B = (set[k] ||= { P: [], N: [], T: [], L: [], C: [] });
    const hsh = Math.abs(Math.sin(p0.x * 127.1 + p0.y * 311.7 + p0.z * 74.7) * 43758.5453) % 1;
    if (!isReal) { const [a, b] = CLOTH[Math.floor(hsh * 997) % CLOTH.length]; c3 = col.set(hsh > 0.85 ? b : a).clone().multiplyScalar(0.75 + 0.5 * ((hsh * 13) % 1)); }
    const g = bookGeo(w, h, d, HI ? (isReal ? 6 : 4) : (isReal ? 3 : 2), 0); m4.copy(mat); if (key) { key.updateMatrixWorld(true); }
    const inv = key ? new THREE.Matrix4().copy(key.matrixWorld).invert() : null, setback = isReal ? 0 : -hsh * 0.018;
    n3.getNormalMatrix(mat);
    for (let j = 0; j < g.K.length; j++) {
      v.set(g.P[j * 3], g.P[j * 3 + 1], g.P[j * 3 + 2] + setback).applyMatrix4(mat); const wp = v.clone(), kk = g.K[j];
      B.L.push(...(row ? lightUv(wp, row) : [0, 0])); if (inv) wp.applyMatrix4(inv); B.P.push(wp.x, wp.y, wp.z);
      nn.set(g.N[j * 3], g.N[j * 3 + 1], g.N[j * 3 + 2]).applyMatrix3(n3).normalize(); B.N.push(nn.x, nn.y, nn.z);
      if (isReal) B.T.push(...(kk === 0 ? A.uv(i, g.T[j * 2], g.T[j * 2 + 1]) : A.uv(i, 0.3, 0.985)));
      if (kk === 2) B.C.push(1.0, 0.86, 0.62); else if (isReal) B.C.push(1, 1, 1); else B.C.push(c3.r, c3.g, c3.b);
      if (isReal && kk === 2) { const z = A.uv(real.length, 0.5, 0.5); B.T[B.T.length - 2] = z[0]; B.T[B.T.length - 1] = z[1]; }
    }
  };
  real.forEach((r, i) => put(r, true, i)); fillers.forEach((f, i) => put(f, false, i));
  { const cv = A.t.image, g = cv.getContext('2d'), i = real.length, cols = Math.floor(2048 / SW); g.fillStyle = '#e8d8b4'; g.fillRect((i % cols) * SW, Math.floor(i / cols) * SH, SW, SH); }
  const out = [];
  for (const [host, set] of hosts) for (const [k, B] of Object.entries(set)) {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s));
    f('position', B.P, 3); f('normal', B.N, 3); f('lmuv', B.L, 2); f('color', B.C, 3); if (B.T.length) f('uv', B.T, 2);
    const m = new THREE.MeshStandardMaterial({ map: B.T.length ? A.t : null, vertexColors: true, roughness: 0.62 }); m.name = 'book';
    const me = new THREE.Mesh(g, k.endsWith('P') ? m : baked(m, env, lm, S));
    me.userData.noHit = true; me.raycast = () => {};   // 누르기는 같은 자리의 옛 책이 받는다
    out.push([host, me]);
  }
  return out;
}

// ---------- 벽난로 불 · 창으로 드는 햇살 · 발밑 그늘 ----------
const NOISE = `float h1( vec2 p ){ return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float vn( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h1( i ), h1( i + vec2( 1, 0 ) ), f.x ), mix( h1( i + vec2( 0, 1 ) ), h1( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float fbm( vec2 p ){ return vn( p ) * .55 + vn( p * 2.1 + 7. ) * .28 + vn( p * 4.3 + 3. ) * .17; }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
function makeFire() {
  const g = new THREE.Group(), lv = { value: 1 };
  g.position.set(CABIN.minX, 0, 3.7);
  [[0.52, 0.22, 0.02, 0.80, 0.62, 0], [0.62, 0.19, -0.02, 0.62, 0.44, 5]].forEach(([x, y, z, w, h, sd]) => {
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
    const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { t: U.nxT, lv, sd: { value: sd } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
      fragmentShader: `uniform float t, sd, lv; varying vec2 u; ${NOISE}
        void main(){ float x = ( u.x - .5 ) * 2., y = u.y / clamp( .62 + lv * .42, .7, 1.05 ); float a = t * 1.15 + sd;
          float w = ( fbm( vec2( x * 2.2 + sd, y * 1.8 - a * 1.25 ) ) - .5 ) * ( .25 + y * .95 ); float X = x + w;
          float tong = .50 + .34 * vn( vec2( X * 3.1 + sd * 3., a * .55 ) ) + .22 * vn( vec2( X * 6.7 + sd, a * 1.1 ) ); float env = pow( max( 0., 1. - X * X * 1.12 ), .75 );
          float n = fbm( vec2( X * 4.6 + sd, y * 2.6 - a * 2.1 ) ); float d = env * tong - y * .92 + ( n - .5 ) * .52 * ( .35 + y );
          float k = smoothstep( .0, .30, d ) * smoothstep( 0., .07, u.y ) * smoothstep( 1., .72, u.y + abs( x ) * .1 ); float hot = smoothstep( .16, .62, d + n * .12 );
          vec3 c = mix( vec3( 1., .16, .015 ), vec3( 1., .47, .08 ), smoothstep( .0, .5, k ) ); c = mix( c, vec3( 1., .80, .36 ), hot );
          gl_FragColor = vec4( c * k * ( .9 + .9 * hot ), 1. ); ${OUT} }` }));
    o.position.set(x, y, z); o.renderOrder = 5; o.userData.noHit = true; o.userData.sway = 1; g.add(o);
  });
  const n = HI ? 40 : 18, p = new Float32Array(n * 3).map(() => Math.random()), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const sp = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: { t: U.nxT, lv, px: { value: innerHeight * (HI ? 1 : 1.3) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float t, px, lv; varying float a; void main(){ float k = fract( t * ( .22 + position.z * .3 ) + position.y ); vec3 p = vec3( .55 + position.z * .2, .3 + k * ( .4 + lv * .3 ), ( position.x - .5 ) * .5 + sin( t * 3. + position.y * 40. ) * .03 * k ); a = ( 1. - k ) * step( .8 - lv * .5, position.z + position.y * .6 ); vec4 v = modelViewMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * v; gl_PointSize = max( 1., px * .02 / -v.z ); }`,
    fragmentShader: `varying float a; void main(){ float d = length( gl_PointCoord - .5 ); gl_FragColor = vec4( vec3( 1., .42, .10 ) * 3. * a * smoothstep( .5, .1, d ), 1. ); ${OUT} }` }));
  sp.frustumCulled = false; sp.userData.noHit = true; g.add(sp);
  g.userData.update = (cam, level) => { lv.value = level; for (const o of g.children) if (o.userData.sway) o.rotation.y = Math.PI / 2 + THREE.MathUtils.clamp(Math.atan2(cam.x - CABIN.minX - 0.6, cam.z - 3.7) - Math.PI / 2, -0.9, 0.9) * 0.8; };
  return g;
}
const SD = [-0.66, -0.52, -0.54];   // 햇살이 나아가는 쪽 (남동쪽에서)
function makeBeams() {
  const wins = [['x', 8, -8.4, -5.4, 0.85, 2.5], ['x', 8, 1.6, 3.9, 1.5, 2.5], ['x', 8, 5.0, 6.6, 1.0, 2.5], ['z', 10, -6.2, -3.4, 1.3, 2.6], ['z', 10, 2.6, 5.2, 1.9, 2.9]];
  const P = [], K = [], n = HI ? 7 : 3;
  for (const [ax, at, a0, a1, y0, y1] of wins) for (let i = 0; i < n; i++) {   // 창에서 뻗는 얇은 판 여러 장 → 겹쳐서 기둥처럼
    const f = (i + 0.5) / n, a = a0 + (a1 - a0) * f, c = [[y0], [y1]].map(([y]) => (ax === 'x' ? [at - 0.1, y, a] : [a, y, at - 0.1])), L = 3.4;
    const far = c.map((p) => p.map((v, j) => v + SD[j] * L)), q = [c[0], far[0], far[1], c[1]], kk = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...q[j]); K.push(...kk[j]); }
    const yy = y0 + (y1 - y0) * f, d = [a0, a1].map((s) => (ax === 'x' ? [at - 0.1, yy, s] : [s, yy, at - 0.1])), e = d.map((p) => p.map((v, j) => v + SD[j] * L)), r = [d[0], e[0], e[1], d[1]];
    for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...r[j]); K.push(...kk[j]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(K, 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { w: U.nxW, t: U.nxT, k: { value: 0.16 / n } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 u; varying vec3 p; void main(){ u = uv; p = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1. ); }',
    fragmentShader: `uniform vec3 w; uniform float t, k; varying vec2 u; varying vec3 p; ${NOISE} void main(){ if( p.y < .02 ) discard; float e = smoothstep( 0., .16, u.y ) * smoothstep( 1., .84, u.y ); float du = .75 + .5 * vn( p.xy * 1.6 + t * .06 );
      gl_FragColor = vec4( vec3( 1., .82, .58 ) * e * pow( 1. - u.x, 1.4 ) * smoothstep( 0., .03, u.x ) * du * k * w.z, 1. ); ${OUT} }` }));
  m.frustumCulled = false; m.renderOrder = 8; m.userData.noHit = true; return m;
}
function makeBlobs(n = 48) {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 u; void main(){ u = uv - .5; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec2 u; void main(){ float d = length( u ) * 2.; gl_FragColor = vec4( .03, .015, .01, .80 * pow( max( 0., 1. - d ), 1.3 ) ); }' }), n);
  m.count = 0; m.frustumCulled = false; m.renderOrder = 2; m.userData.noHit = true; return m;
}

// ---------- 끼워 넣기 ----------
export async function installNext({ scene, room, renderer, camera, raycaster, shelfBooks, cabinKids, bodies }) {
  const q = HI ? 'hi' : 'lo';
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
  const tl = new THREE.TextureLoader();
  const [glb, meta, rows, probe, en, ed, F, N, D] = await Promise.all([load(gl, `${BASE}room-${q}.glb`), get(`${BASE}meta.json`, 'json'), get(`${BASE}shelf.json`, 'json'), get(`${BASE}probe.bin`, 'arrayBuffer'), get(`${BASE}env-night.bin`, 'arrayBuffer'), get(`${BASE}env-day.bin`, 'arrayBuffer'), ...['F', 'N', 'D'].map((g) => load(tl, `${BASE}lm${g}-${q}.webp`))]);
  const lm = { F, N, D };
  for (const t of [F, N, D]) { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = HI ? 8 : 2; }
  // 공간 빛 격자
  const { n, min, max } = meta.probe, len = n[0] * n[1] * n[2] * 4;
  ['F', 'N', 'D'].forEach((g, i) => { const t = new THREE.Data3DTexture(new Uint8Array(probe, i * len, len), ...n); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U['pg' + g].value = t; });
  U.pgS.value.set(meta.pg.F, meta.pg.N, meta.pg.D); U.pgMin.value.set(...min); U.pgMax.value.set(...max); U.pgCell.value.set(...n);
  // 반사에 비칠 방 안 풍경
  const pm = new THREE.PMREMGenerator(renderer);
  const envOf = (b) => { const t = new THREE.DataTexture(new Uint16Array(b), 256, 128, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; const r = pm.fromEquirectangular(t).texture; t.dispose(); return r; };
  const env = { night: envOf(en), day: envOf(ed) }; pm.dispose();
  // 모형 → 감추는 무리별 부모에 붙이기
  const host = { back: room.walls[0].group, west: room.walls[1].group, east: room.walls[2].group, front: room.walls[3].group, loft: room.hideables.find((h) => h.lv === 1).group };
  [host.gN, host.gE] = room.walls.filter((w) => w.span).map((w) => w.group);
  const mats = new Map(), all = [], add = [];
  glb.scene.updateMatrixWorld(true);
  glb.scene.traverse((o) => {
    if (!o.isMesh) return;
    let p = o; while (p && !/^(lm|pv)_/.test(p.name)) p = p.parent;
    const [, kind, g] = p.name.match(/^(lm|pv)_(\w+?)(_\d+)?$/), isLm = kind === 'lm', k = kind + o.material.uuid;
    if (!mats.has(k)) {
      const m = o.material.clone(); m.name = o.material.name; const nm = m.name.replace(/^P:/, '');
      m.color.multiplyScalar(2.5); m.metalness = nm === 'S:metal' ? 0.72 : /brass|clock/i.test(nm) ? 0.7 : 0; m.roughness = nm === 'S:metal' ? 0.36 : nm === 'S:gloss' ? 0.28 : /floor/.test(nm) ? 0.6 : /shelf|beam|oak/.test(nm) ? 0.5 : /log$/.test(nm) ? 0.62 : /table|chair_01|stool/i.test(nm) ? 0.6 : 0.88;
      const [tr, tg, tb] = /pachira.*leaves/.test(nm) ? [4.2, 4.0, 4.2] : /potted_plant_01_leaves/.test(nm) ? [2.0, 2.0, 2.0] : /calathea|anthurium/.test(nm) ? [1.5, 1.6, 1.4] : nm === 'S:log' ? [0.95, 0.90, 0.74] : [1, 1, 1];   // 원본 사진이 너무 어두운 잎 · 분홍빛 도는 통나무
      m.color.r *= tr; m.color.g *= tg; m.color.b *= tb;
      mats.set(k, baked(m, env.night, isLm ? lm : null, isLm ? meta.lm : meta.pv));
    }
    if (isLm) { o.geometry.setAttribute('lmuv', o.geometry.attributes.uv1); o.geometry.deleteAttribute('uv1'); }
    const m = new THREE.Mesh(o.geometry, mats.get(k)); m.applyMatrix4(o.matrixWorld); m.userData.noHit = true; m.raycast = () => {}; add.push([host[g] || scene, m, g]);
  });
  const books = buildBooks(rows, env.night, lm, meta.lm);

  if (room.secretDoor) { const c = new THREE.Color(); room.secretDoor.traverse((o) => { if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) o.setColorAt(i, c.set(CLOTH[(i * 7 + 3) % CLOTH.length][0]).multiplyScalar(0.8)); o.instanceColor.needsUpdate = true; } }); }
  // 여기까지 다 받았을 때만 바꿔 끼운다
  hideOld(room, cabinKids);
  raycaster.layers.enable(HIDE);
  for (const o of scene.children) if (o.userData.filler) o.layers.set(HIDE);
  host.loft.traverse((o) => { if (o.userData.filler || o.userData.bookIds) o.layers.set(HIDE); });
  if (shelfBooks) shelfBooks.mesh.layers.set(HIDE);
  for (const [p, m] of add) { p.add(m); all.push(m); }
  for (const [p, m] of books) { (p || scene).add(m); all.push(m); }
  // 방을 먼저(작은 물건 → 책 → 벽 · 바닥) 그려, 가려서 안 보이는 바깥 땅 · 나무 계산을 건너뛴다
  for (const m of all) if (!m.material.transparent) m.renderOrder = m.geometry.attributes._bf ? -4 : m.material.name === 'book' ? -3 : -2;
  const fire = makeFire(), beams = makeBeams(), blobs = makeBlobs(); scene.add(fire, beams, blobs);
  const hearth = room.fires.find((f) => f.id === 'hearth');
  U.nxOn.value = 1;
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.25;
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  let isDay = null;
  return {
    ready: true, U, all, hi: HI,
    update(dt, t, night) {
      U.nxT.value = t % 1000;
      const lv = hearth.level, f = 1 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 13.1) * 0.04 + Math.sin(t * 3.1) * 0.05;
      U.nxW.value.set(f * (0.35 + lv * 0.75) * (0.55 + night * 0.45), 0.30 + night * 0.95, (1 - night) * 2.1);
      const day = night < 0.5; if (day !== isDay) { isDay = day; for (const m of all) if (m.material.envMap) m.material.envMap = day ? env.day : env.night; }
      beams.visible = night < 0.95; fire.userData.update(camera.position, lv);
      let i = 0;
      for (const b of bodies()) {
        const p = b.p; if (i >= 48 || p.x < CABIN.minX || p.x > CABIN.maxX || p.z < CABIN.minZ || p.z > CABIN.maxZ || p.y > H) continue;
        blobs.setMatrixAt(i++, m4.compose(ps.set(p.x, p.y + 0.024, p.z), qt, sc.set(b.r * 2, 1, b.r * 2)));
      }
      blobs.count = i; blobs.instanceMatrix.needsUpdate = true;
    },
  };
}
