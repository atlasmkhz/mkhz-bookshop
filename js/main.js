// 고양이책과방 — 시작 파일
// 고양이서가 카페 엔진(Three.js · 방 서버 · P2P 대체 · 낮밤 · 앉기 · 고양이 · 조작)을 가져와 서점으로 다시 지었습니다.
import * as THREE from 'three';
import { CONFIG, store, brandHTML } from './config.js';
import { IS_MOBILE } from './kit.js';
import { CABIN, WORLD, SEA_Z, pushOut, findPath, buildNav, isOutdoor, inCabin, levelOf, platformById, insideObstacle } from './nav.js';
import { buildCabin } from './cabin.js';
import { buildForest, updateCanopies } from './forest.js';
import { Program } from './cinema.js';
import { setAtlases, finalizeBooks, bookSpots } from './shelves.js';
import { BookCats } from './cats.js';
import { Puppies } from './dogs.js';
import { RedPanda } from './panda.js';
import { DeerHerds } from './deer.js';
import { Fires } from './fire.js';
import { Sky } from './sky.js';
import { Fireworks, FW_KINDS } from './fireworks.js';
import { HideSeek } from './hideseek.js';
import { TRAIL_SPOTS } from './trail.js';
import { CopyDesk, kstDay } from './copydesk.js';
import { Workshop, SHOP_CAP, inShop } from './woodshop.js';
import { GalleryClient, inHall } from './gallery.js';
import { Craft, CRAFTS } from './craft.js';
import { Diorama } from './diorama.js';
import { Avatar, LOOKS, placeTags, randomLook } from './avatar.js';
import { FX } from './fx.js';
import { Sound } from './audio.js';
import { Net } from './net.js';
import { NetServer, fetchRooms } from './netServer.js';
import { Controls } from './controls.js';
import { UI } from './ui.js';
import { cleanText, ChatLimiter, blocked } from './chat.js';
import { extractCatColors, FollowerCat } from './myCat.js';

// ---------- 이름 (config brand 한곳에서) ----------
document.querySelectorAll('[data-brand="name"]').forEach((el) => { el.innerHTML = brandHTML(); });
document.querySelectorAll('[data-brand="tagline"]').forEach((el) => { el.textContent = CONFIG.brand.tagline; });

// ---------- 책 목록 · 상영표 ----------
let LIB = { atlases: [], shelves: [], books: [], count: 0 };
try { LIB = await fetch('data/books.json', { cache: 'no-cache' }).then((r) => r.json()); } catch (e) { console.warn('책 목록을 못 불러왔어요', e); }
LIB.books.forEach((b, i) => { b.no = LIB.books.slice(0, i).filter((x) => x.atlas === b.atlas).length + 1; });
setAtlases(LIB.atlases);
const program = new Program();
await program.ready;

// ---------- 렌더러 · 장면 ----------
const canvas = document.getElementById('scene');
// 3D 화면 크기: 사파리 아래 도구 막대 밑까지 그리므로(css #scene 100lvh) 창 크기 대신 그림판 크기를 씀
const VW = () => canvas.clientWidth || window.innerWidth, VH = () => canvas.clientHeight || window.innerHeight;
// 휴대폰은 덜 뜨겁게: 그리는 점 수를 조금 줄이고(1.3배), 아래 「그리기 빠르기」로 1초에 그리는 장 수도 줄임
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !IS_MOBILE || window.devicePixelRatio < 2, powerPreference: IS_MOBILE ? 'default' : 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, IS_MOBILE ? 1.3 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;   // 그림자는 필요할 때만 다시 계산 (frame 의 shadowTick)
// 디오라마 화면: 단추 없이 서점이 알아서 정함 (손님이 고를 일 없음). 주소 ?look=plain|diorama 는 시험용으로만.
// 켜 두되, 느린 기기(들어온 뒤 2~8초)나 오래 쓰다 휴대폰이 뜨거워져 느려지면(frame 의 heat) 저절로 끔 — 그 방문 동안만
const LOOK_Q = new URLSearchParams(location.search).get('look');
const look = { on: LOOK_Q ? LOOK_Q !== 'plain' : true, chosen: !!LOOK_Q, fx: null, frames: 0, time: 0, checked: false };
const diorama = { render: (sc, c) => { if (!look.fx) look.fx = new Diorama(renderer); look.fx.render(sc, c); } };
function setLook(on) {
  look.on = on;
  resize();
}
if (typeof store.get('look', null) === 'string') store.set('look', null);   // 예전 🎞️ 단추가 겉모습 칸에 남긴 'plain' · 'diorama' 지움

const scene = new THREE.Scene();
const DAY_BG = new THREE.Color('#dfe3d2'), NIGHT_BG = new THREE.Color('#121829');
scene.background = DAY_BG.clone();
scene.fog = new THREE.Fog(DAY_BG.clone(), 30, 90);
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 180);

const hemi = new THREE.HemisphereLight('#fff1dc', '#8a7a5a', 1.1);
scene.add(hemi);
const ambient = new THREE.AmbientLight('#ffe7cc', 0.22);
scene.add(ambient);
const sun = new THREE.DirectionalLight('#ffe0b0', 2.5);
const SUN_OFFSET = new THREE.Vector3(-5, 12, -9);
sun.castShadow = true;
const SM = IS_MOBILE ? 1024 : 2048;
sun.shadow.mapSize.set(SM, SM);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 2, far: 45 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.025;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#fff4e4', 0.4);
fill.position.set(4, 8, 10);
scene.add(fill);

// 새 1층 시험판: 주소 끝에 ?next=1 을 붙였을 때만. 다 받으면 옛 안쪽 모습과 바꿔 끼우고, 못 받으면 옛 모습 그대로
const NEXT = new URLSearchParams(location.search).get('next') === '1' ? await import('./interior.js') : null;
let nextRoom = null;
if (NEXT) NEXT.prepareNext();
const room = buildCabin(scene, LIB.books);
const cabinKids = NEXT ? scene.children.slice() : null;
buildForest(scene, room, program);
const shelfBooks = finalizeBooks(scene);
buildNav(room);
const fx = new FX(scene);
const sound = new Sound();
const cats = new BookCats(scene, room, fx, sound);
const dogs = new Puppies(scene, room, fx, sound, CONFIG.dogs || []);
const panda = new RedPanda(scene, room, fx, sound, CONFIG.panda);
const deer = new DeerHerds(scene, room, fx, sound, CONFIG.deer || []);
const fires = new Fires(scene, room, fx, sound);
const sky = new Sky(scene, renderer.getPixelRatio());
const fw = new Fireworks(scene, sound);
const hs = new HideSeek(scene, room, fx, sound);
const copy = new CopyDesk(scene, sound, fx);
const ui = new UI();
ui.seatCount = room.seats.length;
room.seats.forEach((s, i) => { s.idx = i; });

// ---------- 나 ----------
const uid = store.get('uid', null) || Math.random().toString(36).slice(2, 10);
store.set('uid', uid);
const me = {
  name: store.get('name', ''),
  look: (typeof store.get('look', null) === 'object' && store.get('look', null)) || randomLook(),
  drink: CONFIG.drinks.find((d) => d.id === store.get('drink', null)) || null,
  myCat: null, myCatInfo: store.get('mycat', null), toy: CONFIG.toys.some((t) => t.id === store.get('toy', null)) ? store.get('toy', null) : null,
  avatar: null, pos: room.spawn.clone(), yaw: Math.PI, route: [], target: null, seat: null, pending: null, speed: 0, hold: null, entered: false,
};
const remotes = new Map();
const workshop = new Workshop(scene, room, sound);
const craft = new Craft(scene, sound);
workshop.listener = me.pos;
const gallery = new GalleryClient(room, CONFIG.gallery, uid);
me.apron = !!store.get('apron', false);
cats.listener = me.pos;
dogs.listener = me.pos;
panda.listener = me.pos;
deer.listener = me.pos;
deer.camera = camera;
fw.listener = me.pos;

// ---------- 카메라 ----------
const cam = { yaw: 0.3, pitch: 0.8, dist: 15, target: new THREE.Vector3(-4, 1, 2) };
const fitDist = () => (camera.aspect < 1 ? 9.5 / Math.max(0.6, camera.aspect * 1.2) : 11) * (look?.on ? 1.2 : 1);
function resize() {
  const w = VW(), h = VH();
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 디오라마는 화각을 조금 좁히고 조금 멀리서 — 책상 위 모형을 내려다보는 느낌
  camera.fov = (camera.aspect < 1 ? 46 : 36) * (look?.on ? 0.82 : 1);
  camera.updateProjectionMatrix();
  cam.maxDist = fitDist() * 2.0;
  if (!cam.userZoomed) cam.dist = fitDist();
}
window.addEventListener('resize', resize);
resize();
// 아이폰 사파리: 「확대 금지」를 적어 둬도 두 손가락 확대를 허락함 → 창 전체가 커지지 않게 막음 (3D 화면 안 확대 · 축소는 controls 가 따로 맡음)
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || e.scale && e.scale !== 1) e.preventDefault(); }, { passive: false });
// 키보드를 닫은 뒤 사파리가 문서를 밀어 올린 채 두면 아래에 빈칸이 생김 → 제자리로 되돌리고 크기를 다시 잼
const unshift = () => { if (!document.activeElement?.matches?.('input, textarea')) { window.scrollTo(0, 0); resize(); } };
document.addEventListener('focusout', () => setTimeout(unshift, 80));
window.visualViewport?.addEventListener('resize', () => setTimeout(unshift, 80));

function updateCamera(dt) {
  // 독서 모임 방: 테이블을 비스듬히 내려다봄. 아래 채팅창에 가리지 않게 화면을 위로 올림 (처음 2.5초 뒤엔 끌어서 둘러보기)
  if (club.on && room.club) {
    const panelH = document.querySelector('#clubPanel')?.offsetHeight || 0;
    const visH = 2 * cam.dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const shift = Math.min(3.2, (panelH / (2 * VH())) * visH);
    const toward = new THREE.Vector3(Math.sin(cam.yaw), 0, Math.cos(cam.yaw));
    const w = room.club.center.clone().addScaledVector(toward, shift / Math.max(0.4, Math.sin(cam.pitch)));
    const k = club.t < 1.5 ? 5 : 3;
    cam.target.lerp(w, 1 - Math.exp(-k * dt));
    if (club.t < 2.5) {
      cam.dist += ((camera.aspect < 1 ? 7.5 : 6.2) - cam.dist) * (1 - Math.exp(-k * dt));
      cam.pitch += (0.95 - cam.pitch) * (1 - Math.exp(-k * dt));
      cam.yaw = dampAngle(cam.yaw, 0.35, k, dt);
    }
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.target.x + Math.sin(cam.yaw) * cp * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(cam.target);
    room.viewCenter = cam.target;
    return;
  }
  // 나무 다듬기: 내 어깨 너머로 테이블 위 나무를 내려다봄 (내 팔 · 도구가 보이게). 아래 판에 가리지 않게 조금 내 쪽을 봄
  if (craft.on && me.seat) {
    const w = craft.focus();
    if (w) {
      const panelH = document.querySelector('#craftPanel')?.offsetHeight || 0;
      const visH = 2 * cam.dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const shift = Math.min(0.45, (panelH / (2 * VH())) * visH);
      const fwd = new THREE.Vector3(Math.sin(me.seat.rotY), 0, Math.cos(me.seat.rotY));
      w.y += 0.05; w.addScaledVector(fwd, -shift);
      const k = craftView.t < 1.5 ? 6 : 3;
      cam.target.lerp(w, 1 - Math.exp(-k * dt));
      if (craftView.t < 2.5) {
        cam.dist += (1.9 - cam.dist) * (1 - Math.exp(-k * dt));
        cam.pitch += (0.72 - cam.pitch) * (1 - Math.exp(-k * dt));
        cam.yaw = dampAngle(cam.yaw, me.seat.rotY + Math.PI + 1.45, k, dt);   // 오른쪽 옆에서 — 머리가 나무를 가리지 않고 팔 · 도구가 보이게
      }
      cam.dist = Math.min(cam.dist, 4.5);
      craftView.t += dt;
      const cp = Math.cos(cam.pitch);
      camera.position.set(cam.target.x + Math.sin(cam.yaw) * cp * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * cp * cam.dist);
      camera.lookAt(cam.target);
      room.viewCenter = cam.target;
      return;
    }
  }
  // 필사: 내 어깨 뒤에서 공책을 내려다봄. 아래 필사 창에 가리지 않게 화면을 위로 조금 올림
  if (copy.on) {
    // 공책이 필사 창 위 빈자리 가운데에 오도록, 카메라는 공책보다 조금 내 쪽을 봄
    const panelH = document.querySelector('#copyPanel')?.offsetHeight || 0;
    const H = VH();
    const visH = 2 * cam.dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const shift = Math.min(0.4, (panelH / (2 * H)) * visH);
    const fwd = new THREE.Vector3(Math.sin(me.seat.rotY), 0, Math.cos(me.seat.rotY));
    const w = copy.book.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.05, 0)).addScaledVector(fwd, -shift);
    // 휴대폰은 한 프레임이 길 수 있어 처음 1.5초는 빠르게 붙고, 그 뒤엔 끌기로 둘러보기
    const k = copy.t < 1.5 ? 6 : 3;
    cam.target.lerp(w, 1 - Math.exp(-k * dt));
    if (copy.t < 2.5) {
      const portrait = camera.aspect < 1;
      // 내 눈 자리 뒤에서 공책을 내려다봄 — 글씨가 바로 읽히는 방향. 내 몸은 잠시 숨김 (공책을 가리지 않게)
      cam.dist += ((portrait ? 1.45 : 1.45) - cam.dist) * (1 - Math.exp(-k * dt));
      cam.pitch += ((portrait ? 1.36 : 1.2) - cam.pitch) * (1 - Math.exp(-k * dt));
      cam.yaw = dampAngle(cam.yaw, me.seat.rotY + Math.PI, k, dt);
    }
    cam.dist = Math.min(cam.dist, 4);
    copy.t += dt;
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.target.x + Math.sin(cam.yaw) * cp * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(cam.target);
    room.viewCenter = cam.target;
    return;
  }
  if (woodView.on) {
    // 목공 멍: 작업대 앞으로 다가가 공방지기 손을 바라봄
    const w = room.shop.bench.clone().add(new THREE.Vector3(0, 0.25, 0));
    cam.target.lerp(w, 1 - Math.exp(-2 * dt));
    cam.dist += (2.6 - cam.dist) * (1 - Math.exp(-1.5 * dt));
    cam.pitch += (0.42 - cam.pitch) * (1 - Math.exp(-1.5 * dt));
    if (woodView.t < 3) cam.yaw = dampAngle(cam.yaw, 0.25, 1.5, dt); else cam.yaw = 0.25 + Math.sin(woodView.t * 0.05) * 0.3;
    woodView.t += dt;
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.target.x + Math.sin(cam.yaw) * cp * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(cam.target);
    room.viewCenter = cam.target;
    return;
  }
  if (star.on) {
    // 별멍: 내 머리 자리에서 하늘을 올려다봄. 끌면 둘러보기, 아주 느리게 돎
    const head = me.pos.clone().add(new THREE.Vector3(0, me.seat ? 1.05 : 1.4, 0));
    cam.pitch += (Math.min(1.45, Math.max(0.25, cam.pitch)) - cam.pitch) * (1 - Math.exp(-6 * dt));
    if (star.t < 3) cam.pitch += (0.82 - cam.pitch) * (1 - Math.exp(-1.2 * dt));
    cam.yaw += dt * 0.008;
    const back = new THREE.Vector3(Math.sin(cam.yaw), 0, Math.cos(cam.yaw)).multiplyScalar(0.25);
    camera.position.copy(head).add(back);
    const cp = Math.cos(cam.pitch);
    camera.lookAt(head.x - Math.sin(cam.yaw) * cp * 10, head.y + Math.sin(cam.pitch) * 10, head.z - Math.cos(cam.yaw) * cp * 10);
    room.viewCenter = head;
    return;
  }
  if (fwView.on) {
    // 폭죽 구경: 내 뒤(북쪽)에서 바다 위 하늘을 올려다봄
    const w = me.pos.clone().add(new THREE.Vector3(0, 6.5, 9));
    cam.target.lerp(w, 1 - Math.exp(-1.8 * dt));
    cam.dist += (13 - cam.dist) * (1 - Math.exp(-1.5 * dt));
    cam.pitch += (0.04 - cam.pitch) * (1 - Math.exp(-1.5 * dt));
    cam.yaw = dampAngle(cam.yaw, Math.PI, 1.5, dt);
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.target.x + Math.sin(cam.yaw) * cp * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(cam.target);
    room.viewCenter = cam.target;
    return;
  }
  if (fires.gaze) {
    // 불멍: 불 앞으로 천천히 다가가 낮게, 아주 느리게 돌아봄
    const w = fires.gaze.world().add(new THREE.Vector3(0, 0.55, 0));
    cam.target.lerp(w, 1 - Math.exp(-1.6 * dt));
    cam.dist += (2.9 - cam.dist) * (1 - Math.exp(-1.2 * dt));
    cam.pitch += (0.34 - cam.pitch) * (1 - Math.exp(-1.2 * dt));
    // 처음 몇 초는 내 옆쪽(비스듬히)으로 돌아가 불이 가운데, 내가 옆에 보이게. 그 뒤로는 아주 느리게 돎
    if (fires.gazeT < 4 && gazeYaw != null) cam.yaw = dampAngle(cam.yaw, gazeYaw, 1.4, dt);
    else if (fires.gaze.face == null) cam.yaw += dt * 0.015;
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.target.x + Math.sin(cam.yaw) * cp * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(cam.target);
    room.viewCenter = cam.target;
    return;
  }
  if (artLook.on) {
    // 작품 앞에 서면 카메라가 작품을 똑바로 바라보는 눈높이로 내려옴
    const k = 3;
    cam.yaw = dampAngle(cam.yaw, artLook.yaw, k, dt);
    cam.pitch += (0.2 - cam.pitch) * (1 - Math.exp(-k * dt));
    cam.dist += (3.3 - cam.dist) * (1 - Math.exp(-k * dt));
    cam.target.lerp(artLook.at, 1 - Math.exp(-k * dt));
    const cp = Math.cos(cam.pitch);
    camera.position.set(cam.target.x + Math.sin(cam.yaw) * cp * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * cp * cam.dist);
    camera.lookAt(cam.target);
    room.viewCenter = cam.target;
    return;
  }
  const want = me.entered ? me.pos.clone() : new THREE.Vector3(-4, 0, 2);
  want.x = THREE.MathUtils.clamp(want.x, WORLD.minX + 1, WORLD.maxX - 1);
  want.z = THREE.MathUtils.clamp(want.z, WORLD.minZ + 1, WORLD.maxZ - 1);
  want.y = (me.entered ? me.pos.y : 0) + 0.6;
  cam.target.lerp(want, 1 - Math.exp(-3 * dt));
  if (!me.entered) cam.yaw += dt * 0.05;
  const cp = Math.cos(cam.pitch);
  camera.position.set(cam.target.x + Math.sin(cam.yaw) * cp * cam.dist, cam.target.y + Math.sin(cam.pitch) * cam.dist, cam.target.z + Math.cos(cam.yaw) * cp * cam.dist);
  camera.lookAt(cam.target);
  room.viewCenter = cam.target;
}

