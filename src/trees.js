/* ---------- trees, rebuilt (26 Dec): branching wood, crowns of leaf-cluster cards drawn in code, soft "volume" normals, instanced variants
   Species from the Parikrama planting (OdishaBytes, Jan 2024: neem, bakul, golden and kath champa, kadamba, chathiana, nageswar in the 14 m
   landscape zone; tulsi in the buffer) and the temple's own trees (the Kalpa Bata and two more banyans by the Mukti Mandapa), with the
   coconut, mango, peepal and false ashoka that line Puri's streets and gardens.
   Variety: each species has several built shapes; every tree also gets its own turn, size (by age), lean, and leaf tint. ---------- */
// PLANTS: { sp, x, y, b (base height), s (scale) }
const PLANTS = [];
const plant = (sp, x, y, b = 0, s = 1) => PLANTS.push({ sp, x, y, b, s });
const TREE_SP = {
  //            form          height radius trunk  clear  leaf card    hue/sat/light       bark
  neem:       { form: 'dome', H: 11, R: 4.6, tr: 0.32, clear: 0.42, leaf: 'pinnate', col: [0.235, 0.46, 0.30], bark: '#6a5c50', card: 1.3, dens: 1.0 },
  mango:      { form: 'dome', H: 10, R: 5.0, tr: 0.38, clear: 0.28, leaf: 'lance', col: [0.29, 0.52, 0.19], bark: '#5a4c40', card: 1.4, dens: 1.35 },
  bakul:      { form: 'dome', H: 9, R: 4.0, tr: 0.30, clear: 0.32, leaf: 'small', col: [0.27, 0.5, 0.22], bark: '#4e4540', card: 1.1, dens: 1.35 },
  peepal:     { form: 'broad', H: 13, R: 6.4, tr: 0.5, clear: 0.36, leaf: 'heart', col: [0.22, 0.42, 0.31], bark: '#8a8378', card: 1.5, dens: 0.85 },
  banyan:     { form: 'umbrella', H: 13, R: 10, tr: 0.9, clear: 0.34, leaf: 'oval', col: [0.26, 0.48, 0.23], bark: '#857a6c', card: 1.6, dens: 1.0, roots: true },
  kadamba:    { form: 'tiered', H: 13, R: 4.6, tr: 0.32, clear: 0.28, tiers: 5, leaf: 'broad', col: [0.25, 0.48, 0.27], bark: '#6e6458', card: 1.5, dens: 1.0, flower: '#e9a12e' },
  chathiana:  { form: 'tiered', H: 12, R: 3.8, tr: 0.30, clear: 0.30, tiers: 4, leaf: 'whorl', col: [0.25, 0.44, 0.30], bark: '#857c70', card: 1.3, dens: 1.1 },
  nageswar:   { form: 'cone', H: 10, R: 3.0, tr: 0.28, clear: 0.12, leaf: 'lance', col: [0.30, 0.5, 0.20], bark: '#5a5048', card: 1.1, dens: 1.3, young: '#b4553c' },
  goldchampa: { form: 'cone', H: 12, R: 2.9, tr: 0.25, clear: 0.2, leaf: 'lance', col: [0.27, 0.48, 0.27], bark: '#7a7064', card: 1.2, dens: 1.1, flower: '#efb53c' },
  ashoka:     { form: 'column', H: 11, R: 1.7, tr: 0.18, clear: 0.04, leaf: 'droop', col: [0.29, 0.55, 0.19], bark: '#4e4438', card: 1.3, dens: 2.4 },
  champa:     { form: 'candelabra', H: 6, R: 3.2, tr: 0.2, clear: 0.22, leaf: 'plumeria', col: [0.25, 0.45, 0.30], bark: '#9a9080', card: 0.9, dens: 1.5, flower: '#fff4dc' },
};
const trnd = (a, b) => a + rand() * (b - a);

