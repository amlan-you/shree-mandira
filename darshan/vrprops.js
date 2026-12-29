// Diya and incense, copied from the Jagannath VR darshan (same geometry, materials, flame and smoke)
import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export function setupVRProps({ scene, camera, jewelEnv }) {
const room = scene, gate = m => m; let seed = 20261104;
const rng = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const _h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const sm = t => t * t * (3 - 2 * t), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  let v = 0;
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++)
    v += _h3(xi + a, yi + b, zi + c) * (a ? xf : 1 - xf) * (b ? yf : 1 - yf) * (c ? zf : 1 - zf);
  return v * 2 - 1;
}

const fbm3 = (x, y, z) => vnoise3(x, y, z) * 0.6 + vnoise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + vnoise3(x * 4.3, y * 4.3, z * 4.3) * 0.15;

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function toTex(c, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
}

function toTex(c, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
}

function roughen(geo, amp, freq, yAmp = 1) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = freq;
    p.setXYZ(i, x + amp * fbm3(x * f, y * f, z * f), y + amp * yAmp * fbm3(x * f + 17.1, y * f, z * f + 3.3), z + amp * fbm3(x * f + 7.7, y * f + 9.2, z * f));
  }
  geo.computeVertexNormals();
  return geo;
}

function drawGlow(inner, outer) {
  const S = 256, c = cnv(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return c;
}

/* ---------- Flames: small billboards that flicker, with a very faint glow and a weak warm light ---------- */
function flameTexture() {
  const c = cnv(64, 128), g = c.getContext('2d');
  g.translate(32, 92); g.scale(1, 2.6);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 24);
  gr.addColorStop(0, 'rgba(255,255,236,1)'); gr.addColorStop(0.28, 'rgba(255,226,140,1)');
  gr.addColorStop(0.62, 'rgba(255,138,36,0.8)'); gr.addColorStop(1, 'rgba(255,70,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 24, 0, Math.PI * 2); g.fill();
  g.setTransform(1, 0, 0, 1, 0, 0);
  const b = g.createRadialGradient(32, 112, 0, 32, 112, 9);
  b.addColorStop(0, 'rgba(90,120,255,0.7)'); b.addColorStop(1, 'rgba(90,120,255,0)');
  g.fillStyle = b; g.fillRect(0, 96, 64, 32);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
const FLAME_TEX = flameTexture();
const HALO_TEX = toTex(drawGlow('rgba(255,170,80,.55)', 'rgba(255,120,40,.12)'));
const flames = [];
const FLAME_NOISE = `float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float fn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }`;
function richFlameMat() {
  return gate(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; ${FLAME_NOISE}
      void main(){
        float y = vUv.y, x = vUv.x * 2.0 - 1.0, t = uTime;
        x -= (fn(vec2(y * 2.6 - t * 2.2, t * 0.6)) - 0.5) * 0.7 * y * y + sin(t * 4.7 + y * 3.5) * 0.06 * y;
        float ed = (fn(vec2(x * 3.0, y * 5.0 - t * 6.5)) - 0.5) * 0.5 + (fn(vec2(x * 8.0, y * 11.0 - t * 10.0)) - 0.5) * 0.22;
        float w = 0.62 * pow(clamp(y / 0.24, 0.0, 1.0), 0.55) * pow(clamp((1.0 - y) / 0.76, 0.0, 1.0), 1.15);
        w *= 1.0 + ed * (0.3 + 1.4 * y);
        float d = abs(x) / max(w, 0.001);
        float body = smoothstep(1.0, 0.6, d);
        float tongue = smoothstep(0.58, 0.8, fn(vec2(x * 4.0 + 3.0, y * 4.5 - t * 8.0))) * smoothstep(0.5, 0.85, y) * (1.0 - smoothstep(0.9, 1.0, y)) * step(d, 1.8);
        float a = max(body, tongue * 0.55) * smoothstep(0.0, 0.07, y);
        float core = smoothstep(0.75, 0.05, d) * smoothstep(0.7, 0.2, y) * smoothstep(0.04, 0.2, y);
        vec3 col = mix(vec3(0.95, 0.32, 0.04), vec3(1.0, 0.68, 0.22), smoothstep(0.0, 1.0, 1.0 - d));
        col = mix(col, vec3(1.0, 0.94, 0.72), core);
        float blue = smoothstep(0.17, 0.02, y) * smoothstep(1.0, 0.3, d);
        col = mix(col, vec3(0.2, 0.3, 1.0), blue * 0.55);
        a *= 1.0 - blue * 0.45;
        gl_FragColor = vec4(col * a * 1.35, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
}
function sootMat() {
  return gate(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; ${FLAME_NOISE}
      void main(){
        float y = vUv.y, x = vUv.x * 2.0 - 1.0, t = uTime;
        float c = (fn(vec2(y * 2.2 - t * 1.4, t * 0.35)) - 0.5) * 1.0 * y + sin(y * 6.5 - t * 2.6) * 0.14 * y;
        float d = abs(x - c) / (0.1 + 0.55 * y);
        float br = fn(vec2(x * 3.0 + t * 0.2, y * 7.0 - t * 3.6)) * 0.7 + fn(vec2(x * 9.0, y * 15.0 - t * 5.0)) * 0.3;
        float puff = 0.65 + 0.35 * sin(t * 2.3 + y * 5.0) * sin(t * 0.9);
        float a = smoothstep(1.0, 0.1, d) * (0.35 + 0.9 * br) * smoothstep(0.0, 0.18, y) * pow(1.0 - y, 1.7) * 0.6 * puff;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vec3(0.075, 0.07, 0.065), a);
      }`,
    transparent: true, depthWrite: false
  }));
}
function makeFlame(pos, size, lightPower, wobble, reach = 2.4, haloOp = 0.2, rich = false) {
  const grp = new THREE.Group(); grp.position.copy(pos);
  const core = rich
    ? new THREE.Mesh(new THREE.PlaneGeometry(0.034 * size, 0.082 * size).translate(0, 0.041 * size - 0.004, 0), richFlameMat())
    : new THREE.Mesh(new THREE.PlaneGeometry(0.026 * size, 0.07 * size).translate(0, 0.022 * size, 0),
      gate(new THREE.MeshBasicMaterial({ map: FLAME_TEX, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  let soot = null;
  if (rich) {                       // soot: begins at the flame's tip, rises about 2.5 in, then thins away
    soot = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.068).translate(0, 0.034 + 0.072 * size, 0), sootMat());
    soot.renderOrder = 7; grp.add(soot);
  }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.34 * size, 0.34 * size).translate(0, 0.02 * size, 0),
    gate(new THREE.MeshBasicMaterial({ map: HALO_TEX, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
  core.renderOrder = 6; halo.renderOrder = 5;
  grp.add(halo, core);
  let light = null;   // (28 Dec, temple) a flame may carry no lamp of its own: the wicks beside the first share its light
  if (lightPower > 0) { light = new THREE.PointLight(0xffa04a, lightPower, reach, 2); light.position.y = 0.03 * size; grp.add(light); }
  room.add(grp);
  flames.push({ grp, core, halo, light, soot, base: lightPower, wobble, haloOp, ph: rng() * 100 });
  return grp;
}
const _hl = new THREE.Vector3();
function updateFlames(t, head) {
  for (const f of flames) {
    const p = f.grp.position, h = f.grp.parent ? f.grp.parent.worldToLocal(_hl.copy(head)) : head;   // (28 Dec) the head in the room's own frame: in the temple the room is turned and moved
    f.grp.rotation.y = Math.atan2(h.x - p.x, h.z - p.z);
    const n1 = Math.sin(t * 7.3 + f.ph) * 0.5 + Math.sin(t * 13.1 + f.ph * 2) * 0.3 + Math.sin(t * 2.1 + f.ph) * 0.2;
    const n2 = Math.sin(t * 1.3 + f.ph) * 0.6 + Math.sin(t * 3.1 + f.ph * 3) * 0.4;
    if (f.soot) { f.core.material.uniforms.uTime.value = t + f.ph; f.soot.material.uniforms.uTime.value = t + f.ph; }
    f.core.scale.set(1 + 0.05 * n1 * f.wobble, 1 + 0.1 * n1 * f.wobble, 1);
    f.core.rotation.z = 0.05 * n2 * f.wobble;
    f.halo.material.opacity = f.haloOp + 0.03 * n1;
    if (f.light) f.light.intensity = f.base * (0.88 + 0.12 * n1 * f.wobble);
  }
}



let CLAY_MAT = null, GHEE_MATS = null;

function makeDiya(rich = false) {
  const d = new THREE.Group();
  const prof = [[0, 0], [0.06, 0], [0.09, 0.006], [0.112, 0.019], [0.121, 0.033], [0.125, 0.044], [0.121, 0.05],
                [0.112, 0.046], [0.1, 0.036], [0.075, 0.024], [0.03, 0.019], [0, 0.018]].map(([r, y]) => new THREE.Vector2(r, y));
  if (!CLAY_MAT) {
    const cc = cnv(256, 256), g = cc.getContext('2d');
    g.fillStyle = '#58301e'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = (rng() - 0.5) * 40;
      g.fillStyle = `rgba(${92 + v | 0},${52 + v * 0.6 | 0},${33 + v * 0.4 | 0},${0.25 + rng() * 0.35})`; g.fillRect(rng() * 256, rng() * 256, 2 + rng() * 3, 1 + rng() * 2); }
    for (let y = 0; y < 256; y += 9 + rng() * 6) { g.fillStyle = `rgba(60,25,12,${0.08 + rng() * 0.1})`; g.fillRect(0, y, 256, 1.5); }
    const sg = g.createLinearGradient(0, 0, 0, 256); sg.addColorStop(0.45, 'rgba(20,10,4,0)'); sg.addColorStop(0.62, 'rgba(20,10,4,0.45)'); sg.addColorStop(0.75, 'rgba(20,10,4,0)');
    g.fillStyle = sg; g.fillRect(0, 0, 256, 256);   // a little soot on the lip
    CLAY_MAT = gate(new THREE.MeshStandardMaterial({ map: toTex(cc), roughness: 0.92, side: THREE.DoubleSide }));
  }
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), CLAY_MAT);
  bowl.castShadow = false; bowl.receiveShadow = true; d.add(bowl);
  if (!GHEE_MATS) {
    // inside of the bowl: clay darkened and glossy where ghee has soaked in, with an uneven tide line and drips near the lip
    const W = 256, H = 128, c = cnv(W, H), g = c.getContext('2d'), rc = cnv(W, H), r = rc.getContext('2d');
    g.fillStyle = '#1c0d06'; g.fillRect(0, 0, W, H); r.fillStyle = '#262626'; r.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const v = rng() * 14;
      g.fillStyle = `rgba(${34 + v | 0},${17 + v * 0.5 | 0},${7 | 0},${0.25 + rng() * 0.3})`; g.fillRect(rng() * W, rng() * H, 2 + rng() * 5, 1 + rng() * 2); }
    for (let i = 0; i < 70; i++) {                       // amber ghee films catching the light
      g.fillStyle = `rgba(${110 + rng() * 40 | 0},${62 + rng() * 25 | 0},16,${0.12 + rng() * 0.16})`;
      g.fillRect(rng() * W, 16 + rng() * (H - 16), 6 + rng() * 26, 1 + rng() * 2);
    }
    for (let x = 0; x < W; x++) {                         // dry clay at the very lip, wet below an uneven edge
      const edge = 7 + 5 * Math.sin(x * 0.09 + 1.3) + 3 * Math.sin(x * 0.31) + rng() * 2.5;
      const drip = rng() < 0.05 ? 4 + rng() * 8 : 0;
      const top = Math.max(1, edge - drip);
      g.fillStyle = '#4e2a19'; g.fillRect(x, 0, 1, top);
      g.fillStyle = 'rgba(78,42,25,0.45)'; g.fillRect(x, top, 1, 2.5);
      r.fillStyle = '#d8d8d8'; r.fillRect(x, 0, 1, top);
    }
    const tex = toTex(c), rtex = toTex(rc); tex.wrapS = rtex.wrapS = THREE.RepeatWrapping;
    GHEE_MATS = {
      wall: gate(new THREE.MeshStandardMaterial({ map: tex, roughness: 1, roughnessMap: rtex, metalness: 0, side: THREE.DoubleSide, envMap: jewelEnv || null, envMapIntensity: 0.9 })),
      pool: gate(new THREE.MeshStandardMaterial({ color: 0x070301, roughness: 0.08, metalness: 0.0, envMap: jewelEnv || null, envMapIntensity: 0.4 })),
    };
  }
  const inner = prof.slice(6).map(v => new THREE.Vector2(Math.max(0, v.x - 0.0007), v.y + 0.0009));
  const wet = new THREE.Mesh(new THREE.LatheGeometry(inner, 48), GHEE_MATS.wall);
  wet.receiveShadow = true; d.add(wet);
  const oil = new THREE.Mesh(new THREE.CircleGeometry(0.104, 40), GHEE_MATS.pool);
  oil.rotation.x = -Math.PI / 2; oil.position.y = 0.031; d.add(oil);
  const wickCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.032, 0.03), new THREE.Vector3(0, 0.034, -0.05),
    new THREE.Vector3(0, 0.044, -0.1), new THREE.Vector3(0, 0.056, -0.122)]);
  if (!rich) {
    d.add(new THREE.Mesh(new THREE.TubeGeometry(wickCurve, 24, 0.0042, 6, false), gate(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 1 }))));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), gate(new THREE.MeshBasicMaterial({ color: 0x1a0d05 })));
    tip.position.set(0, 0.057, -0.123); d.add(tip);
  } else {
    const geos = [];
    const NT = 6, SEG = 64, RAD = 7;
    for (let k = 0; k < NT; k++) {
      const ph = rng() * 6.28, fq = 1.6 + rng() * 1.4, spread = 0.0022 + rng() * 0.0016, r0 = 0.0011 + rng() * 0.0009;
      const tEnd = 0.9 + rng() * 0.1, fray = (rng() - 0.5) * 0.9, lift = rng() * 0.004, thin = rng() < 0.5;
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14 * tEnd, c = wickCurve.getPointAt(t);
        const tw = t * fq * 6.28 + ph;                                  // threads wind round each other, loosely
        const sp = spread * (1 - 0.45 * Math.sin(t * 3.14)) + (t > 0.85 ? (t - 0.85) * 0.05 : 0);
        c.x += Math.cos(tw) * sp + (t > 0.8 ? fray * (t - 0.8) * 0.06 : 0);
        c.y += Math.sin(tw) * sp * 0.6 + Math.max(0, t - 0.82) * lift * 4;
        c.x += 0.0006 * Math.sin(t * 23 + ph * 3); c.y += 0.0004 * Math.sin(t * 17 + ph);
        pts.push(c);
      }
      const cv = new THREE.CatmullRomCurve3(pts);
      const g = new THREE.TubeGeometry(cv, SEG, 1, RAD, false);
      const pa = g.attributes.position, col = new Float32Array(pa.count * 3), P = new THREE.Vector3(), Q = new THREE.Vector3();
      const tone = 0.85 + rng() * 0.3;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG; cv.getPointAt(t, P);
        // lumpy cotton: thickness wanders; some threads burn down to a fine point, others end blunt and fluffy
        let rr = r0 * (1 + 0.28 * Math.sin(t * 31 + ph) + 0.18 * Math.sin(t * 71 + ph * 2) + 0.12 * (rng() - 0.5));
        if (t > 0.78) rr *= thin ? 1 - 0.7 * (t - 0.78) / 0.22 : 1 + 0.25 * Math.sin((t - 0.78) * 14);
        if (i === SEG) rr *= thin ? 0.3 : 0.6;
        const ch = Math.min(1, Math.max(0, (t - 0.7) / 0.22)), ash = Math.max(0, (t - 0.95) / 0.05);
        let cr = 0.62 * tone, cg = 0.45 * tone, cb = 0.24 * tone;            // ghee-soaked cotton
        if (t < 0.45) { cr *= 0.8; cg *= 0.78; cb *= 0.7; }                   // darker where it lies in the ghee
        cr = cr * (1 - ch) + 0.05 * ch; cg = cg * (1 - ch) + 0.04 * ch; cb = cb * (1 - ch) + 0.035 * ch;
        cr += ash * 0.22; cg += ash * 0.21; cb += ash * 0.2;
        for (let j = 0; j <= RAD; j++) {
          const vi = i * (RAD + 1) + j;
          Q.fromBufferAttribute(pa, vi).sub(P).multiplyScalar(rr * (0.85 + 0.3 * rng())).add(P);
          pa.setXYZ(vi, Q.x, Q.y, Q.z);
          col[3 * vi] = cr; col[3 * vi + 1] = cg; col[3 * vi + 2] = cb;
        }
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
      geos.push(g);
    }
    const wg = mergeBufferGeometries(geos, false);
    const wm = gate(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    if (wg) d.add(new THREE.Mesh(wg, wm)); else geos.forEach(g => d.add(new THREE.Mesh(g, wm)));
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 6), gate(new THREE.MeshBasicMaterial({ color: 0xff5a14, toneMapped: false })));
    ember.position.set(0, 0.056, -0.121); ember.scale.set(1.6, 0.7, 1); d.add(ember);
  }
  d.userData.flameLocal = new THREE.Vector3(0, 0.06, -0.124);
  return d;
}

/* ---------- Incense (Dhoti): sticks in a log slice, glowing tips, smoke that curls upward ---------- */
const incense = new THREE.Group();
const smokeStrands = [];
{
  
  room.add(incense);
  const silver = gate(new THREE.MeshStandardMaterial({ color: 0xc8963f, metalness: 1.0, roughness: 0.32, envMap: jewelEnv || null, envMapIntensity: 1.6 }));   // brass
  const stand = new THREE.Mesh(roughen(new THREE.SphereGeometry(0.045, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0.0015, 60), silver);
  stand.scale.set(1, 0.55, 1); stand.castShadow = true; incense.add(stand);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.004, 8, 40), silver);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.002; incense.add(rim);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.012, 16), silver);
  knob.position.y = 0.026; incense.add(knob);
  const core = gate(new THREE.MeshStandardMaterial({ color: 0x8e2a1c, roughness: 0.7 }));            // rusty red base
  const coat = gate(new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.95 }));            // dark brown incense
  const ashM = gate(new THREE.MeshStandardMaterial({ color: 0x8d8a86, roughness: 1 }));
  for (let k = 0; k < 7; k++) {
    const st = new THREE.Group();
    const ang = (k - 3) * 0.07 + (rng() - 0.5) * 0.04, lean = (rng() - 0.5) * 0.06;
    st.position.set((k - 3) * 0.002 + (rng() - 0.5) * 0.002, 0.028, (rng() - 0.5) * 0.004);
    st.rotation.set(lean, 0, ang);
    const L = 0.2 + rng() * 0.07;
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.07, 6), core); c1.position.y = 0.035; st.add(c1);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0023, 0.0024, L - 0.07, 8), coat); c2.position.y = 0.07 + (L - 0.07) / 2; st.add(c2);
    const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0023, 0.003, 8), ashM); ash.position.y = L + 0.003; st.add(ash);
    const emb = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.007, 10), gate(new THREE.MeshBasicMaterial({ color: 0xff2a08, toneMapped: false })));
    emb.position.y = L - 0.002; st.add(emb);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), gate(new THREE.MeshBasicMaterial({ map: HALO_TEX, color: 0xff3010, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
    glow.position.y = L; st.add(glow); emb.userData.glow = glow;
    incense.add(st);
    smokeStrands.push({ base: st, tipY: L + 0.012, ember: emb, ph: rng() * 100, k });
  }
  if (window.__VR_LITE) {             // the headset build: the sticks' still parts drawn as one piece per material
    for (const mt of [core, coat, ashM]) {
      const gs = [], olds = [];
      for (const st of incense.children) { if (!st.isGroup) continue; st.updateMatrix();
        for (const c of st.children) if (c.isMesh && c.material === mt) { c.updateMatrix(); gs.push(c.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(st.matrix, c.matrix))); olds.push(c); } }
      if (!gs.length) continue;
      for (const g of gs) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const mg = mergeBufferGeometries(gs.map(g => g.index ? g.toNonIndexed() : g), false);
      if (!mg) continue;
      for (const c of olds) c.parent.remove(c);
      incense.add(new THREE.Mesh(mg, mt));
    }
  }
  // smoke: soft ribbons, reshaped every frame and always turned to face the viewer
  const N = 56, H = 0.95;
  const smokeMat = gate(new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute float aA; varying float vA; varying vec2 vUv; void main(){ vA = aA; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; varying float vA; varying vec2 vUv;
      void main(){ float e = 1.0 - abs(vUv.x * 2.0 - 1.0); e = pow(e, 1.6);
        float w = 0.65 + 0.35 * sin(vUv.y * 38.0 - uTime * 1.7 + vUv.x * 5.0) * sin(vUv.y * 13.0 + uTime * 0.6);
        float a = vA * e * w; if (a < 0.003) discard; gl_FragColor = vec4(vec3(0.82, 0.82, 0.85), a); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide
  }));
  for (const s of smokeStrands) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * 2 * 2), 2));
    geo.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(N * 2), 1));
    const idx = []; for (let i = 0; i < N - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    geo.setIndex(idx);
    const uv = geo.attributes.uv;
    for (let i = 0; i < N; i++) { uv.setXY(2 * i, 0, i / (N - 1)); uv.setXY(2 * i + 1, 1, i / (N - 1)); }
    const m = new THREE.Mesh(geo, smokeMat); m.frustumCulled = false; m.renderOrder = 7;
    room.add(m);
    s.mesh = m; s.N = N; s.H = H;
  }
  incense.userData.smokeMat = smokeMat;
}
const _sv = new THREE.Vector3(), _st = new THREE.Vector3(), _sd = new THREE.Vector3(), _sp = new THREE.Vector3(), _sq = new THREE.Vector3(), _tipW = new THREE.Vector3();
function updateIncense(t, head) {
  if (!incense.visible) return;
  incense.userData.smokeMat.uniforms.uTime.value = t;
  const drift = 0.18 * Math.sin(t * 0.07), driftZ = 0.12 * Math.cos(t * 0.05);
  _sv.copy(head); room.worldToLocal(_sv);
  for (const s of smokeStrands) {
    if (s.vrHide) continue;
    const fl = 0.5 + 0.5 * Math.sin(t * 3.1 + s.ph) * Math.sin(t * 1.7 + s.k);
    s.ember.material.color.setRGB(1.4 + 0.4 * fl, 0.16 + 0.1 * fl, 0.03);
    const gl = s.ember.userData.glow; gl.material.opacity = 0.45 + 0.25 * fl; gl.quaternion.copy(_qw);
    s.base.updateMatrixWorld(true);
    s.base.localToWorld(_tipW.set(0, s.tipY - 0.008, 0)); room.worldToLocal(_tipW);
    const pos = s.mesh.geometry.attributes.position, al = s.mesh.geometry.attributes.aA;
    for (let i = 0; i < s.N; i++) {
      const u = i / (s.N - 1), h = u * s.H;
      const amp = 0.006 + 0.11 * Math.pow(u, 1.35);
      const tt = t * 0.9 + s.ph;
      const ox = amp * (Math.sin(h * 9.0 - tt * 1.3) * 0.6 + Math.sin(h * 23.0 - tt * 2.1 + s.k) * 0.25 + fbm3(h * 3, tt * 0.25, s.k) * 0.9) + drift * u * u;
      const oz = amp * (Math.cos(h * 7.5 - tt * 1.1 + 1.3) * 0.5 + fbm3(h * 3 + 9, tt * 0.25, s.k + 4) * 0.9) + driftZ * u * u;
      _sp.set(_tipW.x + ox, _tipW.y + h, _tipW.z + oz);
      if (i > 0) _st.subVectors(_sp, _sq).normalize(); else _st.set(0, 1, 0);
      _sd.subVectors(_sv, _sp).normalize().cross(_st).normalize();
      const w = 0.0025 + 0.05 * Math.pow(u, 1.5);
      pos.setXYZ(2 * i, _sp.x - _sd.x * w, _sp.y - _sd.y * w, _sp.z - _sd.z * w);
      pos.setXYZ(2 * i + 1, _sp.x + _sd.x * w, _sp.y + _sd.y * w, _sp.z + _sd.z * w);
      const a = Math.min(1, u * 14) * Math.pow(1 - u, 1.6) * 0.28;
      al.setX(2 * i, a); al.setX(2 * i + 1, a);
      _sq.copy(_sp);
    }
    pos.needsUpdate = true; al.needsUpdate = true;
  }
}



// the viewer's position and turn in the world (in VR the camera sits inside a moving rig, so its own position is not enough)
const _hw = new THREE.Vector3(), _qw = new THREE.Quaternion();
return { makeDiya, makeFlame, incense, update(t) { camera.getWorldPosition(_hw); camera.getWorldQuaternion(_qw); updateFlames(t, _hw); updateIncense(t, _hw); } };
}