// ---------- 잘라 보기: 카메라 쪽 벽 · 들보 · 지붕 · 다락 ----------
function updateCutaway(dt) {
  const c = camera.position;
  const ref = me.entered ? me.pos : cam.target;
  const lv = me.entered ? levelOf(me.pos) : 0;
  const inside = (inCabin(ref) || !me.entered) && lv !== 3;
  for (const w of room.walls) {
    const sgn = w.normal.x + w.normal.z;
    const sc = ((Math.abs(w.normal.x) ? c.x : c.z) - w.at) * sgn;
    const sp = ((Math.abs(w.normal.x) ? ref.x : ref.z) - w.at) * sgn;
    let want = (sc > 0.3 && sp < 0.1) || (sc < -0.3 && sp > 0.1) ? 0 : 1;
    if (w.span) { const v = w.spanAxis === 'x' ? ref.x : ref.z; if (v < w.span[0] || v > w.span[1]) want = 1; }
    if (lv === 3) want = 1;
    w.opacity += (want - w.opacity) * (1 - Math.exp(-8 * dt));
    if (Math.abs(w.opacity - want) < 0.01) w.opacity = want;
    const e = w.opacity * w.opacity * (3 - 2 * w.opacity);
    w.group.scale.y = Math.max(0.001, e);
    w.group.visible = w.opacity > 0.02;
  }
  room.roof.visible = me.entered && !inside;
  // 목공방 · 미술관 지붕: 그 안에 들어가면 접힘
  for (const rf of room.roofs || []) { const R = rf.rect; rf.g.visible = !(me.entered && lv === (rf.lv || 0) && ref.x > R.minX && ref.x < R.maxX && ref.z > R.minZ && ref.z < R.maxZ); }
  for (const b of room.beams) {
    const cc = b.axis === 'z' ? c.z : c.x, rr = b.axis === 'z' ? ref.z : ref.x;
    const lo = Math.min(cc, rr) - 0.6, hi = Math.max(cc, rr) + 0.6;
    b.m.visible = !(inside && b.at > lo && b.at < hi && Math.abs(b.at - rr) < 7);
  }
  for (const h of room.hideables) {
    const R = h.rect;
    const under = lv === 0 && ref.x > R.minX - 1 && ref.x < R.maxX + 1 && ref.z > R.minZ - 1 && ref.z < R.maxZ + 1.2;
    h.group.visible = !under;
    h.hidden = under;
  }
  if (room.gazebo) room.gazebo.roof.visible = Math.hypot(ref.x - room.gazebo.x, ref.z - room.gazebo.z) > room.gazebo.r + 0.4;
  if (room.treehouseRoof) room.treehouseRoof.visible = lv !== 2;
}

// ---------- 낮 · 밤 ----------
const hour = new Date().getHours();
const startNight = hour >= 19 || hour < 6 ? 1 : 0;
const dayNight = { night: startNight, target: startNight };
function updateDayNight(dt, t) {
  dayNight.night += (dayNight.target - dayNight.night) * (1 - Math.exp(-2 * dt));
  const n = dayNight.night;
  scene.background.copy(DAY_BG).lerp(NIGHT_BG, n);
  scene.fog.color.copy(scene.background);
  hemi.intensity = 1.1 - n * 0.82;
  hemi.color.set('#fff1dc').lerp(new THREE.Color('#7d88c0'), n);
  hemi.groundColor.set('#8a7a5a').lerp(new THREE.Color('#2b2626'), n);
  ambient.intensity = 0.22 - n * 0.1;
  sun.intensity = 2.5 - n * 2.2;
  sun.color.set('#ffe0b0').lerp(new THREE.Color('#9fb3ff'), n);
  fill.intensity = 0.4 - n * 0.28;
  cats.night = n;
  dogs.night = n;
  panda.night = n;
  deer.night = n;
  for (const fn of room.nightParts) fn(dt, t, n);
}

cats.getGuests = () => {
  const list = [];
  if (me.entered) list.push({ id: uid, pos: me.pos });
  for (const [id, r] of remotes) list.push({ id, pos: r.pos });
  return list;
};

// ---------- 앉기 · 걷기 ----------
// 일어설 자리: 보통은 다가온 자리(appr). 그곳이 막혔거나 집 안 · 밖이 바뀌면 의자 둘레에서 걸을 수 있는 빈자리를 찾음
function standSpot(seat) {
  const lv = seat.lv || 0, g = room.grids?.get(lv);
  const ok = (p) => inCabin(p) === inCabin(seat.pos) && !insideObstacle(room, p, 0.2, lv) && (!g || g.ok(g.cx(p.x), g.cz(p.z)));
  const p = seat.appr.clone();
  pushOut(room, p, 0.22);
  if (ok(p)) return p;
  for (const r of [0.7, 0.95, 1.2]) {
    for (let k = 0; k < 12; k++) {
      const a = seat.rotY + (k / 12) * Math.PI * 2;
      const q = new THREE.Vector3(seat.pos.x + Math.sin(a) * r, seat.fy, seat.pos.z + Math.cos(a) * r);
      if (ok(q)) return q;
    }
  }
  return p;
}
function standUp() {
  if (!me.seat) return;
  if (copy.on) exitCopy();
  if (craft.on) exitCraft();
  me.pos.copy(standSpot(me.seat));
  pushOut(room, me.pos, 0.22);
  me.seat.taken = null;
  if (me.seat.cinema) ui.hidePlayer();
  me.seat = null;
}
function walkTo(p, pending = null) {
  if (pair.phase && !pair.internal) endPair(true, '다른 곳으로 걸어가요');
  standUp();
  endArtLook();
  const goal = p.clone();
  const wps = findPath(room, me.pos, goal);
  me.target = wps.shift();
  me.route = wps;
  me.pending = pending;
  const end = wps.length ? wps[wps.length - 1] : me.target;
  sendState(true, end || goal);
}
const seatTakenByOther = (seat) => { for (const r of remotes.values()) if (r.seat === seat.idx) return true; return false; };
const dampAngle = (a, b, k, dt) => { const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * (1 - Math.exp(-k * dt)); };

function updateMe(dt) {
  if (!me.entered) return;
  const [ax, ay] = controls.axis();
  cam.yaw += controls.turn() * dt * 1.6;
  let moving = false;
  const SPEED = 2.2;
  if ((ax || ay) && !typing() && pair.phase) endPair(true, '내가 걸음을 멈췄어요');
  if (pair.phase === 'walk' || (pair.phase === 'meet' && Date.now() >= pair.T0)) {
    pairStep(dt);
    moving = true;
  } else if ((ax || ay) && !typing()) {
    if (fires.gaze) exitGaze();
    if (star.on) exitStar();
    if (fwView.on) endFwView();
    if (woodView.on) exitWood();
    endArtLook();
    standUp();
    me.target = null; me.pending = null; me.route = [];
    const fwd = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
    const right = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
    const dir = fwd.multiplyScalar(ay).add(right.multiplyScalar(ax)).normalize();
    me.pos.addScaledVector(dir, SPEED * dt);
    me.yaw = dampAngle(me.yaw, Math.atan2(dir.x, dir.z), 12, dt);
    moving = true;
  } else if (me.hold) {
    const d = me.hold.clone().sub(me.pos).setY(0);
    if (d.length() > 0.15) {
      standUp();
      d.normalize();
      me.pos.addScaledVector(d, SPEED * dt);
      me.yaw = dampAngle(me.yaw, Math.atan2(d.x, d.z), 12, dt);
      moving = true;
    }
  } else if (me.target) {
    const d = me.target.clone().sub(me.pos).setY(0);
    const dist = d.length();
    if (dist < 0.07 || (me.route.length && dist < 0.3)) {
      me.target = me.route.shift() || null;
      if (!me.target) arrive();
    } else {
      d.normalize();
      const step = Math.min(dist, SPEED * dt);
      const before = me.pos.clone();
      me.pos.addScaledVector(d, step);
      me.yaw = dampAngle(me.yaw, Math.atan2(d.x, d.z), 12, dt);
      moving = true;
      pushOut(room, me.pos, 0.22);
      me.stuck = before.distanceTo(me.pos) < step * 0.2 ? (me.stuck || 0) + dt : 0;
      if (me.stuck > 0.5) { me.target = null; me.route = []; me.stuck = 0; arrive(); }
    }
  }
  if (!me.seat) pushOut(room, me.pos, 0.22);
  // 목공방은 한 번에 10명 — 이미 아는 손님 위치로 각자 판단 (메시지 없음)
  if (!me.seat && inShop(me.pos) && !me.wasInShop && shopCount() >= SHOP_CAP) {
    me.pos.copy(me.shopOut || room.shop.door);
    me.target = null; me.route = []; me.pending = null; moving = false;
    if (performance.now() - (me.fullToast || 0) > 4000) { me.fullToast = performance.now(); ui.toast(`🪚 목공방이 꽉 찼어요 (${SHOP_CAP}명). 한 자리 나면 들어갈 수 있어요`); }
    sendState(true);
  }
  if (!inShop(me.pos)) me.shopOut = me.pos.clone();
  me.wasInShop = inShop(me.pos);
  me.speed = moving ? SPEED : 0;
  const manual = moving && !me.target;
  const nowMs = performance.now();
  if (manual && nowMs - (me.lastManualSend || 0) > 340) { me.lastManualSend = nowMs; sendState(); }
  if (!manual && me.wasManual) sendState(true);
  me.wasManual = manual;

  const a = me.avatar;
  if (me.seat) {
    me.pos.lerp(new THREE.Vector3(me.seat.pos.x, me.seat.fy, me.seat.pos.z), 1 - Math.exp(-12 * dt));
    me.yaw = dampAngle(me.yaw, me.seat.rotY, 10, dt);
  }
  a.root.position.copy(me.pos);
  if (me.seat) a.root.position.y = me.pos.y + (me.seat.pos.y - me.seat.fy - 0.38) * a.sitting;
  a.root.rotation.y = me.yaw;
  a.update(dt, me.speed, !!me.seat);
  if (me.myCat) me.myCat.simulate(dt, me.pos, me.yaw);
}

function arrive() {
  const p = me.pending;
  me.pending = null;
  if (!p) { sendState(true); return; }
  if (p.type === 'seat') {
    if (seatTakenByOther(p.seat)) { ui.toast('누군가 앉아 있어요'); sendState(true); return; }
    me.seat = p.seat;
    p.seat.taken = uid;
    if (p.gaze) startGaze(p.gaze);
    else if (p.star) beginStar();
    else if (p.seat.cinema) { ui.showPlayer(program.embedUrl(), program.now().kind === 'item' ? program.now().title : (program.data.channelName || '채널') + ' 상영 중'); ui.toast('🎬 영화관 — 화면 위 영상이 켜져요'); }
    else if (p.seat.name) ui.toast(p.seat.nook ? `🤫 ${p.seat.name} — 잘 안 보이는 자리예요` : `${p.seat.name}에 앉았어요`);
    sendState(true);
    if (guide.on && fires.list.some((f) => fireSeatNear(f))) guideEvent('fire');
  } else if (p.type === 'faceCat') {
    const c = cats.find(p.id);
    if (c) me.yaw = Math.atan2(c.pos.x - me.pos.x, c.pos.z - me.pos.z);
    sendState(true);
  } else if (p.type === 'counter') { sendState(true); openDrinks({ tab: p.tab }); }
  else if (p.type === 'fw') { sendState(true); openFireworks(); }
  else if (p.type === 'suggest') { sendState(true); ui.openSuggest(); }
  else if (p.type === 'program') { sendState(true); ui.openProgram(program); }
  else if (p.type === 'place') { sendState(true); ui.toast(`${p.name}에 왔어요`); }
  else if (p.type === 'log') { sendState(true); doToss(p.id); }
  else if (p.type === 'apron') { sendState(true); toggleApron(me.pos.clone().add(new THREE.Vector3(0.9, 0, 0))); }
  else if (p.type === 'art') { sendState(true); lookAtArt(p.slot); }
  else if (p.type === 'pairMeet') { sendState(true); const r = remotes.get(pair.id); if (r) me.yaw = Math.atan2(r.pos.x - me.pos.x, r.pos.z - me.pos.z); }
  else if (p.type === 'loop') { if (loopWalk.on) loopArrive(); else sendState(true); }
  else sendState(true);
}

