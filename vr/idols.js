// The three small idols on the Ratnavedi (Figma 278:1034): Bhudevi (silver) and Sridevi (gold) as thick reliefs made from
// their photos, and Madhava, a small sandalwood copy of Jagannath's own shape in a loose white cloth (24 Dec)
import * as THREE from 'three';
import { IDOLS } from '../darshan/idols_data.js';

const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
function jpgTex(b64, srgb) {
  const t = new THREE.Texture(), im = new Image();
  im.onload = () => { t.image = im; t.needsUpdate = true; };
  im.src = 'data:image/jpeg;base64,' + b64;
  if (srgb) t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function relief(d, envMap) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bytes(d.pos).buffer), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bytes(d.uv).buffer), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes(d.idx).buffer), 1));
  for (const [s, c] of d.groups) g.addGroup(s, c, g.groups.length);
  g.computeVertexNormals();
  const gold = d.metal === 'gold';
  const face = new THREE.MeshStandardMaterial({ name: 'IdolPhoto', map: jpgTex(d.tex, true), normalMap: jpgTex(d.nrm, false), normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.5, metalness: 0.35, envMap, envMapIntensity: 0.7 });
  const rest = new THREE.MeshStandardMaterial({ name: 'IdolMetal', color: new THREE.Color(gold ? 0x8a6a30 : 0x8e8e92).convertSRGBToLinear(), metalness: 0.75, roughness: 0.42, envMap, envMapIntensity: 0.9 });
  const m = new THREE.Mesh(g, [face, rest]); m.name = d.name; m.castShadow = m.receiveShadow = true;
  return m;
}

// lay a round painted decal onto a surface by casting each of its points onto the mesh
function decal(target, b64, centre, dir, up, r, reach = 0.4 * r) {
  const geo = new THREE.RingGeometry(r * 0.02, r, 32, 10); const p = geo.attributes.position;   // rings inside, so it can follow the curve
  const side = new THREE.Vector3().crossVectors(up, dir).normalize(), rc = new THREE.Raycaster(), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    o.copy(centre).addScaledVector(side, x).addScaledVector(up, y).addScaledVector(dir, 0.08);
    rc.set(o, dir.clone().negate()); rc.far = 0.08 + reach; const h = rc.intersectObject(target, false)[0];
    const q = h ? h.point.clone().addScaledVector(dir, 0.0012) : o.clone().addScaledVector(dir, -0.08 + 0.0012);   // no surface near: stay on the plane
    p.setXYZ(i, q.x, q.y, q.z);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: jpgTex(b64, true), roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }));
  return m;
}

function madhava(root, H) {
  // root: the headset build's simplified copy (Madhava_*), or else Jagannath himself, whose own parts are copied
  const parts = [];
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse(o => { if (o.isMesh && /^(Jagannath|Madhava)_(body|face|topknot)$/.test(o.name)) parts.push(o); });
  if (!parts.length) return null;
  const grp = new THREE.Group(); grp.name = 'Madhava';
  for (const src of parts) {
    const m = new THREE.Mesh(src.geometry, src.material); m.name = src.name.replace('Jagannath', 'Madhava');
    m.applyMatrix4(src.matrixWorld.clone().premultiply(inv)); grp.add(m);
  }
  grp.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(grp), size = bb.getSize(new THREE.Vector3()), k = H / size.y;
  grp.scale.setScalar(k); grp.updateMatrixWorld(true);
  const body = grp.children.find(m => /body/.test(m.name)), face = grp.children.find(m => /_face/.test(m.name)), knot = grp.children.find(m => /topknot/.test(m.name));
  // plain sandalwood body like the big deities; the face keeps its own painting
  const wood = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xc49a6c).convertSRGBToLinear(), roughness: 0.7, side: THREE.DoubleSide });
  if (body) {
    body.material = wood;                                   // small enough not to need the baked map
    body.castShadow = body.receiveShadow = true;
  }
  if (face) { const m = face.material.clone(); m.alphaTest = 0.5; m.transparent = false; m.metalness = 0; m.roughness = 0.5; face.material = m; }
  if (knot) knot.material = wood;
  return grp;
}

