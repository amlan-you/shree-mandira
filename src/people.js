/* ---------- people: devotees round the gates, thickest in front of the Simhadwara, and in the courts ---------- */
const SHOW_PEOPLE = false;   // people hidden for now (Amlan, 27 Dec); set true to bring them back
if (SHOW_PEOPLE) {
  const PD = JSON.parse(document.getElementById('people').textContent), b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const MIX = [['sareeA', 0.27], ['sareeB', 0.25], ['farmer', 0.2], ['ajju', 0.13], ['childV', 0.15]];
  const pick = () => { let r = rand(); for (const [k, p] of MIX) { if ((r -= p) < 0) return k; } return 'farmer'; };
  // where people cannot stand (plan rectangles, with a margin)
  const R = []; const addR = (f, m = 0.6) => R.push([f.x0 - m, f.x1 + m, f.y0 - m, f.y1 + m]);
  PLAN.main_temple.forEach(f => addR(f, 1)); PLAN.shrines.forEach(f => addR(f)); PLAN.gates.forEach(f => { if (!/Inner/.test(f.name)) addR(f, 0.2); });
  PLAN.outer_court.forEach(f => { if (f.shape === 'rect' && f.kind !== 'garden') addR(f); });
  const pp = window.__parapet; if (pp) R.push([pp[0] - 0.5, pp[1], pp[2] - 0.5, pp[3] + 0.5]);
  const nearWall = (x, y, f, t) => { const inX = x > f.x0 - t && x < f.x1 + t, inY = y > f.y0 - t && y < f.y1 + t; if (!inX || !inY) return false; return Math.min(Math.abs(x - f.x0), Math.abs(x - f.x1), Math.abs(y - f.y0), Math.abs(y - f.y1)) < t + 1.0; };
  const KEEP = [[123.6, -2, 2.0]]; // Aruna stambha
  const onStairs = (x, y) => (x > 56 && x < BAISI.xw && y > BAISI.ys(Math.max(x, BAISI.x1)) + 0.15 && y < BAISI.yn(Math.max(x, BAISI.x1)) - 0.15) || (x >= BAISI.xw && x < BAISI.x0 && Math.abs(y + 2) < GATE_W / 2);
  BAISI.blocks.forEach(b => R.push(b)); XBLOCK.forEach(b => R.push(b)); R.push([114.6, 117, -3.2, -0.8]);
  const G = BAISI.gate, inGate = (x, y) => Math.abs(x - G.x) < G.w / 2 - 0.3 && y > G.y0 && y < G.y1;
  const inGap = (x, y) => [...OUTER_GAPS.map(g => [g, W0]), ...INNER_GAPS.map(g => [g, W1])].some(([g, f]) =>
    (g.side === 'E' || g.side === 'W') ? Math.abs(y - g.at) < g.w / 2 - 0.4 && Math.abs(x - (g.side === 'E' ? f.x1 : f.x0)) < 8 : Math.abs(x - g.at) < g.w / 2 - 0.4 && Math.abs(y - (g.side === 'N' ? f.y1 : f.y0)) < 8);
  const blocked = (x, y) => {
    if (R.some(r => x > r[0] && x < r[1] && y > r[2] && y < r[3])) return true;
    if (KEEP.some(([kx, ky, kr]) => Math.hypot(x - kx, y - ky) < kr)) return true;
    if (!onStairs(x, y) && !inGap(x, y) && (nearWall(x, y, W0, W0.thick) || nearWall(x, y, W1, W1.thick))) return true;
    if (!onStairs(x, y) && !inGate(x, y) && x > 56 && x < BAISI.xw && (Math.abs(y - BAISI.yn(x) - 0.3) < 0.9 || Math.abs(y - BAISI.ys(x) + 0.3) < 0.9)) return true;   // the side walls
    return false;
  };
  const ground = (x, y) => onStairs(x, y) ? (x <= BAISI.x1 ? INNER : BAISI.top(x)) : inGate(x, y) ? Math.max(outerG(x, y), BAISI.top(G.x) - Math.max(0, y - G.y0 - 3.9) / 0.34 * 0.22) :
    (x > W1.x0 + W1.thick && x < W1.x1 - W1.thick && y > W1.y0 + W1.thick && y < W1.y1 - W1.thick) ? INNER :
    (x > W0.x0 + W0.thick && x < W0.x1 - W0.thick && y > W0.y0 + W0.thick && y < W0.y1 - W0.thick) ? outerG(x, y) : 0;
  const cells = new Set(), cellOf = (x, y) => Math.round(x / 0.75) + ':' + Math.round(y / 0.75);
  const placed = [];
  const put1 = (x, y, face) => {
    { const [qu, qv] = QUEUE.toLocal(x, y); if (qu > 0.3 && qu < QUEUE.len && Math.abs(qv) < QUEUE.w / 2 + 0.4) { const k = Math.min(QUEUE.n - 1, Math.max(0, Math.floor((qv + QUEUE.w / 2) / QUEUE.lw))); [x, y] = QUEUE.toPlan(qu, -QUEUE.w / 2 + (k + 0.5) * QUEUE.lw); face = Math.atan2(-QUEUE.d[0], QUEUE.d[1]) + (rand() - 0.5) * 0.3; } }   // in the queue: one lane, facing the stambha and the gate
    if (onStairs(x, y) && x > BAISI.x1 && x < BAISI.x0) x = BAISI.x0 - BAISI.step * (Math.floor((BAISI.x0 - x) / BAISI.step) + 0.5);   // stand mid-tread, never in a riser
    if (blocked(x, y)) return false; const c = cellOf(x, y); if (cells.has(c)) return false; cells.add(c);
    placed.push({ x, y, b: ground(x, y), yaw: face, k: pick() }); return true;
  };
  const faceTo = (x, y, tx, ty, j = 0.6) => Math.atan2(tx - x, -(ty - y)) + (rand() - 0.5) * 2 * j; // three's yaw for a +z-facing model
  const fill = (n0, gen) => { const n = window.__mobile ? Math.ceil(n0 * 0.3) : n0; let k = 0, tries = 0; while (k < n && tries++ < n * 30) { const [x, y, f] = gen(); if (put1(x, y, f)) k++; } return k; };
  const count = {};
  // 1. the forecourt of the Simhadwara: thickest close to the gate
  count.simhadwara = fill(320, () => { const x = 108.5 + 44 * Math.pow(rand(), 1.7), y = -2 + (rand() - 0.5) * 2 * (12 + (x - 108) * 0.55); return [x, y, rand() < 0.8 ? faceTo(x, y, 101, -2) : rand() * 6.28]; });
  // 2. along Bada Danda
  const BD = [[117, 0], [150, 60], [180, 129], [319, 429]];
  count.badaDanda = fill(160, () => { const i = Math.floor(rand() * 3), t = rand(), [a, c] = [BD[i], BD[i + 1]], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy), o = (rand() - 0.5) * 30;
    const x = a[0] + dx * t - dy / L * o, y = a[1] + dy * t + dx / L * o; return [x, y, rand() < 0.6 ? faceTo(x, y, 101, -2, 0.4) : Math.atan2(dx, -dy) + (rand() < 0.5 ? Math.PI : 0)]; });
  // 3. the north, south and west gates
  for (const g of OUTER_GAPS.filter(g => g.side !== 'E')) {
    const dir = { N: [0, 1], S: [0, -1], W: [-1, 0] }[g.side], gx = g.side === 'W' ? W0.x0 : g.at, gy = g.side === 'N' ? W0.y1 : g.side === 'S' ? W0.y0 : g.at;
    count['gate' + g.side] = fill(45, () => { const out = 7 + Math.pow(rand(), 1.4) * 20, lat = (rand() - 0.5) * 22, x = gx + dir[0] * out + (dir[0] ? 0 : lat), y = gy + dir[1] * out + (dir[1] ? 0 : lat); return [x, y, faceTo(x, y, gx, gy, 0.5)]; });
    fill(6, () => { const o = 1 + rand() * 5, x = gx - dir[0] * o + (dir[0] ? 0 : (rand() - 0.5) * 2.4), y = gy - dir[1] * o + (dir[1] ? 0 : (rand() - 0.5) * 2.4); return [x, y, faceTo(x, y, gx - dir[0] * 20, gy - dir[1] * 20, 0.3)]; });
  }
  // 4. climbing the Baisi Pahacha
  count.baisi = fill(90, () => { const x = 60 + rand() * 39.5, y = -2 + (rand() - 0.5) * 2 * (2 + 8 * Math.pow(rand(), 1.5)); if (y < BAISI.ys(x) + 0.6 || y > BAISI.yn(x) - 0.6) return [1e4, 1e4, 0];
    const x2 = x - (x % BAISI.step) + 0.0, xs = BAISI.x0 - BAISI.step * (Math.floor((BAISI.x0 - x) / BAISI.step) + 0.5);   // stand mid-tread
    return [xs, y, rand() < 0.75 ? faceTo(xs, y, 40, -2, 0.3) : faceTo(xs, y, 120, -2, 0.3)]; });
  // 5. the outer court
  count.outer = fill(80, () => { const x = W0.x0 + 3 + rand() * (W0.x1 - W0.x0 - 6), y = W0.y0 + 3 + rand() * (W0.y1 - W0.y0 - 6);
    if (x > W1.x0 - 2 && x < W1.x1 + 2 && y > W1.y0 - 2 && y < W1.y1 + 2) return [1e4, 1e4, 0]; return [x, y, rand() * 6.28]; });
  // 6. the inner court: round the main temple, more at the nata mandapa's north and south doors
  count.inner = fill(120, () => { const x = W1.x0 + 7 + rand() * (W1.x1 - W1.x0 - 14), y = W1.y0 + 7 + rand() * (W1.y1 - W1.y0 - 14); return [x, y, rand() < 0.5 ? faceTo(x, y, -30, 0, 0.5) : rand() * 6.28]; });
  count.nataDoors = fill(40, () => { const sd = rand() < 0.5 ? 1 : -1, x = 6 + (rand() - 0.5) * 14, y = sd * (14 + rand() * 8); return [x, y, faceTo(x, y, 6, 0, 0.4)]; });
  // 7. the corridor
  count.corridor = fill(70, () => { const x = -150 + rand() * 260, y = -130 + rand() * 280, out = Math.max(W0.x0 - x, x - W0.x1, W0.y0 - y, y - W0.y1);
    if (out < 3 || out > 34 || !inPoly(x, y, corridorPoly)) return [1e4, 1e4, 0]; return [x, y, rand() * 6.28]; });
  // 8. the darshan crowd: a loose stream along the route, thickening towards the nata mandapa's north door, then up its seven steps
  { const Q = window.__queue, D = window.__nataDoor, J = window.__jagaDoor; let nq = 0;
    const segL = Q.slice(1).map((b, i) => Math.hypot(b[0] - Q[i][0], b[1] - Q[i][1])), tot = segL.reduce((a, b) => a + b, 0);
    const at = s => { for (let i = 0; i < segL.length; i++) { if (s <= segL[i] || i === segL.length - 1) { const [a, b] = [Q[i], Q[i + 1]], ux = (b[0] - a[0]) / segL[i], uy = (b[1] - a[1]) / segL[i]; return [a[0] + ux * s, a[1] + uy * s, ux, uy]; } s -= segL[i]; } };
    const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
    // along the route: more people the closer to the door, spread wide, a few strolling the other way
    nq += fill(230, () => { const s = tot * (1 - Math.pow(rand(), 1.6)), [x0, y0, ux, uy] = at(s), spread = 2.2 + 3.5 * (1 - s / tot), o = gauss() * spread;
      const x = x0 - uy * o, y = y0 + ux * o; return [x, y, rand() < 0.85 ? Math.atan2(ux, uy) + (rand() - 0.5) * 0.9 : rand() * 6.28]; });
    // a crowd pressing round the foot of the steps
    nq += fill(90, () => { const r = 1.5 + Math.pow(rand(), 1.3) * 8, a = Math.PI * (0.15 + 0.7 * rand()), x = D.x + Math.cos(a) * r * 1.3, y = D.top + Math.sin(a) * r; return [x, y, faceTo(x, y, D.x, D.y, 0.4)]; });
    for (let i = 0; i < 7; i++) for (const o of [-0.5, 0.5]) { const y = D.y + 0.45 + 0.36 * (6.5 - i), x = D.x + o + (rand() - 0.5) * 0.2; placed.push({ x, y, b: INNER + (1.2 / 7) * (i + 1), yaw: (rand() - 0.5) * 0.4, k: pick() }); nq++; }
    count.entry = nq; nq = 0;
    // out by the jagamohana's south door: down the steps, then spreading south and east through the inner court
    for (let i = 0; i < J.n; i++) for (const o of [-0.55, 0.55]) { if (rand() < 0.25) continue; const y = J.y - 0.45 - J.tread * (i + 0.5), x = J.x + o + (rand() - 0.5) * 0.25; placed.push({ x, y, b: INNER + J.rise * (J.n - i), yaw: (rand() - 0.5) * 0.4, k: pick() }); nq++; }
    nq += fill(110, () => { const d = Math.pow(rand(), 1.3) * 26, x = J.x + gauss() * (1.2 + d * 0.35) + (d > 9 ? (d - 9) * 0.9 : 0), y = J.top - 0.5 - d;
      return [x, y, rand() < 0.75 ? faceTo(x, y, x + (d > 9 ? 4 : 0.5), y - 4, 0.6) : rand() * 6.28]; });
    count.exit = nq; }
  // build one instanced mesh per model and colour variant
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, flatShading: true });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const [key] of MIX) {
    const d = PD[key], qv = new Int16Array(b64(d.v)), pos = new Float32Array(qv.length); for (let i = 0; i < qv.length; i++) pos[i] = qv[i] / 32767 * d.s;
    const idx = new Uint16Array(b64(d.f));
    const list = placed.filter(p => p.k === key), nv = d.c.length;
    for (let vi = 0; vi < nv; vi++) {
      const mine = list.filter((_, i) => i % nv === vi); if (!mine.length) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
      const col = new Uint8Array(b64(d.c[vi])); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.computeVertexNormals();
      const im = new THREE.InstancedMesh(g, mat, mine.length);
      mine.forEach((p, i) => { const s = 0.92 + rand() * 0.14; im.setMatrixAt(i, m4.compose(v.set(p.x, p.b, -p.y), q.setFromAxisAngle(up, p.yaw), sc.set(s, s, s))); });
      im.castShadow = true; im.receiveShadow = true; im.userData.noGround = true; scene.add(im);
    }
  }
  window.__people = { total: placed.length, ...count }; window.__placed = placed;
}
