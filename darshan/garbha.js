// The Kala Hata dwara VR darshan set inside the vimana of the Shree Mandira model (Amlan, 27 Dec 2026): the sanctum's dark walls,
// the carved Ratnavedi, the four deities, Bhudevi, Sridevi and Madhava, the diyas and incense, the lights, all as in the VR darshan.
// The Kala Hata dwara stands open in the jagamohana's west wall; the VR room's other door (the exit) is gone. A second pair of
// the same doors, darker, makes the Jaya-Vijaya dwara between the nata mandapa and the jagamohana.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { setupVRProps } from './vrprops.js';
import { buildRatnavedi } from './ratnavedi.js';
import { buildRoom, DOOR } from './walls.js';
import { wrapSudarshan } from './wraps.js';
import { buildDoors } from './doors.js';
import { buildSmog } from './smog.js';
import { buildIdols } from './idols.js';
// (29 Dec) the deities' set: on a headset (Quest 2) the baked light set of the VR darshan (simpler shapes, the detail in normal maps,
// 4.9 MB), otherwise the full set; loaded only when the sanctum is built
const loadSet = () => window.__VR_LITE
  ? Promise.all(['./set_lite_1.bin', './set_lite_2.bin'].map(p => fetch(new URL(p, import.meta.url)).then(r => { if (!r.ok) throw new Error(p + ' ' + r.status); return r.arrayBuffer(); })))
      .then(([a, b]) => { const u = new Uint8Array(a.byteLength + b.byteLength); u.set(new Uint8Array(a), 0); u.set(new Uint8Array(b), a.byteLength); return u.buffer; })   // in two halves: GitHub's upload takes files of under 4 MB
  : import('./set_glb.js').then(m => { const bs = atob(m.default), b = new Uint8Array(bs.length); for (let i = 0; i < bs.length; i++) b[i] = bs.charCodeAt(i); return b.buffer; });
// (from the VR page) on the headset, plain lit materials, except gold, gems and the polished Ratnavedi, which keep their shine
function liteMaterials(G, keep) {
  const cache = new Map();
  const conv = m => {
    if (!m || !m.isMeshStandardMaterial) return m;
    if (/^(Gold|Gem)/.test(m.name) || m.metalness >= 0.6 || keep.has(m)) return m;
    const n = new THREE.MeshLambertMaterial({ name: m.name, map: m.map, color: m.color, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity,
      transparent: m.transparent, opacity: m.opacity, side: m.side, alphaTest: m.alphaTest, vertexColors: m.vertexColors, depthWrite: m.depthWrite });
    if (m.metalness > 0.3 && m.envMap) { n.envMap = m.envMap; n.combine = THREE.MixOperation; n.reflectivity = 0.35 * m.metalness; }
    if (m.onBeforeCompile && m.onBeforeCompile.toString().includes('vWY')) n.onBeforeCompile = m.onBeforeCompile;
    if (m.normalMap) { n.normalMap = m.normalMap; n.normalScale = m.normalScale.clone(); if (m.userData.nrmUV2) { n.userData.aoA = m.userData.aoA; nrmUV2(n); } }
    return n;
  };
  const one = m => { if (!cache.has(m)) cache.set(m, conv(m)); return cache.get(m); };
  G.traverse(o => { if (!o.isMesh || !o.material) return; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); o.castShadow = o.receiveShadow = false; });
}

function nrmUV2(m) {   // (from the VR page) the baked normal map reads the second UV set
  m.userData.nrmUV2 = true;
  m.normalMap.updateMatrix(); const nrmT = { value: m.normalMap.matrix };
  m.onBeforeCompile = sh => {
    sh.uniforms.nrmT = nrmT;
    sh.vertexShader = sh.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\n#if !defined( USE_LIGHTMAP ) && !defined( USE_AOMAP )\nattribute vec2 uv2;\n#endif\nuniform mat3 nrmT;\nvarying vec2 vNUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvNUv = ( nrmT * vec3( uv2, 1.0 ) ).xy;');
    let f = sh.fragmentShader.replace('#include <normalmap_pars_fragment>', 'varying vec2 vNUv;\n' + THREE.ShaderChunk.normalmap_pars_fragment.replace(/vUv/g, 'vNUv'))
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/vUv/g, 'vNUv'));
    if (m.userData.aoA) f = f.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D( normalMap, vNUv ).a * ' + m.userData.aoA.toFixed(3) + ';');
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'nrmUV2' + (m.userData.aoA || '');
  m.needsUpdate = true;
}
if (typeof window !== 'undefined') window.__nrmUV2 = window.__nrmUV2 || nrmUV2;