// ---------- 누르기 ----------
const raycaster = new THREE.Raycaster();
raycaster.camera = camera;
const ndc = new THREE.Vector2();
function usable(o) {
  if (o.isSprite || o.isPoints || o.isLine || o.isLineSegments || o.userData.noHit) return false;
  if (o.userData.catId || o.userData.followerOf || o.userData.dogId || o.userData.pandaId || o.userData.deerId) return false;
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  if (o.material && o.material.visible === false && !o.userData.product) return false;
  return true;
}
function followerHits() {
  const list = [];
  if (me.myCat) list.push(me.myCat.hit);
  for (const r of remotes.values()) if (r.cat) list.push(r.cat.hit);
  return list;
}
function pick(x, y) {
  ndc.set((x / VW()) * 2 - 1, -(y / VH()) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const animalHit = (o, point) => (o.userData.catId ? { kind: 'cat', id: o.userData.catId } : o.userData.dogId ? { kind: 'dog', id: o.userData.dogId } : o.userData.pandaId ? { kind: 'panda' } : o.userData.deerId ? { kind: 'deer', id: o.userData.deerId } : { kind: 'follower', obj: o, point });
  const animals = [...cats.hitObjects(), ...dogs.hitObjects(), panda.hit, ...deer.hitObjects(), ...followerHits()];
  const catHits = raycaster.intersectObjects(animals, false);
  if (catHits.length) return animalHit(catHits[0].object, catHits[0].point);
  const tol = IS_MOBILE ? 44 : 30;
  let best = null, bd = tol;
  for (const h of animals) {
    const v = h.getWorldPosition(new THREE.Vector3()).project(camera);
    if (v.z > 1) continue;
    const d = Math.hypot((v.x + 1) / 2 * VW() - x, (1 - v.y) / 2 * VH() - y);
    if (d < bd) { bd = d; best = h; }
  }
  if (best) return animalHit(best, best.getWorldPosition(new THREE.Vector3()));
  const hits0 = [];
  for (const [id, r] of remotes) if (r.avatar.root.visible) { r.avatar.hit.userData.guest = id; hits0.push(r.avatar.hit); }
  const gh = raycaster.intersectObjects(hits0, false);
  const hits = raycaster.intersectObjects(scene.children, true).filter((h) => usable(h.object));
  if (gh.length && (!hits.length || gh[0].distance < hits[0].distance + 0.3)) return { kind: 'guest', id: gh[0].object.userData.guest };
  if (!hits.length) return null;
  // 책장 캣타워(집사4호)처럼 제품 판정 상자 안에 책이 꽂혀 있으면 책을 먼저
  let h = hits[0];
  if (h.object.userData.product || h.object.parent?.userData.product) {
    const bk = hits.find((k) => (k.object.userData.bookIds || k.object.userData.bookId) && k.distance < hits[0].distance + 0.5);
    if (bk) h = bk;
  }
  const o = h.object;
  if (o.userData.bookIds && h.faceIndex != null) return { kind: 'book', id: o.userData.bookIds[Math.floor(h.faceIndex / o.userData.trisPerBook)], point: h.point };
  if (o.userData.bookId) return { kind: 'book', id: o.userData.bookId, point: h.point };
  if (o.userData.woodpile) return { kind: 'woodpile', id: o.userData.woodpile, point: h.point };
  if (o.userData.toys) return { kind: 'toys', point: h.point };
  if (o.userData.apron) return { kind: 'apron', point: h.point };
  if (o.userData.artKiosk) return { kind: 'kiosk', point: h.point };
  if (o.userData.artSlot != null) return { kind: 'art', slot: o.userData.artSlot, point: h.point };
  if (o.userData.store) return { kind: 'store', point: h.point };
  if (o.userData.support) return { kind: 'support', point: h.point };
  if (o.userData.fwbox) return { kind: 'fwbox', point: h.point };
  if (o.userData.fireId) return { kind: 'fire', id: o.userData.fireId, point: h.point };
  for (let p = o; p; p = p.parent) if (p.userData.product) return { kind: 'product', key: p.userData.product, point: h.point };
  if (o.userData.counter) return { kind: 'counter', point: h.point };
  if (o.userData.suggest) return { kind: 'suggest', point: h.point };
  if (o.userData.cinema || o.userData.cinemaBoard) return { kind: 'program', point: h.point };
  if (o.userData.catalog) return { kind: 'catalog', field: o.userData.catalog, point: h.point };
  if (o.userData.tools) return { kind: 'tools', point: h.point };
  if (shelfBooks) {
    let bid = null, bdist = 0.28;
    for (const [id, wp] of shelfBooks.where) { const d = wp.distanceTo(h.point); if (d < bdist) { bdist = d; bid = id; } }
    if (bid) return { kind: 'book', id: bid, point: h.point };
  }
  return { kind: 'point', point: h.point };
}

function onTap(x, y) {
  if (!me.entered) return;
  sound.ensure();
  if (hs.on && hs.tap(x, y, camera)) return;
  const hit = pick(x, y);
  if (!hit) return;
  if (star.on) { exitStar(); if (hit.kind === 'point') return; }
  if (woodView.on) { exitWood(); if (hit.kind === 'point') return; }
  if (fwView.on && hit.kind !== 'fwbox') endFwView();
  if (hit.kind === 'cat') { petCat(hit.id); return; }
  if (hit.kind === 'dog') { petDog(hit.id); return; }
  if (hit.kind === 'panda') { findPanda(); return; }
  if (hit.kind === 'deer') { meetDeer(hit.id); return; }
  if (hit.kind === 'woodpile' || hit.kind === 'fire') { tossLog(hit.id); return; }
  if (hit.kind === 'toys') { goCounter(hit.point, 'toys'); return; }
  if (hit.kind === 'apron') { toggleApron(hit.point); return; }
  if (hit.kind === 'kiosk') { openArtUpload(); return; }
  if (hit.kind === 'art') { openArt(hit.slot); return; }
  if (hit.kind === 'store') { ui.showStore(); return; }
  if (hit.kind === 'support') { ui.showSupport(); return; }
  if (hit.kind === 'fwbox') { openFireworks(); return; }
  if (fires.gaze) exitGaze();
  if (hit.kind === 'follower') { fx.hearts(hit.point, 3); sound.purr(3.5); ui.toast(hit.obj.userData.followerOf === me.name ? '우리 집 고양이가 골골거려요' : `${hit.obj.userData.followerOf} 님의 고양이예요`); return; }
  if (hit.kind === 'guest') { openGuest(hit.id); return; }
  if (hit.kind === 'book') { ui.openBook(hit.id); return; }
  if (hit.kind === 'product') { const key = hit.key; ui.showProduct(CONFIG.products[key], { toy: me.toy, onHide: () => startHide(key), onCall: () => callCat(key) }); return; }
  if (hit.kind === 'counter') { goCounter(hit.point); return; }
  if (hit.kind === 'suggest') {
    if (me.pos.distanceTo(room.suggest) < 2.2) ui.openSuggest();
    else { walkTo(room.suggest, { type: 'suggest' }); ripple(room.suggest); }
    return;
  }
  if (hit.kind === 'catalog') { ui.openCatalog(hit.field); return; }
  if (hit.kind === 'tools') { ui.openTools(); return; }
  if (hit.kind === 'program') {
    if (me.pos.distanceTo(room.cinemaBoard) < 8) ui.openProgram(program);
    else { walkTo(room.cinemaBoard, { type: 'program' }); ripple(room.cinemaBoard); ui.toast('🎬 영화관 매표소로 걸어가요'); }
    return;
  }
  const p = hit.point;
  // 2층 바닥을 눌렀으면 그 층으로
  const plv = p.y > 1.8 ? levelOf(new THREE.Vector3(p.x, p.y + 0.1, p.z)) : 0;
  let best = null, bd = 0.6;
  for (const s of room.seats) {
    if (Math.abs(p.y - s.fy) > 2.4) continue;
    const d = Math.hypot(s.pos.x - p.x, s.pos.z - p.z);
    if (d < bd && (p.y > s.fy + 0.05 || (s.kind === 'floor' && d < 0.4))) { bd = d; best = s; }
  }
  ui.hideCard();
  if (best && best !== me.seat) {
    walkTo(best.appr, { type: 'seat', seat: best });
    ripple(best.appr);
    return;
  }
  const lvY = plv ? platformById(plv).y : 0;
  const floorPt = new THREE.Vector3(p.x, lvY, p.z);
  walkTo(floorPt);
  ripple(floorPt);
}

function goCounter(point, tab) {
  const cands = tab === 'toys' ? [room.counter] : [room.counter, room.beachCounter].filter(Boolean);
  const from = point ? new THREE.Vector3(point.x, 0, point.z) : me.pos;
  const c = cands.reduce((a, b) => (a.distanceTo(from) <= b.distanceTo(from) ? a : b));
  if (me.pos.distanceTo(c) < 2.8) openDrinks({ tab });
  else { walkTo(c, { type: 'counter', tab }); ripple(c); ui.toast(tab === 'toys' ? '🧸 카운터로 장난감 빌리러 가요' : '카운터로 걸어가요 ☕'); }
}
function openDrinks(opts = {}) { ui.openDrinks({ ...opts, current: me.drink?.id }); }

let lastPet = 0;
function petCat(id) {
  const c = cats.find(id);
  if (!c) return;
  ui.showCat(c.def, () => giveTreat(id), { toy: me.toy, onPlay: () => playCat(id), onRent: () => goCounter(null, 'toys') });
  if (performance.now() - lastPet < 700) return;
  lastPet = performance.now();
  cats.pet(id, me.pos.clone(), true);
  net.send({ t: 'pet', id, p: [+me.pos.x.toFixed(2), +me.pos.z.toFixed(2)] });
  if (!sound.enabled) ui.soundNudge();
  const d = c.pos.clone().setY(0).sub(me.pos.clone().setY(0));
  if (!me.seat && d.length() > 1.3 && c.pos.y < 0.5 && levelOf(me.pos) === 0) {
    walkTo(c.pos.clone().setY(0).sub(d.normalize().multiplyScalar(0.75)), { type: 'faceCat', id });
  } else if (!me.seat) me.yaw = Math.atan2(c.pos.x - me.pos.x, c.pos.z - me.pos.z);
}
// 레서판다가 새 곳에 닿으면 알림 (4분에 한 번까지, 이미 눈앞에 있거나 다른 일에 몰두할 땐 안 띄움, 메시지 0건)
let pandaToastAt = -1e9;
panda.onArrive = (pos, leg) => {
  const now = performance.now();
  if (!me.entered || now - pandaToastAt < 240000) return;
  if (copy.on || craft.on || club.on || fires.gaze || star.on || !document.getElementById('sheet').classList.contains('hidden')) return;
  if (Math.hypot(pos.x - me.pos.x, pos.z - me.pos.z) < 18) return;
  let where = inCabin(pos) ? '서점 안' : null;
  if (!where) {
    let bd = 1e9;
    for (const pl of ui.places || []) {
      if (!pl.to || pl.loop || pl.to[1] > 1) continue;
      const d = Math.hypot(pl.to[0] - pos.x, pl.to[2] - pos.z);
      if (d < bd) { bd = d; where = pl.name; }
    }
    if (bd > 22) where = '숲속';
  }
  pandaToastAt = now;
  const doing = leg?.act === 'tree' ? '나무 위로 올라갔어요' : leg?.act === 'zoom' ? '신나서 빙글빙글 뛰고 있어요' : '나타났어요';
  ui.toast(`🍁 레서판다 단풍이가 ${where === '서점 안' || where === '숲속' ? where + '에' : where + ' 근처에'} ${doing}`);
};

// 레서판다 찾기 — 내 화면에서만 반응. 찾은 날은 이 기기에만 (store 'panda', 메시지 0건)
let lastPanda = 0;
function findPanda() {
  if (performance.now() - lastPanda < 700) return;
  lastPanda = performance.now();
  const day = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const rec = store.get('panda', null) || { days: [], times: 0 };
  const first = !rec.days.includes(day);
  if (first) rec.days = [...rec.days, day].slice(-400);
  rec.times = (rec.times || 0) + 1;
  store.set('panda', rec);
  panda.pet(me.pos.clone());
  ui.showPanda(CONFIG.panda, { first, days: rec.days.length, up: panda.up });
  if (!sound.enabled) ui.soundNudge();
  if (!panda.up && !me.seat) me.yaw = Math.atan2(panda.pos.x - me.pos.x, panda.pos.z - me.pos.z);
}
// 꽃사슴 — 누르면 가족이 나를 쳐다보고 아기는 깡충 (내 화면에서만, 메시지 0건)
let lastDeer = 0;
function meetDeer(id) {
  if (performance.now() - lastDeer < 700) return;
  lastDeer = performance.now();
  const f = deer.pet(id, me.pos.clone());
  if (!f) return;
  ui.showDeer(f.F.def, f.m);
  if (!me.seat) me.yaw = Math.atan2(f.m.pos.x - me.pos.x, f.m.pos.z - me.pos.z);
}
// 강아지 쓰다듬기 — 내 화면에서만 반응하고 아무것도 보내지 않음
let lastDogPet = 0;
function petDog(id) {
  const d = dogs.find(id);
  if (!d) return;
  const pet = () => {
    if (performance.now() - lastDogPet < 700) return;
    lastDogPet = performance.now();
    dogs.pet(id, me.pos.clone());
    ui.toast(`${d.def.name}가 꼬리를 흔들어요 🐾`);
  };
  ui.showDog(d.def, pet);
  pet();
  if (!sound.enabled) ui.soundNudge();
  const v = d.pos.clone().setY(0).sub(me.pos.clone().setY(0));
  if (!me.seat && v.length() > 1.3 && levelOf(me.pos) === 0) walkTo(d.pos.clone().setY(0).sub(v.normalize().multiplyScalar(0.8)), { type: 'place', name: d.def.name + ' 곁' });
  else if (!me.seat) me.yaw = Math.atan2(d.pos.x - me.pos.x, d.pos.z - me.pos.z);
}
// ---------- 모닥불: 장작 넣기 · 불멍 ----------
// 다른 손님에게는 누를 때만 'log' 하나 (2.5초에 한 번까지, 불 20 m 안에 손님이 있을 때만)
let lastLog = 0, myLogs = 0;
const fireSeatNear = (f) => me.seat && me.seat.pos.distanceTo(f.world()) < 3.4;
function tossLog(id) {
  const f = fires.find(id);
  if (!f || !me.entered) return;
  sound.ensure();
  const st = f.pile ? f.pile.stand() : f.world();
  const far = Math.hypot(st.x - me.pos.x, st.z - me.pos.z) > 1.6 || Math.abs(st.y - me.pos.y) > 1;
  if (far && !fireSeatNear(f) && !fires.gaze) {
    walkTo(st, { type: 'log', id });
    ripple(st);
    ui.toast('🪵 장작더미로 걸어가요');
    return;
  }
  doToss(id);
}
function doToss(id) {
  const f = fires.find(id);
  if (!f) return;
  if (performance.now() - lastLog < 2500) { if (!fires.gaze) ui.toast('불이 장작을 삼키는 중이에요. 잠깐만요'); return; }
  lastLog = performance.now();
  if (!me.seat) me.yaw = Math.atan2(f.world().x - me.pos.x, f.world().z - me.pos.z);
  me.avatar?.wave();
  fires.toss(id, true);
  myLogs++;
  if (!sound.enabled) ui.soundNudge();
  const w = f.world();
  const anyone = [...remotes.values()].some((r) => Math.hypot(r.pos.x - w.x, r.pos.z - w.z) < 20);
  if (anyone) net.send({ t: 'log', f: id });
  if (!fires.gaze) ui.toast(f.level < 0.3 ? `🔥 ${f.name}에 불이 붙었어요` : `🪵 장작을 넣었어요 — 불이 커져요`);
}
let gazeSaved = null, gazeYaw = null;
function startGaze(id) {
  const f = fires.find(id);
  if (!f) return;
  // 앉아 있지 않으면 불 곁 빈 의자로 가서 앉은 뒤 불멍
  if (!fireSeatNear(f)) {
    const w = f.world();
    let best = null, bd = 3.4;
    for (const s of room.seats) {
      if (s.taken || seatTakenByOther(s) || Math.abs(s.fy - w.y) > 1) continue;
      const d = Math.hypot(s.pos.x - w.x, s.pos.z - w.z);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) { walkTo(best.appr, { type: 'seat', seat: best, gaze: id }); ripple(best.appr); ui.toast('🔥 불 곁 자리로 가요'); return; }
  }
  gazeSaved = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, zoomed: cam.userZoomed };
  { const w = f.world(); gazeYaw = Math.atan2(me.pos.x - w.x, me.pos.z - w.z) + 0.95;
    // 벽난로처럼 벽에 붙은 불은 방 쪽에서만 바라봄
    if (f.face != null) { const d = ((gazeYaw - f.face + Math.PI * 3) % (Math.PI * 2)) - Math.PI; gazeYaw = f.face + Math.max(-0.6, Math.min(0.6, d)); } }
  fires.gaze = f;
  fires.gazeT = 0;
  ui.setGaze(true, f.name);
  ui.fireBar(null);
  if (!sound.enabled) ui.soundNudge();
  if (f.level < 0.3) doToss(id);
}
function exitGaze() {
  if (!fires.gaze) return;
  fires.gaze = null;
  ui.setGaze(false);
  if (gazeSaved) { cam.pitch = gazeSaved.pitch; cam.dist = gazeSaved.dist; cam.userZoomed = gazeSaved.zoomed; }
  gazeSaved = null;
}
ui.onFireLog = (id) => tossLog(id);
ui.onFireGaze = (id) => startGaze(id);
ui.onGazeLog = () => { if (fires.gaze) doToss(fires.gaze.id); };
ui.onGazeExit = () => { if (star.on) exitStar(); else if (woodView.on) exitWood(); else exitGaze(); };
window.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (woodView.on) exitWood(); if (fires.gaze) exitGaze(); if (star.on) exitStar(); if (hs.on) stopHide(); });
let gazeTick = 0;
function updateFire(dt) {
  fires.update(dt);
  if (!me.entered) { ui.fireBar(null); return; }
  sound.setCampFire(fires.loudness(me.pos) * (fires.gaze ? 1.3 : 1));
  if (fires.gaze) {
    gazeTick += dt;
    if (gazeTick > 1) {
      gazeTick = 0;
      const mm = Math.floor(fires.gazeT / 60);
      const lv = fires.gaze.level;
      const mood = lv < 0.2 ? '불씨만 남았어요 — 장작을 넣어 주세요' : lv < 0.6 ? '불이 잦아들어요' : lv < 1.2 ? '타닥타닥' : '불길이 높아요';
      ui.gazeInfo(`🔥 ${fires.gaze.name} · ${mm ? mm + '분째' : '불멍 중'} · ${mood}`);
    }
    return;
  }
  const f = fires.nearest(me.pos, 3.4);
  if (!f) { ui.fireBar(null); return; }
  tmpV.copy(f.world()); tmpV.y += 1.35;
  tmpV.project(camera);
  if (tmpV.z > 1) { ui.fireBar(null); return; }
  ui.fireBar({ id: f.id, x: (tmpV.x + 1) / 2 * VW(), y: (1 - tmpV.y) / 2 * VH() });
}

