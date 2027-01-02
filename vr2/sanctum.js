// The Garbhagriha with its light baked in (30 Dec): Balabhadra, Subhadra, Jagannath and Sudarshan, the small idols, the Ratnavedi, walls and floor.
// The light, folds, wood and threads were worked out once in Blender on the full-detail models; here they are only looked up, so the headset
// has its time free for sharpness. The two diyas' share is kept apart, so it still flickers. The gold keeps a live reflection.
import * as THREE from 'three';
const D = new URL('../sanctum/', import.meta.url).href;
const get = async n => { const r = await fetch(D + n + '?v=2'); if (!r.ok) throw new Error('could not load ' + n); return r; };
const TONE = `vec3 film(vec3 c){ c *= 1.75; c = vec3(dot(c, vec3(.59719,.35458,.04823)), dot(c, vec3(.076,.90834,.01566)), dot(c, vec3(.0284,.13383,.83777)));
    c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
    return clamp(vec3(dot(c, vec3(1.60475,-.53108,-.07367)), dot(c, vec3(-.10208,1.10813,-.00605)), dot(c, vec3(-.00327,-.07276,1.07602))), 0., 1.); }
  vec3 toS(vec3 c){ return mix(1.055 * pow(c, vec3(.41666)) - .055, c * 12.92, vec3(lessThanEqual(c, vec3(.0031308)))); }`;
