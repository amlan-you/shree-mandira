// Cloth wraps for the deities, all procedural.
// Sudarshan: a red cotton cloth wound round Him, a mesh of twisted off-white cloth ropes tied over it, the chitta on top.
import * as THREE from 'three';

const LITE = typeof window !== 'undefined' && !!window.__VR_LITE;   // the headset build: fewer triangles
let sd = 7781; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const G = 256, grid = new Float32Array(G * G); for (let i = 0; i < grid.length; i++) grid[i] = rnd();
const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const at = (a, b) => grid[(((b % G) + G) % G) * G + (((a % G) + G) % G)];
  const A = at(xi, yi), B = at(xi + 1, yi), C = at(xi, yi + 1), D = at(xi + 1, yi + 1); return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v; };
const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.03 + 17, y * 2.03) * 0.3 + vn(x * 4.1 + 5, y * 4.1 + 9) * 0.2;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// plain-weave cotton: a tile of N threads each way, with slubs (thicker, uneven threads) and fibre fuzz
function weave(N = 1024, threads = 64, base = [184, 86, 80], spread = 0.10) {
  const col = new Uint8ClampedArray(N * N * 4), bmp = new Uint8ClampedArray(N * N * 4), P = N / threads;
  const warpW = [], weftW = [], warpT = [], weftT = [];
  for (let i = 0; i < threads; i++) { warpW.push(0.78 + rnd() * 0.2); weftW.push(0.74 + rnd() * 0.24); warpT.push(1 + (rnd() - 0.5) * spread * 2); weftT.push(1 + (rnd() - 0.5) * spread * 2); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const ix = Math.floor(x / P), iy = Math.floor(y / P), fx = x / P - ix, fy = y / P - iy;
    const over = (ix + iy) % 2 === 0;                                     // warp over weft on alternating cells
    const wx = Math.abs(fx - 0.5) * 2 / warpW[ix], wy = Math.abs(fy - 0.5) * 2 / weftW[iy];
    const inWarp = wx < 1, inWeft = wy < 1;
    let h, tone;
    const along = over ? fy : fx;                                         // the visible thread bulges in the middle of its float
    if (over && inWarp) { h = 0.55 + 0.45 * Math.sqrt(1 - wx * wx) * (0.75 + 0.25 * Math.sin(Math.PI * along)); tone = warpT[ix]; }
    else if (!over && inWeft) { h = 0.55 + 0.45 * Math.sqrt(1 - wy * wy) * (0.75 + 0.25 * Math.sin(Math.PI * along)); tone = weftT[iy]; }
    else if (inWarp) { h = 0.35 + 0.3 * Math.sqrt(1 - wx * wx); tone = warpT[ix] * 0.85; }
    else if (inWeft) { h = 0.35 + 0.3 * Math.sqrt(1 - wy * wy); tone = weftT[iy] * 0.85; }
    else { h = 0.08; tone = 0.55; }
    const fuzz = (rnd() - 0.5) * 0.12, blot = fbm(x / 90, y / 90) - 0.5;
    const s = tone * (0.82 + 0.3 * h) * (1 + 0.12 * blot) + fuzz * 0.3;
    const i = (y * N + x) * 4;
    col[i] = base[0] * s; col[i + 1] = base[1] * s; col[i + 2] = base[2] * s; col[i + 3] = 255;
    bmp[i] = bmp[i + 1] = bmp[i + 2] = Math.min(255, Math.max(0, (h + fuzz * 0.5) * 255)); bmp[i + 3] = 255;
  }
  const mk = (d, srgb) => { const c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d').putImageData(new ImageData(d, N, N), 0, 0);
    const t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  return { map: mk(col, true), bump: mk(bmp, false) };
}

// the body's outline as a meridian: radius against height, walked by arc length (local units of the model)
function meridian(body) {
  const g = body.geometry, p = g.attributes.position, M = body.matrix, v = new THREE.Vector3();
  const bins = new Map(); let yTop = -Infinity;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); const k = Math.round(v.y / 0.01), r = Math.hypot(v.x, v.z); bins.set(k, Math.max(bins.get(k) || 0, r)); yTop = Math.max(yTop, v.y); }
  const keys = [...bins.keys()].sort((a, b) => a - b), Y = keys.map(k => k * 0.01), R = keys.map(k => bins.get(k));
  const rAt = y => { if (y >= yTop) return 0; let j = 1; while (j < Y.length - 1 && Y[j] < y) j++; const t = Math.min(1, Math.max(0, (y - Y[j - 1]) / (Y[j] - Y[j - 1] || 1))); return R[j - 1] + (R[j] - R[j - 1]) * t; };
  // dense samples, then a resample by arc length
  const pts = []; for (let k = 0; k <= 2000; k++) { const y = 0.004 + (yTop - 0.004) * k / 2000; pts.push([k === 2000 ? 0 : rAt(y), y]); }
  const S = [0]; for (let k = 1; k < pts.length; k++) S.push(S[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  const L = S[S.length - 1];
  const at = s => { s = Math.min(L, Math.max(0, s)); let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] < s) lo = m; else hi = m; }
    const t = (s - S[lo]) / (S[hi] - S[lo] || 1), a = pts[lo], b = pts[hi];
    const dr = (b[0] - a[0]) / (S[hi] - S[lo] || 1), dy = (b[1] - a[1]) / (S[hi] - S[lo] || 1), n = Math.hypot(dr, dy) || 1;
    return { r: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, tr: dr / n, ty: dy / n }; };
  const sOfY = y => { let k = 0; while (k < pts.length - 1 && pts[k][1] < y) k++; return S[k]; };
  return { at, L, sOfY, yTop };
}

