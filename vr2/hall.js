// The Jagamohana, its light baked in Blender, standing outside the Kala Hata doors of the darshan (30 Dec).
// Nothing here is lit live. Hall axes: x out from the doors, y up; the group is turned to face the way the doorway faces.
import * as THREE from 'three';
const TL = new THREE.TextureLoader(), D = new URL('../jagamohana/', import.meta.url).href;
const tex = (n, srgb, rep) => new Promise((ok, no) => TL.load(D + n, t => { t.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = rep ? 4 : 2; ok(t); }, undefined, () => no(new Error('could not load ' + n))));
const EXPO = 2.3;
const TONE = `vec3 film(vec3 x){ x *= ${EXPO.toFixed(3)}; return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
  vec3 toS(vec3 c){ return mix(1.055*pow(c, vec3(0.41666)) - 0.055, c*12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }`;
function baked(lm, scale, tile, tileK, contrast) {
  return new THREE.ShaderMaterial({ uniforms: { lm: { value: lm }, tile: { value: tile } },
    vertexShader: 'attribute vec2 uv2; varying vec2 vL, vU; void main(){ vL = uv2; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D lm, tile; varying vec2 vL, vU; ${TONE}
      void main(){ vec3 l = texture2D(lm, vL).rgb; l = l * l * ${scale.toFixed(4)}; ${tile ? (contrast ? `float g = texture2D(tile, vU * ${tileK.toFixed(2)}).r; l *= 1.0 + (g - 0.5) * ${contrast.toFixed(2)};` : `l *= texture2D(tile, vU * ${tileK.toFixed(2)}).rgb;`) : ''}
      gl_FragColor = vec4(toS(film(l)), 1.0); }` });
}
const buf = async n => { const r = await fetch(D + n); if (!r.ok) throw new Error('could not load ' + n); return new Float32Array(await r.arrayBuffer()); };
const geo = f => { const n = f.length / 10, g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(f, 10); const A = (k, s, o) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(ib, s, o)); A('position', 3, 0); A('normal', 3, 3); A('uv', 2, 6); A('uv2', 2, 8); g.userData.n = n; return g; };

// the exit door's two leaves (30 Dec, Amlan): old wood, a frame and carved panels, in place of the plain red boards. They take the light that was
// baked onto those boards, freed of the red, so they sit in the room as before
function exitDoor(hall, lh, lw, scale) {
  const V = [], add = (p, n, u, l) => V.push(...p, ...n, ...u, ...l), W = [10.7, 16.2], Z0 = 12.4, Z1 = 15.1, H = 4.4;
  for (const x0 of W) {
    const face = {};   // the two broad sides: light-picture place as a plain function of (z, y)
    for (let i = 0; i < hall.length; i += 30) {
      let on = true; for (let k = 0; k < 3; k++) { const x = hall[i + k * 10], z = hall[i + k * 10 + 2]; if (x < x0 - 0.02 || x > x0 + 0.12 || z < Z0 - 0.02 || z > Z1 + 0.02) on = false; }
      const n = hall[i + 3]; let zs = [hall[i + 2], hall[i + 12], hall[i + 22]]; if (!on || Math.max(...zs) - Math.min(...zs) < 0.001 && Math.abs(zs[0] - Z0) < 0.02) continue;
      if (Math.abs(n) > 0.9 && !face[n > 0 ? 1 : -1]) { const P = [0, 1, 2].map(k => [hall[i + k * 10 + 2], hall[i + k * 10 + 1], hall[i + k * 10 + 8], hall[i + k * 10 + 9]]), [a, b, c] = P, d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
        face[n > 0 ? 1 : -1] = (z, y) => { const s = ((z - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d, t = ((b[0] - a[0]) * (y - a[1]) - (z - a[0]) * (b[1] - a[1])) / d; return [a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]), a[3] + s * (b[3] - a[3]) + t * (c[3] - a[3])]; }; }
      for (let k = 0; k < 30; k += 10) { hall[i + k] = hall[i]; hall[i + k + 1] = hall[i + 1]; hall[i + k + 2] = hall[i + 2]; }   // the red board folds away
    }
    const box = (za, zb, ya, yb, xa, xb) => { const q = (A, B, C, D, n) => { const l = face[n[0] < 0 ? -1 : 1], one = p => add(p, n, [(p[2] - Z0) / (Z1 - Z0), p[1] / H], l(Math.min(Z1 - 0.06, Math.max(Z0 + 0.06, p[2])), Math.min(H - 0.06, Math.max(0.06, p[1])))); [A, B, C, A, C, D].forEach(one); };
      q([xb, ya, zb], [xb, ya, za], [xb, yb, za], [xb, yb, zb], [1, 0, 0]); q([xa, ya, za], [xa, ya, zb], [xa, yb, zb], [xa, yb, za], [-1, 0, 0]);
      const s = xa + xb > 2 * x0 + 0.1 ? 1 : -1; q([xa, ya, zb], [xb, ya, zb], [xb, yb, zb], [xa, yb, zb], [s * 1e-3, 0, 1]); q([xb, ya, za], [xa, ya, za], [xa, yb, za], [xb, yb, za], [s * 1e-3, 0, -1]); q([xa, yb, zb], [xb, yb, zb], [xb, yb, za], [xa, yb, za], [s * 1e-3, 1, 0]); q([xa, ya, za], [xb, ya, za], [xb, ya, zb], [xa, ya, zb], [s * 1e-3, -1, 0]); };
    if (!face[1] || !face[-1]) continue;
    box(Z0, Z1, 0.02, H, x0 + 0.015, x0 + 0.085);
    for (const [xa, xb] of [[x0 - 0.025, x0 + 0.02], [x0 + 0.08, x0 + 0.125]]) { box(Z0, Z0 + 0.2, 0.02, H, xa, xb); box(Z1 - 0.2, Z1, 0.02, H, xa, xb); const m = (Z0 + Z1) / 2; for (const [ya, yb] of [[0.02, 0.3], [1.5, 1.67], [2.9, 3.07], [H - 0.2, H]]) box(Z0 + 0.2, Z1 - 0.2, ya, yb, xa, xb); for (const [ya, yb] of [[0.3, 1.5], [1.67, 2.9], [3.07, H - 0.2]]) box(m - 0.085, m + 0.085, ya, yb, xa, xb); }
  }
  const m = new THREE.Mesh(geo(new Float32Array(V)), new THREE.ShaderMaterial({ uniforms: { lm: { value: lh }, tile: { value: lw } },
    vertexShader: 'attribute vec2 uv2; varying vec2 vL, vU; varying vec3 vN; void main(){ vL = uv2; vU = uv; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D lm, tile; varying vec2 vL, vU; varying vec3 vN; ${TONE}
      void main(){ float l = texture2D(lm, vL).r; l = l * l * ${(scale / 0.0296).toFixed(3)}; vec3 c = texture2D(tile, vU).rgb * l * vec3(0.44, 0.355, 0.28); c *= abs(vN.x) > 0.5 ? 1.0 : vN.y > 0.5 ? 1.25 : vN.y < -0.5 ? 0.45 : 0.7;
      gl_FragColor = vec4(toS(film(c)), 1.0); }` })); m.name = 'exitDoor'; return m;
}

