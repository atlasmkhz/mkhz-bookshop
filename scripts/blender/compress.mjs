import { NodeIO, Accessor } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, textureCompress, meshopt, weld } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp';
const [,, src, dst, q] = process.argv; await MeshoptEncoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); const d = await io.read(src), hi = q === 'hi';
for (const t of d.getRoot().listTextures()) t.setName(t.getName() || t.getURI());
const TILE = /floor|t_log|t_shelf|t_beam|t_oak|t_stone|oak_veneer|stone_wall/, BIG = /ArmChair|Sofa|painted_wooden_chair|round_wooden_table|WoodenTable|wooden_table|rug|t_linen|linen|leaves|calathea|anthurium|pic/i;
const size = n => TILE.test(n) ? (hi ? 2048 : 1024) : BIG.test(n) ? (hi ? 1024 : 512) : (hi ? 512 : 256);
const groups = {}; const mats = d.getRoot().listMaterials();
for (const m of mats) { m.setRoughnessFactor(.9).setMetallicFactor(0).setEmissiveFactor([0,0,0]); m.setMetallicRoughnessTexture(null).setEmissiveTexture(null).setOcclusionTexture(null); const n = m.getNormalTexture(); if (n && !hi && size(n.getName()) < 512) m.setNormalTexture(null); }
const alpha = new Set(mats.filter(m => /leaves|calathea|anthurium/i.test(m.getName())).map(m => m.getBaseColorTexture())), nor = new Set(mats.map(m => m.getNormalTexture()).filter(Boolean));
await d.transform(prune({ keepAttributes: true, keepExtras: false }), dedup());
for (const t of d.getRoot().listTextures()) { const s = size(t.getName()); let b = sharp(Buffer.from(t.getImage())); const md = await b.metadata(); b = b.resize({ width: Math.min(s, md.width), height: Math.min(s, md.height), fit: 'inside' }); if (!alpha.has(t)) b = b.removeAlpha(); t.setImage(new Uint8Array(await b.webp({ quality: nor.has(t) ? (hi ? 86 : 78) : hi ? 82 : 74, alphaQuality: 90 }).toBuffer())).setMimeType('image/webp'); }
const { EXTTextureWebP } = await import('@gltf-transform/extensions'); d.createExtension(EXTTextureWebP).setRequired(true);
for (const me of d.getRoot().listMeshes()) for (const p of me.listPrimitives()) { for (const s of p.listSemantics()) { const a = p.getAttribute(s); 
  if (/^_B[FND]$/i.test(s)) { const x = a.getArray(), u = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) u[i] = Math.round(Math.min(1, Math.max(0, x[i])) * 255); a.setArray(u).setNormalized(true); }
  else if (s === 'COLOR_0') { const n = a.getElementSize(), c = a.getCount(), u = new Uint16Array(c * 3), e = []; for (let i = 0; i < c; i++) { a.getElement(i, e); for (let k = 0; k < 3; k++) u[i * 3 + k] = Math.round(Math.min(1, e[k]) * 65535); } a.setType('VEC3').setArray(u).setNormalized(true); }
  else if (/^TANGENT|^COLOR_1/.test(s) || (/^_/.test(s) && !/^_B[FND]$/i.test(s))) p.setAttribute(s, null); } }
await d.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeTexcoord: 14, quantizeNormal: 10, quantizeColor: 16, quantizeGeneric: 8, quantizationVolume: 'mesh' }));
await io.write(dst, d); let tr = 0, dc = 0; for (const me of d.getRoot().listMeshes()) for (const p of me.listPrimitives()) { dc++; tr += p.getIndices().getCount() / 3; } console.log(q, 'draws', dc, 'tris', tr, 'tex', d.getRoot().listTextures().length, d.getRoot().listTextures().map(t => t.getImage().byteLength).reduce((a, b) => a + b, 0) / 1e6, 'attr', d.getRoot().listMeshes()[0].listPrimitives()[0].listSemantics().join(' '));