// ---- leaf-cluster card textures: a twig with many leaves of the species' shape, alpha cut, shaded dark at the stem and light at the tips
function leafShape(g, kind, L) {   // draws one leaf along +x from the origin, length L
  g.beginPath();
  if (kind === 'heart') { g.moveTo(0, 0); g.bezierCurveTo(L * 0.1, -L * 0.45, L * 0.75, -L * 0.42, L * 1.05, 0); g.bezierCurveTo(L * 0.75, L * 0.42, L * 0.1, L * 0.45, 0, 0); }
  else if (kind === 'lance' || kind === 'droop' || kind === 'whorl') { const w = kind === 'whorl' ? 0.16 : kind === 'droop' ? 0.15 : 0.18; g.moveTo(0, 0); g.quadraticCurveTo(L * 0.45, -L * w, L, 0); g.quadraticCurveTo(L * 0.45, L * w, 0, 0); }
  else if (kind === 'broad' || kind === 'plumeria') { g.moveTo(0, 0); g.bezierCurveTo(L * 0.2, -L * 0.34, L * 0.8, -L * 0.3, L, 0); g.bezierCurveTo(L * 0.8, L * 0.3, L * 0.2, L * 0.34, 0, 0); }
  else { const w = kind === 'small' ? 0.26 : 0.3; g.moveTo(0, 0); g.bezierCurveTo(L * 0.25, -L * w, L * 0.8, -L * w, L, 0); g.bezierCurveTo(L * 0.8, L * w, L * 0.25, L * w, 0, 0); }
  g.closePath(); g.fill();
}
function cardTex(sp) {
  const S = TREE_SP[sp], k = S.leaf;
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const base = new THREE.Color().setHSL(S.col[0], S.col[1], S.col[2]), hex = (c, f, dh = 0) => { const q = new THREE.Color().setHSL(S.col[0] + dh, S.col[1], Math.min(0.9, S.col[2] * f)); return '#' + q.getHexString(); };
    const twig = (x0, y0, ang, len, n, leafL, depth) => {
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      g.strokeStyle = 'rgba(70,55,40,0.9)'; g.lineWidth = Math.max(1.5, 5 - depth * 1.5); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      for (let i = 0; i < n; i++) {
        const t = 0.25 + 0.75 * i / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
        if (k === 'whorl') { for (let r = 0; r < 7; r++) { g.save(); g.translate(px, py); g.rotate(r / 7 * 6.283 + rand() * 0.3); const L = leafL * (0.8 + rand() * 0.35), gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, hex(base, 0.7)); gr.addColorStop(1, hex(base, 1.2)); g.fillStyle = gr; leafShape(g, 'oval', L); g.restore(); } i += 2; continue; }
        for (const sd of [-1, 1]) {
          const a = ang + sd * (k === 'droop' ? 0.35 : k === 'whorl' ? 1.1 : 0.75 + rand() * 0.4) + (k === 'droop' ? 0.5 : 0);
          g.save(); g.translate(px, py); g.rotate(a);
          const f = 0.75 + rand() * 0.55, L = leafL * (0.75 + rand() * 0.4) * (k === 'pinnate' ? 0.55 : 1);
          const gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, hex(base, 0.7 * f)); gr.addColorStop(1, hex(base, 1.25 * f, (rand() - 0.5) * 0.03)); g.fillStyle = gr;
          if (k === 'pinnate') { for (let j = 0; j < 5; j++) { g.save(); g.translate(L * j * 0.32, 0); g.rotate(0.5); leafShape(g, 'lance', L * 0.75); g.restore(); g.save(); g.translate(L * j * 0.32, 0); g.rotate(-0.5); leafShape(g, 'lance', L * 0.75); g.restore(); } }
          else leafShape(g, k, L);
          g.strokeStyle = 'rgba(255,255,230,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.9, 0); g.stroke();   // midrib
          if (S.young && rand() < 0.15) { g.fillStyle = S.young; leafShape(g, k, L * 0.8); }
          g.restore();
        }
        if (k === 'plumeria') i += 2;
      }
      if (depth < 2) for (let b = 0; b < (k === 'droop' ? 1 : 2); b++) twig(x0 + (x1 - x0) * (0.4 + b * 0.3), y0 + (y1 - y0) * (0.4 + b * 0.3), ang + (b ? 0.6 : -0.6) + (rand() - 0.5) * 0.3, len * 0.55, Math.ceil(n * 0.6), leafL * 0.9, depth + 1);
    };
    const leafL = { heart: 70, lance: 60, droop: 80, whorl: 46, broad: 80, plumeria: 88, small: 34, oval: 52, pinnate: 50 }[k];
    for (let c = 0; c < (k === 'small' || k === 'pinnate' ? 4 : 3); c++) twig(w * 0.5 + (rand() - 0.5) * 60, h * 0.95, -Math.PI / 2 + (c - 1) * 0.45 + (rand() - 0.5) * 0.2, h * 0.7, k === 'small' ? 14 : 9, leafL, 0);
    if (S.flower) { g.fillStyle = S.flower; for (let i = 0; i < (sp === 'kadamba' ? 7 : 14); i++) { const x = trnd(70, w - 70), y = trnd(40, h * 0.7); if (sp === 'kadamba') { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); } else { for (let p = 0; p < 5; p++) { g.beginPath(); g.ellipse(x + Math.cos(p * 1.26) * 7, y + Math.sin(p * 1.26) * 7, 7, 4, p * 1.26, 0, 7); g.fill(); } } } }
  });
}
const BARK = {};
function barkTexOf(col) { if (BARK[col]) return BARK[col]; return BARK[col] = canvasTex(128, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(30,22,15,${0.06 + rand() * 0.14})`; g.fillRect(rand() * w * 0.3, rand() * h, w * (0.3 + rand() * 0.7), 1 + rand() * 2.5); }
  for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(255,250,240,${0.04 + rand() * 0.06})`; g.fillRect(rand() * w, rand() * h, 4 + rand() * 20, 1 + rand() * 2); } }); }