function lowerBody(body) {
  const p = body.geometry.attributes.position, v = new THREE.Vector3(), pts = [];
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(body.matrixWorld); pts.push(v.x, v.y, v.z); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
  let best = { w: 0 }; const top = y0 + 0.4 * (y1 - y0), band = 0.008, st = (top - y0) / 60;
  // (28 Dec) one pass over the points instead of sixty: the same slices and the same answer, much faster on the full models
  const A = new Float64Array(61).fill(Infinity), B = new Float64Array(61).fill(-Infinity), ZA = new Float64Array(61).fill(Infinity), ZB = new Float64Array(61).fill(-Infinity);
  for (let i = 0; i < pts.length; i += 3) { const y = pts[i + 1]; if (y > top + band) continue;
    const k0 = Math.max(1, Math.ceil((y - band - y0) / st)), k1 = Math.min(60, Math.floor((y + band - y0) / st));
    for (let k = k0; k <= k1; k++) { if (Math.abs(y - (y0 + st * k)) >= band) continue; A[k] = Math.min(A[k], pts[i]); B[k] = Math.max(B[k], pts[i]); ZA[k] = Math.min(ZA[k], pts[i + 2]); ZB[k] = Math.max(ZB[k], pts[i + 2]); } }
  for (let k = 1; k <= 60; k++) if (B[k] - A[k] > best.w) best = { w: B[k] - A[k], cx: (A[k] + B[k]) / 2, cz: (ZA[k] + ZB[k]) / 2 };
  return best;
}

