// The sanctum walls from the Figma plan (FNP-Designs, node 230:3463; 200 plan units = 1 m), in large dark stone-like blocks, all procedural.
// Walls between the camera and the room hide themselves, so the room can be seen from any side.
import * as THREE from 'three';
import { stoneDetail } from './door_tex.js';

// large dark blocks, laid in courses of uneven lengths with thin joints; rough, chiselled faces. One tile is 2.4 m square
function brickTextures() {
  const N = (typeof window !== 'undefined' && window.__VR_LITE) ? 1024 : 2048, M = 2.4, PX = N / M, CH = 0.30, J = 0.006;
  const col = new Uint8ClampedArray(N * N * 4), bump = new Uint8ClampedArray(N * N * 4), rough = new Uint8ClampedArray(N * N * 4);
  let sd = 9137; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const G = 128, grid = new Float32Array(G * G); for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const at = (a, b) => grid[(((b % G) + G) % G) * G + (((a % G) + G) % G)];
    const A = at(xi, yi), B = at(xi + 1, yi), C = at(xi, yi + 1), D = at(xi + 1, yi + 1); return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v; };
  const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.03, y * 2.03) * 0.27 + vn(x * 4.1, y * 4.1) * 0.15 + vn(x * 8.3, y * 8.3) * 0.08;
  // courses: each splits the tile width into blocks 0.45-0.8 m long, joints never stacked over the course below
  const NC = Math.round(M / CH), courses = [];
  let prev = [];
  for (let c = 0; c < NC; c++) {
    let edges;
    for (let tries = 0; tries < 50; tries++) {
      edges = [rnd() * 0.5]; while (true) { const nx = edges[edges.length - 1] + 0.45 + rnd() * 0.35; if (nx > edges[0] + M - 0.45) break; edges.push(nx); }
      if (edges.every(e => prev.every(p => Math.abs(((e - p) % M + M + M / 2) % M - M / 2) > 0.1))) break;
    }
    const blocks = edges.map((e, i) => ({ x0: e, x1: i + 1 < edges.length ? edges[i + 1] : edges[0] + M,
      tone: 0.7 + rnd() * 0.6, warm: rnd(), wear: 0.5 + rnd() * 1.5, tilt: (rnd() - 0.5) * 0.08, ox: rnd() * 50, oy: rnd() * 50 }));
    courses.push(blocks); prev = edges;
  }
  for (let y = 0; y < N; y++) {
    const my = y / PX, c = Math.min(NC - 1, Math.floor(my / CH)), fy = my - c * CH, row = courses[c];
    for (let x = 0; x < N; x++) {
      const mx = x / PX;
      let bk = row[row.length - 1], fx;
      for (const r of row) { const rx = ((mx - r.x0) % M + M) % M; if (rx < r.x1 - r.x0) { bk = r; fx = rx; break; } }
      if (fx === undefined) fx = ((mx - bk.x0) % M + M) % M;
      const BW = bk.x1 - bk.x0;
      const ed = Math.min(fx, BW - fx, fy, CH - fy) - J / 2;
      const e = ed + (fbm(x / 14 + bk.ox, y / 14 + bk.oy) - 0.5) * 0.014 * bk.wear;     // broken, uneven arrises
      const n1 = fbm(x / 70 + bk.ox, y / 70 + bk.oy), n2 = rnd(), n3 = fbm(x / 6 + bk.ox, y / 6);
      const chisel = 0.5 + 0.5 * Math.sin((x * 0.9 + y * 0.35) / PX * 2 * Math.PI * 40 + n1 * 12);   // faint tool marks
      const i = (y * N + x) * 4;
      if (e > 0) {
        const edge = Math.min(1, e / 0.012);
        const s = bk.tone * (0.72 + 0.5 * n1 + 0.18 * (n3 - 0.5) + 0.06 * (n2 - 0.5)) * (0.75 + 0.25 * edge) + bk.tilt * (fy / CH - 0.5) * 4;
        const r0 = 50 + 12 * bk.warm, g0 = 37 + 6 * bk.warm, b0 = 25;                 // the frame's weathered brown (24 Dec)
        col[i] = r0 * s; col[i + 1] = g0 * s; col[i + 2] = b0 * s;
        const hgt = 0.5 + 0.38 * (1 - (1 - edge) ** 2) + 0.16 * (n1 - 0.5) + 0.12 * (n3 - 0.5) + 0.03 * chisel + 0.03 * (n2 - 0.5);
        bump[i] = bump[i + 1] = bump[i + 2] = Math.max(0, Math.min(1, hgt)) * 255;
        rough[i] = rough[i + 1] = rough[i + 2] = (0.72 + 0.2 * n3) * 255;
      } else {
        const s = 0.6 + 0.5 * n3;
        col[i] = 14 * s; col[i + 1] = 12 * s; col[i + 2] = 11 * s;                   // thin, dark joints
        bump[i] = bump[i + 1] = bump[i + 2] = 0.05 * 255;
        rough[i] = rough[i + 1] = rough[i + 2] = 0.95 * 255;
      }
      col[i + 3] = bump[i + 3] = rough[i + 3] = e > 0 ? 255 : 254;
    }
  }
  // the same worn, streaked surface as the carved door frame, laid over every block (taken from the frame photo)
  const detail = new Image(); const pending = [];
  const mk = (data, srgb, amt) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.putImageData(new ImageData(data, N, N), 0, 0);
    const t = new THREE.CanvasTexture(c); if (srgb) t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (amt) pending.push(() => { const keep = g.getImageData(0, 0, N, N); g.globalCompositeOperation = 'overlay'; g.globalAlpha = amt;
      for (let y = 0; y < N; y += 1024) for (let x = 0; x < N; x += 1024) g.drawImage(detail, x, y, 1024, 1024);
      // keep the joints dark: put back the joint pixels from before
      const now = g.getImageData(0, 0, N, N); for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 254) { now.data[i] = keep.data[i]; now.data[i + 1] = keep.data[i + 1]; now.data[i + 2] = keep.data[i + 2]; }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.putImageData(now, 0, 0); t.needsUpdate = true; });
    return t; };
  detail.onload = () => { for (const f of pending) f(); }; detail.src = stoneDetail;
  return { map: mk(col, true, 0.75), bump: mk(bump, false, 0.45), rough: mk(rough, false), tile: M };
}

