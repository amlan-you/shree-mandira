// The carved Ratnavedi: a stepped black-stone platform with lotus-petal bands, bead rows, mouldings and a chevron centre panel.
// Everything is built here as geometry; repeated parts (petals, beads) are instanced.
import * as THREE from 'three';
import { PETAL_TILE } from './petaltile.js?v=10';

// fine black-grain stone, no joints
function stoneTexture(rep) {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  let sd = 4242; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const small = new Float32Array(66 * 66); for (let i = 0; i < small.length; i++) small[i] = r();
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const at = (a, b) => small[((b % 64 + 64) % 64) * 66 + ((a % 64 + 64) % 64)];
    const A = at(xi, yi), B = at(xi + 1, yi), C = at(xi, yi + 1), D = at(xi + 1, yi + 1); return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const L = 0.085 + (r() - 0.5) * 0.07 + (vn(x / 8, y / 8) - 0.5) * 0.06;
    const i = (y * N + x) * 4; d[i] = L * 255; d[i + 1] = L * 255; d[i + 2] = L * 1.06 * 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  return t;
}

// inward offset of a closed polygon (x, z pairs, any orientation), mitred corners
function offsetPoly(P, d) {
  let area = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1, n = P.length, out = [];
  const nrm = i => { const a = P[i], b = P[(i + 1) % n]; const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return [-dz / L * s, dx / L * s]; };
  for (let i = 0; i < n; i++) {
    const n1 = nrm((i - 1 + n) % n), n2 = nrm(i), k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    out.push([P[i][0] + d * (n1[0] + n2[0]) / k, P[i][1] + d * (n1[1] + n2[1]) / k]);
  }
  return out;
}
// edges of a polygon with their outward normal (the polygon's own orientation decides the sign)
function edgesOf(P) {
  let area = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1;
  return P.map((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    return { a, b, L, t: [dx / L, dz / L], out: [dz / L * s, -dx / L * s] }; });
}

// one lotus petal on a unit plane: x across (-0.5..0.5), y up (0..1), z out; ribbed, with a raised rim and the tip curling out
function petalGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 20, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i) + 0.5;
    const half = 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + v * 0.96)), 0.62) * (1 - 0.22 * v);   // narrow base, full middle, pointed tip
    const x = u * 2 * half, a = Math.abs(u * 2), env = Math.pow(Math.sin(Math.PI * v), 0.55);
    let z = 0.62 * Math.pow(Math.max(0, 1 - a * a), 0.7) * env;                          // gentle dome
    z += 0.16 * Math.pow(Math.cos(a * Math.PI * 3.5) * 0.5 + 0.5, 2) * (1 - a) * env;      // ribs fanning to the tip
    z += 0.30 * Math.exp(-Math.pow((a - 0.86) / 0.06, 2)) * env;                          // raised rim
    z += 0.9 * Math.pow(Math.max(0, v - 0.72) / 0.28, 2.2);                               // the tip curls outward
    p.setXYZ(i, x, v, z);
  }
  g.computeVertexNormals(); return g;
}