// a white cloth with salmon borders, wrapped loosely round the round body from under the face to the floor
function clothTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f2eadb'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${150 + Math.random() * 60},${130 + Math.random() * 50},${100 + Math.random() * 40},0.06)`; g.fillRect(Math.random() * 512, Math.random() * 256, 1 + Math.random() * 3, 1); }
  for (let y = 0; y < 256; y += 3) { g.fillStyle = 'rgba(120,100,70,0.035)'; g.fillRect(0, y, 512, 1); }
  g.fillStyle = '#ef8a6c'; g.fillRect(0, 256 - 26, 512, 22); g.fillRect(0, 256 - 34, 512, 3);   // hem border (v = 0 is the bottom)
  g.fillRect(0, 6, 512, 14); g.fillRect(0, 24, 512, 2);                                         // top border
  g.fillRect(242, 0, 28, 256);                                                                   // the front edge where it is tucked
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}
function wrapCloth(grp) {
  const body = grp.children.find(m => /body/.test(m.name)), face = grp.children.find(m => /_face/.test(m.name));
  if (!body) return;
  grp.updateMatrixWorld(true);
  const p = body.geometry.attributes.position, v = new THREE.Vector3(), B = new THREE.Box3().setFromObject(body), hh = B.max.y - B.min.y;
  const fc = face ? new THREE.Box3().setFromObject(face).getCenter(new THREE.Vector3()) : null, bc = B.getCenter(new THREE.Vector3());
  const fwd = fc && fc.z < bc.z ? -1 : 1;
  // the round body's outline: widest radius in each slice of the lower part (arms and head are higher)
  const top = 0.44, NB = 24, rad = new Array(NB).fill(0), cx = [], cz = [];
  const pts = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(body.matrixWorld); const yn = (v.y - B.min.y) / hh; if (yn < top) pts.push([v.x, v.y, v.z, yn]); }
  const ax = pts.reduce((a, q) => a + q[0], 0) / pts.length, az = pts.reduce((a, q) => a + q[2], 0) / pts.length;
  for (const [x, , z, yn] of pts) { const k = Math.min(NB - 1, Math.floor(yn / top * NB)); rad[k] = Math.max(rad[k], Math.hypot(x - ax, z - az)); }
  for (let k = 1; k < NB; k++) if (!rad[k]) rad[k] = rad[k - 1];
  const rmax = Math.max(...rad);
  // loose: it hangs from the widest point down to the floor instead of tucking in under the belly
  const kw = rad.indexOf(rmax);
  let R = rad.map((r, k) => k <= kw ? rmax : r);                    // below the widest point it falls straight
  for (let it = 0; it < 4; it++) R = R.map((r, k) => (R[Math.max(0, k - 1)] + 2 * r + R[Math.min(NB - 1, k + 1)]) / 4);
  const Rat = t => { const f = t * (NB - 1), k = Math.min(NB - 2, Math.floor(f)), u = f - k; return R[k] * (1 - u) + R[k + 1] * u; };
  const NS = 36, NA = 72, pos = [], uv = [], idx = [];
  const y0 = B.min.y + 0.003, y1 = B.min.y + top * hh;
  for (let j = 0; j <= NS; j++) {
    const t = j / NS, y = y0 + (y1 - y0) * t;
    const r = Rat(t) * (1.05 + 0.03 * (1 - t)) + 0.003 * (1 - t);
    for (let i = 0; i <= NA; i++) {
      const a = i / NA * Math.PI * 2, front = Math.cos(a);   // a = 0 faces forward
      const loose = (1 - t) * (1 - t);                                  // folds deepen towards the hem
      const fold = 1 + (0.03 * Math.sin(a * 7 + 1.3 + 0.8 * Math.sin(a * 2)) + 0.018 * Math.sin(a * 13 + 0.4)) * (0.2 + 0.8 * loose)
        + 0.06 * Math.max(0, 1 - Math.abs(Math.sin(a / 2)) * 5) * (0.3 + 0.7 * loose);   // the gathered front where the end is tucked
      const rr = r * fold;
      pos.push(ax + Math.sin(a) * rr, y, az + fwd * Math.cos(a) * rr); uv.push(((i / NA) + 0.5) % 1.0001, t);
    }
  }
  for (let j = 0; j < NS; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; fwd > 0 ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const tex = clothTex(); tex.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'Cloth_madhava', map: tex, roughness: 0.95, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16 }));
  m.castShadow = m.receiveShadow = true; m.name = 'Madhava_cloth';
  m.applyMatrix4(grp.matrixWorld.clone().invert()); grp.add(m);
}

export function buildIdols({ madhavaFrom, envMap, at, H = 0.40 }) {
  const grp = new THREE.Group(); grp.name = 'small_idols';
  for (const d of IDOLS) {
    const pos = at[d.name]; if (!pos) continue;
    const m = relief(d, envMap); m.position.set(pos.x, pos.y, pos.z); grp.add(m);
  }
  const M = at.Madhava && madhavaFrom ? madhava(madhavaFrom, H) : null;   // 40 cm, as tall as the goddesses
  if (M) {
    const bb = new THREE.Box3().setFromObject(M), c = bb.getCenter(new THREE.Vector3());
    M.position.x += at.Madhava.x - c.x; M.position.z += at.Madhava.z - c.z; M.position.y += at.Madhava.y - bb.min.y;
    M.updateMatrixWorld(true); grp.add(M); wrapCloth(M);
  }
  return grp;
}
