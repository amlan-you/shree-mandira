/* ---------- The darshan journey (29 Dec, Amlan's board 337:4856) ----------
   Black, then the temple fades in from his key frame 1 with "Shree Mandira, Puri" for two seconds; a slow eased flight down
   through key frames 2 and 3 to the Simhadwara; a glide along his green path through the Baisi Pahacha, round the Bhoga Mandapa,
   in at the Nata Mandapa's north door and through the halls to the Kala Hata dwara, which is shut. A knock opens it (bell, then
   the music), and the visitor is free. Evening light throughout. In a headset the world never turns or tilts under you: the
   flight and the glide only carry you, facing the temple, slower, with the edges of the view darkened while you move. */
window.__forceGarbha = true; window.__doorsClosed = true; window.__sanctumAlways = true;   // build the sanctum while the screen is still black, not halfway along the glide
const J = (() => {
  const $ = id => document.getElementById(id);
  const PORTRAIT = () => camera.aspect < 0.8;
  const XR = () => renderer.xr.isPresenting;
  const dirOf = (p, t) => { const d = new THREE.Vector3(...t).sub(new THREE.Vector3(...p)).normalize(); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(d.y) }; };
  // his key frames: 1 is the block-out's Overview, 2 above the Bada Danda over the Simhadwara (matched to his screenshot), 3 Explore's start
  function keys() {
    const k1 = PORTRAIT() ? { p: [178, 30, -24], t: [-25, 24, 2] } : { p: [305.8, 38.5, -39.4], t: [-30, 24, 2] };   // his screenshot: the Overview, drawn back a little
    const k2 = { p: [168, 25, 0], t: [-42, 48, 0] };
    const f3 = FP.floorAt(121, 60, 2, 80) ?? 0, p3 = [121, f3 + 1.6, 2];
    const fovA = PORTRAIT() ? 58 : 38, fovB = PORTRAIT() ? 78 : 66;
    return [{ p: k1.p, ...dirOf(k1.p, k1.t), fov: fovA }, { p: k2.p, ...dirOf(k2.p, k2.t), fov: fovA }, { p: p3, yaw: Math.PI / 2, pitch: -0.04, fov: fovB, floor: f3 }];
  }
  // Amlan's green path, in plan metres (x east, y north), sampled every metre from the Simhadwara to the Kala Hata dwara
  const GREEN = __GREEN__;
  const LAND = [121.5, -4.2];   // plan metres: where the flight touches down and the walk carries on
  const VW = 3.2, VW_XR = 2.0;   // walking pace, m/s
  const S = { phase: 'wait', t0: 0, k: null, curve: null, path: null, s: 0, v: 0, yaw: 0, pitch: 0, door: null, lastNow: 0 };
  const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const easeIO = x => 0.5 - 0.5 * Math.cos(Math.PI * THREE.MathUtils.clamp(x, 0, 1));
  const herm = (a, b, c, u, u2) => {   // a smooth curve through three values, at 0, u2 and 1
    const m = (c - a) / 1.0;
    if (u <= u2) { const t = u / u2, h = u2; return (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * 0 * h + (-2 * t ** 3 + 3 * t * t) * b + (t ** 3 - t * t) * m * h; }
    const t = (u - u2) / (1 - u2), h = 1 - u2; return (2 * t ** 3 - 3 * t * t + 1) * b + (t ** 3 - 2 * t * t + t) * m * h + (-2 * t ** 3 + 3 * t * t) * c + (t ** 3 - t * t) * 0 * h; };
  const lerpAng = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };

  // the glide: from key frame 3 onto the green path, ending square before the Kala Hata doors, its floor heights walked once
  // the path is worked out once, ahead of time, and stored in the page (the clearance search is a hundred thousand rays: done on
  // a click it froze the page for many seconds). fromPts makes the curve and its turn table from the stored points
  function fromPts(dense, stopX) {
    const curve = new THREE.CatmullRomCurve3(dense, false, 'centripetal');
    const L = curve.getLength(), turn = []; for (let s = 0; s <= L; s += 0.5) { const t0 = curve.getTangentAt(Math.max(0, s - 3) / L), t1 = curve.getTangentAt(Math.min(L, s + 3) / L); turn.push(Math.acos(THREE.MathUtils.clamp((t0.x * t1.x + t0.z * t1.z) / Math.max(1e-6, Math.hypot(t0.x, t0.z) * Math.hypot(t1.x, t1.z)), -1, 1))); }
    return { curve, L, stopX, turn };
  }
  const BAKED = __BAKED__;
  function getPath(k3) { if (BAKED && !window.__noBake) return fromPts(BAKED.pts.map(p => new THREE.Vector3(...p)), BAKED.stopX); return buildPath(k3); }
  function buildPath(k3) {
    const A = window.__garbhaAt, stopX = A.front + 1.0;   // (29 Dec, Amlan) a metre short of the doors
    const pts = [[LAND[0], LAND[1]]];
    for (const [x, y] of GREEN) if (x < 118.5 && x > stopX + 4) pts.push([x, y]);
    const [ex, ey] = pts[pts.length - 1];
    for (let i = 1; i <= 8; i++) { const f = i / 8, x = ex + (stopX - ex) * f; pts.push([x, ey * (1 - smooth(f))]); }
    // walk it: from each floor, the next is found looking down from a step above it, as a person would climb
    // every 15 cm, so no rise between two looks is more than a step (the Baisi Pahacha, the thresholds)
    const P = []; let f = k3.floor;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i], nx = pts[i + 1];
      if (nx) { const L = Math.hypot(nx[0] - x, nx[1] - y), n = Math.max(1, Math.ceil(L / 0.15));
        for (let k = 0; k < n; k++) { const qx = x + (nx[0] - x) * k / n, qy = y + (nx[1] - y) * k / n, g = FP.floorAt(qx, f + 0.6, -qy, 3); if (g !== null && g - f < 0.6 && f - g < 0.6) f = g; if (k === 0) P.push(new THREE.Vector3(x, f, -y)); } }
      else P.push(new THREE.Vector3(x, f, -y));
    }
    // soften the floor into a gentle slope (steps become a ramp), metre by metre either side
    const H = P.map(p => p.y), Hs = H.map((_, i) => { let s = 0, n = 0; for (let j = -3; j <= 3; j++) { const q = H[i + j]; if (q !== undefined) { const w = 4 - Math.abs(j); s += q * w; n += w; } } return s / n; });
    P.forEach((p, i) => p.y = Hs[i]);
    // (29 Dec, Amlan: "at turnings the view passes through pillars and doors") keep the eye clear of everything: at knee, waist and
    // eye height, look round in 24 directions; anything nearer than CLR pushes the point away; then smooth, and again, a few times
    const CLR = 0.9, dirs = Array.from({ length: 24 }, (_, i) => new THREE.Vector3(Math.cos(i * Math.PI / 12), 0, Math.sin(i * Math.PI / 12))), o = new THREE.Vector3();
    const dense = []; for (let i = 0; i < P.length - 1; i++) { const n = Math.max(1, Math.round(P[i].distanceTo(P[i + 1]) / 0.5)); for (let k = 0; k < n; k++) dense.push(P[i].clone().lerp(P[i + 1], k / n)); } dense.push(P[P.length - 1].clone());
    const fixedEnd = 6;   // the last few metres stay square on the doors
    // the Garuda stambha: the path passes beside it, never through it (from inside a pillar the rays see nothing to push away from)
    for (const p of dense) { const dx = p.x - 8.85, dz = p.z, r = Math.hypot(dx, dz), R = 1.9; if (r < R) { const k = r < 1e-3 ? 0 : R / r; if (k) { p.x = 8.85 + dx * k; p.z = dz * k; } else p.z = R; } }
    let moved = 0;
    for (let it = 0; it < 7; it++) {
      for (let i = 1; i < dense.length - fixedEnd; i++) { const p = dense[i], push = new THREE.Vector3();
        for (const h of [0.55, 1.1, 1.6]) for (const d of dirs) { const r = FP.hitAt(o.set(p.x, p.y + h, p.z), d, CLR); if (r !== null) push.addScaledVector(d, -(CLR - r)); }
        push.y = 0; { const tg = dense[i + 1].clone().sub(dense[i - 1]); tg.y = 0; tg.normalize(); push.addScaledVector(tg, -push.dot(tg)); }   // sideways only: a step's riser ahead is not a pillar
        if (push.lengthSq() > 1e-6) { push.clampLength(0, 0.35); p.add(push); moved++; } }
      // smooth sideways, so a push becomes a gentle swing round the pillar, not a kink
      const c = dense.map(p => p.clone()); for (let i = 2; i < dense.length - fixedEnd; i++) { const a = c[i - 2], b = c[i - 1], d = c[i + 1], e = c[i + 2]; if (!e) continue; dense[i].x = (a.x + 2 * b.x + 3 * c[i].x + 2 * d.x + e.x) / 9; dense[i].z = (a.z + 2 * b.z + 3 * c[i].z + 2 * d.z + e.z) / 9; }
    }
    window.__clearMoved = moved;
    const curve = new THREE.CatmullRomCurve3(dense, false, 'centripetal');
    // how sharply the path turns at each half metre (radians over the next and last three metres)
    const L = curve.getLength(), turn = []; for (let s = 0; s <= L; s += 0.5) { const t0 = curve.getTangentAt(Math.max(0, s - 3) / L), t1 = curve.getTangentAt(Math.min(L, s + 3) / L); turn.push(Math.acos(THREE.MathUtils.clamp(t0.x * t1.x + t0.z * t1.z, -1, 1) / Math.max(1e-6, Math.hypot(t0.x, t0.z) * Math.hypot(t1.x, t1.z)))); }
    window.__bakeOut = { stopX, pts: dense.map(p => [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)]) };
    return { curve, L, stopX, turn };
  }

  // ---- what you see: a black veil, the title, the prompts (on a screen as page elements; in a headset, in the world) ----
  const veilU = { uFade: { value: 1 }, uVig: { value: 0 } };
  const veil = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 16), new THREE.ShaderMaterial({ uniforms: veilU, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vP; uniform float uFade, uVig; void main(){ float a = acos(clamp(-normalize(vP).z, -1.0, 1.0)); float v = smoothstep(0.42, 0.95, a) * uVig; gl_FragColor = vec4(0.0, 0.0, 0.0, clamp(max(uFade, v), 0.0, 1.0)); }' }));
  veil.renderOrder = 1e4; veil.frustumCulled = false; veil.visible = false;
  veil.onBeforeRender = (r, s, cam) => { veil.matrixWorld.copy(cam.matrixWorld); };   // sits on each eye, this frame's pose
  scene.add(veil);
  const card = (() => {   // the title, for the headset
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 360; const g = cv.getContext('2d');
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(40,20,0,.7)'; g.shadowBlur = 18;
    g.font = '600 120px Georgia, serif'; g.fillText('Shree Mandira', 512, 170); g.font = '400 64px Georgia, serif'; g.fillText('Puri', 512, 270);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.91), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, opacity: 0, toneMapped: false }));
    m.renderOrder = 1e4 + 1; m.visible = false; return m; })();
  const rig = new THREE.Group(); scene.add(rig); rig.add(card); card.position.set(0, 1.55, -4.5);
  const eyeW = new THREE.Vector3();

  // ---- placing the eye: on a screen the camera itself; in a headset the floor under you, facing the temple ----
  function putEye(p, yaw, pitch, fov) {
    if (XR()) { rig.position.set(p.x, p.y - 1.6, p.z); rig.rotation.set(0, Math.PI / 2, 0); eyeW.copy(p); window.__eyeW = eyeW; return; }
    window.__eyeW = null;
    // (29 Dec, Amlan) look around all the way: the mouse, a drag or the right thumb turn your head on top of the path's heading
    if (S.look) { yaw += FP.yaw; pitch = THREE.MathUtils.clamp(pitch + FP.pitch, -1.45, 1.45); }
    camera.position.copy(p); camera.rotation.set(pitch, yaw, 0, 'YXZ');
    if (fov && Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
  const css = (id, k, v) => { const e = $(id); if (e) e.style[k] = v; };
  const show = (id, on) => { const e = $(id); if (e) e.classList.toggle('on', on); };

  function title(t) { const ti = t < 2.5 ? 0 : t < 3.5 ? smooth(t - 2.5) : t < 5.5 ? 1 : 1 - smooth(t - 5.5);
    css('jtitle', 'opacity', ti); card.visible = XR() && ti > 0; card.material.opacity = ti; }
  function begin() {
    S.k = keys(); const [a, b, c] = S.k;
    const [ax, ay] = window.__aruna || [123.6, 0];   // (29 Dec, Amlan) not through the Aruna stambha: down past its left side, onto the ground, then to the start
    const fl = c.floor + 1.6;
    S.curve = new THREE.CatmullRomCurve3([new THREE.Vector3(...a.p), new THREE.Vector3(...b.p), new THREE.Vector3(ax + 14, 6.5, -ay + 5.2), new THREE.Vector3(ax + 5, fl + 0.5, -ay + 4.7), new THREE.Vector3(LAND[0], fl, -LAND[1])], false, 'centripetal');
    S.flyL = S.curve.getLength();
    { // where key frame 2 falls along the flight, by length
      const n = 200; let best = 0, bd = 1e9; const v2 = new THREE.Vector3(...b.p); for (let i = 0; i <= n; i++) { const d = S.curve.getPointAt(i / n).distanceTo(v2); if (d < bd) { bd = d; best = i / n; } } S.u2 = best; }
    S.path = getPath(c);
    S.phase = 'intro'; S.t0 = performance.now() / 1000; FP.set(FP.pos.x, FP.pos.y, FP.pos.z, 0, 0); S.look = true;
    $('jstart').classList.add('gone'); show('jskip', true); show('jctl', true); document.body.classList.add('journey');
  }
  // skip: straight to the shut door
  function skip() {
    if (!['intro', 'fly', 'hold', 'glide'].includes(S.phase)) return;
    S.phase = 'skipping'; S.t0 = performance.now() / 1000; show('jskip', false);
  }
  // (29 Dec, Amlan) at the shut doors the visitor takes over: walks up to them, knocks, goes in and wanders as they like
  function atDoor() { show('jskip', false); release(); }
  const DOOR = { x: -27.4, z: 0 };
  const nearDoor = () => { const e = XR() ? (window.__eyeW || rig.position) : camera.position, A = window.__garbhaAt; const dx = e.x - (A ? A.front : DOOR.x); return dx > -0.5 && dx < 3.6 && Math.abs(e.z) < 2.2; };
  function knock() {
    if (S.phase !== 'free' || S.knocked || !nearDoor()) return; const G = window.__garbha; if (!G || !G.doors) return;
    const d = G.doors.doors[0]; if (!G.doors.knock(d, performance.now() / 1000)) return;
    S.knocked = true; show('jprompt', false);
  }
  // the prompts while the doors are shut
  function prompts() {
    if (S.phase !== 'free' || S.knocked) return;
    if (!window.__garbha) { if (S.nearShown !== 'wait') { S.nearShown = 'wait'; $('jprompt').textContent = 'The sanctum is still opening…'; show('jprompt', true); } return; }
    if (S.nearShown === 'wait') S.nearShown = null;
    const n = nearDoor(); if (n !== S.nearShown) { S.nearShown = n; show('jprompt', n); if (n) show('jfree', false); }
    if (n) $('jprompt').textContent = XR() ? 'Press the trigger to knock' : (MOBILE ? 'Tap to knock' : 'Click, or press Enter, to knock');
  }
  function release() {
    S.phase = 'free'; S.knocked = false; S.nearShown = null; window.__mbCap = 1; veilU.uVig.value = 0; veil.visible = XR(); veilU.uFade.value = 0;
    const p = camera.position; S.look = false; if (!XR()) FP.set(p.x, p.y - 1.6, p.z, camera.rotation.y, camera.rotation.x); else FP.set(rig.position.x, rig.position.y, rig.position.z, Math.PI / 2, 0);
    document.body.classList.remove('journey'); document.body.classList.add('free');
    $('jfree').textContent = XR() ? 'Walk up to the door with the left stick, and knock' : (MOBILE ? 'Walk up to the door, and knock' : 'Walk up to the door with W A S D or the arrows, and knock');
    show('jfree', true); clearTimeout(S.ft); S.ft = setTimeout(() => show('jfree', false), 8000);
  }
  // restart: doors shut, music off, back to the black and key frame 1
  function restart() {
    const G = window.__garbha; if (G && G.doors) G.doors.close(G.doors.doors[0]);
    if (document.pointerLockElement) document.exitPointerLock();
    document.body.classList.remove('free'); show('jprompt', false); show('jfree', false); S.knocked = false; S.jumped = false;
    css('jblack', 'opacity', 1); veilU.uFade.value = 1; begin();
  }

  function update(dt) {
    const now = performance.now() / 1000, t = now - S.t0;
    veil.visible = XR();
    if (S.phase === 'wait') { const k = S.k || keys(); putEye(new THREE.Vector3(...k[0].p), k[0].yaw, k[0].pitch, k[0].fov); return; }
    const [a, b, c] = S.k;
    if (S.phase === 'intro') {   // black, the temple fades in; the title in, two seconds, out
      const f = 1 - smooth(t / 2.5); css('jblack', 'opacity', f); veilU.uFade.value = f;
      // (29 Dec, Amlan) the temple first; then the title fades in, stays two seconds, and the flight starts as it fades out
      title(t); if (XR()) { card.position.set(0, 1.55, -4.5); }
      putEye(new THREE.Vector3(...a.p), a.yaw, a.pitch, a.fov);
      if (t > 5.5) { S.phase = 'fly'; S.t0 = now; }
      return;
    }
    if (S.phase === 'fly') {   // one slow flight through key frames 2 and 3, easing out of 1 and into 3
      title(5.5 + t);
      const D = XR() ? 30 : 22, vEnd = XR() ? VW_XR : VW, m = Math.min(2.5, vEnd * D / S.flyL), tau = Math.min(1, t / D);
      const u = Math.min(1, (-2 * tau ** 3 + 3 * tau * tau) + (tau ** 3 - tau * tau) * m);   // starts from rest, ends moving at walking pace
      window.__mbCap = 0.3; veilU.uVig.value = XR() ? 0.85 * Math.sin(Math.PI * Math.min(1, t / D)) : 0;
      const p = S.curve.getPointAt(u);
      S.yaw = herm(a.yaw, b.yaw, c.yaw, u, S.u2); S.pitch = herm(a.pitch, b.pitch, c.pitch, u, S.u2); const fov = herm(a.fov, b.fov, c.fov, u, S.u2);
      putEye(p, S.yaw, S.pitch, fov);
      if (t >= D) { S.phase = 'glide'; S.t0 = now - 10; S.s = 0; S.v = vEnd; }   // no stop: the walk takes over at the same pace
      return;
    }
    if (S.phase === 'hold') { putEye(new THREE.Vector3(...c.p), c.yaw, c.pitch, c.fov); S.yaw = c.yaw; S.pitch = c.pitch; S.s = 0; S.v = 0; if (t > 1.2) { S.phase = 'glide'; S.t0 = now; } return; }
    if (S.phase === 'glide') {   // along the green path, at a slow walk, gathering speed from rest and settling before the door
      const P = S.path, VMAX = XR() ? VW_XR : VW, left = P.L - S.s;   // (29 Dec, Amlan) a brisk walk, about a minute from the Simhadwara to the doors
      const here = P.curve.getPointAt(Math.min(1, (S.s + 3) / P.L));   // a few steps ahead, so the slowing starts before the door
      const inHall = smooth((24 - here.x) / 5), dG = Math.hypot(here.x - 8.85, here.z);   // the Nata Mandapa's east wall; the Garuda stambha
      const pace = (1 - 0.2 * inHall) * (0.55 + 0.45 * smooth((dG - 3) / 9));   // (29 Dec) halls only a little slower; the Garuda stambha still eased   // (29 Dec, Amlan) less speed in the halls, slowest by the Garuda stambha
      const tw = P.turn[Math.min(P.turn.length - 1, Math.round((S.s + 2) / 0.5))] || 0, paceT = 1 - 0.35 * smooth(tw / 1.1);   // and slower round the turns
      const want = VMAX * Math.min(smooth(t / 3.5) + 0.04, Math.max(0.45, pace * paceT), Math.max(0.05, Math.sqrt(Math.max(0, left) / 6)));
      S.v += (Math.min(VMAX, want) - S.v) * Math.min(1, dt * 1.2);   // eased in and out
      S.s = Math.min(P.L, S.s + S.v * dt);
      window.__mbCap = 0.5; veilU.uVig.value = XR() ? THREE.MathUtils.clamp(S.v / VMAX, 0, 1) * 0.6 : 0;
      const u = S.s / P.L, p = P.curve.getPointAt(u), ahead = P.curve.getPointAt(Math.min(1, u + 4 / P.L));
      let yw = Math.atan2(-(ahead.x - p.x), -(ahead.z - p.z)); const near = smooth(1 - left / 9); yw = lerpAng(yw, Math.PI / 2, near);
      if (left < 0.6 || !isFinite(yw)) yw = lerpAng(S.yaw, Math.PI / 2, 1);
      S.yaw = lerpAng(S.yaw, yw, Math.min(1, dt * 1.4));
      S.pitch += ((-0.035 + 0.075 * near) - S.pitch) * Math.min(1, dt * 1.2);
      putEye(new THREE.Vector3(p.x, p.y + 1.6, p.z), S.yaw, S.pitch, c.fov);
      if (left < 0.01) atDoor();
      return;
    }
    if (S.phase === 'skipping') {   // a quick dip to black, and you are at the door
      const f = t < 0.6 ? smooth(t / 0.6) : 1 - smooth((t - 0.9) / 0.8); css('jblack', 'opacity', f); veilU.uFade.value = f; css('jtitle', 'opacity', 0); card.visible = false;
      if (t >= 0.6 && !S.jumped) { S.jumped = true; S.s = S.path.L; const p = S.path.curve.getPointAt(1); S.yaw = Math.PI / 2; S.pitch = 0.04; putEye(new THREE.Vector3(p.x, p.y + 1.6, p.z), S.yaw, S.pitch, c.fov); S.doorP = p; }
      if (t > 1.7) { S.jumped = false; css('jblack', 'opacity', 0); veilU.uFade.value = 0; atDoor(); }
      return;
    }
  }

  // ---- free roam in a headset: the left stick walks where you look, the right stick turns you in steps ----
  let snapReady = true;
  function xrFree(dt) {
    const s = renderer.xr.getSession(); if (!s) return;
    let mx = 0, my = 0, tx = 0;
    for (const src of s.inputSources) { const gp = src.gamepad; if (!gp || gp.axes.length < 4) continue;
      if (src.handedness === 'left') { mx = gp.axes[2]; my = gp.axes[3]; } else if (src.handedness === 'right') tx = gp.axes[2]; }
    const head = renderer.xr.getCamera(); const q = new THREE.Vector3(); head.getWorldDirection(q);
    FP.yaw = Math.atan2(-q.x, -q.z);
    FP.stick.x = Math.abs(mx) > 0.15 ? mx * 0.7 : 0; FP.stick.y = Math.abs(my) > 0.15 ? my * 0.7 : 0; FP.stick.run = false;
    fpUpdate(dt);
    rig.position.copy(FP.pos);
    veilU.uVig.value += ((Math.hypot(FP.stick.x, FP.stick.y) > 0 ? 0.55 : 0) - veilU.uVig.value) * Math.min(1, dt * 6);
    if (Math.abs(tx) > 0.7 && snapReady) { snapReady = false; rig.rotation.y -= Math.sign(tx) * Math.PI / 6; } else if (Math.abs(tx) < 0.3) snapReady = true;
    head.getWorldPosition(eyeW); window.__eyeW = eyeW;
  }

  // the journey takes over the walking while it runs
  const fpUpdate = FP.update;
  FP.update = dt => { if (S.phase === 'free') { prompts(); if (XR()) xrFree(dt); else { window.__eyeW = null; fpUpdate(dt); } } else update(Math.min(dt, 0.25)); };   // real time: a slow frame no longer slows the glide

  // ---- the headset ----
  renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
  try { renderer.xr.setFramebufferScaleFactor(window.__lite ? 0.7 : MOBILE ? 0.7 : 0.85); } catch (e) {}
  // on a headset's own browser, while the black start screen is up, draw two frames a second, not seventy: the building stays responsive
  window.__liteSkip = now => { if (S.phase !== 'wait' || renderer.xr.isPresenting) return false; if (now - (S.lastDraw || 0) < 500) return true; S.lastDraw = now; return false; };
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); note('the graphics memory ran out (WebGL context lost)'); }, false);
  renderer.xr.addEventListener('sessionstart', () => {
    try { renderer.xr.setFoveation(1); } catch (e) {}
    { const m = window.__skyMatRef && window.__skyMatRef(); if (m) { m.toneMapped = true; m.needsUpdate = true; } }
    rig.add(camera); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
    const s = renderer.xr.getSession();
    s.addEventListener('selectstart', () => { if (S.phase !== 'wait') knock(); });
  });
  renderer.xr.addEventListener('sessionend', () => {
    const p = window.__eyeW ? window.__eyeW.clone() : rig.position.clone().add(new THREE.Vector3(0, 1.6, 0));
    { const m = window.__skyMatRef && window.__skyMatRef(); if (m && !window.__lite) { m.toneMapped = false; m.needsUpdate = true; } }
    scene.add(camera); window.__eyeW = null; veil.visible = false; camera.position.copy(p); camera.rotation.set(0, S.phase === 'free' ? FP.yaw : S.yaw, 0, 'YXZ');
    if (S.phase === 'free') FP.set(p.x, p.y - 1.6, p.z, FP.yaw, 0);
  });
  async function enterVR() {
    try { const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] }); await renderer.xr.setSession(s); begin(); }
    catch (e) { console.warn('xr', e); begin(); }
  }

  // ---- buttons and clicks ----
  $('jgo').onclick = e => { e.stopPropagation(); try { navigator.vibrate && navigator.vibrate(18); } catch (er) {} e.currentTarget.classList.add('pressed'); begin(); };
  $('jvr').onclick = e => { e.stopPropagation(); enterVR(); };
  $('jskip').onclick = e => { e.stopPropagation(); skip(); e.target.blur(); };
  $('jmute').onclick = e => { e.stopPropagation(); const m = window.__muted = !window.__muted; e.currentTarget.classList.toggle('on', m); e.currentTarget.title = m ? 'Sound on' : 'Mute';
    if (window.__music) window.__music.muted = m; if (window.__AC) { if (m) window.__AC.suspend(); else window.__AC.resume(); } e.currentTarget.blur(); };
  $('jrestart').onclick = e => { e.stopPropagation(); restart(); e.currentTarget.blur(); };
  const fsEl = document.documentElement; if (!fsEl.requestFullscreen) $('jfs').hidden = true;
  $('jfs').onclick = e => { e.stopPropagation(); if (document.fullscreenElement) document.exitFullscreen(); else fsEl.requestFullscreen().catch(() => {}); e.currentTarget.blur(); };
  renderer.domElement.addEventListener('pointerdown', () => knock());
  addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'KeyK') knock(); if (e.code === 'Escape' && ['intro', 'fly', 'hold', 'glide'].includes(S.phase)) skip(); });
  if (navigator.xr && navigator.xr.isSessionSupported) navigator.xr.isSessionSupported('immersive-vr').then(ok => { if (ok) $('jvr').hidden = false; }).catch(() => {});

  // ready when the temple, the vimana and the sanctum (doors shut) are built and their shaders made
  // (29 Dec, "stuck here") Begin no longer waits for ever: the sanctum gets up to 15 s once the temple is up, and if it is still on its
  // way it finishes loading during the flight; the stage is shown under the dots, and any error is written there too
  const T0 = performance.now(); let tBase = 0;
  const errs = []; const note = m => { errs.push(m); const e = $('jstage'); if (e) e.textContent = 'Problem: ' + m.slice(0, 140); };
  addEventListener('error', e => note(String(e.message || e))); addEventListener('unhandledrejection', e => note(String(e.reason && e.reason.message || e.reason)));
  const stage = () => !window.__ready ? 'Building the temple' : !window.__fpReady ? 'Laying the paths' : !window.__vimanaReady ? 'Carving the vimana' : !(window.__garbhaReady || window.__garbhaError) ? 'Opening the sanctum' : 'Ready';
  const iv = setInterval(() => {
    const st = $('jstage'); if (st && !errs.length) st.textContent = stage() + '…';
    const base = window.__ready && window.__fpReady; if (base && !tBase) tBase = performance.now();
    const el = (performance.now() - tBase) / 1000, sanct = window.__garbhaReady || window.__garbhaError;
    if (!(base && (window.__vimanaReady || el > 30) && (sanct || el > 15))) return;
    clearInterval(iv); renderer.shadowMap.needsUpdate = true;
    S.k = keys();
    setTimeout(() => { $('jload').hidden = true; $('jbtns').hidden = false; window.__journeyReady = true; }, 600);
  }, 250);
  return { S, begin, skip, knock, release, restart, get rig() { return rig; } };
})();
window.__journey = J;
