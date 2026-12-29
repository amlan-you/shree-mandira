/* ---------- hollow temples (Amlan, 27 Dec): every temple has a dark cell inside, a doorway cut through its wall, and open
   double wooden doors; the light falls off from the doorway, so only the front of the cell catches the day ---------- */
// drop the part of a surface inside box R (three.js coords), splitting the triangles that straddle its edges
function punchGeo(g0, R, maxE = 0.14) {
  const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position, n = P.count, pa = P.array;
  const names = Object.keys(g.attributes).filter(k => g.attributes[k].count === n), A = names.map(k => g.attributes[k]), out = names.map(() => []);
  const inside = p => p[0] > R.x0 && p[0] < R.x1 && p[1] > R.y0 && p[1] < R.y1 && p[2] > R.z0 && p[2] < R.z1;
  const touches = (a, b, c) => Math.min(a[0], b[0], c[0]) < R.x1 && Math.max(a[0], b[0], c[0]) > R.x0 && Math.min(a[1], b[1], c[1]) < R.y1 && Math.max(a[1], b[1], c[1]) > R.y0 && Math.min(a[2], b[2], c[2]) < R.z1 && Math.max(a[2], b[2], c[2]) > R.z0;
  const vals = i => A.map(at => Array.from(at.array.slice(i * at.itemSize, i * at.itemSize + at.itemSize)));
  const mid = (p, q) => p.map((pa, j) => pa.map((x, k) => (x + q[j][k]) / 2));
  const emit = t => t.forEach(v => v.forEach((arr, j) => { for (const x of arr) out[j].push(x); }));
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  let cut = 0;
  const split = (t, depth) => {
    const p = t.map(v => v[0]);
    if (!touches(p[0], p[1], p[2])) { emit(t); return; }
    if (inside(p[0]) && inside(p[1]) && inside(p[2])) { cut++; return; }
    const e = [d2(p[0], p[1]), d2(p[1], p[2]), d2(p[2], p[0])], m = Math.max(...e);
    if (m <= maxE * maxE || depth > 22) { const c = [0, 1, 2].map(k => (p[0][k] + p[1][k] + p[2][k]) / 3); if (inside(c)) cut++; else emit(t); return; }
    const k = e.indexOf(m), i0 = k, i1 = (k + 1) % 3, i2 = (k + 2) % 3, M = mid(t[i0], t[i1]);
    split([t[i0], M, t[i2]], depth + 1); split([M, t[i1], t[i2]], depth + 1);
  };
  for (let t = 0; t < n; t += 3) {
    const o = t * 3, x0 = Math.min(pa[o], pa[o + 3], pa[o + 6]), x1 = Math.max(pa[o], pa[o + 3], pa[o + 6]), y0 = Math.min(pa[o + 1], pa[o + 4], pa[o + 7]), y1 = Math.max(pa[o + 1], pa[o + 4], pa[o + 7]), z0 = Math.min(pa[o + 2], pa[o + 5], pa[o + 8]), z1 = Math.max(pa[o + 2], pa[o + 5], pa[o + 8]);
    if (x0 >= R.x1 || x1 <= R.x0 || y0 >= R.y1 || y1 <= R.y0 || z0 >= R.z1 || z1 <= R.z0) { A.forEach((at, j) => { const s = at.itemSize, ar = at.array, oo = out[j]; for (let q = t * s; q < (t + 3) * s; q++) oo.push(ar[q]); }); continue; }
    split([vals(t), vals(t + 1), vals(t + 2)], 0);
  }
  const o = new THREE.BufferGeometry(); names.forEach((k, j) => o.setAttribute(k, new THREE.Float32BufferAttribute(out[j], A[j].itemSize)));
  o.userData.cut = cut; return o;
}
// a doorway box in plan terms: across = half width across the opening, from/to = distances from the centre along the door's direction
function doorBox(cx, cy, fd, across, from, to, y0, y1) {
  const [fx, fy] = fd;
  const a0 = cx + fx * from, a1 = cx + fx * to, b0 = cy + fy * from, b1 = cy + fy * to;
  const X0 = fx ? Math.min(a0, a1) : cx - across, X1 = fx ? Math.max(a0, a1) : cx + across, Y0 = fy ? Math.min(b0, b1) : cy - across, Y1 = fy ? Math.max(b0, b1) : cy + across;
  return { x0: X0, x1: X1, y0, y1, z0: -Y1, z1: -Y0 };
}
// the cell's dark stone, darkening away from the light by a colour baked into each corner
const HOLLOW = (() => {
  let stone = null, floor = null, wood = null, glow = null, flower = null, clay = null, idol = null;
  const mk = (map, extra = {}) => { const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, envMapIntensity: 0, ...extra }); m.defines = { TILE_BREAK: '' }; return m; };
  return {
    // (28 Dec) large dressed khondalite blocks, close in tone, joints only a little darker, no bump: the old small, contrasting courses
    // read as brickwork and their joints glittered under the lamps
    get stone() { if (!stone) { const c = coursedStone({ N: 512, M: 3.6, CH: 0.6, base: [84, 72, 60], warm: [8, 5, 0], joint: [62, 54, 46], seed: 7717, spread: 0.18 }), r = 1 / (uvScale * c.M);
      for (const t of [c.map]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(r, r); t.anisotropy = 8; }
      stone = new THREE.MeshStandardMaterial({ map: c.map, vertexColors: true, roughness: 1, envMapIntensity: 0 }); } return stone; },
    get floor() { if (!floor) { const t = flagstones({ N: 512, M: 3, cells: 4, base: [70, 64, 58], seed: 7719 }), r = 1 / (uvScale * 3); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(r, r); floor = mk(t); } return floor; },
    get wood() { // old teak leaves: vertical boards, a brass strip at the meeting edge and rows of brass studs
      return wood ||= new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.05, map: canvasTex(256, 512, (g, w, h) => {
        g.fillStyle = '#3e2414'; g.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 42) { g.fillStyle = `rgb(${54 + (x * 7) % 18},${33 + (x * 3) % 10},${19})`; g.fillRect(x + 1, 0, 40, h); g.fillStyle = '#1e1009'; g.fillRect(x, 0, 2, h); }
        for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(20,10,5,${0.05 + Math.random() * 0.1})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 6 + Math.random() * 30); }
        g.fillStyle = '#2a170c'; for (const y of [0.04, 0.34, 0.66, 0.96]) g.fillRect(0, y * h - 7, w, 14);
        g.fillStyle = '#b48a3c'; for (const y of [0.04, 0.34, 0.66, 0.96]) for (let x = 14; x < w; x += 28) { g.beginPath(); g.arc(x, y * h, 4.5, 0, 7); g.fill(); }
        g.fillStyle = '#a07a30'; g.fillRect(w - 10, 0, 10, h);
      }) }); },
    get glow() { return glow ||= new THREE.MeshBasicMaterial({ color: 0xffc26a, toneMapped: false }); },
    get flower() { return flower ||= new THREE.MeshStandardMaterial({ color: 0xf08a18, roughness: 0.8, emissive: 0x3a1a00 }); },
    get clay() { return clay ||= new THREE.MeshStandardMaterial({ color: 0x6b3a22, roughness: 0.9 }); },
    // (28 Dec) the small idol in each cell: black stone, its own material so it is never shaded, a little lit as if by its lamp
    get idol() { if (!idol) { idol = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.6, emissive: 0x1c1208 }); idol.userData.idol = true; } return idol; },
  };
})();
// a box with enough corners to carry the fall-off, UVs in metres, each corner tinted by its distance from the light L (three.js coords)
function litBox(x0, x1, y0, y1, h, b, L, reach, floor = 0.05) { return litBoxL(x0, x1, y0, y1, h, b, [{ p: L, reach }], floor); }
// the same with several lights: each corner takes the brightest of them
function litBoxL(x0, x1, y0, y1, h, b, Ls, floor = 0.05, step = 0.6) {
  const w = x1 - x0, d = y1 - y0, seg = v => Math.max(1, Math.min(40, Math.ceil(v / step)));
  const g = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)).toNonIndexed(); boxUV(g); place(g, (x0 + x1) / 2, b + h / 2, -(y0 + y1) / 2);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { let k = 0;
    for (const { p: L, reach, amt = 1 } of Ls) { const dx = p.getX(i) - L.x, dy = p.getY(i) - L.y, dz = p.getZ(i) - L.z; k = Math.max(k, amt * Math.exp(-Math.sqrt(dx * dx + dy * dy * 0.6 + dz * dz) / reach)); }
    k = floor + (1 - floor) * k; c[i * 3] = k; c[i * 3 + 1] = k * 0.97; c[i * 3 + 2] = k * 0.93; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const HOLLOW_LIST = [];   // every cell, for Explore to know where the insides are
// a temple's cell. c: plan centre; hx, hy: half the wall's outside size; base: the floor; H: the height of the walls below the roof;
// fd: which way the door faces; dw, dh: the doorway. geos: the temple's solid tower, cut open at the doorway and returned
function hollowCell({ cx, cy, hx, hy, base, H, fd, dw, dh, geos = [], t = null, idol = true, frame = MAT.white, leaves = true, more = [] }) {
  t = t ?? THREE.MathUtils.clamp(Math.min(hx, hy) * 0.26, 0.3, 2.4);
  const ix = hx - t, iy = hy - t, ch = Math.max(Math.min(H * 0.94, H - 0.1), dh + 0.25);
  const doors = [{ fd, dw, dh }, ...more].map(d => { const Lh = d.fd[0] ? hy : hx; return { fd: d.fd, dw: Math.min(d.dw, 2 * (Lh - t) - 0.3), dh: Math.min(d.dh, ch - 0.15) }; });
  const D0 = doors[0], [fx, fy] = D0.fd, F0 = fx ? hx : hy;
  const L = new THREE.Vector3(cx + fx * (F0 - t), base + D0.dh * 0.55, -(cy + fy * (F0 - t))), reach = Math.max(1.2, (2 * (fx ? ix : iy)) * 0.7);
  let out = geos;
  for (const d of doors) { const F = d.fd[0] ? hx : hy; out = out.map(g => punchGeo(g, doorBox(cx, cy, d.fd, d.dw / 2 + 0.07, F - t - 0.05, F + 1.2, base - 0.01, base + d.dh))); }
  const S = HOLLOW.stone, Fl = HOLLOW.floor, lb = (x0, x1, y0, y1, h, b, m = S) => put(m, litBox(x0, x1, y0, y1, h, b, L, reach, 0.2));
  // the cell: floor, ceiling, and four walls with their doorways
  lb(cx - ix, cx + ix, cy - iy, cy + iy, 0.06, base - 0.05, Fl); lb(cx - ix, cx + ix, cy - iy, cy + iy, 0.12, base + ch);
  const T = 0.12;
  for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const d = doors.find(q => q.fd[0] === sx && q.fd[1] === sy);
    if (sx) { const x = cx + sx * (ix - T / 2), a = x - T / 2, b = x + T / 2;
      if (!d) lb(a, b, cy - iy, cy + iy, ch, base);
      else { lb(a, b, cy - iy, cy - d.dw / 2, ch, base); lb(a, b, cy + d.dw / 2, cy + iy, ch, base); lb(a, b, cy - d.dw / 2, cy + d.dw / 2, ch - d.dh, base + d.dh); } }
    else { const y = cy + sy * (iy - T / 2), a = y - T / 2, b = y + T / 2;
      if (!d) lb(cx - ix, cx + ix, a, b, ch, base);
      else { lb(cx - ix, cx - d.dw / 2, a, b, ch, base); lb(cx + d.dw / 2, cx + ix, a, b, ch, base); lb(cx - d.dw / 2, cx + d.dw / 2, a, b, ch - d.dh, base + d.dh); } }
  }
  for (const d of doors) {
    const [gx, gy] = d.fd, F = gx ? hx : hy, w = d.dw, h = d.dh, ox = cx + gx * F, oy = cy + gy * F;
    // the passage through the wall: its two sides, its ceiling and its floor
    const pa = F - t, pb = F + 0.02;
    if (gx) { const x0 = cx + gx * pa, x1 = cx + gx * pb, X0 = Math.min(x0, x1), X1 = Math.max(x0, x1);
      lb(X0, X1, cy - w / 2 - 0.1, cy - w / 2, h, base); lb(X0, X1, cy + w / 2, cy + w / 2 + 0.1, h, base); lb(X0, X1, cy - w / 2 - 0.1, cy + w / 2 + 0.1, 0.1, base + h); lb(X0, X1, cy - w / 2, cy + w / 2, 0.06, base - 0.05, Fl); }
    else { const y0 = cy + gy * pa, y1 = cy + gy * pb, Y0 = Math.min(y0, y1), Y1 = Math.max(y0, y1);
      lb(cx - w / 2 - 0.1, cx - w / 2, Y0, Y1, h, base); lb(cx + w / 2, cx + w / 2 + 0.1, Y0, Y1, h, base); lb(cx - w / 2 - 0.1, cx + w / 2 + 0.1, Y0, Y1, 0.1, base + h); lb(cx - w / 2, cx + w / 2, Y0, Y1, 0.06, base - 0.05, Fl); }
    // a frame round the doorway on the outer face: two posts and a lintel
    if (frame) { const fw = Math.max(0.16, w * 0.12), fz = 0.14, o = F + fz / 2 - 0.02;
      if (gx) { for (const s of [-1, 1]) put(frame, boxG(fz, h + fw, fw, cx + gx * o, base, -(cy + s * (w / 2 + fw / 2)))); put(frame, boxG(fz, fw, w + 2 * fw, cx + gx * o, base + h, -cy)); }
      else { for (const s of [-1, 1]) put(frame, boxG(fw, h + fw, fz, cx + s * (w / 2 + fw / 2), base, -(cy + gy * o))); put(frame, boxG(w + 2 * fw, fw, fz, cx, base + h, -(cy + gy * o))); } }
    // the two leaves, hinged at the jambs on the outer face and swung open outwards
    if (leaves) woodLeaves(ox, oy, d.fd, w, h, base);
  }
  // the deity at the back, dark stone with a marigold garland, and a little flame before it
  if (idol && ix > 0.5 && iy > 0.5) {
    const bx = cx - fx * ix * 0.62, by = cy - fy * iy * 0.62, ih = Math.min(ch * 0.55, 1.3), r = Math.min(ix, iy) * 0.22;
    lb(bx - r * 1.4, bx + r * 1.4, by - r * 1.4, by + r * 1.4, ih * 0.25, base);
    const fig = lathe([[0, 0], [r, 0], [r * 1.05, ih * 0.35], [r * 0.85, ih * 0.62], [r * 0.6, ih * 0.68], [r * 0.75, ih * 0.82], [r * 0.6, ih * 0.97], [0, ih]], 14);
    put(HOLLOW.idol, place(fig, bx, base + ih * 0.25, -by), false);
    put(HOLLOW.flower, place(new THREE.TorusGeometry(r * 0.82, r * 0.12, 6, 18).rotateX(Math.PI / 2 - 0.25).toNonIndexed(), bx, base + ih * 0.25 + ih * 0.6, -by), false);
    const dx = bx + fx * ix * 0.55, dy = by + fy * iy * 0.55;
    put(HOLLOW.clay, place(new THREE.CylinderGeometry(0.06, 0.04, 0.04, 10).toNonIndexed(), dx, base + 0.02, -dy), false);
    put(HOLLOW.glow, place(new THREE.SphereGeometry(0.022, 8, 6).scale(1, 2.2, 1).toNonIndexed(), dx, base + 0.09, -dy), false);
  }
  HOLLOW_LIST.push({ cx, cy, hx, hy, ix, iy, base, ch, doors });
  return out;
}