// ---------- 고양이와 놀기 (장난감) ----------
// 메시지: 누를 때만 'play' 한 건 (1.5초에 한 번). 고양이 담당 브라우저가 계획을 세워 cq 로 퍼뜨림
let lastPlay = 0;
const toyOf = (id) => CONFIG.toys.find((t) => t.id === id) || null;
function playCat(id) {
  const c = cats.find(id);
  const toy = toyOf(me.toy);
  if (!c || !toy) return;
  if (performance.now() - lastPlay < 1500) return;
  lastPlay = performance.now();
  sound.ensure();
  if (!me.seat) me.yaw = Math.atan2(c.pos.x - me.pos.x, c.pos.z - me.pos.z);
  me.avatar.playToy(4);
  cats.play(id, me.pos.clone(), toy.id, true);
  net.send({ t: 'play', id, y: toy.id, p: [+me.pos.x.toFixed(2), +me.pos.z.toFixed(2), +me.pos.y.toFixed(2)] });
  ui.toast(`${toy.ico} ${c.def.name}와 ${toy.name}로 놀아요`);
  if (!sound.enabled) ui.soundNudge();
}
function callCat(key) {
  const toy = toyOf(me.toy);
  if (performance.now() - lastPlay < 1500) return;
  lastPlay = performance.now();
  sound.ensure();
  const c = cats.playTower(key, me.pos.clone(), toy?.id || '', true);
  if (!c) return;
  net.send({ t: 'play', tw: key, y: toy?.id || '', p: [+me.pos.x.toFixed(2), +me.pos.z.toFixed(2), +me.pos.y.toFixed(2)] });
  if (toy) me.avatar.playToy(6);
  ui.toast(`🐾 ${c.def.name}가 ${CONFIG.products[key]?.name || '캣타워'}로 올라가요${toy ? ` — ${toy.ico} 흔들어 주세요` : ''}`);
}
ui.onToyPick = (id) => {
  me.toy = id || null;
  store.set('toy', me.toy);
  me.avatar?.setToy(me.toy);
  net.send(helloMsg());
  const t = toyOf(me.toy);
  ui.toast(t ? `${t.ico} ${t.name}를 빌렸어요 — 고양이를 눌러 놀아 주세요` : '장난감을 반납했어요. 고마워요!');
};
ui.getToy = () => me.toy;

// ---------- 숨은 아깽이 찾기 (내 화면에서만) ----------
let hsTick = 0, hsKey = null;
function startHide(key) {
  if (!hs.start(key)) return;
  hsKey = key;
  sound.ensure();
  hs.onChange = () => ui.gameBar(hs.status(), stopHide);
  ui.gameBar(hs.status(), stopHide);
  ui.toast('🔍 아기 고양이 꼭꼭이가 숨었어요');
}
function stopHide() { if (!hs.on) return; hs.stop(true); ui.gameBar(null); if (hs.found) ui.toast(`꼭꼭이를 ${hs.found}번 찾았어요 🐾`); }
function updateHide(dt) {
  if (!hs.on) return;
  hs.update(dt);
  hsTick += dt;
  if (hsTick > 0.5) {
    hsTick = 0;
    ui.gameBar(hs.status(), stopHide);
    const far = hs.spots.every((sp) => sp.eyes.distanceTo(me.pos) > 9);
    if (far) stopHide();
  }
}

// ---------- 별멍 (밤 · 바깥 · 비 안 올 때) ----------
const star = { on: false, t: 0, meteors: 0, saved: null, tick: 0 };
const canStar = () => me.entered && dayNight.night > 0.6 && isOutdoor(me.pos) && !room.rainOn;
function startStar() {
  if (!canStar()) { ui.toast(room.rainOn ? '비가 와서 별이 안 보여요 ☔' : '🌌 별멍은 밤에 바깥에서 해요'); return; }
  if (!me.seat) {
    let best = null, bd = 5;
    for (const s of room.seats) {
      if (s.taken || seatTakenByOther(s) || s.cinema || Math.abs(s.fy - me.pos.y) > 1) continue;
      if (!isOutdoor(s.pos)) continue;
      const d = Math.hypot(s.pos.x - me.pos.x, s.pos.z - me.pos.z);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) { walkTo(best.appr, { type: 'seat', seat: best, star: true }); ripple(best.appr); ui.toast('🌌 하늘이 잘 보이는 자리로 가요'); return; }
  }
  beginStar();
}
function beginStar() {
  if (star.on || !canStar()) return;
  if (fires.gaze) exitGaze();
  star.on = true; star.t = 0; star.tick = 0;
  star.saved = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, zoomed: cam.userZoomed };
  sky.wantConst = true;
  ui.setGaze(true, '', 'star');
  document.querySelector('#gazeConst').textContent = '✨ 별자리 끄기';
  if (me.avatar) me.avatar.root.visible = false;
  sound.ensure();
  if (!sound.enabled) ui.soundNudge();
}
function exitStar() {
  if (!star.on) return;
  star.on = false;
  sky.wantConst = false;
  ui.setGaze(false);
  if (me.avatar) me.avatar.root.visible = true;
  if (star.saved) { cam.yaw = star.saved.yaw; cam.pitch = star.saved.pitch; cam.dist = star.saved.dist; cam.userZoomed = star.saved.zoomed; }
}
sky.onMeteor = () => {
  if (!me.entered || !isOutdoor(me.pos) || room.rainOn) return;
  star.meteors++;
  if (star.on) { ui.gazeInfo(`✨ 별똥별! 소원을 빌어 보세요 · 오늘 ${star.meteors}개`); star.tick = -2.5; }
};
ui.onStarGaze = () => startStar();
ui.onConst = () => { sky.wantConst = !sky.wantConst; return sky.wantConst; };
function updateStar(dt) {
  sky.update(dt, dayNight.night, camera.position, !room.rainOn);
  const chip = canStar() && !star.on && !fires.gaze;
  if (chip !== star.chip) { star.chip = chip; ui.starChip(chip); }
  if (!star.on) return;
  star.t += dt;
  if (!canStar()) { exitStar(); ui.toast(room.rainOn ? '비가 와서 별이 가려졌어요' : '날이 밝았어요'); return; }
  star.tick += dt;
  if (star.tick > 4) {
    star.tick = 0;
    const mm = Math.floor(star.t / 60);
    const tips = ['북쪽 하늘의 국자 모양 — 북두칠성', '은하수 양쪽의 견우성과 직녀성', '남쪽 바다 위 — 오리온의 허리띠 세 별', 'W 모양 카시오페이아', '가만히 보면 별똥별이 떨어져요'];
    ui.gazeInfo(`🌌 별멍 ${mm ? mm + '분째' : '중'} · ${tips[Math.floor(star.t / 4) % tips.length]}${star.meteors ? ` · 별똥별 ${star.meteors}개` : ''}`);
  }
}

// ---------- 바닷가 폭죽 놀이 (밤) ----------
// 메시지: 쏠 때만 'fw' 한 건 (3초에 한 번). 씨앗값을 같이 보내 모두 같은 모양으로 터짐
let lastFw = 0;
const fwView = { on: false, idle: 0, saved: null };
function startFwView() {
  if (fwView.on || fires.gaze || star.on) return;
  fwView.on = true; fwView.idle = 0;
  fwView.saved = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, zoomed: cam.userZoomed };
}
function endFwView() {
  if (!fwView.on) return;
  fwView.on = false;
  const s0 = fwView.saved;
  if (s0) { cam.yaw = s0.yaw; cam.pitch = s0.pitch; cam.dist = s0.dist; cam.userZoomed = s0.zoomed; }
}
function updateFwView(dt) {
  fw.update(dt);
  if (!fwView.on) return;
  fwView.idle = fw.busy() ? 0 : fwView.idle + dt;
  if (fwView.idle > 4) endFwView();
}
function openFireworks() {
  if (dayNight.night < 0.6) { ui.toast('🎆 폭죽은 밤에 해요 — 오른쪽 위 ☀️ 단추로 밤으로 바꿔 보세요'); return; }
  const b = room.fwBox;
  if (!b) return;
  if (Math.hypot(b.stand.x - me.pos.x, b.stand.z - me.pos.z) > 2.2 || levelOf(me.pos)) { walkTo(b.stand, { type: 'fw' }); ripple(b.stand); ui.toast('🎆 폭죽 상자로 가요'); return; }
  ui.openFireworks(FW_KINDS, fireFw);
}
function fireFw(kind) {
  if (performance.now() - lastFw < 3000) { ui.toast('발사 통이 식는 중이에요. 잠깐만요'); return; }
  lastFw = performance.now();
  sound.ensure();
  const b = room.fwBox;
  const seed = (Math.random() * 4294967295) >>> 0;
  const x = +(b.launchX + (Math.random() - 0.5) * 0.8).toFixed(2);
  const k = FW_KINDS.find((q) => q.id === kind);
  me.avatar.wave();
  if (kind === 'sparkler') fw.addSparkler(me.avatar, 40);
  else { fw.launch(kind, seed, x, true); startFwView(); }
  net.send({ t: 'fw', k: kind, s: seed, x });
  ui.toast(`${k?.ico || '🎆'} ${k?.name || '폭죽'}!`);
  if (!sound.enabled) ui.soundNudge();
}

// ---------- 필사 (책상 있는 자리) ----------
// 철학아틀라스 「오늘의 필사」를 공책에 옮겨 쓰기. 내 화면에서만 (메시지 0건)
let copySaved = null;
async function startCopy() {
  if (!me.seat?.desk || copy.on) return;
  if (fires.gaze) exitGaze();
  if (star.on) exitStar();
  if (fwView.on) endFwView();
  sound.ensure();
  copySaved = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, zoomed: cam.userZoomed };
  copy.t = 0;
  const ok = await copy.open(me.seat);
  if (!ok) { ui.toast('필사 문장을 불러오지 못했어요'); return; }
  guideEvent('copy');
  if (me.avatar) me.avatar.root.visible = false;
  sound.setFocus(1);   // 배경 소리를 낮춰 필기 소리가 또렷하게
  ui.hideCard();
  if (!sound.enabled) ui.soundNudge();
  if (!IS_MOBILE) setTimeout(() => document.querySelector('#cpInput')?.focus(), 400);
}
function exitCopy() {
  if (!copy.on) return;
  copy.close();
  sound.setFocus(0);
  if (me.avatar) me.avatar.root.visible = true;
  if (copySaved) { cam.yaw = copySaved.yaw; cam.pitch = copySaved.pitch; cam.dist = copySaved.dist; cam.userZoomed = copySaved.zoomed; }
  copySaved = null;
}
copy.onClose = () => exitCopy();
copy.onInk = () => me.avatar?.writing(0.5);
copy.onFinish = (n, r) => {
  fx.hearts(copy.book.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.2, 0)), 4);
  sound.pageTurn?.(1);
  ui.toast(r ? `✍️ 「${n.ko.slice(0, 16)}…」 필사를 마쳤어요 · ${r.min}분 · 정확도 ${r.acc}% · 공책에 ${r.count}편` : '🎧 한 편을 다 들었어요');
};
copy.onNotebook = (list) => ui.openCopybook(list);
document.querySelector('#copyChip').addEventListener('click', () => startCopy());
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && copy.on) exitCopy(); });
// ---------- 첫 방문 길잡이 ----------
// 이 기기에서 처음 온 손님에게만 세 걸음 (store 'guide': 'done' 다 봄 · 'off' 그만 보기). 이미 있는 걸어가기를 그대로 씀. 메시지 0건
const guide = { on: false, step: 0 };
const GUIDE = [
  { ev: 'book', title: '책 한 권 꺼내 보기', line: '📚 가까운 책장 앞으로 데려다 드릴게요. 책등(책의 옆면)을 눌러 보세요', go: () => guideGoBook() },
  { ev: 'copy', title: '한 문장 옮겨 적기', line: '✍️ 책상 자리에 앉아 「✍️ 필사하기」를 눌러 보세요. 끝까지 쓰지 않아도 돼요', go: () => guideGoDesk() },
  { ev: 'fire', title: '모닥불 가에서 쉬기', line: '🔥 불 곁 의자에 앉아 잠깐 쉬어 가요', go: () => guideGoFire() },
];
const nearOf = (list) => list.reduce((a, b) => (!a || b.d < a.d ? b : a), null);
const farOf = (p, from) => Math.hypot(p.x - from.x, p.z - from.z) + Math.abs(p.y - from.y) * 4;   // 층이 다르면 계단을 돌아가니 멀게
// 길잡이가 데려갈 곳 (길찾기 시험에서도 씀)
function guideSpots(from = me.pos) {
  // 1. 가장 가까운 1층 책: 책 둘레 여덟 방향 중 걸을 수 있는 자리 (같은 안 · 밖, 책에서 1.1 m 안)
  const books = bookSpots().filter((b) => b.y < 2.4).map((b) => ({ b, d: Math.hypot(b.x - from.x, b.z - from.z) })).sort((a, b) => a.d - b.d).slice(0, 6);
  let book = null;
  for (const { b } of books) {
    const inside = inCabin(b);
    const cands = [];
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2;
      const p = new THREE.Vector3(b.x + Math.cos(a) * 0.8, 0, b.z + Math.sin(a) * 0.8);
      pushOut(room, p, 0.22);
      const db = Math.hypot(p.x - b.x, p.z - b.z);
      if (db < 1.1 && db > 0.35 && inCabin(p) === inside) cands.push({ p, d: p.distanceTo(from) });
    }
    const c = nearOf(cands);
    if (c) { book = c.p; break; }
  }
  // 2. 가장 가까운 필사 책상 의자 (걸상 · 바 자리는 빼고)
  const desk = nearOf(room.seats.filter((s) => s.desk && !s.taken && !seatTakenByOther(s) && !/걸상|바$/.test(s.name || '')).map((s) => ({ s, d: farOf(s.appr, from) })))?.s || null;
  // 3. 가장 가까운 불 곁 빈 의자
  let fire = null;
  for (const f of fires.list) {
    const w = f.world();
    for (const s of room.seats) {
      if (s.taken || seatTakenByOther(s) || Math.abs(s.fy - w.y) > 1 || s.pos.distanceTo(w) >= 3.3) continue;
      const d = farOf(s.appr, from);
      if (!fire || d < fire.d) fire = { s, f, d };
    }
  }
  return { book, desk, fire };
}
function guideGoBook() {
  const { book } = guideSpots();
  if (!book) { ui.toast('📚 책장은 서점 안 곳곳에 있어요'); return; }
  walkTo(book); ripple(book);
}
function guideGoDesk() {
  const { desk } = guideSpots();
  if (!desk) { ui.toast('✍️ 빈 책상 자리가 없어요. 조금 뒤에 다시 눌러 보세요'); return; }
  walkTo(desk.appr, { type: 'seat', seat: desk }); ripple(desk.appr);
}
function guideGoFire() {
  const { fire } = guideSpots();
  if (!fire) { ui.toast('🔥 불 곁 자리가 모두 찼어요'); return; }
  walkTo(fire.s.appr, { type: 'seat', seat: fire.s }); ripple(fire.s.appr);
  ui.toast(`🔥 ${fire.f.name} 곁으로 가요`);
}
function guideShowStep() {
  const g = GUIDE[guide.step];
  ui.guideShow({ n: guide.step + 1, total: GUIDE.length, title: g.title, line: g.line });
}
function guideStart() {
  guide.on = true; guide.step = 0;
  guideShowStep();
  GUIDE[0].go();
}
function guideNext() {
  guide.step++;
  if (guide.step < GUIDE.length) { guideShowStep(); return; }
  guide.on = false;
  store.set('guide', 'done');
  ui.guideShow({ done: true, title: '다 둘러봤어요', line: '🐾 이제 마음대로 돌아다녀 보세요. 🧭 가볼 곳에서 영화관 · 바닷가 · 루프탑으로도 가요' });
  setTimeout(() => { if (!guide.on) ui.guideHide(); }, 10000);
}
function guideEvent(ev) { if (guide.on && GUIDE[guide.step]?.ev === ev) guideNext(); }
ui.onGuideGo = () => { if (guide.on) GUIDE[guide.step].go(); };
ui.onGuideSkip = () => { if (guide.on) guideNext(); };
ui.onGuideStop = () => {
  const wasOn = guide.on;
  guide.on = false;
  ui.guideHide();
  if (wasOn) { store.set('guide', 'off'); ui.toast('🧭 길잡이는 오른쪽 위 「길잡이 다시 보기」로 언제든 다시 볼 수 있어요'); }
};
ui.onGuideAgain = () => { if (me.entered) guideStart(); };

