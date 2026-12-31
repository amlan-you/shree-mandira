// Kala Hata dwara: the metal-clad double doors and their carved stone frame, built for both doorways of the room
// (Amlan's reference images, 24 Dec 2026). The doors start closed; a knock opens them inward onto the darshan.
import * as THREE from 'three';
import { DOOR } from './walls.js?v=13';
import * as TX from '../darshan/door_tex.js';

const loader = new THREE.TextureLoader();
function tex(src, srgb = true) {
  const t = loader.load(src); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
}
// a box whose six faces each take their own material: [+x, -x, +y, -y, +z (front), -z (back)]
function box(w, h, d, mats) {
  const g = new THREE.BoxGeometry(w, h, d);
  // faces sharing a material are drawn together: one draw per distinct material, not six
  const uniq = [...new Set(mats)];
  if (uniq.length === 1) { g.clearGroups(); const m = new THREE.Mesh(g, uniq[0]); m.castShadow = m.receiveShadow = true; return m; }
  if (uniq.length < mats.length) {
    const ix = g.index.array, out = [], groups = [];
    uniq.forEach((mt, u) => { const s0 = out.length; for (const gr of g.groups) if (mats[gr.materialIndex] === mt) for (let k = gr.start; k < gr.start + gr.count; k++) out.push(ix[k]); groups.push([s0, out.length - s0, u]); });
    g.setIndex(out); g.clearGroups(); for (const [s0, c, u] of groups) g.addGroup(s0, c, u);
    mats = uniq;
  }
  const m = new THREE.Mesh(g, mats); m.castShadow = m.receiveShadow = true; return m;
}

// ---- sounds, made in code: a knock on heavy metal-clad wood, and the long low groan of the doors opening ----
let AC = null, music = null, musicOn = false;
export function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  if (!music) {                                               // unlock the music on the first tap (phones only allow playback from a tap)
    music = new Audio(window.__MUSIC_SRC || './music.mp3'); music.loop = true; music.preload = 'auto'; music.muted = true;
    const p = music.play(); if (p && p.then) p.then(() => { if (!musicOn) music.pause(); music.muted = false; }).catch(() => { music.muted = false; }); else if (!musicOn) music.pause();
  }
  return AC;
}
function knockSound(t0) {
  const ac = audio(); if (!ac) return;
  const n = Math.floor(ac.sampleRate * 0.35), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { const t = i / ac.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 55) * 0.9 + Math.sin(2 * Math.PI * 96 * t) * Math.exp(-t * 18) * 0.8 + Math.sin(2 * Math.PI * 233 * t) * Math.exp(-t * 30) * 0.25; }
  const s = ac.createBufferSource(); s.buffer = buf;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  const g = ac.createGain(); g.gain.value = 0.9;
  s.connect(lp).connect(g).connect(ac.destination); s.start(t0);
}
// the temple bell from the first Jagannath VR darshan, unchanged: eight sine partials, struck once, at the same level
function bellSound(t) {
  const ac = audio(); if (!ac) return;
  const master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
  const f = 610;
  [[0.5, 6, .12], [1, 5, .2], [1.19, 3.2, .1], [1.5, 3, .08], [2.0, 2.4, .07], [2.74, 1.8, .05], [3.76, 1.2, .04], [5.4, .8, .025]].forEach(([r, dec, amp]) => {
    const o = ac.createOscillator(); o.frequency.value = f * r;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dec + 0.05);
  });
}
// Amlan's temple music, softly, once the doors are open (a 6-minute excerpt that loops)
let fade = null;
function startMusic() {
  if (!music) { music = new Audio(window.__MUSIC_SRC || './music.mp3'); music.loop = true; }
  if (fade) clearInterval(fade);
  musicOn = true; music.muted = !!window.__muted; const v0 = music.paused ? 0 : music.volume; music.volume = v0; window.__music = music;
  const p = music.play(); if (p && p.catch) p.catch(() => {});
  const t0 = performance.now();                               // timers, not animation frames: those pause in VR
  fade = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 5000); music.volume = v0 + (0.1 - v0) * k; if (k >= 1) { clearInterval(fade); fade = null; } }, 50);
}
function stopMusic() {
  if (!music) return; if (fade) clearInterval(fade);
  const v0 = music.volume, t0 = performance.now(); musicOn = false;
  fade = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 1500); music.volume = v0 * (1 - k); if (k >= 1) { clearInterval(fade); fade = null; music.pause(); } }, 50);
}