// ---- a tapered tube along a curve (trunks, limbs, palm stems)
function tube(pts, r0, r1, seg = 7) {
  const curve = new THREE.CatmullRomCurve3(pts), n = Math.max(2, pts.length * 2), g = new THREE.TubeGeometry(curve, n, 1, seg, false), p = g.attributes.position, nrm = g.attributes.normal;
  // TubeGeometry has constant radius 1: rescale each ring about the curve
  for (let i = 0; i <= n; i++) { const t = i / n, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t; for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; p.setXYZ(k, c.x + nrm.getX(k) * r, c.y + nrm.getY(k) * r, c.z + nrm.getZ(k) * r); } }
  return g.toNonIndexed();
}
// ---- one tree shape: returns { wood, leaves } geometries centred on the trunk base, y up
function buildTreeShape(sp, far) {
  const S = TREE_SP[sp], H = S.H * trnd(0.9, 1.1), R = S.R * trnd(0.88, 1.12), wood = [], cards = [];
  const lobes = [], top = H * S.clear;
  const lean = new THREE.Vector3(trnd(-0.4, 0.4), 0, trnd(-0.4, 0.4));
  const trunkPts = [0, 0.33, 0.66, 1].map(t => new THREE.Vector3(lean.x * t * t + (t > 0 && t < 1 ? trnd(-0.15, 0.15) : 0), top * t, lean.z * t * t + (t > 0 && t < 1 ? trnd(-0.15, 0.15) : 0)));
  const T0 = trunkPts[3].clone();
  // crown lobes by form
  const add = (x, y, z, r, ry) => lobes.push({ c: new THREE.Vector3(T0.x + x, y, T0.z + z), r, ry });
  if (S.form === 'dome' || S.form === 'broad') {
    const n = S.form === 'broad' ? 8 : 6, cy = top + (H - top) * 0.5;
    add(0, cy + (H - top) * 0.12, 0, R * 0.62, (H - top) * 0.42);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + trnd(-0.3, 0.3), d = R * trnd(0.38, 0.55); add(Math.cos(a) * d, cy + trnd(-0.18, 0.12) * (H - top), Math.sin(a) * d, R * trnd(0.38, 0.52), (H - top) * trnd(0.26, 0.36)); }
  } else if (S.form === 'umbrella') {
    const cy = top + (H - top) * 0.45;
    add(0, cy + 1.2, 0, R * 0.5, (H - top) * 0.4);
    for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + trnd(-0.25, 0.25), d = R * trnd(0.4, 0.78); add(Math.cos(a) * d, cy + trnd(-0.6, 0.8), Math.sin(a) * d, R * trnd(0.28, 0.38), (H - top) * trnd(0.22, 0.32)); }
  } else if (S.form === 'tiered') {
    for (let k = 0; k < S.tiers; k++) { const t = k / (S.tiers - 1), y = top + (H - top) * (0.1 + 0.8 * t), rr = R * (1 - 0.6 * t), m = Math.max(3, Math.round(6 - 2 * t));
      for (let i = 0; i < m; i++) { const a = i / m * 6.283 + k * 0.7 + trnd(-0.2, 0.2); add(Math.cos(a) * rr * 0.62, y, Math.sin(a) * rr * 0.62, rr * 0.5, (H - top) * 0.09); } }
    add(0, H - 0.6, 0, R * 0.28, 1.0);
  } else if (S.form === 'cone') {
    const n = 7; for (let k = 0; k < n; k++) { const t = k / (n - 1), y = top + (H - top) * (0.08 + 0.85 * t), rr = R * (1 - 0.85 * t) + 0.35; add(trnd(-0.2, 0.2), y, trnd(-0.2, 0.2), rr, (H - top) / n * 1.25); }
  } else if (S.form === 'column') {
    const n = 8; for (let k = 0; k < n; k++) { const t = k / (n - 1), y = H * (0.1 + 0.86 * t), rr = R * (1.05 - 0.55 * t * t); add(trnd(-0.1, 0.1), y, trnd(-0.1, 0.1), rr, H / n * 0.95); }
  } else if (S.form === 'candelabra') {   // kath champa: low forking branches, leaf tufts only at the tips
    const tips = []; const fork = (p, dir, len, d) => { const q = p.clone().addScaledVector(dir, len); wood.push(tube([p, p.clone().lerp(q, 0.5).add(new THREE.Vector3(0, len * 0.08, 0)), q], S.tr * (1 - d * 0.28), S.tr * (0.8 - d * 0.28), 6));
      if (d >= 2) { tips.push(q); return; } const nb = d ? 2 + (rand() < 0.4 ? 1 : 0) : 3 + (rand() < 0.5 ? 1 : 0), a0 = rand() * 6.283; for (let b = 0; b < nb; b++) { const a = a0 + b / nb * 6.283 + trnd(-0.3, 0.3), nd = new THREE.Vector3(Math.cos(a) * 0.85, 0.62, Math.sin(a) * 0.85).normalize(); fork(q, nd, len * 0.85, d + 1); } };
    wood.push(tube(trunkPts, S.tr * 1.2, S.tr, 7)); fork(T0, new THREE.Vector3(0, 1, 0), H * 0.12, 0);
    for (const t of tips) add(t.x - T0.x, t.y + 0.3, t.z - T0.z, 0.7, 0.38);
  }
  // trunk (and for banyans, more stems and hanging roots)
  if (S.form !== 'candelabra') wood.push(tube(trunkPts, S.tr * 1.25, S.tr * 0.75, 8));
  if (S.form === 'column') wood.pop(), wood.push(tube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, H * 0.5, 0), new THREE.Vector3(0, H * 0.95, 0)], S.tr, S.tr * 0.3, 6));
  if (S.roots) {
    for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + trnd(-0.4, 0.4), d = S.tr * trnd(1.1, 1.5), p0 = new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d); const L = lobes[1 + k * 3 % (lobes.length - 1)], e = L.c.clone().multiplyScalar(0.55); e.y = L.c.y - L.ry * 0.5; wood.push(tube([p0, new THREE.Vector3(p0.x * 1.1, top * 0.6, p0.z * 1.1), e], S.tr * 0.55, S.tr * 0.3, 7)); }
    for (let k = 0; k < (far ? 10 : 34); k++) { const L = lobes[1 + Math.floor(rand() * (lobes.length - 1))], a = rand() * 6.283, d = L.r * rand() * 0.8, x = L.c.x + Math.cos(a) * d, z = L.c.z + Math.sin(a) * d, y1 = L.c.y - L.ry * 0.6;
      wood.push(tube([new THREE.Vector3(x, y1, z), new THREE.Vector3(x + trnd(-0.1, 0.1), y1 * 0.5, z + trnd(-0.1, 0.1)), new THREE.Vector3(x, rand() < 0.5 ? 0 : y1 * trnd(0.2, 0.6), z)], 0.05, 0.03, 4)); }
  }
  // limbs from the trunk to each lobe, and a few thin branches out into it
  if (S.form !== 'candelabra' && S.form !== 'column') for (const L of lobes) {
    const from = S.form === 'tiered' || S.form === 'cone' ? new THREE.Vector3(T0.x, Math.min(L.c.y - 0.3, H * 0.95), T0.z) : T0.clone().add(new THREE.Vector3(0, trnd(-0.6, 0.4), 0));
    const to = L.c.clone(), mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, (S.form === 'umbrella' ? 0.2 : 0.6), 0)); if (from.distanceTo(to) < 0.4) continue;
    wood.push(tube([from, mid, to], S.tr * (S.form === 'tiered' || S.form === 'cone' ? 0.35 : 0.55), S.tr * 0.18, 5));
    if (!far) for (let b = 0; b < 3; b++) { const u = rand() * 2 - 1, ph = rand() * 6.283, rr = Math.sqrt(1 - u * u), e = new THREE.Vector3(L.c.x + rr * Math.cos(ph) * L.r * 0.8, L.c.y + u * L.ry * 0.6, L.c.z + rr * Math.sin(ph) * L.r * 0.8);
      wood.push(tube([to, to.clone().lerp(e, 0.5), e], S.tr * 0.15, 0.025, 4)); }
  }
  // leaf cards on and within each lobe, facing broadly outward; their normals point away from the crown's centre for soft, round light
  const crownC = lobes.reduce((a, L) => a.add(L.c), new THREE.Vector3()).multiplyScalar(1 / lobes.length);
  const cs = S.card * (far ? 1.7 : 1), up = new THREE.Vector3(0, 1, 0);
  for (const L of lobes) {
    const area = 4 * Math.PI * Math.pow((L.r * L.r * L.ry) , 2 / 3), n = Math.max(6, Math.round(area / (cs * cs) * 1.5 * S.dens * (far ? 0.75 : 1)));
    for (let i = 0; i < n; i++) {
      const u = rand() * 2 - 1, ph = rand() * 6.283, rr = Math.sqrt(1 - u * u), f = 1 - 0.5 * Math.pow(rand(), 2);
      if (u < -0.6 && rand() < 0.6) continue;
      const dir = new THREE.Vector3(rr * Math.cos(ph), u, rr * Math.sin(ph)), pos = L.c.clone().add(new THREE.Vector3(dir.x * L.r * f, dir.y * L.ry * f, dir.z * L.r * f));
      const nrm = pos.clone().sub(crownC).normalize().multiplyScalar(0.6).add(dir.clone().multiplyScalar(0.5)).add(up.clone().multiplyScalar(0.35)).normalize();
      const s = cs * trnd(0.8, 1.25);
      // the card: hangs from its top edge, turned outward with a random roll
      const fwd = new THREE.Vector3(dir.x, dir.y * 0.4, dir.z).normalize(), side = new THREE.Vector3().crossVectors(up, fwd).normalize(); if (side.lengthSq() < 0.01) side.set(1, 0, 0);
      const roll = trnd(-0.9, 0.9), ax = side.clone().applyAxisAngle(fwd, roll), ay = new THREE.Vector3().crossVectors(fwd, ax).normalize().applyAxisAngle(ax, trnd(-0.5, 0.3));
      cards.push({ pos, ax: ax.multiplyScalar(s / 2), ay: ay.multiplyScalar(s / 2), nrm });
    }
  }
  const P = [], N = [], U = [];
  for (const c of cards) { const q = [c.pos.clone().sub(c.ax).sub(c.ay), c.pos.clone().add(c.ax).sub(c.ay), c.pos.clone().add(c.ax).add(c.ay), c.pos.clone().sub(c.ax).add(c.ay)], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { P.push(q[k].x, q[k].y, q[k].z); N.push(c.nrm.x, c.nrm.y, c.nrm.z); U.push(uv[k][0], uv[k][1]); } }
  const leaves = new THREE.BufferGeometry(); leaves.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); leaves.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); leaves.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return { wood: mergeBufferGeometries(wood), leaves };
}
// leaf material: alpha-cut cards whose back faces keep the same (outward) normal, so a crown lights as one soft mass
function leafMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.82, metalness: 0 });
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal = normal * faceDirection;', '')); };
  return m;
}