// ---------- 목공방: 앞치마 · 10명 · 목공 멍 ----------
function shopCount() { let n = 0; for (const r of remotes.values()) if (inShop(r.pos)) n++; return n; }
function toggleApron(point) {
  if (Math.hypot(point.x - me.pos.x, point.z - me.pos.z) > 2.2) { const to = new THREE.Vector3(point.x - 0.9, 0, point.z); walkTo(to, { type: 'apron' }); ripple(to); return; }
  me.apron = !me.apron;
  store.set('apron', me.apron);
  me.avatar?.setApron(me.apron);
  net.send(helloMsg());
  ui.toast(me.apron ? '🧑‍🔧 앞치마를 둘렀어요' : '앞치마를 벗어 걸어 두었어요');
}
const woodView = { on: false, t: 0, saved: null };
function startWood() {
  if (woodView.on || !me.seat?.wood) return;
  if (fires.gaze) exitGaze();
  if (star.on) exitStar();
  woodView.on = true; woodView.t = 0;
  woodView.saved = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, zoomed: cam.userZoomed };
  workshop.focus = true;
  sound.ensure(); sound.setFocus(1);
  ui.setGaze(true, '', 'wood');
  if (!sound.enabled) ui.soundNudge();
}
function exitWood() {
  if (!woodView.on) return;
  woodView.on = false; workshop.focus = false;
  sound.setFocus(0);
  ui.setGaze(false);
  const s0 = woodView.saved; if (s0) { cam.yaw = s0.yaw; cam.pitch = s0.pitch; cam.dist = s0.dist; cam.userZoomed = s0.zoomed; }
}
document.querySelector('#woodChip').addEventListener('click', () => startCraft());
// ---------- 목공방: 나무 다듬기 (내가 직접 톱질 · 대패질 · 끌질 · 못질) ----------
// 메시지: 도구를 고를 때 · 내려놓을 때만 'em' 한 건 (한 번 한 번은 보내지 않음, 다른 손님 화면에선 팔이 스스로 되풀이)
const craftView = { t: 0, saved: null };
const someoneNear = (m) => [...remotes.values()].some((r) => near(r) < m);
function startCraft(kind) {
  if (!me.seat?.wood) return;
  if (woodView.on) exitWood();
  if (fires.gaze) exitGaze();
  if (!craft.on) {
    craftView.saved = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, zoomed: cam.userZoomed };
    craftView.t = 0;
    craft.start(me.seat, kind || store.get('craftKind', 'saw'));
  } else if (kind && kind !== craft.kind) craft.setKind(kind);
  else if (kind) return;
  store.set('craftKind', craft.kind);
  me.avatar?.stopDance();
  me.avatar?.craft(craft.kind);
  workshop.quiet = true;
  sound.ensure(); sound.setFocus(1);
  if (!sound.enabled) ui.soundNudge();
  document.body.classList.add('crafting');
  ui.craftPanel(true, craft, CRAFTS);
  if (someoneNear(30)) net.send({ t: 'em', k: craft.kind });
}
function exitCraft() {
  if (!craft.on) return;
  craft.stop();
  me.avatar?.craft(null);
  workshop.quiet = false;
  sound.setFocus(0);
  document.body.classList.remove('crafting');
  ui.craftPanel(false);
  const s0 = craftView.saved; if (s0) { cam.pitch = s0.pitch; cam.dist = s0.dist; cam.userZoomed = s0.zoomed; }
  if (someoneNear(30)) net.send({ t: 'em', k: '' });
}
function craftHit() {
  const r = craft.hit();
  if (!r) return;
  me.avatar?.stroke();
  ui.craftUpdate(craft, r);
  if (r.done) {
    fx.hearts(craft.focus().add(new THREE.Vector3(0, 0.2, 0)), 4);
    ui.toast(`🎉 ${r.done.done} 완성! — 내 목공 작품에 하나 더 (이 기기에만 남아요)`);
    setTimeout(() => { if (craft.on) ui.craftUpdate(craft); }, 1700);
  }
}
ui.onCraftHit = craftHit;
ui.onCraftKind = (k) => { startCraft(k); ui.craftPanel(true, craft, CRAFTS); };
ui.onCraftExit = () => exitCraft();
ui.onCraftGaze = () => { exitCraft(); startWood(); };
window.addEventListener('keydown', (e) => {
  if (!craft.on || typing()) return;
  if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); craftHit(); }
  else if (e.key === 'Escape') exitCraft();
});
// ---------- 춤추기 (누를 때만 'em' 한 건, 2.5초에 한 번까지, 30 m 안에 손님이 있을 때만) ----------
let lastDance = 0, danceN = store.get('danceN', 0);
const DANCES = ['흔들흔들', '만세 점프', '빙글빙글', '로봇 춤'];
ui.onDance = () => {
  if (!me.entered || !me.avatar) return;
  if (craft.on) exitCraft();
  if (performance.now() - lastDance < 2500) return;
  lastDance = performance.now();
  const style = danceN++ % DANCES.length;
  store.set('danceN', danceN);
  me.avatar.dance(style);
  ui.toast(`💃 ${DANCES[style]}${style === 0 ? ' — 누를 때마다 다른 춤' : ''}`);
  if (someoneNear(30)) net.send({ t: 'em', k: 'dance', s: style });
};
let woodChipOn = false, woodTick = 0;
function updateWood(dt) {
  workshop.update(dt);
  craft.update(dt);
  if (craft.on) {
    if (!me.seat?.wood) exitCraft();
    else ui.craftNeedle(craft.needle());
  }
  const show = me.entered && !!me.seat?.wood && !woodView.on && !copy.on && !craft.on;
  if (show !== woodChipOn) { woodChipOn = show; document.querySelector('#woodChip').classList.toggle('show', show); }
  if (woodView.on) {
    if (!me.seat?.wood) { exitWood(); return; }
    woodTick += dt;
    if (woodTick > 1) { woodTick = 0; const { act, u } = workshop.now(); ui.gazeInfo(`🪚 목공 멍 · 공방지기가 ${act.name} 중 · ${Math.ceil(16 - u)}초 뒤 다음 일`); }
  }
}

// ---------- 미술관: 작품 보기 · 하트 · 신고 · 올리기 ----------
// 작품을 누르면 그 작품 앞(1.9 m)으로 걸어가서 작품을 마주 보고, 카메라도 눈높이로 내려와 작품을 비춤
const artLook = { on: false, yaw: 0, at: new THREE.Vector3(), saved: null };
const artFront = (f, d = 1.9) => f.pos.clone().add(new THREE.Vector3(Math.sin(f.rotY) * d, 0, Math.cos(f.rotY) * d)).setY(0);
function openArt(slot) {
  const f = room.gallery.frames[slot];
  const front = artFront(f);
  if (Math.hypot(front.x - me.pos.x, front.z - me.pos.z) > 0.7) {
    walkTo(front, { type: 'art', slot }); ripple(front); return;
  }
  lookAtArt(slot);
}
function lookAtArt(slot) {
  const f = room.gallery.frames[slot];
  me.yaw = f.rotY + Math.PI;
  if (!artLook.on) artLook.saved = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, zoomed: cam.userZoomed };
  artLook.on = true; artLook.yaw = f.rotY;
  artLook.at.copy(artFront(f, 0.45)).setY(1.55);
  if (me.avatar) me.avatar.root.visible = false;   // 내 몸이 작품을 가리지 않게
  showArtCard(slot);
}
function endArtLook() {
  if (!artLook.on) return;
  artLook.on = false;
  if (me.avatar) me.avatar.root.visible = true;
  const s0 = artLook.saved;
  if (s0) { cam.pitch = s0.pitch; cam.dist = s0.dist; cam.userZoomed = s0.zoomed; }
  artLook.saved = null;
}
function showArtCard(slot) {
  const s = gallery.slots[slot];
  const f = room.gallery.frames[slot];
  if (!s) { ui.toast(gallery.on ? `${f.no}번 벽은 비어 있어요 — 입구 안쪽 기둥에서 작품을 올릴 수 있어요` : '🖼️ 미술관은 곧 문을 열어요 (작품 서버 준비 중)'); return; }
  ui.showArt({ ...s, no: f.no, img: gallery.imgUrl(s), hearted: gallery.hearted.has(s.id), queue: gallery.queue }, {
    heart: async () => { const ok = await gallery.heart(slot); return ok; },
    report: async () => gallery.report(slot),
  });
}
function openArtUpload() {
  ui.openArtUpload({ on: gallery.on, name: me.name }, (form) => gallery.upload(form));
}

let copyChipOn = false;
function updateCopy(dt) {
  copy.update(dt);
  const show = me.entered && !!me.seat?.desk && !copy.on && !fires.gaze && !star.on;
  if (show !== copyChipOn) { copyChipOn = show; document.querySelector('#copyChip').classList.toggle('show', show); }
}

let lastTreat = 0;
function giveTreat(id) {
  if (performance.now() - lastTreat < 3500) { ui.toast('천천히, 아직 먹는 중이에요'); return; }
  lastTreat = performance.now();
  cats.treat(id, me.pos.clone(), true);
  net.send({ t: 'treat', id, p: [+me.pos.x.toFixed(2), +me.pos.z.toFixed(2)] });
}

function openGuest(id) {
  const r = remotes.get(id);
  if (!r) return;
  const seat = room.seats[r.seat];
  ui.showGuest({ uid: id, name: r.name, drink: r.drink, seat: seat?.name, nook: seat?.nook, blocked: blocked.has(id) }, {
    wave: () => { me.avatar?.wave(); net.send({ t: 'wave' }); },
    walk: () => askPair(id),
    block: () => { const on = blocked.toggle(id); applyBlock(r, id); if (on && pair.id === id) endPair(true, '가린 손님과는 같이 걷지 않아요'); return on; },
  });
}
function applyBlock(r, id) {
  const b = blocked.has(id);
  r.avatar.root.visible = !b;
  if (r.cat) r.cat.model.root.visible = !b;
  if (b) r.avatar.clearBubble();
}

const rippleMesh = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.19, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff5e0', transparent: true, opacity: 0, depthWrite: false }));
rippleMesh.renderOrder = 5;
rippleMesh.userData.noHit = true;
scene.add(rippleMesh);
let rippleT = 1;
function ripple(p) { if (!p) return; rippleMesh.position.set(p.x, p.y + 0.03, p.z); rippleT = 0; }

// ---------- 조작 ----------
const typing = () => document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
const controls = new Controls(canvas, {
  tap: onTap,
  drag: (dx, dy) => { cam.yaw -= dx * 0.0065; cam.pitch = THREE.MathUtils.clamp(cam.pitch + dy * 0.004, 0.35, 1.3); },
  pinch: (s) => { cam.userZoomed = true; cam.dist = THREE.MathUtils.clamp(cam.dist * s, 4.5, cam.maxDist); },
  wheel: (dy) => { cam.userZoomed = true; cam.dist = THREE.MathUtils.clamp(cam.dist * (1 + dy * 0.001), 4.5, cam.maxDist); },
  holdStart: (x, y) => { if (!me.entered) return; const h = floorAt(x, y); if (h) { me.hold = h; me.target = null; me.route = []; } },
  holdMove: (x, y) => { const h = floorAt(x, y); if (h) me.hold = h; },
  holdEnd: () => { me.hold = null; },
});
function floorAt(x, y) {
  ndc.set((x / VW()) * 2 - 1, -(y / VH()) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -me.pos.y);
  return raycaster.ray.intersectPlane(plane, p) ? p : null;
}

// ---------- 네트워크 ----------
const SERVER = !!CONFIG.serverUrl;
let usingServer = SERVER;
const netHandlers = {
  onHost: (host) => { if (host) sendCatSync(); },
  onServerDown: () => switchToP2P(),
  onFull: () => { ui.toast('이 방이 가득 찼어요. 다른 방을 골라 주세요'); ui.reopenEntry(); },
  hello: () => helloMsg(),
  onStatus: (s) => ui.setStatus(s),
  onClientOpen: (send) => { send(helloMsg()); send({ t: 'cs', c: cats.syncMsg(), uid }); },
  onConnected: () => { net.send(helloMsg()); sendState(true); flushSuggestions(); },
  onMessage: (m) => handle(m),
};
let net = SERVER ? new NetServer(uid, netHandlers) : new Net(uid, netHandlers);

function switchToP2P() {
  if (!usingServer) return;
  usingServer = false;
  try { net.stop?.(); } catch { /* 무시 */ }
  for (const id of [...remotes.keys()]) dropRemote(id);
  net = new Net(uid, netHandlers);
  if (me.entered) net.start(me.roomNo ? `s${me.roomNo}` : undefined);
  ui.toast('서버가 붐벼서 손님끼리 직접 연결하는 방식으로 이어서 머물러요');
}

cats.onPlan = (msg) => { if (remotes.size) net.send({ t: 'cq', ...msg }); };
let syncTimer = null;
function sendCatSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { if (cats.isHost && remotes.size) net.send({ t: 'cs', c: cats.syncMsg() }); }, 400);
}

function helloMsg() { return { t: 'hi', n: me.name, l: me.look, d: me.drink?.id || null, mc: me.myCatInfo ? { ...me.myCatInfo, swatches: undefined } : null, y: me.toy || null, a: me.apron ? 1 : 0, uid }; }
let lastSent = '';
function sendState(force = false, goal = null) {
  if (!me.entered) return;
  const st = [+me.pos.x.toFixed(2), +me.pos.z.toFixed(2), +me.yaw.toFixed(2), +me.pos.y.toFixed(2)];
  const seatIdx = me.seat ? me.seat.idx : -1;
  const g = goal ? [+goal.x.toFixed(2), +goal.z.toFixed(2), +goal.y.toFixed(2)] : null;
  const c = mySpace();   // 지금 있는 공간 (서버가 채팅을 같은 공간끼리만 전하게)
  const key = JSON.stringify([st, seatIdx, g, c]);
  if (!force && key === lastSent) return;
  lastSent = key;
  net.send({ t: 'st', p: st, s: seatIdx, g, c });
}

function getRemote(id) {
  let r = remotes.get(id);
  if (!r) {
    const avatar = new Avatar('손님', {});
    scene.add(avatar.root);
    r = { avatar, name: '손님', pos: room.spawn.clone(), yaw: Math.PI, tpos: room.spawn.clone(), tyaw: Math.PI, seat: -1, path: null, last: performance.now(), lookKey: '', drink: null, cat: null, catKey: '' };
    remotes.set(id, r);
    ui.setCount(remotes.size + 1);
    if (cats.isHost) sendCatSync();
  }
  r.last = performance.now();
  return r;
}
function dropRemote(id) {
  const r = remotes.get(id);
  if (!r) return;
  scene.remove(r.avatar.root);
  r.avatar.dispose();
  r.cat?.dispose();
  remotes.delete(id);
  ui.setCount(remotes.size + 1);
}