export function buildDoors(room, { envMap = null } = {}) {
  const sides = (src, rx = 1, ry = 1) => { const t = tex(src); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
  const stoneCol = new THREE.Color(0x3a2c22).convertSRGBToLinear();
  const plain = new THREE.MeshStandardMaterial({ color: stoneCol, roughness: 0.95 });
  // the dark of the sanctum (31 Dec, Amlan): whatever of a door stands inside the wall takes the light measured on the brick beside it, never the
  // hall's: warm and low by the front door, rising along the side wall towards the deities
  const g4 = v => `vec4(${v.map(x => x.toFixed(4)).join(', ')})`, walls = room.openings.map(o => g4([o.out.x, o.out.y, o.out.z, o.T - o.out.dot(o.c)]));
  const INSIDE = `
    float wallQ(vec3 p){ float q = -99.0; ${walls.map(w => `q = max(q, dot(vec4(p, 1.0), ${w}));`).join(' ')} return q; }   // under 0: past a wall's inner face, in the room
    vec3 roomE(vec3 p){ return vec3(1.0, 0.78, 0.58) * exp(mix(log(0.95), log(0.125), clamp((p.z - 1.6) / 4.6, 0.0, 1.0))); }
    vec3 gildS(float k){ return mix(vec3(0.030, 0.014, 0.006), vec3(0.40, 0.205, 0.070), k); }
    vec3 roomS(vec3 c){ c *= 1.75; c = vec3(dot(c, vec3(.59719,.35458,.04823)), dot(c, vec3(.076,.90834,.01566)), dot(c, vec3(.0284,.13383,.83777)));
      c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
      c = clamp(vec3(dot(c, vec3(1.60475,-.53108,-.07367)), dot(c, vec3(-.10208,1.10813,-.00605)), dot(c, vec3(-.00327,-.07276,1.07602))), 0., 1.);
      return mix(1.055 * pow(c, vec3(.41666)) - .055, c * 12.92, vec3(lessThanEqual(c, vec3(.0031308)))); }`;
  // the frame (31 Dec, Amlan): the carvings of the photo, clad in the same aged gold as the leaves, so door and frame read as one. Its light is
  // the hall's lamp in front and the diyas behind, written in: no side of it goes black
  const carved = src => { const t = tex(src), q = tex(src); t.encoding = q.encoding = THREE.LinearEncoding;
    return new THREE.ShaderMaterial({ name: 'frameGold', uniforms: { t: { value: t } }, extensions: { derivatives: true },
      vertexShader: 'varying vec2 vU; varying vec3 vP, vN; void main(){ vU = uv; vN = normal; vP = position + vec3(modelMatrix[0].x * 0.0); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float; uniform sampler2D t; varying vec2 vU; varying vec3 vP, vN; const vec3 Y = vec3(0.3, 0.59, 0.11); ${INSIDE}
        void main(){ float a = dot(texture2D(t, vU).rgb, Y), m = dot(texture2D(t, vU, 4.5).rgb, Y); float k = clamp(0.5 + (a - m) * 3.2, 0.0, 1.0);   // the carving alone, freed of the photo's own dark patches
          vec3 n = normalize(vN); vec3 l = L0 - vP; float d = length(l); vec3 l2 = L1 - vP; float d2 = length(l2);
          float e = (0.45 + 0.55 * max(0.0, dot(n, l / d))) * 34.0 / (22.0 + d * d); e = max(e, (0.45 + 0.55 * max(0.0, dot(n, l2 / d2))) * 13.0 / (14.0 + d2 * d2)); e *= 0.45 + 0.55 * smoothstep(-0.4, 2.6, vP.y - FY);
          float x = clamp((0.10 + 0.90 * pow(k, 1.5)) * sqrt(e) * GAIN, 0.0, 1.0); vec3 hallC = vec3(0.10 + 0.80 * x, 0.030 + 0.64 * pow(x, 1.27), 0.008 + 0.35 * pow(x, 1.65));
          gl_FragColor = vec4(mix(roomS(gildS(pow(k, 1.7)) * roomE(vP) * 0.6), hallC, smoothstep(0.02, 0.13, wallQ(vP))), 1.0); }` }); };
  const M = { jambL: carved(TX.jambL), jambR: carved(TX.jambR), lintel: carved(TX.lintel), cornice: carved(TX.cornice),
    sill: carved(TX.sill, 0.006), pilL: carved(TX.pilL), pilR: carved(TX.pilR) };
  // the leaves: the photo of both doors, split down the middle; brass-and-silver sheen from the room's soft reflections
  const leafMat = (u0, u1, mirror) => {
    const t = tex(TX.door), b = tex(TX.door, false); for (const x of [t, b]) { x.repeat.set((u1 - u0) * (mirror ? -1 : 1), 1); x.offset.set(mirror ? u1 : u0, 0); x.wrapS = THREE.RepeatWrapping; }
    const m = new THREE.MeshStandardMaterial({ map: t, bumpMap: b, bumpScale: 0.02, metalness: 0.35, roughness: 0.45, color: 0xb4ada2 });
    if (envMap) { m.envMap = envMap; m.envMapIntensity = 0.8; }
    return m;
  };
  // the leaves from inside, and their edges: the same photo, its silver turned to the frame's aged gold, in the room's own dark
  const innerMat = (rx, ox) => new THREE.ShaderMaterial({ name: 'leafInside', uniforms: { t: { value: (() => { const t = tex(TX.door); t.encoding = THREE.LinearEncoding; return t; })() } },
    vertexShader: `varying vec2 vU; varying vec3 vP; void main(){ vU = vec2(uv.x * ${rx.toFixed(4)} + ${ox.toFixed(4)}, uv.y); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; uniform sampler2D t; varying vec2 vU; varying vec3 vP; ${INSIDE}
      void main(){ float a = dot(texture2D(t, vU).rgb, vec3(0.3, 0.59, 0.11)); gl_FragColor = vec4(roomS(gildS(clamp(pow(a, 1.8) * 1.5, 0.0, 1.0)) * roomE(vP)), 1.0); }` });
  const edge = innerMat(0.022, 0.004);
  const brass = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xb8913f).convertSRGBToLinear(), metalness: 0.9, roughness: 0.3 });
  if (envMap) { brass.envMap = envMap; brass.envMapIntensity = 1.6;  }
  brass.onBeforeCompile = sh => {   // the rings too go dark once the leaves have carried them into the room
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;').replace('#include <project_vertex>', '#include <project_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;' + INSIDE).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n{ vec3 e = pow(roomE(vRW), vec3(0.4545)); gl_FragColor.rgb = mix(min(gl_FragColor.rgb, vec3(0.75, 0.55, 0.30)) * e * 0.55, gl_FragColor.rgb, smoothstep(-0.3, 0.12, wallQ(vRW))); }'); };

  { const f = room.openings.find(o => o.name === 'front') || room.openings[0], g3 = v => `vec3(${v.toArray().map(x => x.toFixed(4)).join(', ')})`;   // where the lamps stand, in the room's axes
    const a = f.c.clone().addScaledVector(f.out, 7.5).setY(f.c.y + 4.6), b = f.c.clone().addScaledVector(f.out, -4.5).setY(f.c.y + 3.0);
    for (const m of new Set(Object.values(M))) m.fragmentShader = m.fragmentShader.replace(/L0/g, g3(a)).replace(/L1/g, g3(b)).replace(/FY/g, f.c.y.toFixed(3)).replace(/GAIN/g, '1.22'); }

  const { J, sill, lintel, cornice, photo } = DOOR;
  const doors = [], colliders = [], knockables = [];
  for (const op of room.openings) {
    const W = op.w, half = W / 2, clear = W - 2 * J, Hl = clear * photo, Hd = sill + Hl, T = op.T;
    const g = new THREE.Group(); g.name = 'door_' + op.name;
    // door-local frame: x across the opening, y up, z outward; the wall's outer face at z = 0, its inner face at z = -T
    const basis = new THREE.Matrix4().makeBasis(op.along, new THREE.Vector3(0, 1, 0), op.out);
    g.quaternion.setFromRotationMatrix(basis); g.position.copy(op.c);
    // stone jambs (the carved inner frame), a little proud of the wall
    const zj0 = -T - 0.03, zj1 = 0.12, dj = zj1 - zj0;
    for (const sd of [-1, 1]) {
      const fm = sd < 0 ? M.jambL : M.jambR;
      const m = box(J, Hd, dj, [fm, fm, fm, fm, fm, fm]);
      m.position.set(sd * (half - J / 2), Hd / 2, (zj0 + zj1) / 2); g.add(m);
      colliders.push(m);
    }
    // the sill: a low carved step across the doorway
    const s = box(W, sill, T + 0.4, [M.sill, M.sill, M.sill, M.sill, M.sill, M.sill]); s.position.set(0, sill / 2, -T / 2 + 0.2); g.add(s);
    // lintel over the doors, reaching across onto the pilasters, and the cornice above it
    const lw = W + 2 * 0.40;
    const li = box(lw, lintel, T + 0.26, [M.jambL, M.jambR, M.lintel, M.lintel, M.lintel, M.lintel]); li.position.set(0, Hd + lintel / 2, -T / 2 + 0.07); g.add(li);
    const co = box(lw + 0.3, cornice, T + 0.56, [M.sill, M.sill, M.cornice, M.cornice, M.cornice, M.cornice]); co.position.set(0, Hd + lintel + cornice / 2, -T / 2 + 0.22); g.add(co);
    // stone faces on the two posts outside the doorway (the pilasters in the photo)
    for (const sd of [-1, 1]) {
      const fm = sd < 0 ? M.pilL : M.pilR, ph = Hd + lintel;
      const pd = op.post + 0.015;
      const p = box(0.40, ph, pd, [fm, fm, fm, fm, fm, fm]); p.position.set(sd * (half + 0.19), ph / 2, pd / 2); g.add(p);
      colliders.push(p);
    }
    // the two leaves, hinged at the jambs, swinging inward
    const lwid = clear / 2, th = 0.09, zh = -T * 0.45;
    const leaves = [];
    for (const sd of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(sd * (clear / 2), sill, zh); g.add(pivot);
      const front = sd < 0 ? leafMat(0, 0.5, false) : leafMat(0.5, 1, false);
      const back = sd < 0 ? innerMat(-0.5, 0.5) : innerMat(-0.5, 1);   // the inner face shows the same cladding
      const leaf = box(lwid, Hl, th, [edge, edge, edge, edge, front, back]);
      leaf.position.set(-sd * lwid / 2, Hl / 2, 0); pivot.add(leaf);
      // a ring knocker on each leaf, where the photo has them (48.7% up, 9.5% of the width in from the meeting edge)
      const ringY = Hl * 0.487, ringX = -sd * (lwid - clear * 0.095);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 32), brass); plate.rotation.x = Math.PI / 2; plate.position.set(ringX, ringY + 0.06, th / 2 + 0.01); pivot.add(plate);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 12, 40), brass); ring.position.set(ringX, ringY - 0.04, th / 2 + 0.03); ring.rotation.x = -0.12; pivot.add(ring);
      for (const o of [leaf, ring, plate]) { o.castShadow = true; o.userData.door = null; knockables.push(o); }
      leaves.push({ pivot, leaf, sd });
      colliders.push(leaf);
    }
    const d = { name: op.name, inside: INSIDE, group: g, leaves, open: 0, target: 0, opening: false, knockAt: -1, Hd, clear, op,
      // a point a step in front of the doors (outside), used to walk the visitor up to them
      front: (dist) => op.c.clone().addScaledVector(op.out, dist) };
    for (const l of leaves) { l.leaf.userData.door = d; }
    for (const o of knockables) if (!o.userData.door) o.userData.door = d;
    op.wallG.add(g);                         // the doors belong to their wall, so they hide with it in the cut-away views
    doors.push(d);
  }
  // knock: one rap, a short pause, then the doors swing open over a few seconds with a single bell, and the music begins
  function knock(d, now) {
    if (d.target > 0 || d.knockAt >= 0) return false;
    const ac = audio(); const t = ac ? ac.currentTime : 0;
    knockSound(t);
    d.knockAt = now; return true;
  }
  // a rap from a hand in VR: one is enough
  function rap(d, now) {
    if (d.target > 0 || d.knockAt >= 0) return false;
    const ac = audio(); knockSound(ac ? ac.currentTime : 0);
    if (!d.raps || now - d.lastRap > 3) d.raps = 0;
    d.raps++; d.lastRap = now; d.knockAt = now;
    return true;
  }
  // already open, with the music playing (the Nata Mandapa view): no knock, no bell
  function openNow(d) {
    d.knockAt = -1; d.target = 1; d.open = 1;
    for (const l of d.leaves) l.pivot.rotation.y = -l.sd * THREE.MathUtils.degToRad(98);
    startMusic();
  }
  function close(d) { d.target = 0; d.open = 0; d.knockAt = -1; d.raps = 0; for (const l of d.leaves) l.pivot.rotation.y = 0; if (!doors.some(x => x.target > 0)) stopMusic(); }
  function update(now, dt) {
    for (const d of doors) {
      if (d.knockAt >= 0 && now - d.knockAt > 1.2 && d.target === 0) {
        d.target = 1; const ac = audio(); if (ac) bellSound(ac.currentTime);
        setTimeout(startMusic, 2500);
      }
      if (d.target > d.open) {
        d.open = Math.min(1, d.open + dt / 4.2);
        const e = d.open < 0.5 ? 2 * d.open * d.open : 1 - Math.pow(-2 * d.open + 2, 2) / 2;   // ease in and out
        for (const l of d.leaves) l.pivot.rotation.y = -l.sd * e * THREE.MathUtils.degToRad(98);
      }
    }
  }
  return { doors, knockables, colliders, knock, rap, openNow, close, update };
}