// front: the world x of the jagamohana's inner west face; floor: the sanctum floor's world height; jv: where the Jaya-Vijaya
// doorway's outer face is (world x, its floor, its width) on the nata mandapa side
// (28 Dec) the black stone floor of the desktop VR darshan: 2 ft tiles, fine black grain, each tile toned a little differently, thin dark joints
function slateTex() {
  const N = 1024, TILES = 4, T = N / TILES, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  const perm = new Uint8Array(512); { let sd = 7; for (let i = 0; i < 256; i++) perm[i] = i;
    for (let i = 255; i > 0; i--) { sd = (sd * 16807) % 2147483647; const j = sd % (i + 1); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i]; }
  const hv = (x, y) => perm[(perm[x & 255] + y) & 255] / 255;
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hv(xi, yi), b = hv(xi + 1, yi), cc = hv(xi, yi + 1), dd = hv(xi + 1, yi + 1); return a + (b - a) * u + (cc - a) * v + (a - b - cc + dd) * u * v; };
  const tile = []; let sd = 99; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < TILES * TILES; k++) tile.push({ ox: r() * 300, oy: r() * 300, tone: 0.9 + r() * 0.2, rot: r() < 0.5 });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T), tl = tile[ty * TILES + tx];
    const grain = (hv(x * 7 + 3, y * 13 + 1) - 0.5) * 0.07 + (vn(x * 0.45, y * 0.45) - 0.5) * 0.06;
    let L = (0.085 + grain) * tl.tone; let R = L, G = L, B = L * 1.06;
    const ex = Math.min(x % T, T - 1 - x % T), ey = Math.min(y % T, T - 1 - y % T), edge = Math.min(ex, ey);
    if (edge < 2) { R = G = B = 0.035; } else if (edge < 4) { R *= 0.75; G *= 0.75; B *= 0.75; }
    const i = (y * N + x) * 4; d[i] = Math.min(255, R * 255); d[i + 1] = Math.min(255, G * 255); d[i + 2] = Math.min(255, B * 255); d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const b = new THREE.CanvasTexture(c); b.wrapS = b.wrapT = THREE.RepeatWrapping;
  return { map: t, bump: b, tile: TILES * 0.6096 };
}
export function buildGarbha({ renderer, camera, front, floor, jv, closed = false }) {
  return new Promise((resolve, reject) => {
    const FT = 0.3048, PD = 10.4 * FT, PH = 4 * FT;
    const G = new THREE.Group(); G.name = 'garbhagriha';
    const jewelEnv = (() => {
      try {
        const s = new THREE.Scene(); s.background = new THREE.Color(0x040302);
        const box = new THREE.BoxGeometry(1, 1, 1);
        const glow = (r, g, b, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); s.add(m); };
        glow(7, 5.2, 3.4, 0, 3.2, 7, 3.5, 2.2, 0.2); glow(3.2, 1.7, 0.6, 0, -1.2, 3.5, 0.8, 0.4, 0.2);
        glow(1.8, 1.0, 0.4, -6, 1.2, 0, 0.2, 0.6, 0.6); glow(1.8, 1.0, 0.4, 6, 1.2, 0, 0.2, 0.6, 0.6);
        glow(0.12, 0.1, 0.09, 0, 0, -8, 16, 10, 0.2); glow(0.08, 0.09, 0.16, 0, 9, 0, 16, 0.2, 16);
        const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromScene(s, 0.035).texture; pm.dispose(); return t;
      } catch (e) { return null; }
    })();
    const lights = [], solids = [];
    const stone = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x1c1c1d).convertSRGBToLinear(), roughness: 0.7 });
    const wood = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xc49a6c).convertSRGBToLinear(), roughness: 0.7, side: THREE.DoubleSide });
    const ORDER = ['Balabhadra', 'Subhadra', 'Jagannath', 'Sudarshan'], GAP0 = FT, GAP = 0.2 * FT, BUFFER = FT;
    const CYL_H = 18 * 0.0254, CYL_K = { Balabhadra: 0.75, Subhadra: 0.75, Jagannath: 0.75, Sudarshan: 2 };
    const ARM = 1.134 / 1.048, SCALE = { Balabhadra: ARM, Subhadra: ARM, Jagannath: 1, Sudarshan: 0.81 };
    loadSet().then(buf => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(buf, '', g => {
      const wrap = []; g.scene.traverse(n => { if (n.name && !n.isMesh && n.children.length === 1 && n.parent && n.parent !== g.scene) wrap.push(n); });
      for (const n of wrap) { n.children[0].name = n.name; n.name = n.name + '_holder'; }
      const figs = [];
      for (const name of ORDER) {
        const o = g.scene.getObjectByName(name); if (!o) continue;
        o.traverse(n => {
          if (!n.isMesh) return;
          if (n.name.endsWith('_face') || (n.parent && n.parent.name.endsWith('_face'))) {
            n.material.alphaTest = 0.5; n.material.transparent = false; n.material.metalness = 0; n.material.roughness = 0.6;
            for (const m of (Array.isArray(n.material) ? n.material : [n.material])) {
              const nm = m.name || '';
              if (/^Gold/.test(nm)) { m.metalness = 0.85; m.roughness = 0.3; if (jewelEnv) { m.envMap = jewelEnv; m.envMapIntensity = 1.3; } }
              else if (/^Gem/.test(nm)) { m.metalness = 0; m.roughness = 0.05; if (jewelEnv) { m.envMap = jewelEnv; m.envMapIntensity = 2.4; } }
              else if (/^Thread/.test(nm)) { m.roughness = 1; }
              else if (/^Cloth/.test(nm)) { m.roughness = 0.95; m.metalness = 0; m.emissiveMap = m.map; m.emissive.set(0xffffff); m.emissiveIntensity = 0.16; }
              m.needsUpdate = true;
            }
            n.receiveShadow = true;
          } else { n.material = n.material && n.material.normalMap ? Object.assign(wood.clone(), { normalMap: n.material.normalMap, normalScale: n.material.normalScale.clone() }) : wood; n.castShadow = n.receiveShadow = true; }
          if (n.geometry.attributes.uv2) for (const m of [].concat(n.material)) if (m.normalMap) nrmUV2(m);
          // the painted layers came in as see-through, which stops them writing depth: in the temple's larger scene the bodies were
          // then drawn over Balabhadra's and Subhadra's faces (Amlan, 27 Dec)
          for (const m of [].concat(n.material)) { m.depthWrite = true; m.transparent = false; }
        });
        if (name === 'Sudarshan') wrapSudarshan(o, SCALE[name]);
        o.scale.setScalar(SCALE[name]); o.position.set(0, 0, 0); o.updateMatrixWorld(true);
        const body = o.getObjectByName(name + '_body') || o;
        figs.push({ name, o, bb: new THREE.Box3().setFromObject(body), lb: lowerBody(body) });
      }
      const widths = figs.reduce((t, f) => t + f.bb.max.x - f.bb.min.x, 0);
      const total0 = widths + GAP0 * (figs.length - 1), total = widths + GAP * (figs.length - 1), PWn = total + 2 * BUFFER;
      let x = -total0 / 2; const mid = x + total / 2;
      // the carved Ratnavedi, as in the VR darshan
      const zb = -PD / 2, z0 = zb + 2.75, z1 = zb + 2.945, z2 = zb + 3.145, W2 = PWn / 2, a1 = 2.72, a2 = 1.94;
      const O = [[-W2, zb], [W2, zb], [W2, z0], [a1, z0], [a1, z1], [a2, z1], [a2, z2], [-a2, z2], [-a2, z1], [-a1, z1], [-a1, z0], [-W2, z0]].map(([px, pz]) => [mid + px, pz]);
      const rv = buildRatnavedi({ outline: O, H: PH }); G.add(rv);
      // (28 Dec, round 3, Amlan: "the Ratnavedi's carving isn't visible at all") its stone a good deal lighter, so the relief catches
      // the diyas' and the lamp's light
      { const seen = new Set(); rv.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.color && !seen.has(m)) { seen.add(m); m.color.multiplyScalar(2.4); } }); }
      // the sanctum: back and side walls of the VR room; its front is the jagamohana's west wall, and the exit door is gone
      // (28 Dec, round 3, Amlan) the back wall 1.16 m further back, where his map has it (2.85 m behind the Ratnavedi); the walls in
      // the halls' lime wash, darker; the floor the halls' flagstones
      const GM = window.__garbhaMats || {};
      const room = buildRoom({ mid, zBack: -PD / 2, y0: floor, noFront: true, noLeft: true, back: 1.16, wallTex: GM.wall || null, wallColor: 0x3c3834 }); G.add(room.group);
      const op = room.openings[0];
      // place the room: its doorway on the jagamohana's inner west face, on the temple's axis, the deities looking east
      G.rotation.y = Math.PI / 2; G.position.set(front - op.c.z, floor, op.c.x);
      G.updateMatrixWorld(true);
      const DR = buildDoors(room, { envMap: jewelEnv });
      if (!closed) for (const d of DR.doors) for (const l of d.leaves) l.pivot.rotation.y = -l.sd * THREE.MathUtils.degToRad(98);   // open, unless the visitor is to knock (the darshan journey)
      solids.push(...DR.colliders);
      // (29 Dec, the darshan journey) a lamp's warm light on the shut doors from the jagamohana side, so their silver and the knockers read
      if (closed) { const dl = new THREE.PointLight(0xffb36a, window.__DOORK ?? 3.8, 9, 1.5); const fp = DR.doors[0].front(1.5); dl.position.set(fp.x, 3.0, fp.z); G.add(dl); lights.push(dl); }
      // the floor: black stone, and a dark lid over the walls' tops
      const bnd = room.bounds;
      const FW = bnd.xR - bnd.xL + 0.7, FD = bnd.zF - bnd.zB + 0.7;
      let flm; if (GM.floor) { const t = GM.floor.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(FW / 3, FD / 3); t.needsUpdate = true; flm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, color: 0xc8c0b6 }); }
      else { const sl = slateTex(); for (const t of [sl.map, sl.bump]) t.repeat.set(FW / sl.tile, FD / sl.tile); flm = new THREE.MeshStandardMaterial({ map: sl.map, bumpMap: sl.bump, bumpScale: 0.004, roughness: 0.82 }); }
      const fl = new THREE.Mesh(new THREE.BoxGeometry(FW, 0.1, FD), flm);
      fl.position.set((bnd.xL + bnd.xR) / 2, -0.05, (bnd.zB + bnd.zF) / 2); fl.receiveShadow = true; G.add(fl); solids.push(fl);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(bnd.xR - bnd.xL + 1, 0.3, bnd.zF - bnd.zB + 1), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      lid.position.set((bnd.xL + bnd.xR) / 2, 16.1, (bnd.zB + bnd.zF) / 2); G.add(lid);
      room.group.traverse(o => { if (o.isMesh) solids.push(o); });
      rv.traverse(o => { if (o.isMesh && !o.isInstancedMesh) solids.push(o); });
      { const blk = new THREE.Mesh(new THREE.BoxGeometry(PWn, PH + 2.2, z2 - zb), new THREE.MeshBasicMaterial()); blk.visible = false;   // nobody climbs the Ratnavedi
        blk.position.set(mid, (PH + 2.2) / 2, (zb + z2) / 2); G.add(blk); solids.push(blk); }
      // smoke high up, kept inside the room's walls
      const smog = buildSmog(room.centre, { size: Math.max(bnd.xR - bnd.xL, bnd.zF - bnd.zB) + 0.4 }); G.add(smog.group);
      // the deities on their stands
      for (const f of figs) {
        const w = f.bb.max.x - f.bb.min.x, cx = x - f.bb.min.x; x += w + GAP;
        const MOVE = { Sudarshan: [0.014, -0.524] }, mv = MOVE[f.name] || [0, 0], onStand = f.name !== 'Sudarshan';
        f.o.position.set(cx + mv[0], PH + (onStand ? CYL_H : 0), mv[1]); G.add(f.o);
        f.o.traverse(o => { o.userData.idol = true; o.layers.enable(2); });   // (28 Dec) the deities keep their own look: no matte pass, no ambient occlusion
        const D = CYL_K[f.name] * f.lb.w;
        if (onStand) { const cyl = new THREE.Mesh(new THREE.CylinderGeometry(D / 2, D / 2, CYL_H, 96), stone); cyl.position.set(cx + mv[0] + f.lb.cx, PH + CYL_H / 2, f.lb.cz + mv[1]); cyl.castShadow = cyl.receiveShadow = true; G.add(cyl); }
      }
      { const s = PWn / 1411, at = (lx, ly) => ({ x: mid + (lx - 705.5) * s, y: PH, z: zb + ly * (3.145 / 634) });
        let mf = null; g.scene.traverse(o => { if (!mf && o.name === 'Madhava') mf = o; });
        if (!mf) mf = figs.find(f => f.name === 'Jagannath')?.o;
        const ig = buildIdols({ madhavaFrom: mf, envMap: jewelEnv, at: { Bhudevi: at(819, 488), Sridevi: at(1208, 488), Madhava: at(1315, 488) } });
        ig.traverse(o => { o.userData.idol = true; o.layers.enable(2); }); G.add(ig); }
      // lights, as in the VR darshan (no shadow maps here: the temple's sun has its own)
      const props = setupVRProps({ scene: G, camera, jewelEnv });
      const base = new THREE.Vector3(mid, PH + CYL_H, 0), bulb = base.clone().add(new THREE.Vector3(0, 2.6, 4.92));
      const spot = new THREE.SpotLight(0xffd7a0, 1.7, 20, Math.min(0.95, Math.atan((total / 2 + 2.4) / 4.92)), 0.85, 1);
      spot.position.copy(bulb); spot.target.position.copy(base).add(new THREE.Vector3(0, 0.6, 0)); G.add(spot, spot.target); lights.push(spot);
      spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0006; spot.shadow.camera.near = 1; spot.shadow.camera.far = 16;
      // (28 Dec) fewer lamps, for speed: every lamp is paid for on every pixel of the whole scene. The fill at the bulb, the two
      // door lamps and the high bulb become one warm room light, calibrated against the desktop VR darshan from the same spot
      const room1 = new THREE.PointLight(0xffcf98, 1, 30, 1.3); G.add(room1); lights.push(room1);
      const zf = z2 + 0.245, dx = 2.73;
      // (28 Dec, round 3, Amlan) the diyas twice the size, five cotton wicks laid side by side (|||||), five flames, and more light.
      // One lamp per diya: the flames beside the first carry none, so the light count stays as it was
      // (29 Dec, Amlan) one and a half times the old size, not twice; the five wicks lie close, a few crossing, and burn as one fire
      const DK = 1.5, zD = z2 + 0.245 * DK, J = [[-0.009, 0.07], [-0.004, -0.05], [0, 0], [0.004, 0.06], [0.009, -0.04]];
      for (const sd of [-1, 1]) { const diya = props.makeDiya(true); diya.scale.setScalar(DK); diya.position.set(mid + sd * dx, 0, zD); G.add(diya);
        const wick = diya.children.slice(3).filter(o => o.isMesh);   // the cotton threads, after the bowl, the ghee and the oil
        for (const [ox, ry] of J) if (ox || ry) for (const w of wick) { const c = w.clone(); c.position.x += ox; c.rotation.y = ry; diya.add(c); }
        const f = props.makeFlame(new THREE.Vector3(mid + sd * dx, 0.057 * DK, zD - 0.122 * DK), 1.35 * DK * 1.15, 4.0, 0.5, 7.0, 0.32, false);   // the plain flame: the rich one is a custom shader the temple's logarithmic depth hides
        f.scale.x = 1.7; }
      props.incense.position.set(mid, 0, zf - 0.06); G.add(props.incense);
      room1.position.set(room.centre.x, 6.5, (room.centre.z + bulb.z) / 2);
      const fill = new THREE.PointLight(0xffc27a, 0.75 * 2.9, 14, 1.2);   // (28 Dec, round 3) stronger, so the Ratnavedi's carving reads fill.position.copy(bulb); G.add(fill); lights.push(fill);   // low, for the Ratnavedi's front
      room1.intensity = window.__ROOMK ?? 0.85; spot.intensity *= window.__SPOTK ?? 1.7;   // (28 Dec, round 2) Amlan: the deities read too bright, their textures already carry the lamp light
      // the spotlight and the high bulb cast shadows as in the desktop VR darshan, switched on only while you are in the sanctum
      // (28 Dec) calibrated against the desktop VR darshan rendered from the same spot: in the temple's renderer these lamps come out
      // about three times weaker (wall, cloth and Ratnavedi brightness all match at x2.9), so they are scaled once here
      const shadowLights = [];   // shadow maps from lights inside the room break under the temple's logarithmic depth buffer (28 Dec), so none cast here
      G.traverse(o => { if (o.isPointLight && !lights.includes(o)) lights.push(o); if (o.isLight) o.castShadow = false;
        if (o.isMesh) for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m && !m.envMap) m.envMapIntensity = 0; });   // lit as in the VR darshan, not by the sky
      G.updateMatrixWorld(true);
      // the smoke's noise works in world space: give it the room's centre in the world
      { const wc = room.centre.clone(); G.localToWorld(wc); smog.group.traverse(o => { if (o.material && o.material.uniforms && o.material.uniforms.uC) o.material.uniforms.uC.value.set(wc.x, wc.z); }); }
      // the Jaya-Vijaya dwara: the same doors, darker, in the doorway between the nata mandapa and the jagamohana
      const JG = new THREE.Group(); JG.name = 'jaya-vijaya';
      const jop = { name: 'jaya-vijaya', c: new THREE.Vector3(jv.x, jv.floor, 0), out: new THREE.Vector3(1, 0, 0), along: new THREE.Vector3(0, 0, -1), w: jv.w, T: 0.6, post: 0.35, wallG: JG };
      const JD = buildDoors({ openings: [jop] }, { envMap: jewelEnv });
      JG.traverse(o => { if (o.isMesh) { for (const m of [].concat(o.material)) { if (m.metalness > 0.3) { m.color.multiplyScalar(0.55); m.metalness = 0.55; } } } });
      for (const d of JD.doors) for (const l of d.leaves) l.pivot.rotation.y = -l.sd * THREE.MathUtils.degToRad(98);
      solids.push(...JD.colliders);
      JG.updateMatrixWorld(true);
      if (window.__VR_LITE) { const keep = new Set(); rv.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => keep.add(m)); }); liteMaterials(G, keep); liteMaterials(JG, keep); }
      let tPrev = null;
      resolve({ group: G, jv: JG, lights, solids, shadowLights, doors: DR, update(t) { props.update(t); smog.update(t); DR.update(t, tPrev === null ? 0 : Math.min(0.1, t - tPrev)); tPrev = t; } });
    }, e => reject(e))).catch(e => reject(e));
  });
}