const isHex = (s) => typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s);
const lookKey = (list, v) => (list.some(([k]) => k === v) ? v : list[0][0]);
const sanitizeLook = (l = {}) => ({ top: isHex(l.top) ? l.top : LOOKS.tops[0], hair: isHex(l.hair) ? l.hair : LOOKS.hairs[0], skin: isHex(l.skin) ? l.skin : LOOKS.skins[0], bc: isHex(l.bc) ? l.bc : LOOKS.bottoms[0], hs: lookKey(LOOKS.hairStyles, l.hs), bt: lookKey(LOOKS.bottomStyles, l.bt), ac: lookKey(LOOKS.accs, l.ac) });
function sanitizeCat(c = {}) {
  const o = {};
  for (const k of ['base', 'dark', 'light', 'orange', 'eye']) o[k] = isHex(c[k]) ? c[k] : undefined;
  o.base ||= '#c8b8a4'; o.dark ||= '#6b5a4c'; o.light ||= '#f4ede2'; o.eye ||= '#b6a443';
  o.stripes = !!c.stripes; o.white = !!c.white; o.patches = !!c.patches;
  o.whiteAmount = Math.max(0, Math.min(1, +c.whiteAmount || 0));
  o.name = cleanText(String(c.name || '')).slice(0, 10);
  return o;
}
const drinkOf = (id) => CONFIG.drinks.find((d) => d.id === id) || null;
const near = (r) => Math.hypot(r.pos.x - me.pos.x, r.pos.z - me.pos.z) + Math.abs(r.pos.y - me.pos.y) * 2;

function handle(m) {
  if (!m || !m.t || m.uid === uid) return;
  switch (m.t) {
    case 'cq':
    case 'cs': {
      if (net.isHost) break;
      getRemote(m.uid);
      cats.isHost = false;
      if (m.t === 'cq') cats.applyPlan(m);
      else if (Array.isArray(m.c)) m.c.forEach((x) => cats.applyPlan(x));
      break;
    }
    case 'hi': {
      const r = getRemote(m.uid);
      const name = cleanText(String(m.n || '손님')).slice(0, 12) || '손님';
      const lookKey = JSON.stringify(m.l || {});
      if (lookKey !== r.lookKey || name !== r.name) {
        const fresh = new Avatar(name, sanitizeLook(m.l));
        scene.remove(r.avatar.root);
        r.avatar.dispose();
        r.avatar = fresh;
        scene.add(fresh.root);
        if (!r.lookKey && !blocked.has(m.uid)) ui.chatLine('', `${name} 님이 서점에 들어왔어요`, 'sys');
        r.lookKey = lookKey; r.name = name;
        applyBlock(r, m.uid);
      }
      r.drink = drinkOf(m.d);
      r.avatar.setDrink(r.drink);
      r.avatar.setToy(toyOf(m.y)?.id || null);
      r.avatar.setApron(!!m.a);
      const ck = JSON.stringify(m.mc || null);
      if (ck !== r.catKey) {
        r.cat?.dispose(); r.cat = null;
        if (m.mc) r.cat = new FollowerCat(scene, room, sanitizeCat(m.mc), name);
        r.catKey = ck;
        applyBlock(r, m.uid);
      }
      break;
    }
    case 'st': {
      const r = getRemote(m.uid);
      if (Array.isArray(m.p)) {
        const p = new THREE.Vector3(+m.p[0] || 0, +m.p[3] || 0, +m.p[1] || 0);
        r.tyaw = +m.p[2] || 0;
        if (Array.isArray(m.g)) {
          if (r.pos.distanceTo(p) > 1.2) r.pos.copy(p);
          const goal = new THREE.Vector3(+m.g[0] || 0, +m.g[2] || 0, +m.g[1] || 0);
          r.path = findPath(room, r.pos, goal);
          r.tpos.copy(goal);
        } else { r.path = null; r.tpos.copy(p); }
      }
      r.seat = Number.isInteger(m.s) && room.seats[m.s] ? m.s : -1;
      r.c = Math.max(0, Math.min(9, m.c | 0));
      break;
    }
    case 'chat': {
      const r = remotes.get(m.uid);
      if (!r || blocked.has(m.uid)) break;
      const text = cleanText(m.m);
      if (!text) break;
      // 공간(모임 방 · 작업 테이블 · 미술관) 안의 말은 그 공간끼리만, 밖의 말은 안으로 들어오지 않음
      const fromSp = m.c != null ? (m.c | 0) : remoteSpace(r);
      const sp = mySpace();
      if (fromSp !== sp) break;
      if (sp === 1) { r.avatar.say(text); ui.clubLine(r.name, text); break; }
      if (sp) { r.avatar.say(text); ui.chatLine(r.name, text); if (craft.on) ui.craftChat(r.name, text); break; }
      if (near(r) > CONFIG.chatRange && !(pair.phase && pair.id === m.uid)) break;   // 같이 걷는 짝의 말은 거리와 상관없이
      r.avatar.say(text);
      ui.chatLine(r.name, text);
      break;
    }
    case 'gift': {
      if (m.to !== uid || blocked.has(m.uid)) break;
      const d = drinkOf(m.d);
      const r = remotes.get(m.uid);
      if (!d) break;
      setDrink(d);
      ui.toast(`☕ ${r?.name || '손님'} 님이 ${d.name}를 건넸어요`);
      ui.chatLine('', `${r?.name || '손님'} 님에게서 ${d.name} 선물`, 'sys');
      fx.hearts(me.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 3);
      break;
    }
    case 'pet': cats.pet(m.id, Array.isArray(m.p) ? new THREE.Vector3(m.p[0], 0, m.p[1]) : null, false); break;
    case 'treat': cats.treat(m.id, Array.isArray(m.p) ? new THREE.Vector3(m.p[0], 0, m.p[1]) : null, false); break;
    case 'wave': { const r = remotes.get(m.uid); if (r && !blocked.has(m.uid)) r.avatar.wave(); break; }
    case 'em': {
      // 춤추기 · 목공 도구 들기/내려놓기
      const r = remotes.get(m.uid);
      if (!r || blocked.has(m.uid)) break;
      if (m.k === 'dance') r.avatar.dance((+m.s || 0) % 4);
      else r.avatar.craft(CRAFTS.some((c) => c.id === m.k) ? m.k : null, true);
      break;
    }
    case 'play': {
      const r = remotes.get(m.uid);
      if (!r || blocked.has(m.uid)) break;
      const pos = Array.isArray(m.p) ? new THREE.Vector3(+m.p[0] || 0, +m.p[2] || 0, +m.p[1] || 0) : r.pos.clone();
      if (m.tw) cats.playTower(String(m.tw), pos, toyOf(m.y)?.id || '', false);
      else cats.play(String(m.id || ''), pos, toyOf(m.y)?.id || 'wand', false);
      r.avatar.playToy(4);
      break;
    }
    case 'fw': {
      const r = remotes.get(m.uid);
      if (!r || blocked.has(m.uid)) break;
      const k = FW_KINDS.find((q) => q.id === m.k);
      if (!k) break;
      if (k.id === 'sparkler') fw.addSparkler(r.avatar, 40);
      else if (dayNight.night > 0.4) fw.launch(k.id, (+m.s >>> 0), Math.max(-30, Math.min(60, +m.x || 0)), false);
      r.avatar.wave();
      break;
    }
    case 'log': {
      const r = remotes.get(m.uid);
      const f = fires.find(String(m.f || ''));
      if (!r || !f || blocked.has(m.uid)) break;
      const w = f.world();
      if (Math.hypot(r.pos.x - w.x, r.pos.z - w.z) > 25) break;
      r.avatar.wave();
      fires.toss(f.id, false);
      break;
    }
    case 'bye': if (pair.id === m.uid) endPair(false, '짝이 서점을 나갔어요'); dropRemote(m.uid); break;
    case 'walk': onPairMsg(m); break;
  }
}

function updateRemotes(dt) {
  const now = performance.now();
  for (const [id, r] of remotes) {
    if (!usingServer && now - r.last > 20000) { dropRemote(id); continue; }
    const before = r.pos.clone();
    if (pair.phase === 'walk' && pair.id === id && Date.now() >= pair.T0) {
      // 같이 산책하는 짝은 내 화면에서도 같은 시각 · 같은 길로 (둘이 늘 나란히)
      const q = pairPos(-pair.side);
      r.path = null; r.seat = -1;
      if (r.pos.distanceTo(q.pos) < 8) r.pos.copy(q.pos); else r.pos.lerp(q.pos, 0.35);
      r.yaw = dampAngle(r.yaw, Math.atan2(q.dir.x, q.dir.z), 10, dt);
      r.tpos.copy(r.pos);
    } else if (r.path && r.path.length) {
      const tgt = r.path[0];
      const d = tgt.clone().sub(r.pos).setY(0);
      const dist = d.length();
      if (dist < 0.08) r.path.shift();
      else {
        r.pos.addScaledVector(d.normalize(), Math.min(dist, 2.2 * dt));
        pushOut(room, r.pos, 0.22);
        r.yaw = dampAngle(r.yaw, Math.atan2(d.x, d.z), 12, dt);
      }
    } else {
      if (r.pos.distanceTo(r.tpos) > 4) r.pos.copy(r.tpos);
      r.pos.lerp(r.tpos, 1 - Math.exp(-8 * dt));
      if (r.pos.distanceTo(r.tpos) < 0.05) r.yaw = dampAngle(r.yaw, r.tyaw, 10, dt);
      else r.yaw = dampAngle(r.yaw, Math.atan2(r.tpos.x - r.pos.x, r.tpos.z - r.pos.z), 10, dt);
    }
    const seat = room.seats[r.seat];
    const speed = before.distanceTo(r.pos) / Math.max(dt, 1e-3);
    if (seat && (!r.path || !r.path.length)) { r.pos.lerp(new THREE.Vector3(seat.pos.x, seat.fy, seat.pos.z), 1 - Math.exp(-10 * dt)); r.yaw = dampAngle(r.yaw, seat.rotY, 10, dt); }
    r.avatar.root.position.copy(r.pos);
    if (seat) r.avatar.root.position.y = r.pos.y + (seat.pos.y - seat.fy - 0.38) * r.avatar.sitting;
    r.avatar.root.rotation.y = r.yaw;
    r.avatar.update(dt, speed > 0.2 ? speed : 0, !!seat && (!r.path || !r.path.length));
    if (!seat && r.avatar.craftKind) r.avatar.craft(null);   // 자리에서 일어나면 도구 내려놓기
    const dd = near(r);
    const hiddenSpot = seat?.nook && dd > 4;
    r.avatar.setLabelVisible(!hiddenSpot && dd < 18);
    const lv = levelOf(r.pos);
    const hideLv = lv && room.hideables.some((h) => h.lv === lv && h.hidden);
    r.avatar.root.visible = !blocked.has(id) && !hideLv;
    r.cat?.simulate(dt, r.pos, r.yaw);
  }
  for (const s of room.seats) s.remoteTaken = false;
  for (const r of remotes.values()) if (room.seats[r.seat]) room.seats[r.seat].remoteTaken = true;
}

