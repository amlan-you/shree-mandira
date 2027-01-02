// Begin to the shut doors (30 Dec): black, the temple fades in, the title, one slow flight down over the Bada Danda, then a glide through
// the Simhadwara and the Nata Mandapa to a metre short of the Kala Hata doors, where the visitor takes over. In a headset the horizon stays
// level; on the flight you face the temple, and on the walk you are turned slowly to face the way you are going (30 Dec, Amlan), about your own
// head, with the edges of the view a little darker while you move and turn.
import * as THREE from 'three';
const $ = id => document.getElementById(id), smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), clamp = THREE.MathUtils.clamp;
const lerpAng = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
const herm = (a, b, c, u, u2) => { const m = c - a; if (u <= u2) { const t = u / u2; return (2 * t ** 3 - 3 * t * t + 1) * a + (-2 * t ** 3 + 3 * t * t) * b + (t ** 3 - t * t) * m * u2; }
  const t = (u - u2) / (1 - u2), h = 1 - u2; return (2 * t ** 3 - 3 * t * t + 1) * b + (t ** 3 - 2 * t * t + t) * m * h + (-2 * t ** 3 + 3 * t * t) * c; };
export function setupJourney({ renderer, scene, camera, route, hall, nav, doors, near, PATH, onFree }) {
  const FLOOR = 5.277272727, X0 = 27.4, XR = () => renderer.xr.isPresenting;
  route.group.matrixAutoUpdate = false; route.group.matrix.copy(hall.group.matrix).multiply(new THREE.Matrix4().makeTranslation(X0, -FLOOR, 0)); scene.add(route.group); route.group.updateMatrixWorld(true);
  const toW = route.group.matrix.clone(), inv = toW.clone().invert(), dYaw = nav.startYaw - Math.PI / 2;
  const dirOf = (p, t) => { const d = new THREE.Vector3(...t).sub(new THREE.Vector3(...p)).normalize(); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y) }; };
  const portrait = () => camera.aspect < 0.8, VW = 3.2, VX = 2.0, LAND = [121.5, 4.2];
  const keys = () => { const a = [305.8, 38.5, -39.4], b = [168, 25, 0], fA = portrait() ? 58 : 38, fB = portrait() ? 78 : 66;   // Amlan's key frames
    return [{ p: a, ...dirOf(a, [-30, 24, 2]), fov: fA }, { p: b, ...dirOf(b, [-42, 48, 0]), fov: fA }, { yaw: Math.PI / 2, pitch: -0.04, fov: fB }]; };
  const V = a => new THREE.Vector3(...a);
  const walk = new THREE.CatmullRomCurve3(PATH.map(V), false, 'centripetal'); walk.arcLengthDivisions = 1200; const L = walk.getLength();
  // which way to face on the walk: the path's own heading, averaged over a few metres and leaning a metre ahead, so every turn begins early and
  // stays slow; it starts and ends facing the temple. FACE[i] is at i / 10 metres
  const FACE = (() => { const n = Math.ceil(L * 10) + 1, h = []; let last = Math.PI / 2; for (let i = 0; i < n; i++) { const t = walk.getTangentAt(Math.min(1, i / 10 / L)); let a = Math.atan2(-t.x, -t.z); while (a - last > Math.PI) a -= 2 * Math.PI; while (a - last < -Math.PI) a += 2 * Math.PI; h.push(last = a); }
    const W = []; for (let k = -120; k <= 120; k++) W.push(Math.exp(-((k / 10 - 1) ** 2) / 18)); const sum = W.reduce((a, b) => a + b, 0);
    return h.map((_, i) => { let a = 0; for (let k = -120; k <= 120; k++) { const q = i + k; a += W[k + 120] * (q < 0 ? Math.PI / 2 : q >= n ? Math.PI / 2 : h[q]); } a /= sum; const e = Math.min(1, smooth(i / 60)) * smooth((n - 1 - i) / 60); return Math.PI / 2 + (a - Math.PI / 2) * e; }); })();
  const faceAt = s => { const q = clamp(s * 10, 0, FACE.length - 1.001), i = Math.floor(q); return FACE[i] + (FACE[i + 1] - FACE[i]) * (q - i); };
  // Amlan's speeds for the walk (30 Dec, his map in Figma, 348:1209): metres along the path, metres a second in the headset; smooth in between,
  // never above or below the two numbers either side. On a computer everything is 1.6 times as fast
  const PACE = [[0, 2.0], [12, 1.5], [24, 2.0], [36, 2.4], [48, 2.4], [60, 2.2], [70, 1.5], [84, 2.0], [96, 2.2], [108, 2.2], [120, 1.5], [128, 1.8], [138, 1.5], [148.6, 1.8], [154.6, 2.0], [166.6, 1.6], [L, 1.6]];
  const paceAt = s => { let i = 0; while (i < PACE.length - 2 && s > PACE[i + 1][0]) i++; const [a, u] = PACE[i], [b, v] = PACE[i + 1]; return u + (v - u) * smooth((s - a) / (b - a)); };
  const fly = new THREE.CatmullRomCurve3([V([305.8, 38.5, -39.4]), V([168, 25, 0]), V([137.6, 6.5, 7.2]), V([128.6, 2.19, 6.7]), V([LAND[0], 1.69, LAND[1]])], false, 'centripetal'), flyL = fly.getLength();
  let u2 = 0; { let bd = 1e9; const q = V([168, 25, 0]); for (let i = 0; i <= 200; i++) { const d = fly.getPointAt(i / 200).distanceTo(q); if (d < bd) { bd = d; u2 = i / 200; } } }
  const S = { phase: 'wait', t0: 0, s: 0, v: 0, yaw: 0, pitch: 0, look: { yaw: 0, pitch: 0 }, stage: -1 };
  // ---- the veil, and the title for the headset
  const vu = { uFade: { value: 1 }, uVig: { value: 0 } };
  const veil = new THREE.Mesh(new THREE.SphereGeometry(0.8, 32, 16), new THREE.ShaderMaterial({ uniforms: vu, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * vec4(position, 1.0); gl_Position = vec4(p.xy, 0.0, p.w); }',
    fragmentShader: 'varying vec3 vP; uniform float uFade, uVig; void main(){ float a = acos(clamp(-normalize(vP).z, -1.0, 1.0)); gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(max(uFade, smoothstep(0.5, 1.0, a) * uVig), 0.0, 1.0)); }' }));
  veil.renderOrder = 1e4; veil.frustumCulled = false; veil.visible = false; scene.add(veil);
  const card = (() => { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 360; const g = cv.getContext('2d'); g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(40,20,0,.7)'; g.shadowBlur = 18; g.font = '600 120px Georgia, serif'; g.fillText('Shree Mandira', 512, 170); g.font = '400 64px Georgia, serif'; g.fillText('Puri', 512, 270);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.91), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, opacity: 0, toneMapped: false })); m.renderOrder = 1e4 + 1; m.visible = false; m.frustumCulled = false; return m; })();
  nav.dolly.add(card); card.position.set(0, 1.55, -4.5);
  const css = (id, k, v) => { const e = $(id); if (e) e.style[k] = v; }, show = (id, on) => { const e = $(id); if (e) e.classList.toggle('on', on); };
  const w = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3();
  function lens(n, f) { if (camera.near !== n || camera.far !== f) { camera.near = n; camera.far = f; camera.updateProjectionMatrix(); } }
  function foveate(k) { if (S.fov !== k) { S.fov = k; try { renderer.xr.setFoveation(k); } catch (e) {} } }
  // in a headset the turn is about your own head, wherever in the room you stand: turning about the middle of the room would swing you sideways
  const off = new THREE.Vector3(), hd = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function put(p, yaw, pitch, fov, turnTo) {   // the eye, in the temple's own axes; turnTo: which way to face in a headset
    w.copy(p).applyMatrix4(toW);
    if (XR()) { const y1 = (turnTo ?? Math.PI / 2) + dYaw; if (S.xy === undefined) { S.xy = y1; off.set(0, 0, 0); }
      else if (y1 !== S.xy) { hd.set(camera.position.x, 0, camera.position.z); off.add(hd.clone().applyAxisAngle(UP, S.xy)).sub(hd.applyAxisAngle(UP, y1)); S.xy = y1; }
      nav.dolly.position.set(w.x + off.x, w.y - 1.6, w.z + off.z); nav.dolly.rotation.set(0, y1, 0); }
    else { camera.position.copy(w); camera.rotation.order = 'YXZ'; camera.rotation.set(clamp(pitch + S.look.pitch, -1.45, 1.45), yaw + dYaw + S.look.yaw, 0); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); } }
    route.height(p.y);
  }
  function stage(s) { if (s === S.stage) return; S.stage = s; route.stage(s); for (const o of near) o.layers.mask = s >= 21 ? 1 : 0; lens(s < 8 ? 0.5 : 0.1, 6000); }
  const title = t => { const k = t < 2.5 ? 0 : t < 3.5 ? smooth(t - 2.5) : t < 5.5 ? 1 : 1 - smooth(t - 5.5); css('jtitle', 'opacity', XR() ? 0 : k); card.visible = XR() && k > 0; card.material.opacity = k; };
  const hazeAt = (x, z) => { const hall = smooth((x - 17) / 4) + smooth((Math.abs(z) - 12) / 3), gate = smooth(Math.abs(x - 108.8) / 5); route.uni.haze.value = Math.min(1, x < 19 ? hall : 1) * (x > 100 && x < 116 ? gate : 1); };

  function begin() { S.xy = undefined; route.uni.rs.value = 0.5 / 261; route.group.visible = true; S.k = keys(); S.phase = 'intro'; S.t0 = performance.now() / 1000; S.look.yaw = S.look.pitch = 0; S.jumped = false; stage(0); foveate(0.5); nav.sharp(false); route.uni.haze.value = 1; nav.setRide(update); nav.hush(true); $('jstart').classList.add('gone'); show('jskip', true); show('jctl', true); }
  function skip() { if (!['intro', 'fly', 'glide'].includes(S.phase)) return; S.phase = 'skipping'; S.t0 = performance.now() / 1000; show('jskip', false); }
  function free() { route.uni.rs.value = 260.5 / 261;
    S.phase = 'free'; vu.uVig.value = 0; vu.uFade.value = 0; veil.visible = false; card.visible = false; show('jskip', false); stage(27); lens(0.05, 1500); foveate(0); nav.sharp(true);   // sharp to the edges: the baked sanctum leaves the time for it
    const p = walk.getPointAt(1); w.set(p.x, p.y + 1.6, p.z).applyMatrix4(toW); if (XR()) nav.dolly.position.y = 0; nav.setRide(null); nav.hush(false); nav.place(w, nav.startYaw); if (onFree) onFree(); }
  function restart() { for (const d of doors.doors) doors.close(d); css('jblack', 'opacity', XR() ? 0 : 1); vu.uFade.value = 1; begin(); }

  function update(dt) {
    dt = Math.min(dt, 0.1); const now = performance.now() / 1000, t = now - S.t0, xr = XR(); veil.visible = xr;
    if (xr) { const s = renderer.xr.getSession(); if (s) for (const q of s.inputSources) if (q.gamepad && q.gamepad.buttons[5] && q.gamepad.buttons[5].pressed) skip(); }   // B or Y: straight to the doors
    const k = S.k || (S.k = keys()), [a, b, c] = k;
    if (S.phase === 'wait') { put(V(a.p), a.yaw, a.pitch, a.fov); return; }
    if (S.phase === 'intro') { const f = 1 - smooth(t / 2.5); css('jblack', 'opacity', xr ? 0 : f); vu.uFade.value = f; title(t); put(V(a.p), a.yaw, a.pitch, a.fov); if (t > 5.5) { S.phase = 'fly'; S.t0 = now; } return; }
    if (S.phase === 'fly') {
      title(5.5 + t); const T = xr ? 30 : 22, ve = xr ? VX : VW, m = Math.min(2.5, ve * T / flyL), q = Math.min(1, t / T), u = Math.min(1, (-2 * q ** 3 + 3 * q * q) + (q ** 3 - q * q) * m);   // starts from rest, ends at walking pace
      vu.uVig.value = 0.6 * Math.sin(Math.PI * q); const p = fly.getPointAt(u); route.uni.rs.value = (0.5 + 80 * u) / 261; stage(Math.min(7, Math.floor(u * 8))); hazeAt(p.x, p.z);
      S.yaw = herm(a.yaw, b.yaw, c.yaw, u, u2); S.pitch = herm(a.pitch, b.pitch, c.pitch, u, u2); put(p, S.yaw, S.pitch, herm(a.fov, b.fov, c.fov, u, u2));
      if (t >= T) { S.phase = 'glide'; S.t0 = now - 10; S.s = 0; S.v = ve; } return; }
    if (S.phase === 'glide') {
      const vm = xr ? VX : VW, left = L - S.s, rate = Math.abs(faceAt(S.s + 1.5) - faceAt(S.s + 0.5)), v = paceAt(S.s) * (xr ? 1 : VW / VX);
      const want = Math.min(v, vm * Math.max(0.05, Math.sqrt(Math.max(0, left) / 6)), xr ? 0.36 / Math.max(1e-6, rate) : 9);   // never turned faster than about 20 degrees a second
      S.v += (want - S.v) * Math.min(1, dt * 5); S.s = Math.min(L, S.s + S.v * dt); vu.uVig.value = Math.min(0.8, clamp(S.v / vm, 0, 1) * 0.45 + rate * S.v * 1.0);
      const u = S.s / L, p = walk.getPointAt(u), rr = route.uni.rs.value = (81.5 + 179 * u) / 261, ah = walk.getPointAt(Math.min(1, u + 4 / L)); stage(8 + Math.min(19, Math.floor(u * 20))); hazeAt(p.x, p.z);
      let yw = Math.atan2(-(ah.x - p.x), -(ah.z - p.z)); const nr = smooth(1 - left / 9); yw = lerpAng(yw, Math.PI / 2, nr); if (left < 0.6 || !isFinite(yw)) yw = lerpAng(S.yaw, Math.PI / 2, 1);
      S.yaw = lerpAng(S.yaw, yw, Math.min(1, dt * 1.4)); S.pitch += ((-0.035 + 0.075 * nr) - S.pitch) * Math.min(1, dt * 1.2); p.y += 1.6; put(p, S.yaw, S.pitch, c.fov, faceAt(S.s));
      if (left < 0.01) free(); return; }
    if (S.phase === 'skipping') { const f = t < 0.6 ? smooth(t / 0.6) : 1 - smooth((t - 0.9) / 0.8); css('jblack', 'opacity', xr ? 0 : f); vu.uFade.value = f; vu.uVig.value = 0; css('jtitle', 'opacity', 0); card.visible = false;
      if (t >= 0.6 && !S.jumped) { S.jumped = true; S.xy = undefined; route.uni.rs.value = 260.5 / 261; stage(27); hazeAt(-26, 0); } if (S.jumped) { const p = walk.getPointAt(1); p.y += 1.6; put(p, Math.PI / 2, 0, c.fov); } if (t > 1.7) { css('jblack', 'opacity', 0); free(); } }
  }
  // once free: the way behind you is drawn only when it could be in view
  function after() { if (S.phase !== 'free') return; camera.getWorldPosition(eye).applyMatrix4(inv); camera.getWorldDirection(dir).transformDirection(inv); const see = !(dir.x < -0.62 && eye.x < -15); if (route.group.visible !== see) route.group.visible = see; }
  let drag = null; const el = renderer.domElement;   // look round while you are carried
  el.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, S.look.yaw, S.look.pitch]; }); addEventListener('pointerup', () => { drag = null; });
  el.addEventListener('pointermove', e => { if (!drag || S.phase === 'free' || S.phase === 'wait') return; S.look.yaw = drag[2] + (e.clientX - drag[0]) * 0.004; S.look.pitch = drag[3] + (e.clientY - drag[1]) * 0.003; });
  stage(0); nav.setRide(update); nav.hush(true); S.k = keys();
  return { S, L, begin, skip, restart, after, walk, fly, put, stage, hazeAt, keys, veil };
}