// a box in metres whose UVs follow world coordinates, so bricks line up across walls and corners
function brickBox(x0, x1, z0, z1, y0, y1, tile) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
    if (ax > 0.5) uv.setXY(i, Z / tile, Y / tile); else if (ay > 0.5) uv.setXY(i, X / tile, Z / tile); else uv.setXY(i, X / tile, Y / tile);
  }
  return g;
}

// the doorway's stone parts (metres): jambs, sill, leaves sized from the door photo, lintel and cornice over them
export const DOOR = { J: 0.33, sill: 0.12, lintel: 0.5, cornice: 0.32, photo: 1344 / 756 };
export const DOOR_TOP = DOOR.sill + (3.275 - 2 * DOOR.J) * DOOR.photo + DOOR.lintel;
export function buildRoom({ mid, zBack, height = 16, thick = 0.3, y0 = 0, noFront = false, noLeft = false, back = 0, wallTex = null, wallColor = 0xffffff }) {   // (28 Dec, round 3) back: the back wall pushed further back, m; wallTex: the temple halls' lime wash, in place of brick   // in the temple (27 Dec): y0 the floor's world height; noFront: the jagamohana's wall stands there; noLeft: no exit door   // tall walls; their tops are lost in the smoke from about 8-10 m up
  const U = 200, ox = -8475.5, oy = -18582;                    // the Ratnavedi's back edge centre on the plan
  const X = px => mid + (px - ox) / U, Z = py => zBack + (py - oy) / U, hs = 12.8;
  const xL = X(-9617 + hs), xR = X(-7333 - hs), zB = Z(-18933.3 + hs) - back, zF = Z(-16811 - hs), T = thick, H = height;
  const tex = brickTextures();
  let mat = new THREE.MeshStandardMaterial({ map: tex.map, bumpMap: tex.bump, bumpScale: 0.03, roughnessMap: tex.rough, roughness: 1, color: 0xffffff });
  if (wallTex) { const t = wallTex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(tex.tile / 3, tex.tile / 3); t.needsUpdate = true;   // its 3 m tile over the bricks' units
    mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.96, color: wallColor }); }
  mat.onBeforeCompile = sh => {                               // the walls darken into the smoke above about 8.5 m
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb *= 1.0 - smoothstep(8.3, 10.8, vWY - ' + y0.toFixed(3) + ');');
  };
  const grp = new THREE.Group(), walls = [], allBoxes = [];
  const wall = (boxes, inward, onFace) => {
    const g = new THREE.Group();
    for (const b of boxes) { const y0 = b.length > 4 ? b[4] : 0, y1 = b.length > 4 ? b[5] : H; const m = new THREE.Mesh(brickBox(b[0], b[1], b[2], b[3], y0, y1, tex.tile), mat); m.castShadow = m.receiveShadow = true; g.add(m); allBoxes.push([b[0], b[1], b[2], b[3], y0, y1]); }
    grp.add(g); walls.push({ g, n: new THREE.Vector3(...inward), p: new THREE.Vector3(...onFace) });
  };
  // back wall (behind the Ratnavedi), right wall, front wall with its doorway, left wall with its doorway
  wall([[xL - T, xR + T, zB - T, zB]], [0, 0, 1], [mid, 0, zB]);
  wall([[xR, xR + T, zB, zF]], [-1, 0, 0], [xR, 0, 0]);
  const yTop = DOOR_TOP;                                       // brick over each doorway, above the stone lintel
  wall(noFront ? [[X(-8878.4), X(-8802.9), Z(-16785.2), Z(-16677.7)], [X(-8147.5), X(-8072), Z(-16785.2), Z(-16677.7)]] :
       [[xL - T, X(-8803), zF, zF + T], [X(-8148), xR + T, zF, zF + T], [X(-8803), X(-8148), zF, zF + T, yTop, H],
        [X(-8878.4), X(-8802.9), Z(-16785.2), Z(-16677.7)], [X(-8147.5), X(-8072), Z(-16785.2), Z(-16677.7)]], [0, 0, -1], [mid, 0, zF]);   // door posts outside
  wall(noLeft ? [[xL - T, xL, zB, zF + T]] : [[xL - T, xL, zB, Z(-17756)], [xL - T, xL, Z(-17101), zF], [xL - T, xL, Z(-17756), Z(-17101), yTop, H],
        [X(-9755), X(-9647.5), Z(-17831), Z(-17755.5)], [X(-9755), X(-9647.5), Z(-17100.1), Z(-17024.6)]], [1, 0, 0], [xL, 0, 0]);
  const v = new THREE.Vector3();
  const update = cam => { for (const w of walls) w.g.visible = v.copy(cam.position).sub(w.p).dot(w.n) > -0.05; };
  // the two doorways (Kala Hata dwara): centre on the outer face, outward normal, and the direction across the opening
  const openings = [
    { name: 'front', c: new THREE.Vector3((X(-8803) + X(-8148)) / 2, 0, zF + T), out: new THREE.Vector3(0, 0, 1), along: new THREE.Vector3(1, 0, 0), w: X(-8148) - X(-8803), T, post: Z(-16677.7) - (zF + T), wallG: walls[2].g },
    { name: 'left', c: new THREE.Vector3(xL - T, 0, (Z(-17756) + Z(-17101)) / 2), out: new THREE.Vector3(-1, 0, 0), along: new THREE.Vector3(0, 0, 1), w: Z(-17101) - Z(-17756), T, post: (xL - T) - X(-9755), wallG: walls[3].g }].filter(o => !(noLeft && o.name === 'left'));
  return { group: grp, update, boxes: allBoxes, openings, centre: new THREE.Vector3((xL + xR) / 2, 0, (zB + zF) / 2), bounds: { xL, xR, zB, zF } };
}