// ---------- 채팅 · 음료 · 건의함 · 영화관 · 내 고양이 ----------
const limiter = new ChatLimiter();
ui.onChatSend = (raw) => {
  if (!me.entered) return '먼저 들어와 주세요';
  const text = cleanText(raw);
  if (!text) return '보낼 말이 없어요';
  const err = limiter.check(text);
  if (err) return err;
  me.avatar.say(text);
  const sp = mySpace();
  if (sp) {
    // 공간 채팅: 같은 공간 사람에게만 (멀리 있어도 같은 공간이면)
    if (sp === 1) ui.clubLine(me.name, text, 'me');
    else { ui.chatLine(me.name, text, 'me'); if (craft.on) ui.craftChat(me.name, text, 'me'); }
    if (spaceMates(sp).length) net.send({ t: 'chat', m: text, c: sp });
    else if (sp !== 1) ui.chatLine('', `${SPACE_NAME[sp]}에 아직 아무도 없어요`, 'sys');
    return null;
  }
  ui.chatLine(me.name, text, 'me');
  const anyone = [...remotes.values()].some((r) => !remoteSpace(r) && near(r) <= CONFIG.chatRange + 2);
  // 같이 산책 중이면 짝에게는 거리와 상관없이 (서버가 보는 자리는 6초 뒤 갈 곳이라 멀어 보일 수 있음)
  const mate = pair.phase && pair.id && remotes.has(pair.id) ? pair.id : null;
  if (anyone || mate) net.send(mate ? { t: 'chat', m: text, w: mate } : { t: 'chat', m: text });
  else if (remotes.size) ui.chatLine('', '가까이 아무도 없어서 혼잣말이 되었어요', 'sys');
  return null;
};
function setDrink(d) {
  me.drink = d;
  store.set('drink', d?.id || null);
  me.avatar?.setDrink(d);
  net.send(helloMsg());
}
ui.onDrinkPick = (d) => {
  setDrink(d);
  if (d) { ui.toast(`☕ ${d.name} 한 잔 받았어요`); fx.text(me.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), d.name, '#8a5a35'); }
};
ui.onDrinkButton = () => goCounter();
ui.nearbyGuests = () => [...remotes.entries()].filter(([id, r]) => !blocked.has(id) && near(r) < 12).map(([id, r]) => ({ uid: id, name: r.name }));
let lastGift = 0;
ui.onGift = (to, d) => {
  if (performance.now() - lastGift < 4000) { ui.toast('선물은 조금 천천히요'); return false; }
  lastGift = performance.now();
  net.send({ t: 'gift', to, d: d.id });
  const r = remotes.get(to);
  if (r) fx.hearts(r.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 3);
  return true;
};
ui.onBookOpen = () => { sound.ensure(); sound.pageTurn(); guideEvent('book'); };
ui.canWalkTo = (id) => !!shelfBooks?.where.get(id);
ui.onWalkToBook = (id) => {
  const p = shelfBooks.where.get(id);
  if (!p) return;
  const lvY = p.y > 2.6 ? platformById(1).y : 0;
  walkTo(new THREE.Vector3(p.x, lvY, p.z));
  ui.toast('책이 꽂힌 자리로 걸어가요');
};
ui.onGoCinema = () => {
  const free = (room.cinemaSeats || []).filter((s) => !seatTakenByOther(s));
  const s = free[Math.floor(Math.random() * free.length)];
  if (!s) return;
  walkTo(s.appr, { type: 'seat', seat: s });
  ui.toast('🎬 영화관 자리로 걸어가요');
};
// 가볼 곳
ui.places = [
  { ico: '🎬', name: '숲속 영화관', note: '채널 영상 자동 상영', to: [21.5, 0, 12.0] },
  { ico: '⛺', name: '캠핑장', note: '모닥불 · 텐트 · 캠핑 의자', to: [17.5, 0, -6.0] },
  { ico: '🌊', name: '폭포 · 계곡', note: '바위에 앉아 물소리', to: [28.0, 0, -17.5] },
  { ico: '🏖️', name: '바닷가', note: '파라솔 · 선착장 · 모닥불', to: [13.5, 0, 24.5] },
  { ico: '🪜', name: '루프탑', note: '화로 · 해먹 · 망원경', to: [-1.0, 5.75, 4.0] },
  { ico: '📖', name: '독서 모임 방', note: '루프탑 북서쪽 · 정원 10명 · 앉으면 단체 채팅', to: [-10.2, 5.75, 2.0] },
  { ico: '📚', name: '비밀 서재', note: '책장 문 뒤', to: [-14.2, 0, 7.6] },
  { ico: '🛖', name: '다락', note: '담요 굴 · 독서 천막', to: [-8.0, 2.7, -7.0] },
  { ico: '🌳', name: '나무 위 오두막', note: '사다리 계단 위', to: [44.0, 2.4, -16.0] },
  { ico: '🏯', name: '정자', note: '다리 건너 등불 아래', to: [38.5, 0, -6.0] },
  { ico: '🌼', name: '들꽃 언덕', note: '돗자리 · 나비', to: [41.0, 0, 7.5] },
  { ico: '🛶', name: '선착장 끝', note: '바다 위 숨은 벤치', to: [40.5, 0, 32.5] },
  { ico: '🚶', name: '둘레길 한 바퀴', note: '맵 가장자리 숲 둘레길을 천천히 한 바퀴 걸어요', to: [2.0, 0, 25.5], loop: true },
  ...TRAIL_SPOTS,
  { ico: '🪚', name: '목공방', note: '북쪽 숲 · 대패 · 톱 소리 · 한 번에 10명', to: [1.5, 0, -16.2] },
  { ico: '🖼️', name: 'MK 갤러리', note: '동쪽 미술관 · 손님이 찍은 사진 30점', to: [60.6, 0, 1.0] },
  { ico: '🏡', name: '서점 벽난로', note: '돌아가기', to: [-12.5, 0, 3.7] },
];
ui.onGoPlace = (p) => {
  if (p.loop) { startLoop(); return; }
  const to = new THREE.Vector3(...p.to); walkTo(to, { type: 'place', name: p.name }); ripple(to); ui.toast(`${p.name}(으)로 걸어가요`);
};
// ---------- 둘레길 한 바퀴 ----------
// 고리 위 점을 두 개씩 묶어 한 구간씩 걸음. 구간마다 목적지 한 번만 보냄 (한 바퀴에 17건쯤)
const loopWalk = { on: false, i: 0, n: 0, said: new Set() };
function startLoop() {
  const R = room.ring;
  if (!R?.length) return;
  let bi = 0, bd = Infinity;
  R.forEach((p, i) => { const d = p.distanceTo(new THREE.Vector3(me.pos.x, 0, me.pos.z)); if (d < bd) { bd = d; bi = i; } });
  Object.assign(loopWalk, { on: true, i: bi, n: 0, said: new Set() });
  ui.toast('🚶 둘레길 한 바퀴 — 화면을 누르면 멈춰요');
  loopLeg();
}
function loopLeg() {
  const R = room.ring;
  if (!loopWalk.on) return;
  if (loopWalk.n >= R.length) { loopWalk.on = false; ui.toast('🚶 둘레길 한 바퀴를 다 걸었어요'); return; }
  const step = Math.min(2, R.length - loopWalk.n);
  loopWalk.i = (loopWalk.i + step) % R.length;
  loopWalk.n += step;
  walkTo(R[loopWalk.i].clone(), { type: 'loop' });
}
function loopArrive() {
  for (const sp of TRAIL_SPOTS) {
    if (loopWalk.said.has(sp.name)) continue;
    if (Math.hypot(sp.to[0] - me.pos.x, sp.to[2] - me.pos.z) < 9) { loopWalk.said.add(sp.name); ui.toast(`${sp.ico} ${sp.name} — ${sp.note}`); }
  }
  loopLeg();
}
// ---------- 같이 산책하기: 둘레길을 둘이 나란히 한 바퀴 ----------
// 메시지: 청하기 · 받기(출발 자리와 몇 초 뒤 출발) · 사양 · 그만두기 — 'walk' 한 건씩, 상대 한 명에게만.
// 걷는 동안 둘의 자리는 「출발 시각 + 같은 길」로 각자 계산 (메시지 0). 다른 손님에게는 6초마다 갈 곳 하나('st')
const PAIR_V = 2.2;   // 걷는 빠르기 = 다른 손님 화면의 걷기 빠르기
const pair = { phase: null, id: null, name: '', side: 1, T0: 0, si: 0, route: null, asked: null, askT: 0, cool: new Map(), internal: false, nextSend: 0, said: new Set() };
function pairRoute(si) {
  const R = room.ring, pts = [R[si].clone()];
  for (let k = 1; k <= R.length; k++) {
    for (const q of findPath(room, R[(si + k - 1) % R.length].clone(), R[(si + k) % R.length].clone())) {
      const p = q.clone().setY(0);
      if (p.distanceTo(pts[pts.length - 1]) > 0.05) pts.push(p);
    }
  }
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { pts, lens, L: lens[lens.length - 1] };
}
// 출발 뒤 지금 걸은 거리에서의 자리 (side: 왼쪽 -1 · 오른쪽 +1, 0.4 m 옆)
function pairPos(side, ahead = 0) {
  const { pts, lens, L } = pair.route;
  const d = THREE.MathUtils.clamp(Math.max(0, (Date.now() - pair.T0) / 1000) * PAIR_V + ahead, 0, L);
  let i = 1;
  while (i < lens.length - 1 && lens[i] < d) i++;
  const a = pts[i - 1], b = pts[i], seg = Math.max(1e-6, lens[i] - lens[i - 1]);
  const dir = b.clone().sub(a).normalize();
  const pos = a.clone().lerp(b, THREE.MathUtils.clamp((d - lens[i - 1]) / seg, 0, 1));
  pos.addScaledVector(new THREE.Vector3(dir.z, 0, -dir.x), side * 0.4);
  return { pos, dir, d, L };
}
function askPair(id) {
  const r = remotes.get(id);
  if (!r || blocked.has(id)) return;
  if (pair.phase) { ui.toast('지금 같이 걷는 중이에요'); return; }
  if ((pair.cool.get(id) || 0) > Date.now()) { ui.toast(`${r.name} 님은 다음에 걷자고 했어요 — 조금 있다가 다시 청해 보세요`); return; }
  if (pair.asked && Date.now() - pair.askT < 30000) { ui.toast('먼저 청한 산책의 답을 기다리는 중이에요'); return; }
  pair.asked = id; pair.askT = Date.now();
  net.send({ t: 'walk', k: 'ask', to: id });
  ui.toast(`🚶 ${r.name} 님에게 같이 산책하자고 했어요`);
}
function onPairMsg(m) {
  if (m.to && m.to !== uid) return;
  const r = remotes.get(m.uid);
  if (!r) return;
  if (m.k === 'ask') {
    if (blocked.has(m.uid)) return;
    if (pair.phase || copy.on || craft.on || club.on) { net.send({ t: 'walk', k: 'no', to: m.uid, b: 1 }); return; }
    ui.walkInvite(r.name, () => acceptPair(m.uid), () => net.send({ t: 'walk', k: 'no', to: m.uid }));
  } else if (m.k === 'yes') {
    if (pair.asked !== m.uid || Date.now() - pair.askT > 45000) return;
    pair.asked = null;
    startPair(m.uid, (+m.s || 0) % room.ring.length, THREE.MathUtils.clamp(+m.d || 10000, 3000, 90000), -1);
  } else if (m.k === 'no') {
    if (pair.asked !== m.uid) return;
    pair.asked = null;
    pair.cool.set(m.uid, Date.now() + 10 * 60000);
    ui.toast(m.b ? `${r.name} 님은 지금 다른 걸 하고 있어요` : `${r.name} 님이 다음에 걷자고 해요`);
  } else if (m.k === 'end') {
    if (pair.id === m.uid) endPair(false, `${r.name} 님이 산책을 그만뒀어요`);
  }
}
function acceptPair(id) {
  const r = remotes.get(id);
  if (!r || pair.phase) return;
  const R = room.ring;
  const mid = me.pos.clone().add(r.pos).multiplyScalar(0.5).setY(0);
  let si = 0, bd = Infinity;
  R.forEach((p, i) => { const d = p.distanceTo(mid); if (d < bd) { bd = d; si = i; } });
  const far = Math.max(R[si].distanceTo(me.pos.clone().setY(0)), R[si].distanceTo(r.pos.clone().setY(0)));
  const delay = Math.round(THREE.MathUtils.clamp((far / PAIR_V) * 1.4 + 5, 8, 75) * 1000);
  net.send({ t: 'walk', k: 'yes', to: id, s: si, d: delay });
  startPair(id, si, delay, 1);
}
function startPair(id, si, delayMs, side) {
  const r = remotes.get(id);
  if (!r) return;
  if (loopWalk.on) loopWalk.on = false;
  Object.assign(pair, { phase: 'meet', id, name: r.name, side, si, T0: Date.now() + delayMs, route: pairRoute(si), nextSend: 0, said: new Set() });
  const meet = pairPos(side).pos;
  pair.internal = true; walkTo(meet, { type: 'pairMeet' }); pair.internal = false;
  ripple(meet);
  ui.pairChip(true, `🚶 ${r.name} 님과 같이 산책 · 둘레길 들머리에서 만나요`);
}
function pairStep(dt) {
  if (!remotes.get(pair.id)) { endPair(false, '짝이 보이지 않아요'); return; }
  if (pair.phase === 'meet') { pair.phase = 'walk'; standUp(); me.target = null; me.route = []; me.pending = null; ui.pairChip(true, `🚶 ${pair.name} 님과 나란히 한 바퀴 · 그만두려면 ×`); }
  const q = pairPos(pair.side);
  const gap = q.pos.clone().sub(me.pos).setY(0);
  // 가까우면(3 m 안) 정확히 그 자리 — 시각으로 정해지니 화면이 느린 기기에서도 둘이 어긋나지 않음.
  // 멀면(늦게 왔으면) 길을 찾아 빠르게 따라붙음 (실제 지난 시간으로, 느린 기기도 따라잡게)
  const nowMs = performance.now();
  const realDt = Math.min(0.5, (nowMs - (pair.lastT || nowMs)) / 1000);
  pair.lastT = nowMs;
  if (gap.length() > 3) {
    if (!pair.chase?.length || nowMs > pair.chaseT) { pair.chase = findPath(room, me.pos, q.pos); pair.chaseT = nowMs + 800; }
    let left = 4.8 * realDt;
    while (left > 0 && pair.chase?.length) {
      const d = pair.chase[0].clone().sub(me.pos).setY(0), l = d.length();
      if (l <= left) { me.pos.add(d); left -= l; pair.chase.shift(); } else { me.pos.addScaledVector(d.normalize(), left); left = 0; }
    }
  } else { pair.chase = null; me.pos.copy(q.pos); }
  me.yaw = dampAngle(me.yaw, Math.atan2(q.dir.x, q.dir.z), 10, dt);
  me.target = null; me.route = [];
  // 다른 손님에게: 6초 뒤 내가 있을 곳 하나 (그 사이는 그쪽 화면이 알아서 걸음)
  if (Date.now() >= pair.nextSend) { pair.nextSend = Date.now() + 6000; sendState(true, pairPos(pair.side, 6 * PAIR_V).pos); }
  for (const sp of TRAIL_SPOTS) {
    if (pair.said.has(sp.name) || Math.hypot(sp.to[0] - me.pos.x, sp.to[2] - me.pos.z) > 9) continue;
    pair.said.add(sp.name); ui.toast(`${sp.ico} ${sp.name} — ${sp.note}`);
  }
  if (q.d >= q.L) {
    const name = pair.name;
    endPair(false, null);
    fx.hearts(me.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 4);
    ui.toast(`🚶 ${name} 님과 둘레길 한 바퀴를 다 걸었어요`);
    const r = [...remotes.values()].find((x) => x.name === name);
    if (r) me.yaw = Math.atan2(r.pos.x - me.pos.x, r.pos.z - me.pos.z);
  }
}
function endPair(tell, why) {
  if (!pair.phase) return;
  if (tell && pair.id) net.send({ t: 'walk', k: 'end', to: pair.id });
  pair.phase = null; pair.id = null; pair.route = null;
  ui.pairChip(false);
  if (why) ui.toast(`🚶 같이 산책을 마쳤어요 — ${why}`);
  sendState(true);
}
ui.onPairStop = () => endPair(true, null);

// 내 고양이
ui.onPhoto = async (file) => extractCatColors(file);
ui.onAdoptCat = (info) => { me.myCatInfo = info; store.set('mycat', { ...info, swatches: undefined }); spawnMyCat(info, true); net.send(helloMsg()); };
ui.onSendHome = () => { me.myCat?.dispose(); me.myCat = null; me.myCatInfo = null; store.set('mycat', null); net.send(helloMsg()); ui.toast('우리 집 고양이가 집으로 돌아갔어요'); };
ui.getMyCat = () => me.myCatInfo;
function spawnMyCat(info, announce) {
  me.myCat?.dispose();
  me.myCat = new FollowerCat(scene, room, info, me.name);
  if (announce) { ui.toast(`${info.name || '우리 고양이'}(이)가 서점에 들어왔어요`); setTimeout(() => fx.hearts(me.myCat.model.headWorld(), 4), 600); }
}

async function postSuggestion(item) {
  if (!CONFIG.serverUrl) throw new Error('no server');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  const r = await fetch(CONFIG.serverUrl.replace(/\/$/, '') + '/suggest', { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify(item), signal: ctl.signal }).finally(() => clearTimeout(timer));
  if (r.status === 429) { const e = new Error('slow'); e.slow = true; throw e; }
  if (!r.ok) throw new Error('status ' + r.status);
  return r.json();
}
ui.onSuggest = async (text, name) => {
  const item = { m: text.slice(0, 600), n: (name || '').slice(0, 20), room: me.roomNo || 0, t: Date.now() };
  try { await postSuggestion(item); return { ok: true }; } catch (e) {
    if (e.slow) return { ok: false, error: '오늘은 이미 여러 번 넣으셨어요. 내일 다시 들러 주세요' };
    const q = store.get('suggestQueue', []);
    q.push(item);
    store.set('suggestQueue', q.slice(-10));
    return { ok: true, queued: true };
  }
};
async function flushSuggestions() {
  const q = store.get('suggestQueue', []);
  if (!q.length || !CONFIG.serverUrl) return;
  const rest = [];
  for (const it of q) { try { await postSuggestion(it); } catch { rest.push(it); } }
  store.set('suggestQueue', rest);
}

// ---------- 루프탑 독서 모임 방: 의자 10개가 정원, 앉으면 단체 채팅창 ----------
// 메시지: 따로 없음. 'st' 의 c 칸(앉은 의자가 모임 방인지)과 채팅 'chat' 의 c 칸만. 누가 앉았는지는 이미 아는 자리로 각자 셈
const club = { on: false, t: 0, saved: null, members: new Set(), seenAt: new Map(), names: new Map(), signN: -1, warnT: 0 };
const inClubSeat = (r) => !!room.seats[r.seat]?.club;
// ---------- 공간 채팅: 1 독서 모임 방 · 2 · 3 목공방 작업 테이블 1 · 2 · 4 미술관 안 · 0 그 밖(가까운 사람끼리) ----------
const SPACE_NAME = { 1: '독서 모임 방', 2: '작업 테이블 1', 3: '작업 테이블 2', 4: '미술관 안' };
function spaceOf(seat, pos) {
  if (seat?.club) return 1;
  if (seat?.table != null) return 2 + seat.table;
  if (pos && inHall(pos)) return 4;
  return 0;
}
const mySpace = () => (me.entered ? spaceOf(me.seat, me.pos) : 0);
const remoteSpace = (r) => (r.c != null ? r.c : spaceOf(room.seats[r.seat], r.pos));
const spaceMates = (sp) => [...remotes.entries()].filter(([id, r]) => remoteSpace(r) === sp && !blocked.has(id));
const space = { cur: 0, t: 0 };
function updateSpace(dt) {
  const sp = mySpace();
  if (sp !== space.cur) {
    const was = space.cur;
    space.cur = sp;
    // 공간이 바뀌면 바로 알림 (걷는 중이면 갈 곳도 같이 — 다른 손님 화면에서 멈추지 않게)
    const goal = me.route?.length ? me.route[me.route.length - 1] : me.target;
    sendState(true, goal || null);
    if (sp >= 2) ui.chatLine('', sp === 4 ? '🖼️ 미술관 안 — 여기서 한 말은 미술관 안 사람에게만 가요' : `🪚 ${SPACE_NAME[sp]} — 여기서 한 말은 이 테이블 사람에게만 가요`, 'sys');
    else if (was >= 2 && !sp) ui.chatLine('', '다시 가까운 사람과 이야기해요', 'sys');
  }
  space.t -= dt;
  if (space.t <= 0) {
    space.t = 1;
    const n = sp >= 2 ? spaceMates(sp).length + 1 : 0;
    ui.spaceTag(sp >= 2 ? `${sp === 4 ? '🖼️' : '🪚'} ${SPACE_NAME[sp]} 대화 · ${n}명` : '');
  }
}
const clubMembers = () => [...remotes.entries()].filter(([id, r]) => inClubSeat(r) && !blocked.has(id));
function todayTopic() {
  const n = copy.notes || [];
  if (!n.length) return '';
  const note = n[kstDay() % n.length];
  return note?.qKo ? `${note.qKo}` : '';
}
copy.ready?.then(() => room.club?.drawBoard(todayTopic()));
function startClub() {
  club.on = true; club.t = 0;
  club.saved = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, zoomed: cam.userZoomed };
  club.members = new Set(clubMembers().map(([id]) => id));
  club.seenAt = new Map(); club.names = new Map(clubMembers().map(([id, r]) => [id, r.name]));
  ui.clubOpen(todayTopic());
  ui.clubLine('', '독서 모임 방에 앉았어요 — 여기서 한 말은 이 방 의자에 앉은 사람에게만 보여요', 'sys');
  const names = clubMembers().map(([, r]) => r.name);
  if (names.length) ui.clubLine('', `지금 함께: ${names.join(', ')}`, 'sys');
  else ui.clubLine('', '아직 혼자예요. 누군가 앉으면 알려 드릴게요', 'sys');
  sendState(true);
}
function exitClub() {
  if (!club.on) return;
  club.on = false;
  ui.clubClose();
  const s0 = club.saved; if (s0) { cam.pitch = s0.pitch; cam.dist = s0.dist; cam.userZoomed = s0.zoomed; }
}
ui.onClubLeave = () => { standUp(); sendState(true); };
function updateClub(dt) {
  if (!room.club) return;
  const want = !!me.seat?.club;
  if (want && !club.on) startClub();
  else if (!want && club.on) exitClub();
  const list = clubMembers();
  const n = list.length + (want ? 1 : 0);
  if (n !== club.signN) { club.signN = n; room.club.drawSign(n); }
  if (club.on) {
    club.t += dt;
    // 앉은 지 1.5초가 지나야 알림 (이름이 아직 안 왔거나 잠깐 스친 것은 알리지 않음), 알린 사람만 일어났다고 알림
    const now = new Set(list.map(([id]) => id));
    const tnow = performance.now();
    for (const [id, r] of list) {
      if (!club.seenAt.has(id)) club.seenAt.set(id, tnow);
      if (!club.members.has(id) && tnow - club.seenAt.get(id) > 1500) { club.members.add(id); club.names.set(id, r.name); ui.clubLine('', `${r.name} 님이 자리에 앉았어요`, 'sys'); }
    }
    for (const id of [...club.seenAt.keys()]) if (!now.has(id)) club.seenAt.delete(id);
    for (const id of [...club.members]) if (!now.has(id)) { club.members.delete(id); ui.clubLine('', `${club.names.get(id) || remotes.get(id)?.name || '손님'} 님이 일어났어요`, 'sys'); }
    ui.clubMembers(n, [me.name, ...list.map(([, r]) => r.name)]);
  } else if (me.entered && !me.seat && levelOf(me.pos) === 3) {
    // 꽉 찬 방에 들어서면 한 번 알려 줌
    const R = room.club.rect, p = me.pos;
    const inside = p.x > R.x0 && p.x < R.x1 && p.z > R.z0 && p.z < R.z1;
    club.warnT -= dt;
    if (inside && club.warnT <= 0) { club.warnT = 20; ui.toast(n >= 10 ? '📚 독서 모임 방이 꽉 찼어요 (10/10) — 자리가 비면 앉을 수 있어요' : '📚 빈 의자를 누르면 독서 모임에 들어가요 — 단체 채팅창이 열려요'); }
  }
}