// ---- coconut palms: a curved, ringed stem; 16 to 22 fronds of folded leaflet strips, from upright young ones to drooping old ones;
// a couple of dry fronds hanging; a bunch of nuts
const frondTex = canvasTex(256, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = '#8a8a4a'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
  for (let y = 8; y < h - 6; y += 7) { const t = y / h, L = w * 0.5 * Math.pow(Math.sin(Math.PI * (1 - t) * 0.92 + 0.1), 0.6);
    for (const sd of [-1, 1]) { const c = new THREE.Color().setHSL(0.2 + rand() * 0.04, 0.5, 0.17 + rand() * 0.08); g.strokeStyle = '#' + c.getHexString(); g.lineWidth = 4.5; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + sd * L * 0.5, y + 6, w / 2 + sd * L, y + 22 + rand() * 8); g.stroke(); } } });
const palmBark = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#9a9184'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 9 + rand() * 5) { g.fillStyle = 'rgba(60,50,40,0.45)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,250,235,0.15)'; g.fillRect(x + 2, 0, 2, h); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,35,30,${0.05 + rand() * 0.1})`; g.fillRect(rand() * w, rand() * h, 3 + rand() * 10, 1 + rand() * 3); } }); palmBark.repeat.set(10, 1);
function palmShape(H) {
  const lean = trnd(0.04, 0.16) * H, a = rand() * 6.283, dx = Math.cos(a), dz = Math.sin(a), bend = trnd(0.3, 0.9);
  const stem = [0, 0.25, 0.5, 0.75, 1].map(t => new THREE.Vector3(dx * lean * Math.pow(t, 1 + bend), H * t, dz * lean * Math.pow(t, 1 + bend)));
  const trunk = tube(stem, 0.24, 0.15, 8); const tp = stem[4], fr = [], P = [], N = [], U = [], C = [];
  const frond = (elev, az, L, dry) => {
    const dir = new THREE.Vector3(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev)), side = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az)), n = 10, droop = dry ? 2.6 : 1.7 + (0.5 - elev) * 0.6;
    const pt = t => tp.clone().addScaledVector(dir, L * t).add(new THREE.Vector3(0, -droop * t * t * L * 0.35, 0));
    const col = dry ? [0.55, 0.42, 0.25] : [1, 1, 1];
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, w0 = 0.75 * Math.pow(Math.sin(Math.PI * Math.min(0.98, t0 * 0.95 + 0.04)), 0.7), w1 = 0.75 * Math.pow(Math.sin(Math.PI * Math.min(0.98, t1 * 0.95 + 0.04)), 0.7);
      const c0 = pt(t0), c1 = pt(t1);
      for (const sd of [-1, 1]) {   // two halves, folded down a little into a V
        const e0 = c0.clone().addScaledVector(side, sd * w0).add(new THREE.Vector3(0, -0.22 * w0, 0)), e1 = c1.clone().addScaledVector(side, sd * w1).add(new THREE.Vector3(0, -0.22 * w1, 0));
        const q = [c0, e0, e1, c1], uv = [[0.5, t0], [0.5 + sd * 0.5, t0], [0.5 + sd * 0.5, t1], [0.5, t1]], nn = new THREE.Vector3(0, 1, 0).addScaledVector(side, -sd * 0.3).addScaledVector(dir, 0.2).normalize();
        for (const k of [0, 1, 2, 0, 2, 3]) { P.push(q[k].x, q[k].y, q[k].z); N.push(nn.x, nn.y, nn.z); U.push(uv[k][0], 1 - uv[k][1]); C.push(...col); } } } };
  const nf = Math.round(trnd(16, 22));
  for (let i = 0; i < nf; i++) { const t = i / nf, elev = 0.85 - t * 1.25 + trnd(-0.12, 0.12); frond(elev, i * 2.4 + trnd(-0.2, 0.2), trnd(4.2, 5.4) * (t < 0.2 ? 0.75 : 1), false); }
  for (let i = 0; i < 2; i++) frond(-1.1, rand() * 6.283, 3.6, true);
  const crown = new THREE.BufferGeometry(); crown.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); crown.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); crown.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); crown.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const nuts = []; for (let i = 0; i < 9; i++) { const a2 = rand() * 6.283, g = new THREE.SphereGeometry(0.15, 7, 5).toNonIndexed(); g.translate(tp.x + Math.cos(a2) * 0.3, tp.y - 0.35 - rand() * 0.3, tp.z + Math.sin(a2) * 0.3); g.deleteAttribute('uv'); nuts.push(g); }
  return { trunk, crown, nuts: mergeBufferGeometries(nuts) };
}