export async function buildSanctum({ renderer, mid, envMap, brick, tile, slate, slateRep }) {
  const M = await (await get('meta.json')).json(), [b0, b1] = await Promise.all(['sanctum0.bin', 'sanctum1.bin'].map(async n => new Uint8Array(await (await get(n)).arrayBuffer()))), J = new Uint8Array(b0.length + b1.length), B = J.buffer; J.set(b0); J.set(b1, b0.length); const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const TL = new THREE.TextureLoader(), tex = (n, srgb) => new Promise((ok, no) => TL.load(D + n + (n.startsWith('face_') ? '.webp?v=3' : '.webp?v=2'), t => { t.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding; t.anisotropy = aniso; ok(t); }, undefined, () => no(new Error('could not load ' + n))));
  const group = new THREE.Group(), flick = { value: 1 }, P = M.parts; group.name = 'sanctum';
  const geo = k => { const p = P[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B, p.p[0], p.p[1]), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(B, p.n[0], p.n[1]), 4, true)); if (p.u) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(B, p.u[0], p.u[1]), 2, true)); if (p.f) g.setAttribute('uv2', new THREE.BufferAttribute(new Float32Array(B, p.f[0], p.f[1]), 2));
    g.setIndex(new THREE.BufferAttribute(p.w ? new Uint32Array(B, p.i[0], p.i[1]) : new Uint16Array(B, p.i[0], p.i[1]), 1)); return g; };
  const LAMP = `const vec3 LP = vec3(${mid.toFixed(3)}, 4.35, 4.9);`;
  const VS = `attribute vec4 normal4; varying vec2 vU; varying vec3 vN, vP; varying float vS; void main(){ vU = uv; vS = max(0., normal4.w); vN = normal4.xyz; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
  // light: finished picture; glow: the diyas' part. shine: a soft gleam of the lamp on oiled wood, painted faces and polished stone, none on cloth
  const mat = (o) => new THREE.ShaderMaterial({ uniforms: { t: { value: o.map }, g: { value: o.glow || null }, fl: flick }, side: o.side || THREE.FrontSide,
    vertexShader: VS, fragmentShader: `uniform sampler2D t, g; uniform float fl; varying vec2 vU; varying vec3 vN, vP; varying float vS; ${LAMP} ${TONE}
    void main(){ vec4 q = texture2D(t, vU, ${(o.bias || 0).toFixed(2)}); ${o.cut ? 'float a = clamp((q.a - .5) / max(fwidth(q.a) * 1.5, 1e-4) + .5, 0., 1.); if (a < .02) discard;' : ''} vec3 c = q.rgb * q.rgb * ${o.s.toFixed(4)};
      ${o.glow ? `vec3 d = texture2D(g, vU).rgb; c += d * d * ${((o.d || 0) * (o.dk || 3)).toFixed(4)} * fl;` : ''}
      ${o.shine ? `vec3 N = normalize(vN), V = normalize(cameraPosition - vP), L = normalize(LP - vP), H = normalize(V + L); float f = pow(1. - max(dot(N, V), 0.), 4.);
      float k = pow(max(dot(N, H), 0.), ${o.pow.toFixed(1)}) * (${o.spec.toFixed(3)} + f * .25) * vS; c += k * vec3(1., .82, .60) * (.35 + .65 * min(1., dot(c, vec3(1.2))));` : ''}
      gl_FragColor = vec4(toS(film(c)), ${o.cut ? 'a' : '1.'}); }`, extensions: { derivatives: true } });
  const add = (k, m, name) => { const g = geo(k); g.setAttribute('normal4', g.attributes.normal); const q = new THREE.Mesh(g, m); q.name = name || k; q.matrixAutoUpdate = false; group.add(q); return q; };
  await Promise.all([
    ...Object.entries(M.groups).map(async ([k, v]) => { const [a, b] = await Promise.all([tex(k.toLowerCase()), tex(k.toLowerCase() + '_d')]); const stone = k === 'Ratna';
      add(k, mat({ dk: stone ? 1.1 : 3, map: a, glow: b, s: v.s, d: v.d, shine: true, spec: stone ? 0.05 : 0.10, pow: stone ? 24 : 38, side: THREE.DoubleSide, bias: -0.35 })); }),
    ...['Balabhadra', 'Subhadra', 'Jagannath'].map(async w => { const a = await tex('face_' + w.toLowerCase()); const m = mat({ map: a, s: 1.4, cut: w !== 'Jagannath', shine: true, spec: w === 'Jagannath' ? 0.10 : 0.05, pow: 46, bias: -0.15 });
      const q = add('face_' + w, m);
      if (w !== 'Jagannath') { m.transparent = true; q.renderOrder = -5; } }),
    (async () => { const [a, b] = await Promise.all([tex('room'), tex('room_d')]);   // walls and floor: his brick and stone, times the baked light
      const lit = (map, rep, name, col, smoke) => { const m = new THREE.ShaderMaterial({ uniforms: { t: { value: map }, l: { value: a }, g: { value: b }, fl: flick }, vertexShader: `${name === 'room' ? 'attribute vec2 uv2;' : ''} varying vec2 vL, vU; varying float vY; void main(){ vL = uv; vY = position.y; vU = ${name === 'room' ? 'uv2' : `position.xz * vec2(${(rep).toFixed(5)}, -${(rep).toFixed(5)}) + .5 * ${(rep * 100).toFixed(4)}`}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform sampler2D t, l, g; uniform float fl; varying vec2 vL, vU; varying float vY; ${TONE} void main(){ vec3 a = texture2D(l, vL).rgb, d = texture2D(g, vL).rgb; vec3 c = texture2D(t, vU).rgb * (a * a * ${M.room.s.toFixed(4)} + d * d * ${(M.room.d * 1.5).toFixed(4)} * fl) * ${col.toFixed(3)}; gl_FragColor = vec4(toS(film(c)) ${smoke ? '* (1. - smoothstep(8.3, 10.8, vY))' : ''}, 1.); }` }); add(name, m); };
      lit(brick, 1, 'room', 1, true); lit(slate, slateRep / 100, 'floor', 1, false); })(),
    (async () => { const T = {}; await Promise.all(['Balabhadra', 'Subhadra', 'Jagannath', 'Sudarshan'].map(async w => { T[w] = await tex('gold_' + w.toLowerCase(), true); T[w].wrapS = T[w].wrapT = THREE.RepeatWrapping; T[w].flipY = false; T[w].needsUpdate = true; }));
      for (const k in P) { const p = P[k]; if (!p.kind) continue; const g = geo(k); if (p.f) g.setAttribute('uv', g.attributes.uv2);
        const n = g.attributes.normal, N = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { N[i * 3] = n.getX(i); N[i * 3 + 1] = n.getY(i); N[i * 3 + 2] = n.getZ(i); } g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        // its own reflections only: no live lamp is counted
        const m = p.kind === 'thread' ? new THREE.MeshBasicMaterial({ color: 0xd9d2c0 }) : new THREE.MeshStandardMaterial({ name: 'Gold_' + k, color: p.kind === 'gold' && p.tex ? new THREE.Color(1, 1, 1) : new THREE.Color(...p.color), map: p.tex ? T[p.who] : null, metalness: p.kind === 'gem' ? 0 : 0.9, roughness: p.kind === 'gem' ? 0.05 : 0.28, envMap, envMapIntensity: p.kind === 'gem' ? 2.4 : 1.35 });
        const q = new THREE.Mesh(g, m); q.name = k; q.matrixAutoUpdate = false; group.add(q); } })(),
  ]);
  // the dark above the walls is closed: from some angles the temple's outside showed through up there
  { const lid = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 16.3), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, toneMapped: false, fog: false })); lid.name = 'lid'; lid.geometry.translate(-0.35, 11.02, 0.2); lid.matrixAutoUpdate = false; group.add(lid); }
  return { group, update: t => { flick.value = 1 + 0.10 * (Math.sin(t * 7.3) * 0.5 + Math.sin(t * 13.1 + 2) * 0.3 + Math.sin(t * 2.1) * 0.4); } };
}