// a pair of old wooden leaves, hinged either side of a doorway whose outer face is centred on (ox, oy), swung open outwards
function woodLeaves(ox, oy, fd, w, h, base) {
  const [gx, gy] = fd, lw = w / 2, th = Math.min(0.08, Math.max(0.04, w * 0.04)), a = THREE.MathUtils.degToRad(104), ux = gx ? 0 : 1, uy = gx ? 1 : 0;
  for (const s of [-1, 1]) {
    const hx2 = ox + s * ux * w / 2 + gx * 0.16, hy2 = oy + s * uy * w / 2 + gy * 0.16;
    const dX = -s * ux * Math.cos(a) + gx * Math.sin(a), dY = -s * uy * Math.cos(a) + gy * Math.sin(a);
    const g = new THREE.BoxGeometry(lw, h * 0.98, th).toNonIndexed(); g.rotateY(Math.atan2(dY, dX)); g.translate(hx2 + dX * lw / 2, base + h * 0.49, -(hy2 + dY * lw / 2));
    put(HOLLOW.wood, g);
  }
}
// a brass oil lamp hanging on a chain from the ceiling, its flames glowing
function lampAt(x, y, h, ceil) {
  put(MAT.metal, place(new THREE.CylinderGeometry(0.015, 0.015, ceil - h, 5).toNonIndexed(), x, (h + ceil) / 2, -y), false);
  put(MAT.gold, place(lathe([[0, 0], [0.28, 0.04], [0.32, 0.12], [0.3, 0.16], [0.06, 0.2], [0.03, 0.5]], 20), x, h - 0.2, -y), false);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; put(HOLLOW.glow, place(new THREE.SphereGeometry(0.03, 8, 6).scale(1, 2, 1).toNonIndexed(), x + Math.cos(a) * 0.24, h + 0.02, -(y + Math.sin(a) * 0.24)), false); }
}