// ---- low shrubs (tulsi and flowering bushes in the green buffer): small crowns of leaf cards
function buildShrubs(list) {
  if (!list.length) return;
  TREE_SP.tulsi = TREE_SP.tulsi || { form: 'dome', H: 1.2, R: 0.6, tr: 0.04, clear: 0.15, leaf: 'small', col: [0.27, 0.42, 0.26], bark: '#4a3e34', card: 0.45, dens: 1.6 };
  const mat = leafMaterial(cardTex('tulsi')), shapes = [0, 1, 2].map(() => buildTreeShape('tulsi', false).leaves), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  shapes.forEach((g, vi) => { const L = list.filter((_, i) => i % 3 === vi); if (!L.length) return; const im = new THREE.InstancedMesh(g, mat, L.length);
    L.forEach(([x, y, b, s], i) => { q.setFromAxisAngle(up, rand() * 6.283); m4.compose(new THREE.Vector3(x, b, -y), q, new THREE.Vector3(s, s * trnd(0.8, 1.2), s)); im.setMatrixAt(i, m4); im.setColorAt(i, c.setRGB(trnd(0.8, 1.1), trnd(0.85, 1.1), trnd(0.8, 1))); });
    im.castShadow = im.receiveShadow = true; scene.add(im); });
}

function buildTrees() {
  if (/lineup/.test(location.search)) { PLANTS.length = 0; const L = Object.keys(TREE_SP).concat(['coconut']); L.forEach((sp, i) => PLANTS.push({ sp, x: 205 + (i % 6) * 30, y: i < 6 ? -35 : 35, b: 0, s: 1, near: true, lineup: true })); }
  // keep trees off the roads, and apart from each other by their crowns
  const keep = [], cell = new Map(), key = (x, y) => Math.floor(x / 6) + ',' + Math.floor(y / 6);
  for (const p of PLANTS) {
    if (!p.lineup && typeof RING_PTS !== 'undefined' && distPoly(p.x, p.y, RING_PTS) < 6) continue;
    if (!p.lineup && typeof BD !== 'undefined' && (distPoly(p.x, p.y, BD.pts) < BD.W / 2 + 2 || (BD.plaza && inPoly(p.x, p.y, BD.plaza)))) continue;
    const r = p.sp === 'coconut' ? 1.2 : (TREE_SP[p.sp] ? TREE_SP[p.sp].R : 3) * p.s * 0.55; let clash = false;
    for (let i = -2; i <= 2 && !clash; i++) for (let j = -2; j <= 2 && !clash; j++) for (const o of cell.get((Math.floor(p.x / 6) + i) + ',' + (Math.floor(p.y / 6) + j)) || []) if (Math.hypot(o.x - p.x, o.y - p.y) < r + o.r) { clash = true; break; }
    if (clash) continue; p.r = r; keep.push(p); const k = key(p.x, p.y); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(p);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  let count = 0;
  for (const sp of Object.keys(TREE_SP)) {
    if (sp === 'tulsi') continue;
    const S = TREE_SP[sp], list = keep.filter(p => p.sp === sp); if (!list.length) continue;
    const lm = leafMaterial(cardTex(sp)), wm = new THREE.MeshStandardMaterial({ map: barkTexOf(S.bark), roughness: 0.95 });
    for (const far of [false, true]) {
      const L = list.filter(p => !!p.near !== far); if (!L.length) continue;
      const NV = far ? 3 : 4, shapes = Array.from({ length: NV }, () => buildTreeShape(sp, far));
      shapes.forEach((G, vi) => { const LL = L.filter((_, i) => i % NV === vi); if (!LL.length) return;
        const W = new THREE.InstancedMesh(G.wood, wm, LL.length), F = new THREE.InstancedMesh(G.leaves, lm, LL.length);
        LL.forEach((p, i) => { const s = p.s * trnd(0.85, 1.15); q.setFromAxisAngle(up, rand() * 6.283); m4.compose(v.set(p.x, p.b, -p.y), q, sc.set(s, s * trnd(0.92, 1.08), s));
          W.setMatrixAt(i, m4); F.setMatrixAt(i, m4); const t = trnd(0.72, 1.0); F.setColorAt(i, col.setRGB(t * trnd(0.95, 1.05), t, t * trnd(0.9, 1.0))); });
        for (const m of [W, F]) { m.userData.tree = true; m.castShadow = true; m.receiveShadow = true; scene.add(m); } count += LL.length; });
    }
  }
  // palms: five shapes from 11 to 17 m, instanced at 0.7 to 1.2 of that
  const palms = keep.filter(p => p.sp === 'coconut');
  if (palms.length) {
    const V = [11, 12.5, 14, 15.5, 17].map(palmShape);
    const tm = new THREE.MeshStandardMaterial({ map: palmBark, roughness: 0.95 }), fm = leafMaterial(frondTex), nm = new THREE.MeshStandardMaterial({ color: 0x6b6a2c, roughness: 0.7 });
    fm.vertexColors = true;
    V.forEach((G, vi) => { const L = palms.filter((_, i) => i % V.length === vi); if (!L.length) return;
      const T = new THREE.InstancedMesh(G.trunk, tm, L.length), C = new THREE.InstancedMesh(G.crown, fm, L.length), Nn = new THREE.InstancedMesh(G.nuts, nm, L.length);
      L.forEach((p, i) => { const s = trnd(0.7, 1.2) * (0.85 + 0.3 * Math.min(1, p.s)); q.setFromAxisAngle(up, rand() * 6.283); m4.compose(v.set(p.x, p.b, -p.y), q, sc.set(s, s, s)); T.setMatrixAt(i, m4); C.setMatrixAt(i, m4); Nn.setMatrixAt(i, m4);
        const t = trnd(0.85, 1.1); C.setColorAt(i, col.setRGB(t, t, t * 0.95)); });
      for (const m of [T, C, Nn]) { m.userData.tree = true; m.castShadow = true; m.receiveShadow = true; scene.add(m); } });
  }
  return { trees: count, palms: palms.length, dropped: PLANTS.length - keep.length };
}