// ---- small helpers for the drawings ----
function sample(node) {        // SVG path (M, L, C, Z) of a Figma vector, sampled and placed in image px
  const tok = node.d.match(/[MLCZ]|-?[\d.]+(?:e-?\d+)?/g), out = []; let i = 0, cur = [0, 0], start = [0, 0];
  const put = ([x, y]) => { const m = node.m; out.push([node.x + m[0] * x + m[1] * y, node.y + m[2] * x + m[3] * y]); };
  while (i < tok.length) {
    const c = tok[i++];
    if (c === 'M') { cur = [+tok[i++], +tok[i++]]; start = cur; put(cur); }
    else if (c === 'L') { cur = [+tok[i++], +tok[i++]]; put(cur); }
    else if (c === 'C') { const p1 = [+tok[i++], +tok[i++]], p2 = [+tok[i++], +tok[i++]], p3 = [+tok[i++], +tok[i++]];
      for (let k = 1; k <= 14; k++) { const t = k / 14, u = 1 - t; put([u * u * u * cur[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * cur[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); }
      cur = p3; }
    else if (c === 'Z') { cur = start; }
  }
  return out;
}
function inside(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function edgeDist(P, x, y) { let d = Infinity; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), ex = a[0] + dx * t - x, ey = a[1] + dy * t - y; d = Math.min(d, ex * ex + ey * ey); } return Math.sqrt(d); }
const smooth = t => t * t * (3 - 2 * t);
function mergeGeos(list) {
  let nV = 0, nI = 0; for (const g of list) { nV += g.attributes.position.count; nI += g.index.count; }
  const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), idx = new Uint32Array(nI); let ov = 0, oi = 0;
  for (const g of list) { pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3);
    const ix = g.index.array; for (let k = 0; k < ix.length; k++) idx[oi + k] = ix[k] + ov; ov += g.attributes.position.count; oi += ix.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
// vectors traced by Amlan over the reference image (Figma, FNP-Designs, node 240:3641)
const VEC = {"profile": {"x": 84.5, "y": 356, "m": [1, 0, 0, 1], "d": "M 10 0 C 15 24.5 19 56 55.5 66.5 L 55.5 73 C 53 74.33333337306976 47.200000047683716 78.30000019073486 44 83.5 C 45.83333337306976 86.83333325386047 50.69999980926514 93.89999997615814 55.5 95.5 L 55.5 102 C 46.666666984558105 107.33333349227905 27.09999990463257 122.70000076293945 19.5 141.5 C 11.900000095367432 160.29999923706055 3.3333332538604736 164.33333334326744 0 164"}, "upOuter": {"x": 554.419, "y": 324.219, "m": [1, 0, 0, 1], "d": "M 98.57791900634766 103.28134155273438 C 93.07791900634766 76.28134155273438 86.07792282104492 -17.21865749359131 14.577922821044922 2.7813425064086914 C -12.419870376586914 10.333773136138916 3.5810546875 33.28125 18.57791519165039 26.78125 C 28.745628356933594 22.114583492279053 52.5810546875 19.481250762939453 66.5810546875 46.28125 C 84.0810546875 79.78125 81.57478332519531 103.28134155273438 98.57791900634766 103.28134155273438 Z"}, "upInner": {"x": 559.499, "y": 357.957, "m": [1, 0, 0, 1], "d": "M 83.00001525878906 69.049072265625 C 73.00001525878906 59.049072265625 61.5009765625 9.04296886920929 44.5009765625 1.0446072816848755 C 33.32687473297119 -4.212716460227966 17.5 12.54905891418457 0 3.5490589141845703 C 0 3.5490589141845703 7.500003814697266 69.049072265625 43.000003814697266 69.049072265625 L 83.00001525878906 69.049072265625 Z"}, "loOuter": {"x": 546, "y": 562.281, "m": [1, 0, 0, -1], "d": "M 98.57791900634766 103.28134155273438 C 93.07791900634766 76.28134155273438 86.07792282104492 -17.21865749359131 14.577922821044922 2.7813425064086914 C -12.419870376586914 10.333773136138916 3.5810546875 33.28125 18.57791519165039 26.78125 C 28.745628356933594 22.114583492279053 52.5810546875 19.481250762939453 66.5810546875 46.28125 C 84.0810546875 79.78125 81.57478332519531 103.28134155273438 98.57791900634766 103.28134155273438 Z"}, "loInner": {"x": 551.08, "y": 528.543, "m": [1, 0, 0, -1], "d": "M 83.00001525878906 69.049072265625 C 73.00001525878906 59.049072265625 61.5009765625 9.04296886920929 44.5009765625 1.0446072816848755 C 33.32687473297119 -4.212716460227966 17.5 12.54905891418457 0 3.5490589141845703 C 0 3.5490589141845703 7.500003814697266 69.049072265625 43.000003814697266 69.049072265625 L 83.00001525878906 69.049072265625 Z"}, "loCurl": {"x": 522, "y": 543, "m": [1, 0, 0, 1], "d": "M 0 14 C 0.3333333432674408 15.666666626930237 2.9000000953674316 19.59999990463257 10.5 22 C 10 22 22.5 21 23.5 14 C 19.166666507720947 12 10.5 6.400000095367432 10.5 0 C 9.833333313465118 3.5 6.800000190734863 11.200000047683716 0 14 Z"}, "upCurl": {"x": 555.5, "y": 341, "m": [-1, 0.0, -0.0, -1], "d": "M 0 10.18181696805087 C 0.25531918359986516 11.393938006776754 2.22127690416702 14.254543685913095 8.042554043708963 15.999998092651367 C 7.659575279722821 15.999998092651367 17.23404437937635 15.272725452076305 18.000001907348633 10.18181696805087 C 14.680852497723073 8.727271686900744 8.042554043708963 4.654544969038522 8.042554043708963 0 C 7.531915676509232 2.5454542420127173 5.208511336306324 8.145453609119757 0 10.18181696805087 Z"}, "fanBottom": {"x": 64, "y": 514, "m": [1, 0, 0, 1], "d": "M 48 48 C 42 18 22 3.5 0 0 L 0 48 L 48 48 Z"}, "fanTop": {"x": 64, "y": 368, "m": [1, 0, 0, -1], "d": "M 48 48 C 42 18 22 3.5 0 0 L 0 48 L 48 48 Z"}, "chevV": {"x": 655.5, "y": 412.5, "m": [1, 0, 0, 1], "d": "M 0 13 C 0.5 9.5 3 5 12 0 C 16.166666507720947 2 24.899999976158142 7.400000095367432 26.5 13"}, "chevL": {"x": 632, "y": 452.75, "m": [-0.0, 1, -1, -0.0], "d": "M 0 13.000000953674316 C 0.3584905660377358 9.500000696915846 2.150943396226415 5.000000366797814 8.60377358490566 0 C 11.591194854592377 2.0000001467191257 17.852830171585083 7.400000638228203 19 13.000000953674316"}, "chevR": {"x": 699, "y": 452.75, "m": [0.0, -1, -1, -0.0], "d": "M 0 13.000000953674316 C 0.3584905660377358 9.500000696915846 2.150943396226415 5.000000366797814 8.60377358490566 0 C 11.591194854592377 2.0000001467191257 17.852830171585083 7.400000638228203 19 13.000000953674316"}};

export function buildRatnavedi({ outline, H }) {
  const grp = new THREE.Group();
  const tex = stoneTexture(1), texTop = stoneTexture(1);
  const body = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.05, color: 0xb8b8bc });
  const top = new THREE.MeshStandardMaterial({ map: texTop, roughness: 0.32, metalness: 0.08, color: 0xc8c8cc });
  const Y = f => f * H;

  // ---- reference drawings (Figma, front view of the carved Ratnavedi; image px, floor at y = 612, 3.81 mm per px) ----
  const S = 0.00381, FLOOR = 612, ym = py => (FLOOR - py) * S;
  // side profile of the body: an hourglass, two lotus cushions meeting at the bead string
  const prof3d = sample(VEC.profile).map(([px, py]) => [ym(py), 0.065 + (px - VEC.profile.x) * S]).sort((a, b) => a[0] - b[0]);
  const insetAt = y => {
    const lo = prof3d[0], hi = prof3d[prof3d.length - 1];
    if (y <= lo[0]) return 0.065;
    if (y >= hi[0]) { const t = Math.min(1, (y - hi[0]) / (Y(0.895) - hi[0])); return hi[1] + (0.055 - hi[1]) * t; }
    for (let k = 1; k < prof3d.length; k++) if (prof3d[k][0] >= y) { const a = prof3d[k - 1], b = prof3d[k], t = (y - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; }
    return hi[1];
  };
  const D = 0.050;                                                    // carving depth behind the petals
  const sm = (a, b, y) => { const t = Math.min(1, Math.max(0, (y - a) / (b - a))); return t * t * (3 - 2 * t); };
  const band = y => Math.max(sm(ym(572), ym(560), y) * (1 - sm(ym(436), ym(431), y)), sm(ym(429), ym(424), y) * (1 - sm(ym(322), ym(316), y)));
  const cInset = y => insetAt(y) + D * band(y);
  const prof = [];
  const add = (y, inset) => prof.push([y, inset]);
  const curve = (y0, y1, f, n = 8) => { for (let k = 0; k <= n; k++) { const t = k / n; add(y0 + (y1 - y0) * t, f(t)); } };
  add(0, 0.00); add(Y(0.045), 0.00); add(Y(0.045), 0.015); add(Y(0.07), 0.015);
  curve(Y(0.07), Y(0.105), t => 0.035 - 0.018 * Math.sin(Math.PI * t));            // torus
  add(Y(0.105), 0.05); add(Y(0.14), 0.05); add(Y(0.14), 0.07); add(Y(0.155), 0.07);
  for (let k = 0; k <= 160; k++) { const y = Y(0.155) + (Y(0.895) - Y(0.155)) * k / 160; add(y, cInset(y)); }   // the carved body (sunk behind the petals)
  add(Y(0.895), 0.07); add(Y(0.915), 0.07); add(Y(0.915), 0.055);
  curve(Y(0.915), Y(0.94), t => 0.055 - 0.012 * Math.sin(Math.PI * t));
  add(Y(0.94), 0.045); add(Y(0.962), 0.045); curve(Y(0.962), Y(0.985), t => 0.045 - 0.04 * t);             // cyma up to the slab
  // sweep the profile round the outline (the slab is separate)
  const rings = prof.map(([y, d]) => ({ y, P: offsetPoly(outline, d) }));
  const n = outline.length, pos = [], uv = [], idx = [];
  const seg = [0]; for (let i = 0; i < n; i++) { const a = outline[i], b = outline[(i + 1) % n]; seg.push(seg[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  // each edge gets its own vertices so corners stay crisp
  for (let r = 0; r < rings.length - 1; r++) {
    const A = rings[r], B = rings[r + 1];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, b0 = pos.length / 3;
      for (const [Rg, k, u] of [[A, i, seg[i]], [A, j, seg[i + 1]], [B, j, seg[i + 1]], [B, i, seg[i]]]) { pos.push(Rg.P[k][0], Rg.y, Rg.P[k][1]); uv.push(u * 0.8, Rg.y * 0.8); }
      idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
    }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  sg.setIndex(idx); sg.computeVertexNormals();
  const sweep = new THREE.Mesh(sg, body); sweep.material.side = THREE.DoubleSide; sweep.castShadow = sweep.receiveShadow = true; grp.add(sweep);
  // top slab with a small bevel
  const sh = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const slabH = H - Y(0.985);
  const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: slabH - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 1 }), top);
  slab.geometry.rotateX(-Math.PI / 2); slab.position.y = Y(0.985) + 0.004;
  const sUV = slab.geometry.attributes.uv; for (let i = 0; i < sUV.count; i++) sUV.setXY(i, sUV.getX(i) * 0.5, sUV.getY(i) * 0.5);
  slab.castShadow = slab.receiveShadow = true; grp.add(slab);


  // ---- carved reliefs from the drawings, wrapped onto the body surface ----
  const pv = new THREE.Vector3();
  // relief height field for an outline (and an optional raised inner lobe with ribs), in image px
  function relief(outer, inner, o) {
    const P = sample(outer), I = inner ? sample(inner) : null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const st = (o.step || 1.2) * ((typeof window !== 'undefined' && window.__VR_LITE) ? 3.2 : 1), nx = Math.ceil((x1 - x0) / st) + 2, ny = Math.ceil((y1 - y0) / st) + 2, xs = x0 - st, ys = y0 - st;
    const H = new Float32Array(nx * ny), In = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i2 = 0; i2 < nx; i2++) {
      const x = xs + i2 * st, y = ys + j * st, k = j * nx + i2;
      if (!inside(P, x, y)) continue; In[k] = 1;
      let h = o.h0 * smooth(Math.min(1, edgeDist(P, x, y) / o.e0));
      if (o.perp) { const rib = 0.5 + 0.5 * Math.cos(2 * Math.PI * (x * o.perp[0] + y * o.perp[1]) / o.period); h *= 1 - o.ribDepth * rib * smooth(Math.min(1, edgeDist(P, x, y) / 5)); }
      if (o.radial) { const dx = x - o.radial[0], dy = y - o.radial[1]; h *= 1 - 0.45 * (0.5 + 0.5 * Math.cos(Math.atan2(dy, dx) * 18)); }
      H[k] = h;
    }
    const pts = [], idx = [], map = new Int32Array(nx * ny).fill(-1);
    for (let j = 0; j < ny - 1; j++) for (let i2 = 0; i2 < nx - 1; i2++) {
      const ks = [j * nx + i2, j * nx + i2 + 1, (j + 1) * nx + i2 + 1, (j + 1) * nx + i2];
      if (!ks.some(k => In[k])) continue;
      const vs = ks.map(k => { if (map[k] < 0) { map[k] = pts.length / 3; pts.push(xs + (k % nx) * st, ys + Math.floor(k / nx) * st, H[k]); } return map[k]; });
      idx.push(vs[0], vs[2], vs[1], vs[0], vs[3], vs[2]);
    }
    return { pts, idx };
  }
  // wrap image-space reliefs onto the body: x along the face (centred on cx px, mirrored if asked), height from the floor, z out of the surface
  function wrap(parts, cx, mirror, lift = 0.0015) {
    const pos = [], idx = [];
    for (const r of parts) {
      const b = pos.length / 3;
      for (let k = 0; k < r.pts.length; k += 3) {
        const x = (r.pts[k] - cx) * S * (mirror ? -1 : 1), y = ym(r.pts[k + 1]);
        pos.push(x, y, -cInset(y) + lift + r.pts[k + 2]);
      }
      for (let k = 0; k < r.idx.length; k += 3) mirror ? idx.push(b + r.idx[k], b + r.idx[k + 2], b + r.idx[k + 1]) : idx.push(b + r.idx[k], b + r.idx[k + 1], b + r.idx[k + 2]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // ---- petals: one baked repeat (upper + lower band) from the green outlines, smooth and ribbed ----
  const PCX = 600, SP = 89 * S;
  function tileGeo(mirror, Kf) {
    const T = PETAL_TILE, w = T.w, h = T.h;
    const hb = Uint8Array.from(atob(T.heights), c => c.charCodeAt(0)), hv = new Uint16Array(hb.buffer);
    const ab = Uint8Array.from(atob(T.ao), c => c.charCodeAt(0));
    const Hm = (i, j) => hv[j * w + ((i % w) + w) % w] / 65535 * T.hmax;
    const sx = mirror ? -1 : 1;
    const P = (i, j) => { const px = T.x0 + i * T.step, py = T.y0 + j * T.step, y = ym(py); return [sx * (px - PCX) * S, y, -cInset(y) + Hm(i, j) + 0.001]; };
    const pos = [], nor = [], col = [], uv = [], idx = [], id = new Int32Array((w + 1) * h).fill(-1);
    const vert = (i, j) => {
      const k = j * (w + 1) + i; if (id[k] >= 0) return id[k];
      const p = P(i, j), a = P(i + 1, j), b = P(i - 1, j), c = P(i, Math.min(h - 1, j + 1)), d = P(i, Math.max(0, j - 1));
      const tx = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], ty = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [tx[1] * ty[2] - tx[2] * ty[1], tx[2] * ty[0] - tx[0] * ty[2], tx[0] * ty[1] - tx[1] * ty[0]];
      if (n[2] < 0) n = n.map(v => -v); const L = Math.hypot(...n);
      const o = ab[j * w + (i % w)] / 255 * 1.2;
      id[k] = pos.length / 3; pos.push(...p); nor.push(n[0] / L, n[1] / L, n[2] / L); col.push(o, o, o); uv.push(p[0] * 0.8, p[1] * 0.8);
      return id[k];
    };
    if (typeof window !== 'undefined' && window.__VR_LITE) return liteTile(T, Hm, ab, P, mirror, Kf);
    const K = 1;
    for (let j = 0; j < h - K; j += K) for (let i = 0; i < w; i += K) {
      const i2 = Math.min(i + K, w), j2 = j + K;
      if (Math.max(Hm(i, j), Hm(i2, j), Hm(i, j2), Hm(i2, j2)) < 0.0004) continue;   // bare ground: the body shows
      const v00 = vert(i, j), v10 = vert(i2, j), v01 = vert(i, j2), v11 = vert(i2, j2);
      if (mirror) idx.push(v00, v10, v11, v00, v11, v01); else idx.push(v00, v11, v10, v00, v01, v11);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
  }
  // the headset build: a coarse sheet that follows the carving, with the carving itself in a normal map made from the
  // full-detail heights (and its shadow in the map's alpha); every 6 px on the front face, every 10 px elsewhere
  function liteTile(T, Hm, ab, P, mirror, K) {
    const w = T.w, h = T.h, pos = [], nor = [], uv = [], uv2 = [], idx = [], id = new Map();
    const vert = (i, j) => {
      const k = j * (w + 1) + i; if (id.has(k)) return id.get(k);
      const Pb = (i2, j2) => { const r = P(i2, j2); r[2] -= Hm(i2, j2); return r; };                 // the bare surface under the carving
      const p = P(i, j), a = Pb(i + 1, j), b = Pb(i - 1, j), c = Pb(i, Math.min(h - 1, j + 1)), d = Pb(i, Math.max(0, j - 1));
      const tx = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], ty = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [tx[1] * ty[2] - tx[2] * ty[1], tx[2] * ty[0] - tx[0] * ty[2], tx[0] * ty[1] - tx[1] * ty[0]];
      if (n[2] < 0) n = n.map(v => -v); const L = Math.hypot(...n);
      id.set(k, pos.length / 3); pos.push(...p); nor.push(n[0] / L, n[1] / L, n[2] / L); uv.push(p[0] * 0.8, p[1] * 0.8); uv2.push(i / w, j / (h - 1));
      return id.get(k);
    };
    const quadHas = (i0, j0, i1, j1) => { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Hm(i, j) >= 0.0004) return true; return false; };
    for (let j = 0; j < h - 1; j += K) for (let i = 0; i < w; i += K) {
      const i2 = Math.min(i + K, w), j2 = Math.min(j + K, h - 1);
      if (!quadHas(i, j, i2, j2)) continue;
      const v00 = vert(i, j), v10 = vert(i2, j), v01 = vert(i, j2), v11 = vert(i2, j2);
      if (mirror) idx.push(v00, v10, v11, v00, v11, v01); else idx.push(v00, v11, v10, v00, v01, v11);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('uv2', new THREE.Float32BufferAttribute(uv2, 2)); g.setIndex(idx);
    return g;
  }
  function petalNormalMap() {          // tangent space: u across the tile, v down the drawing; alpha = the baked carving shadow
    const T = PETAL_TILE, w = T.w, h = T.h, hb = Uint8Array.from(atob(T.heights), c => c.charCodeAt(0)), hv = new Uint16Array(hb.buffer);
    const ab = Uint8Array.from(atob(T.ao), c => c.charCodeAt(0));
    const H = (i, j) => hv[Math.min(h - 1, Math.max(0, j)) * w + ((i % w) + w) % w] / 65535 * T.hmax, m = T.step * S;
    const d = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const hu = (H(i + 1, j) - H(i - 1, j)) / (2 * m), hv2 = (H(i, j + 1) - H(i, j - 1)) / (2 * m), L = Math.hypot(hu, hv2, 1), k = (j * w + i) * 4;
      d[k] = Math.round((-hu / L * 0.5 + 0.5) * 255); d[k + 1] = Math.round((-hv2 / L * 0.5 + 0.5) * 255); d[k + 2] = Math.round((1 / L * 0.5 + 0.5) * 255);
      d[k + 3] = Math.min(255, ab[j * w + i]);
    }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  const LITE = typeof window !== 'undefined' && window.__VR_LITE;
  const petalGeo = LITE ? { L: tileGeo(false, 10), R: tileGeo(true, 10), LF: tileGeo(false, 6), RF: tileGeo(true, 6) }
                        : { L: tileGeo(false, 4), R: tileGeo(true, 4), LF: tileGeo(false, 3), RF: tileGeo(true, 3) };
  const petalMat = body.clone(); petalMat.vertexColors = !LITE; petalMat.side = THREE.FrontSide;
  if (LITE) { petalMat.normalMap = petalNormalMap(); petalMat.userData.aoA = 1.2; window.__nrmUV2(petalMat); }
  const fanR = relief(VEC.fanBottom, null, { h0: 0.05, e0: 7, radial: [VEC.fanBottom.x, VEC.fanBottom.y + 48] });
  const fanT = relief(VEC.fanTop, null, { h0: 0.05, e0: 7, radial: [VEC.fanTop.x, VEC.fanTop.y - 48] });
  const fanGeo = { L: wrap([fanR, fanT], VEC.fanBottom.x, false), R: wrap([fanR, fanT], VEC.fanBottom.x, true) };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const edges = edgesOf(outline), zMax = Math.max(...outline.map(p => p[1]));
  const convex = outline.map((p, i) => { const a = outline[(i - 1 + outline.length) % outline.length], b = outline[(i + 1) % outline.length];
    let area = 0; for (let k = 0; k < outline.length; k++) { const u = outline[k], v = outline[(k + 1) % outline.length]; area += u[0] * v[1] - v[0] * u[1]; }
    const cr = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]); return Math.sign(cr) === Math.sign(area); });
  const slots = { L: [], R: [], L2: [], R2: [], LF: [], RF: [] }, fans = { L: [], R: [] };
  let centre = null;
  edges.forEach((ed, ei) => {
    const yaw = Math.atan2(ed.out[0], ed.out[1]), lx = [Math.cos(yaw), -Math.sin(yaw)];
    const mx = (ed.a[0] + ed.b[0]) / 2, mz = (ed.a[1] + ed.b[1]) / 2, along = p => (p[0] - mx) * lx[0] + (p[1] - mz) * lx[1];
    const isFront = Math.abs(ed.out[1] - 1) < 1e-6 && Math.abs(ed.a[1] - zMax) < 1e-6;
    if (isFront) centre = { x: mx, z: mz, yaw };
    const sA = along(ed.a), sB = along(ed.b), lo2 = Math.min(sA, sB), hi2 = Math.max(sA, sB);
    const ranges = isFront ? [[lo2, -0.075], [0.075, hi2]] : [[lo2, hi2]];
    for (const [r0, r1] of ranges) {
      const len = r1 - r0, k = Math.floor((len - 0.04) / SP); if (k < 1) continue;
      let start = r0 + (len - k * SP) / 2 + SP / 2, dir = 1;
      if (isFront) { if (r1 <= 0) { start = r1 - SP / 2; dir = -1; } else { start = r0 + SP / 2; } }
      for (let i2 = 0; i2 < k; i2++) {
        const s = start + dir * i2 * SP, side = (isFront ? (s < 0) : (s < (r0 + r1) / 2 - mx * 0)) ? 'L' : 'R';
        const sideF = isFront ? side : (s < 0 ? 'L' : 'R');
        q.setFromEuler(e.set(0, yaw, 0)); m4.compose(new THREE.Vector3(mx + lx[0] * s, 0, mz + lx[1] * s), q, one);
        slots[isFront ? sideF + 'F' : sideF].push(m4.clone());
      }
    }
    // corner fans at both ends of the face where the corner is convex
    const ia = ei, ib = (ei + 1) % outline.length;
    for (const [idx2, sEnd] of [[ia, sA], [ib, sB]]) {
      if (!convex[idx2] || ed.L < 0.3) continue;
      const left = sEnd < 0;
      q.setFromEuler(e.set(0, yaw, 0)); m4.compose(new THREE.Vector3(mx + lx[0] * sEnd, 0, mz + lx[1] * sEnd), q, one);
      fans[left ? 'L' : 'R'].push(m4.clone());
    }
  });
  const inst = (geo, list, mat = body) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; grp.add(im); };
  inst(petalGeo.L, slots.L, petalMat); inst(petalGeo.R, slots.R, petalMat); inst(petalGeo.LF, slots.LF, petalMat); inst(petalGeo.RF, slots.RF, petalMat);
  window.__petalCount = slots.L.length + slots.R.length + slots.LF.length + slots.RF.length;
  inst(fanGeo.L, fans.L); inst(fanGeo.R, fans.R);

  // bead string round the waist (left clear where the chevron band crosses the front)
  {
    const yb = ym(441), ib = insetAt(yb), P = offsetPoly(outline, ib - 0.004), E = edgesOf(P), pts = [];
    for (const ed of E) { const k = Math.max(1, Math.round(ed.L / 0.05)); for (let i2 = 0; i2 < k; i2++) { const t = (i2 + 0.5) / k, x = ed.a[0] + (ed.b[0] - ed.a[0]) * t, z = ed.a[1] + (ed.b[1] - ed.a[1]) * t;
      if (centre && Math.abs(z - (centre.z - ib)) < 0.03 && Math.abs(x - centre.x) < 0.62) continue; pts.push([x, z, ed]); } }
    const bead = (typeof window !== 'undefined' && window.__VR_LITE) ? new THREE.SphereGeometry(1, 5, 3) : new THREE.SphereGeometry(1, 10, 8), im = new THREE.InstancedMesh(bead, body, pts.length); im.castShadow = true;
    pts.forEach(([x, z, ed], i2) => { q.setFromEuler(e.set(0, Math.atan2(ed.out[0], ed.out[1]), 0)); m4.compose(new THREE.Vector3(x, yb, z), q, new THREE.Vector3(0.022, 0.024, 0.018)); im.setMatrixAt(i2, m4); });
    grp.add(im);
  }
  // chevron column, chevron band and the centre ring, as thin carved ridges on the surface
  if (centre) {
    { const pos = [], idx = [], HW = 0.075, n = 120, y0 = Y(0.155), y1 = Y(0.895);
      for (let k = 0; k <= n; k++) { const y = y0 + (y1 - y0) * k / n, zf = -insetAt(y), zb = -cInset(y) - 0.002;
        pos.push(-HW, y, zf, HW, y, zf, -HW, y, zb, HW, y, zb); }
      for (let k = 0; k < n; k++) { const a = k * 4, b = a + 4;
        idx.push(a, a + 1, b + 1, a, b + 1, b, a + 2, a, b, a + 2, b, b + 2, a + 1, a + 3, b + 3, a + 1, b + 3, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const strip = new THREE.Mesh(g, body); strip.position.set(centre.x, 0, centre.z); strip.rotation.y = centre.yaw; strip.castShadow = strip.receiveShadow = true; grp.add(strip); }
    const tubes = [], CX = 667;
    const ridge = (img, r = 0.0055) => {
      const pts = img.map(([px, py]) => { const y = ym(py); return new THREE.Vector3((px - CX) * S, y, -insetAt(y) + 0.008); });
      const LT = typeof window !== 'undefined' && window.__VR_LITE;
      tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(8, LT ? Math.ceil(pts.length * 0.6) : pts.length), r, LT ? 4 : 6, false));
    };
    const vY = [331.5, 345, 358.5, 372, 385.5, 399, 412.5, 475, 488.5, 502, 515.5, 529, 542.5, 556];
    for (const y of vY) ridge(sample({ ...VEC.chevV, y }));
    for (let k = 0; k < 10; k++) { ridge(sample({ ...VEC.chevL, x: VEC.chevL.x - 13 * k })); ridge(sample({ ...VEC.chevR, x: VEC.chevR.x + 13 * k })); }
    const ring = []; for (let k = 0; k <= 32; k++) { const a = k / 32 * Math.PI * 2; ring.push([667 + 7 * Math.cos(a), 444 + 7 * Math.sin(a)]); } ridge(ring, 0.006);
    const g = mergeGeos(tubes); const mesh = new THREE.Mesh(g, body); mesh.castShadow = true;
    mesh.position.set(centre.x, 0, centre.z); mesh.rotation.y = centre.yaw; grp.add(mesh);
  }
  return grp;
}