export function wrapSudarshan(o, scale) {
  const body = o.getObjectByName('Sudarshan_body'); if (!body) return;
  o.updateMatrixWorld(true);
  const md = meridian(body), U = 1 / scale;                        // U: one real metre in model units
  const grp = new THREE.Group(); grp.name = 'Sudarshan_wrap';
  // surface point and outward normal at angle th (0 = front, +z) and arc length s, lifted by h
  const S = (th, s, h) => { const m = md.at(s), nx = m.ty, ny = -m.tr; const r = m.r + nx * h; return [r * Math.sin(th), m.y + ny * h, r * Math.cos(th)]; };
  const N = (th, s) => { const m = md.at(s); return [m.ty * Math.sin(th), -m.tr, m.ty * Math.cos(th)]; };

  // ---- the rope lattice: vertical ropes up and over the dome, rings round the body; every rope a little uneven ----
  const NV = 10, CELL = 0.095 * U, sBot = 0.02 * U, sDome = md.sOfY(md.yTop - 0.11 * U), sTopRope = md.L - 0.012 * U;
  const rings = []; { const n = Math.round((sDome - sBot) / CELL); for (let k = 0; k <= n; k++) rings.push(sBot + (sDome - sBot) * k / n); }
  const vSeed = [...Array(NV)].map(() => rnd() * 100), rSeed = rings.map(() => rnd() * 100);
  const vertTh = (i, s) => (i + 0.5) / NV * Math.PI * 2 + 0.11 + ((vn(s * 3.2 + vSeed[i], vSeed[i]) - 0.5) * 0.016 * U + (vn(s * 9 + vSeed[i], 3) - 0.5) * 0.004 * U) / Math.max(0.03, md.at(s).r);
  const ringS = (k, th) => rings[k] + (vn(Math.cos(th) * 1.4 + rSeed[k], Math.sin(th) * 1.4 + rSeed[k]) - 0.5) * 0.022 * U + (vn(Math.cos(th) * 5 + rSeed[k], Math.sin(th) * 5 + 7) - 0.5) * 0.005 * U + Math.sin(th + rSeed[k]) * 0.006 * U;
  const TH = 0.012 * U, WD = 0.019 * U, CL = 0.0025 * U;           // rope thickness and width (a squashed, twisted cloth rope), cloth thickness

  // cloth: puffs out between the ropes, pulled in under them; a spiral wrapping seam and soft wrinkles
  const ropeDist = (th, s) => {
    let dv = Infinity; const r = Math.max(0.02, md.at(s).r);
    if (s < sTopRope) for (let i = 0; i < NV; i++) { let d = ((th - vertTh(i, s)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; dv = Math.min(dv, Math.abs(d) * r); }
    let dr = Infinity; for (let k = 0; k < rings.length; k++) dr = Math.min(dr, Math.abs(s - ringS(k, th)));
    return Math.min(dv, dr);
  };
  const cloth = (() => {
    const nA = LITE ? 48 : 320, nS = LITE ? 80 : 520, pos = [], uv = [], idx = [];
    const s0 = 0.004 * U, s1 = md.L - 0.0005 * U, circ = 2 * Math.PI * md.at(s0).r;
    for (let j = 0; j <= nS; j++) {
      const s = s0 + (s1 - s0) * j / nS, m = md.at(s);
      for (let i = 0; i <= nA; i++) {
        const th = i / nA * Math.PI * 2;
        const d = ropeDist(th, s), puff = sstep(0.4 * WD, 0.5 * CELL, d);
        const seamPh = ((s / (0.24 * U) - th / (2 * Math.PI)) % 1 + 1) % 1;                 // the cloth was wound in a spiral
        const seam = sstep(0.0, 0.04, seamPh) * 0.0012 * U;
        const wr = (fbm(th * 4, s * 9) - 0.5) * 0.003 * U + (vn(th * 14, s * 34) - 0.5) * 0.0012 * U;
        const h = CL + puff * 0.0045 * U + seam + wr * (0.4 + 0.6 * puff);
        pos.push(...S(th, s, h)); uv.push(th / (2 * Math.PI) * circ / (0.06 * U), s / (0.06 * U));
      }
    }
    for (let j = 0; j < nS; j++) for (let i = 0; i < nA; i++) { const a = j * (nA + 1) + i, b = a + nA + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals();
    const n = g.attributes.normal; for (let j = 0; j <= nS; j++) { const a = j * (nA + 1), b = a + nA; for (let c = 0; c < 3; c++) { const v = (n.array[a * 3 + c] + n.array[b * 3 + c]) / 2; n.array[a * 3 + c] = n.array[b * 3 + c] = v; } }
    return g;
  })();
  const redT = weave(1024, 64, [178, 88, 82], 0.10);                  // dull, slightly pastel red cotton
  const clothMat = new THREE.MeshStandardMaterial({ map: redT.map, bumpMap: redT.bump, bumpScale: 0.0006, roughness: 0.92, metalness: 0 });
  const cm = new THREE.Mesh(cloth, clothMat); cm.castShadow = cm.receiveShadow = true; grp.add(cm);

  // a rope tube along a path on the surface: squashed section, twisted strands, uneven thickness, a little dirt
  const ropePos = [], ropeNor = [], ropeCol = [], ropeUV = [], ropeIdx = [];
  const tube = (path, closed, seed) => {          // path: [{th, s}]
    const nR = LITE ? 5 : 12, base = ropePos.length / 3, n = path.length, tone = 0.9 + rnd() * 0.1;
    let along = 0;
    for (let k = 0; k < n; k++) {
      const p = path[k], q = path[Math.min(n - 1, k + 1)], pr = path[Math.max(0, k - 1)];
      const A = S(pr.th, pr.s, 0), B = S(q.th, q.s, 0), c0 = S(p.th, p.s, 0);
      if (k) { const P0 = S(path[k - 1].th, path[k - 1].s, 0); along += Math.hypot(c0[0] - P0[0], c0[1] - P0[1], c0[2] - P0[2]); }
      let t = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; const tl = Math.hypot(...t) || 1; t = t.map(x => x / tl);
      const nn = N(p.th, p.s), b = [nn[1] * t[2] - nn[2] * t[1], nn[2] * t[0] - nn[0] * t[2], nn[0] * t[1] - nn[1] * t[0]];
      const thick = TH * (0.85 + 0.3 * vn(along / (0.05 * U) + seed, seed)), wide = WD * (0.85 + 0.3 * vn(along / (0.07 * U) + seed, seed + 9));
      const centre = S(p.th, p.s, CL + thick * 0.5);
      for (let r = 0; r <= nR; r++) {
        const ph = r / nR * Math.PI * 2;
        const strand = 1 + 0.13 * Math.pow(0.5 + 0.5 * Math.cos(3 * ph - along / (0.022 * U) * Math.PI * 2), 2) - 0.065;   // three twisted strands
        const cx = Math.cos(ph) * thick * 0.5 * strand, cy = Math.sin(ph) * wide * 0.5 * strand;
        ropePos.push(centre[0] + nn[0] * cx + b[0] * cy, centre[1] + nn[1] * cx + b[1] * cy, centre[2] + nn[2] * cx + b[2] * cy);
        const nx = Math.cos(ph) / thick, ny = Math.sin(ph) / wide, L = Math.hypot(nx, ny);
        ropeNor.push((nn[0] * nx + b[0] * ny) / L, (nn[1] * nx + b[1] * ny) / L, (nn[2] * nx + b[2] * ny) / L);
        const dirt = tone * (0.86 + 0.14 * vn(along / (0.03 * U) + seed * 3, r * 0.7)) * (0.92 + 0.08 * Math.cos(3 * ph - along / (0.022 * U) * Math.PI * 2));
        ropeCol.push(dirt, dirt * 0.97, dirt * 0.9); ropeUV.push(r / nR, along / (0.03 * U));
      }
    }
    const segs = closed ? n : n - 1;
    for (let k = 0; k < segs; k++) for (let r = 0; r < nR; r++) {
      const k2 = (k + 1) % n, a = base + k * (nR + 1) + r, b2 = base + k2 * (nR + 1) + r;
      ropeIdx.push(a, b2, a + 1, a + 1, b2, b2 + 1);
    }
  };
  for (let i = 0; i < NV; i++) {                                     // vertical ropes
    const path = []; const n = LITE ? 40 : 260; for (let k = 0; k <= n; k++) { const s = sBot - 0.01 * U + (sTopRope - sBot + 0.01 * U) * k / n; path.push({ th: vertTh(i, s), s }); }
    tube(path, false, vSeed[i]);
  }
  for (let k = 0; k < rings.length; k++) {                           // rings
    const path = []; const n = LITE ? 36 : 220; for (let m = 0; m < n; m++) { const th = m / n * Math.PI * 2; path.push({ th, s: ringS(k, th) }); }
    tube(path, true, rSeed[k]);
  }
  // knots where the ropes cross, and a bigger one where they gather on the top
  const knot = (th, s, size) => {
    const base = ropePos.length / 3, nU = LITE ? 7 : 14, nV = LITE ? 5 : 9, nn = N(th, s), seed = rnd() * 50;
    let t = [Math.cos(th), 0, -Math.sin(th)]; const b = [nn[1] * t[2] - nn[2] * t[1], nn[2] * t[0] - nn[0] * t[2], nn[0] * t[1] - nn[1] * t[0]];
    const c = S(th, s, CL + TH * 0.55);
    for (let j = 0; j <= nV; j++) for (let i = 0; i <= nU; i++) {
      const u = i / nU * Math.PI * 2, v = j / nV * Math.PI - Math.PI / 2;
      const lump = 1 + 0.25 * (vn(u * 1.3 + seed, v * 1.3 + seed) - 0.5) + 0.12 * Math.cos(2 * u + v * 3 + seed);
      const ex = Math.cos(v) * Math.cos(u) * size * 0.55 * lump, ey = Math.cos(v) * Math.sin(u) * size * 0.5 * lump, ez = Math.sin(v) * size * 0.42 * lump;
      ropePos.push(c[0] + t[0] * ex + b[0] * ey + nn[0] * ez, c[1] + t[1] * ex + b[1] * ey + nn[1] * ez, c[2] + t[2] * ex + b[2] * ey + nn[2] * ez);
      ropeNor.push(0, 0, 0); const d = 0.84 + 0.12 * vn(u * 2 + seed, v * 2); ropeCol.push(d, d * 0.97, d * 0.9); ropeUV.push(i / nU, j / nV);
    }
    for (let j = 0; j < nV; j++) for (let i = 0; i < nU; i++) { const a = base + j * (nU + 1) + i, b2 = a + nU + 1; ropeIdx.push(a, a + 1, b2, a + 1, b2 + 1, b2); }
    return [base, (nU + 1) * (nV + 1)];
  };
  const knots = [];
  for (let i = 0; i < NV; i++) for (let k = 0; k < rings.length; k++) {
    // where vertical rope i meets ring k: a few steps of fixed-point search
    let th = vertTh(i, rings[k]), s = rings[k]; for (let it = 0; it < 4; it++) { s = ringS(k, th); th = vertTh(i, s); }
    knots.push(knot(th, s, WD * (1.05 + rnd() * 0.35)));
  }
  knots.push(knot(0, md.L - 0.004 * U, WD * 2.1));
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(ropePos, 3)); rg.setAttribute('normal', new THREE.Float32BufferAttribute(ropeNor, 3));
  rg.setAttribute('color', new THREE.Float32BufferAttribute(ropeCol, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ropeUV, 2)); rg.setIndex(ropeIdx);
  { // knots get computed normals; tubes keep their analytic ones
    const tmp = rg.clone(); tmp.computeVertexNormals(); const nA = tmp.attributes.normal.array, nB = rg.attributes.normal.array;
    for (const [b0, cnt] of knots) for (let k = b0 * 3; k < (b0 + cnt) * 3; k++) nB[k] = nA[k];
  }
  const whiteT = weave(512, 48, [226, 220, 204], 0.06);
  whiteT.map.repeat.set(1, 1); whiteT.bump.repeat.set(1, 1);
  const ropeMat = new THREE.MeshStandardMaterial({ map: whiteT.map, bumpMap: whiteT.bump, bumpScale: 0.0005, vertexColors: true, roughness: 0.95, metalness: 0 });
  const rm = new THREE.Mesh(rg, ropeMat); rm.castShadow = rm.receiveShadow = true; grp.add(rm);
  o.add(grp);

  // the chitta and its threads now sit over the cloth and ropes: push them out by the wrap's thickness
  const lift = CL + TH * 1.15 + 0.002 * U, inv = new THREE.Matrix4();
  o.traverse(n => {
    if (!n.isMesh || !/Sudarshan_(chitta|chittagems|thread)/.test(n.name + ' ' + (n.parent ? n.parent.name : ''))) return;
    const M = new THREE.Matrix4().copy(o.matrixWorld).invert().multiply(n.matrixWorld); inv.copy(M).invert();
    const g = n.geometry;
    for (const key of ['position', 'normal']) {                  // the compressed model stores these as small integers: edit in full floats
      const a = g.attributes[key]; if (!a || a.array instanceof Float32Array) continue;
      const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) { f[i * a.itemSize] = a.getX(i); f[i * a.itemSize + 1] = a.getY(i); if (a.itemSize > 2) f[i * a.itemSize + 2] = a.getZ(i); if (a.itemSize > 3) f[i * a.itemSize + 3] = a.getW(i); }
      g.setAttribute(key, new THREE.BufferAttribute(f, a.itemSize));
    }
    g.applyMatrix4(M);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) || 1; p.setX(i, x * (r + lift) / r); p.setZ(i, z * (r + lift) / r); }
    g.applyMatrix4(inv); p.needsUpdate = true; g.computeBoundingSphere();
  });
}