export async function buildHall(d) {   // d: the front doors, from buildDoors
  const scene = new THREE.Group(); scene.name = 'hall';
  const M = {"hall": 0.29208874702453613, "door": 0.5579274296760559, "env": 0.12674885988235474, "floorAt": 2838, "hallN": 2856, "fk": 0.35};
  const [hall, door, brass, lh, ld, fl, gr, en, lw] = await Promise.all([buf('hall.bin'), buf('door.bin'), buf('brass.bin'), tex('hall.webp'), tex('door.webp'), tex('floor.webp', true, true), tex('grain.webp', false, true), tex('env.webp', true), tex('leaf.webp', true, true)]);
  const exit = exitDoor(hall, lh, lw, M.hall);
  const gh = geo(hall); gh.addGroup(0, M.floorAt, 0); gh.addGroup(M.floorAt, M.hallN - M.floorAt, 1);
  scene.add(new THREE.Mesh(gh, [baked(lh, M.hall, gr, 6, 0.55), baked(lh, M.hall / M.fk * 1.7, fl, 1, 0)]));
  scene.add(exit);
  // the doors: frames stay, the two carved leaves go onto the darshan's own hinges and swing with them
  const dm = baked(ld, M.door, null); dm.polygonOffset = true; dm.polygonOffsetFactor = -2; dm.polygonOffsetUnits = -8;
  // swung open, the leaves leave the hall's light behind and take the sanctum's dark
  const lm2 = dm.clone(); lm2.uniforms.lm.value = ld; lm2.vertexShader = 'attribute vec2 uv2; varying vec2 vL; varying vec3 vP; void main(){ vL = uv2; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  lm2.fragmentShader = `precision highp float; uniform sampler2D lm; varying vec2 vL; varying vec3 vP; ${TONE} ${d.inside}
    void main(){ vec3 l = texture2D(lm, vL).rgb; float a = dot(l, vec3(0.3, 0.59, 0.11)); l = l * l * ${M.door.toFixed(4)};
      gl_FragColor = vec4(mix(roomS(gildS(clamp(a * a * 1.6, 0.0, 1.0)) * roomE(vP)), toS(film(l)), smoothstep(-0.4, 0.12, wallQ(vP))), 1.0); }`;
  const parts = [[], [], []];
  for (let i = 0; i < door.length; i += 30) { let leaf = true, z = 0; for (let k = 0; k < 3; k++) { const x = door[i + k * 10], q = door[i + k * 10 + 2]; if (x > -0.075 || x < -0.2 || Math.abs(q) > d.clear / 2 + 0.01 || door[i + k * 10 + 1] > d.Hd + 0.01) leaf = false; z += q; }
    parts[leaf ? (z < 0 ? 1 : 2) : 0].push(...door.subarray(i, i + 30)); }
  // parts[0], the baked dark frame, is not drawn: the frame is gold now, see doors.js
  d.leaves.forEach(l => {   // hall (x, y, z) to door (-z along, y up, x out), then to the hinge
    const f = new Float32Array(parts[l.sd > 0 ? 1 : 2]), p = l.pivot.position;
    for (let i = 0; i < f.length; i += 10) { const x = f[i], y = f[i + 1], z = f[i + 2];
      if (Math.abs(f[i + 3]) < 0.5) { f[i + 8] = 0.012 + (x + 0.2) * 0.1; f[i + 9] = 0.016 + 0.89 * Math.min(1, Math.max(0, y / d.Hd)); }   // the leaf's own edges were baked shut, black: they take the gold of its border
      f[i] = -z - p.x; f[i + 1] = y - p.y; f[i + 2] = x - p.z; }
    const m = new THREE.Mesh(geo(f), lm2); m.name = 'bakedLeaf'; l.pivot.add(m); scene.userData.leaves = (scene.userData.leaves || 0) + f.length / 30; });
  // the brass keeps a live reflection, from a picture of this room
  const bm = new THREE.ShaderMaterial({ uniforms: { env: { value: en }, hallI: { value: new THREE.Matrix4() } },
    vertexShader: 'varying vec3 vN, vP, vC; uniform mat4 hallI; void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = position; vC = (hallI * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D env; varying vec3 vN, vP, vC; ${TONE}
      vec3 E(vec3 d){ vec2 u = vec2(atan(d.z, d.x) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.1415927 + 0.5); vec3 c = texture2D(env, u, 1.5).rgb; return c * c * ${M.env.toFixed(4)}; }
      void main(){ vec3 n = normalize(vN), v = normalize(vP - vC), r = reflect(v, n); float f = pow(1.0 - max(dot(-v, n), 0.0), 5.0); vec3 k = vec3(0.0); vec3 l1 = normalize(vec3(1.5, 3.0, 0.0) - vP), l2 = normalize(vec3(9.2, 6.0, 0.0) - vP); k += vec3(1.0, 0.55, 0.22) * (pow(max(dot(r, l1), 0.0), 40.0) * 0.35 + max(dot(n, l1), 0.0) * 0.035) * step(vP.x, 2.0); k += vec3(1.0, 0.52, 0.2) * pow(max(dot(r, l2), 0.0), 30.0) * 0.35 * step(vP.x, 2.0); vec3 F = mix(vec3(0.82, 0.50, 0.22), vec3(1.0), f); gl_FragColor = vec4(toS(film((E(r) * 2.2 + k) * F + vec3(0.010, 0.006, 0.002))), 1.0); }` });
  en.wrapS = THREE.RepeatWrapping;
  { const lamp = []; for (let i = 0; i < brass.length; i += 30) if (brass[i] > 1) for (let k = 0; k < 30; k++) lamp.push(brass[i + k]);   // the lamp only: the door rings are the darshan's own
    const g = geo(new Float32Array(lamp)); const m = new THREE.Mesh(g, bm); scene.add(m); }
  // the lamp's five flames, breathing a little
  const fg = new THREE.PlaneGeometry(0.8, 0.8), fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
    vertexShader: 'attribute float ph; uniform float t; varying vec2 vU; varying float vF; void main(){ vU = uv - 0.5; vF = 0.86 + 0.14 * sin(t * 9.0 + ph * 5.1) * sin(t * 3.7 + ph * 2.3); vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }',
    fragmentShader: 'varying vec2 vU; varying float vF; void main(){ vec2 p = vU * vec2(1.6, 1.0); p.y += 0.0; float core = 1.0 - smoothstep(0.02, 0.075, length(vec2(p.x * 1.5, p.y))); float halo = pow(max(0.0, 1.0 - length(vU) * 2.0), 3.0); gl_FragColor = vec4((vec3(1.0, 0.82, 0.48) * core + vec3(1.0, 0.46, 0.14) * halo * 0.42) * vF, 1.0); }' });
  const fi = new THREE.InstancedMesh(fg, fm, 5), mt = new THREE.Matrix4(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; fi.setMatrixAt(k, mt.makeTranslation(9.2 + Math.cos(a) * 0.26, 6.05, -Math.sin(a) * 0.26)); }
  fg.setAttribute('ph', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3, 4]), 1)); fi.frustumCulled = false; scene.add(fi);
  // the brass picks up its highlights in hall axes, so its shader is told where the hall stands
  const o = d.op.out, a = d.op.along; scene.matrixAutoUpdate = false;
  scene.matrix.makeBasis(o, new THREE.Vector3(0, 1, 0), a.clone().negate()).setPosition(d.op.c.clone().addScaledVector(o, 0.01).setY(0)); scene.updateMatrixWorld(true);
  const inv = scene.matrix.clone().invert(); bm.uniforms.hallI.value = inv;
  const q = new THREE.Vector3();
  // where you cannot walk, by plan: the walls, the two pillars; the picture views stay beyond reach
  const outside = p => { q.set(p.x, 0, p.z).applyMatrix4(inv); if (q.x < 0.05) return false;
    const hall = q.x < 18.0 && Math.abs(q.z) < 8.8, jv = q.x >= 17.9 && q.x < 21.5 && Math.abs(q.z) < 1.1, sd = q.z >= 8.7 && q.z < 12.0 && Math.abs(q.x - 13.5) < 2.4;
    return !(hall || jv || sd) || (Math.abs(q.x - 9.2) < 1.35 && Math.abs(Math.abs(q.z) - 4.6) < 1.35); };
  return { group: scene, outside, update: t => { fm.uniforms.t.value = t; } };
}