// ---------- 화면 UI 연결 ----------
ui.onEnter = async ({ name, look, soundOn, room: roomChoice }) => {
  me.name = name; me.look = look;
  ui.myName = name;
  store.set('name', name); store.set('look', look);
  if (me.avatar) { scene.remove(me.avatar.root); me.avatar.dispose(); }
  me.avatar = new Avatar(name, look);
  me.avatar.setDrink(me.drink);
  me.avatar.setToy(me.toy);
  me.avatar.setApron(me.apron);
  scene.add(me.avatar.root);
  me.entered = true;
  if (soundOn) { sound.setSfx(store.get('sfx', true)); sound.setEnabled(true); sound.setNight(dayNight.target); ui.setSound(sound.sfxOn); }
  if (me.myCatInfo && !me.myCat) spawnMyCat(me.myCatInfo, false);
  if (usingServer) {
    let n = roomChoice;
    let ok = true;
    if (!n) { try { const info = await fetchRooms(); n = info.best || 1; } catch { ok = false; n = 1; } }
    me.roomNo = n;
    ui.setRoom(n);
    if (ok) { net.stopped = false; net.failures = 0; net.start(n); } else switchToP2P();
  } else net.start(me.roomNo ? `s${me.roomNo}` : undefined);
  if (store.get('guide', null) == null) { guideStart(); return; }   // 이 기기에서 처음 온 손님: 길잡이 (힌트 · 첫 걸음 대신)
  ui.showHint(IS_MOBILE
    ? ['톡: 걸어가기 · 의자를 누르면 앉아요', '책등을 누르면 책이 펼쳐져요', '🧭 가볼 곳에서 영화관 · 바닷가 · 루프탑으로', '숲으로 난 문은 오른쪽(동쪽), 현관은 아래(남쪽)', '🍁 숲 어딘가에 레서판다가 혼자 돌아다녀요']
    : ['바닥을 누르면 걸어가요 (WASD도 돼요)', '책등을 누르면 책이 펼쳐져요 · Enter 로 말하기', '🧭 가볼 곳에서 영화관 · 바닷가 · 루프탑으로', '숲으로 난 문은 오른쪽(동쪽), 현관은 아래(남쪽)', '🍁 숲 어딘가에 레서판다가 혼자 돌아다녀요 — 나무 위도 살펴보세요']);
  walkTo(room.firstWalk);
};
ui.loadRooms = SERVER ? fetchRooms : null;
ui.onToggleRain = () => { room.rainOn = !room.rainOn; cats.rain = room.rainOn; sound.setRain(room.rainOn); store.set('rain', room.rainOn); return room.rainOn; };
cats.birdsPresent = () => room.birdsPresent?.();
ui.onToggleNight = () => { dayNight.target = dayNight.target > 0.5 ? 0 : 1; sound.setNight(dayNight.target); return dayNight.target > 0.5; };
// 🔊 효과음 · 주변 소리 켜기 · 끄기 (이 기기에 기억, store 'sfx'). 배경 음악(🎵)은 그대로.
// 소리를 아직 한 번도 켜지 않았으면(아이폰은 누름이 있어야 소리가 남) 소리를 켜면서 효과음도 켬
ui.onToggleSound = () => {
  if (!sound.enabled) { sound.setSfx(true); store.set('sfx', true); sound.setEnabled(true); sound.setNight(dayNight.target); return true; }
  const on = !sound.sfxOn;
  sound.setSfx(on);
  store.set('sfx', on);
  return on;
};
// 배경 음악 켜기 · 끄기 (이 기기에 기억). 소리 전체가 꺼져 있으면 함께 켬
sound.setMusic(store.get('music', true));
ui.setMusic(sound.musicOn);
ui.onToggleMusic = () => {
  const on = !sound.musicOn;
  sound.setMusic(on);
  store.set('music', on);
  if (on && !sound.enabled) { sound.setSfx(store.get('sfx', true)); sound.setEnabled(true); sound.setNight(dayNight.target); ui.setSound(sound.sfxOn); }
  return on;
};
// 아이폰: 누를 때마다 멈춘 소리를 다시 켜고(잠금 화면 · 다른 앱에서 돌아왔을 때), 무음 스위치와 상관없이 들리게
for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, () => sound.unlock(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) sound.unlock(); });
ui.onWave = () => { if (!me.entered) return; me.avatar?.wave(); net.send({ t: 'wave' }); };
ui.init({ name: me.name, look: me.look, firstLook: !store.get('look', null), night: dayNight.target > 0.5, server: SERVER, rain: store.get('rain', false), lib: LIB });
room.rainOn = cats.rain = store.get('rain', false);
sound.setRain(room.rainOn);
document.getElementById('loading').classList.add('gone');

// ---------- 가까이 있는 고양이 위에 「쓰다듬기」 ----------
const tmpV = new THREE.Vector3();
function updatePetBubble() {
  if (!me.entered) { ui.petBubble(null); return; }
  let best = null, bd = 1.8;
  for (const c of cats.cats) {
    const d = Math.hypot(c.pos.x - me.pos.x, c.pos.z - me.pos.z) + Math.max(0, Math.abs(c.pos.y - me.pos.y) - 1);
    if (d < bd) { bd = d; best = c; }
  }
  if (!best) { ui.petBubble(null); return; }
  best.model.headWorld(tmpV);
  tmpV.y += 0.28;
  tmpV.project(camera);
  if (tmpV.z > 1) { ui.petBubble(null); return; }
  ui.petBubble({ id: best.def.id, name: best.def.name, x: (tmpV.x + 1) / 2 * VW(), y: (1 - tmpV.y) / 2 * VH() });
}
ui.onPetBubble = (id) => petCat(id);

// ---------- 문: 누가 다가가면 열림 ----------
function updateDoors(dt) {
  for (const d of room.doors) {
    let nearDoor = false;
    const close = (p) => Math.hypot(p.x - d.center.x, p.z - d.center.z) < 1.7 && Math.abs(p.y - d.center.y) < 1;
    if (me.entered && close(me.pos)) nearDoor = true;
    for (const r of remotes.values()) if (close(r.pos)) nearDoor = true;
    for (const c of cats.cats) if (close(c.pos)) nearDoor = true;
    if (me.myCat && close(me.myCat.pos)) nearDoor = true;
    d.update(dt, nearDoor);
  }
}

window.addEventListener('pagehide', () => { try { gallery.flushSeen(true); } catch { /* 무시 */ } try { net.send({ t: 'bye' }); } catch { /* 무시 */ } });

let tick = 0;
setInterval(() => {
  tick++;
  if (usingServer || !me.entered) return;
  if (tick % 2 === 0) sendState(true);
  if (tick % 3 === 0) net.send(helloMsg());
}, 1000);

// ---------- 그리기 반복 ----------
// 그리기 빠르기 (1초에 몇 장): 휴대폰은 30장, 가만히 있은 지 6초가 넘으면 20장. 책 · 공책 같은 창이 화면을 덮거나
// 들어가기 화면일 때는 뒤의 숲이 거의 안 보이니 10장 (PC 도 같음). 화면 장 수가 줄면 휴대폰이 덜 뜨거워짐
const clock = new THREE.Clock();
const pace = { last: 0, idleAt: performance.now(), shadowAt: new THREE.Vector3(1e9, 0, 0), n: 0 };
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'input', 'wheel', 'touchstart']) window.addEventListener(ev, () => { pace.idleAt = performance.now(); }, { capture: true, passive: true });
const sheetEl = document.getElementById('sheet');
function targetFps() {
  if (!me.entered || !sheetEl.classList.contains('hidden')) return 10;
  if (!IS_MOBILE) return 0;   // 0 = 화면이 주는 만큼 (보통 60)
  const busy = me.speed > 0 || me.target || pair.phase || fwView.on || performance.now() - pace.idleAt < 6000;
  return busy ? 30 : 20;
}
function frame(now) {
  requestAnimationFrame(frame);
  const want = targetFps();
  if (want && now - pace.last < 1000 / want - 4) return;   // 이번 장은 건너뜀 (4ms 여유: 60Hz 화면에서 30장이 고르게)
  pace.realDt = Math.min(1, (now - pace.last) / 1000);   // 실제로 흐른 시간 (발열 판단용)
  pace.last = now;
  pace.n++;
  const dt = Math.min(want && want < 30 ? 0.12 : 0.05, clock.getDelta());
  const t = clock.elapsedTime;
  updateDayNight(dt, t);
  updateMe(dt);
  const shouldHost = remotes.size === 0 || net.isHost;
  if (shouldHost !== cats.isHost) {
    if (shouldHost) cats.adopt();
    cats.isHost = shouldHost;
    if (shouldHost) sendCatSync();
  }
  cats.update(dt, t);
  dogs.update(dt);
  panda.update(dt);
  deer.update(dt);
  updateFire(dt);
  updateFwView(dt);
  updateHide(dt);
  updateCopy(dt);
  updateWood(dt);
  updateClub(dt);
  updateSpace(dt);
  if (me.entered) gallery.update(dt, me.pos);
  updateRemotes(dt);
  updateDoors(dt);
  fx.update(dt);
  if (rippleT < 1) {
    rippleT += dt * 1.6;
    rippleMesh.material.opacity = (1 - rippleT) * 0.8;
    rippleMesh.scale.setScalar(1 + rippleT * 1.5);
  } else rippleMesh.material.opacity = 0;
  updateCamera(dt);
  updateCutaway(dt);
  if (nextRoom) nextRoom.update(dt, t, dayNight.night);
  if (me.entered) {
    updateCanopies(room, me.pos, camera.position, dt);
    const out = isOutdoor(me.pos);
    sound.setOutdoor(out);
    if (out) {
      sound.setWater(room.stream ? 1 - Math.abs(me.pos.x - room.stream.x(me.pos.z)) / 9 : 0);
      sound.setSea(1 - (SEA_Z - me.pos.z) / 12);
      sound.setFall(room.waterfall ? 1 - me.pos.distanceTo(room.waterfall) / 14 : 0);
    } else { sound.setWater(0); sound.setSea(0); sound.setFall(0); }
  }
  updatePetBubble();
  updateStar(dt);
  sun.target.position.set(cam.target.x, 0, cam.target.z);
  sun.position.copy(sun.target.position).add(SUN_OFFSET);
  // 그림자: 해(카메라가 보는 곳)가 움직였거나, PC 는 매 장 · 휴대폰은 두 장에 한 번
  if (!IS_MOBILE || pace.n % 2 === 0 || pace.shadowAt.distanceToSquared(sun.target.position) > 0.0004) { renderer.shadowMap.needsUpdate = true; pace.shadowAt.copy(sun.target.position); }
  if (look.on) {
    // 흐림의 초점: 내 캐릭터(또는 카메라가 보는 곳)의 화면 높이. 별멍 · 작품 보기 · 필사 땐 흐림을 줄임
    const fx = look.fx || (look.fx = new Diorama(renderer));
    const fp = me.entered && !copy.on && !craft.on && !artLook.on && !club.on ? me.pos.clone().setY(me.pos.y + 0.8) : cam.target.clone();
    const u = fx.mat.uniforms;
    u.focusDist.value += (camera.position.distanceTo(fp) - u.focusDist.value) * Math.min(1, dt * 4);
    const f = fp.project(camera);
    u.focus.value += ((THREE.MathUtils.clamp(f.y * 0.5 + 0.5, 0.25, 0.75)) - u.focus.value) * Math.min(1, dt * 4);
    const want = star.on || fwView.on ? 0 : copy.on || artLook.on ? 0.3 : craft.on || club.on ? 0.55 : 1.0;
    u.blur.value += (want - u.blur.value) * Math.min(1, dt * 3);
    u.bloom.value = 0.12 + dayNight.night * 0.55;   // 밤에 등불 · 모닥불이 더 번지게
    u.time.value = t % 1000;
    diorama.render(scene, camera);
  } else renderer.render(scene, camera);
  // 느린 기기: 들어온 뒤 2~8초 사이 평균이 초당 24장보다 적으면 디오라마를 끔 (직접 고른 적이 있으면 그대로)
  if (me.entered && !look.checked && want !== 10) {   // 창이 덮고 일부러 천천히 그리는 동안은 재지 않음
    look.time += dt; look.frames++;
    if (look.time < 2) look.frames = 0;
    else if (look.time > 8) {
      look.checked = true;
      const fps = look.frames / (look.time - 2);
      if (look.on && !look.chosen && fps < (IS_MOBILE ? 17 : 24)) setLook(false);   // 알림 없이 조용히
    }
  }
  // 오래 쓰다 휴대폰이 뜨거워지면 기기가 스스로 느려짐 → 정한 장 수의 75%도 못 그리는 12초가 두 번 이어지면 디오라마를 끔
  if (IS_MOBILE && look.on && !look.chosen && look.checked && want && want !== 10) {
    const h = pace.heat || (pace.heat = { t: 0, got: 0, exp: 0, slow: 0 });
    h.t += pace.realDt; h.got++; h.exp += pace.realDt * want;
    if (h.t > 12) {
      h.slow = h.got < h.exp * 0.75 ? h.slow + 1 : 0;
      h.t = h.got = h.exp = 0;
      if (h.slow >= 2) setLook(false);
    }
  }
  placeTags(camera, VW(), VH(), me.entered ? me.pos : cam.target);
}
requestAnimationFrame(frame);
if (NEXT) {
  const bodies = function* () {
    if (me.entered) yield { p: me.pos, r: 0.46 };
    for (const r of remotes.values()) yield { p: r.pos, r: 0.46 };
    for (const c of cats.cats) yield { p: c.pos, r: 0.34 };
    if (me.myCat) yield { p: me.myCat.pos, r: 0.34 };
    for (const o of [panda, ...(dogs.dogs || [])]) if (o.pos) yield { p: o.pos, r: 0.36 };
  };
  NEXT.installNext({ scene, room, renderer, camera, raycaster, shelfBooks, cabinKids, bodies }).then((n) => { nextRoom = n; window.shop.next = n; }).catch((e) => console.warn('새 1층을 못 불러와 옛 모습으로 둡니다', e));
}

window.shop = { deer, panda, pace, targetFps, guide, guideSpots, guideStart, guideEvent, pair, askPair, acceptPair, onPairMsg, pairPos, club, startClub, handle, renderer, look, setLook, workshop, craft, startCraft, exitCraft, craftHit, gallery, artLook, endArtLook, startWood, exitWood, woodView, toggleApron, openArt, openArtUpload, shopCount, sound, copy, startCopy, exitCopy, loopWalk, startLoop, fwView, startFwView, endFwView, scene, camera, room, me, cats, dogs, fires, sky, fw, hs, star, startStar, exitStar, startHide, stopHide, playCat, callCat, fireFw, openFireworks, startGaze, exitGaze, tossLog, get net() { return net; }, cam, dayNight, onTap, pick, remotes, walkTo, switchToP2P, LIB, CABIN, program, ui };
