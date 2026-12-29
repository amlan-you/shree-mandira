/* ---------- Explore Sri Mandir: walk the complex at eye level, like a game ----------
   WASD or arrows to move, mouse to look (click to lock the pointer), Shift to run, Space to jump; on phones a stick on the left to walk
   and a drag on the right to look. Collisions use a bounding-volume tree over every built surface, so you climb steps, stop at walls
   and fall off edges. A list of places takes you straight to the main spots. */
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;
const FP = (() => {
  const EYE = 1.6, R = 0.32, WALK = 6.4, GRAV = 13, JUMP = 4.6, STEP = 0.55;
  const P = {
    simha:  { name: 'Simhadwara', x: 121, y: -2, yaw: Math.PI / 2 },
    queue:  { name: 'Start of the queue', x: QUEUE.toPlan(QUEUE.len + 3, 0)[0], y: QUEUE.toPlan(QUEUE.len + 3, 0)[1], yaw: Math.PI - Math.atan2(QUEUE.d[0], QUEUE.d[1]) },
    north:  { name: 'North gate', x: 15, y: 105, yaw: Math.PI },
    south:  { name: 'South gate', x: -1.5, y: -104.5, yaw: 0 },
    west:   { name: 'West gate', x: -108, y: 3, yaw: -Math.PI / 2 },
    step15: { name: '15th step', x: BAISI.x1 + BAISI.step * 0.5, y: 0, yaw: Math.PI / 2 },
    nata:   { name: 'Nata Mandapa door', x: 11.5, y: 21, yaw: Math.PI },
    jaga:   { name: 'Jagamohana', x: -12.5, y: 0, yaw: Math.PI / 2, h: INNER + 4 },   // inside, facing the Kala Hata dwara and the deities
  };
  const pos = new THREE.Vector3(), vel = new THREE.Vector3();
  let yaw = 0, pitch = 0, onGround = false, ready = false;
  const keys = new Set(), stick = { x: 0, y: 0 }, solids = [];
  const rc = new THREE.Raycaster(); rc.firstHitOnly = true;
  const DOWN = new THREE.Vector3(0, -1, 0), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  // the things you can stand on and bump into: every built mesh, plus a collision-only copy of the town's instanced houses and posts
  function prepare() {
    const inst = [];
    scene.traverse(o => {
      if (!o.isMesh || !o.visible || o.userData.noGround || o.userData.tree || o.isSkinnedMesh) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m.transparent || m.alphaTest > 0) return;
      if (!o.geometry.attributes.position) return;
      if (o.isInstancedMesh) { inst.push(o); return; }
      o.geometry.computeBoundsTree({ maxLeafTris: 8 }); solids.push(o);
    });
    // instanced pieces (houses, lamps, kerbs): baked once into one invisible mesh, near the temple only
    const arr = [], m4 = new THREE.Matrix4(), v = new THREE.Vector3(), mp = new THREE.Vector3();
    for (const im of inst) {
      const g = im.geometry.index ? im.geometry.toNonIndexed() : im.geometry, p = g.attributes.position; if (p.count > 3000) continue;
      for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m4); m4.premultiply(im.matrixWorld); mp.setFromMatrixPosition(m4); if (Math.hypot(mp.x, mp.z) > 420) continue;
        for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(m4); arr.push(v.x, v.y, v.z); } }
      if (arr.length > 9e6) break;
    }
    if (arr.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeBoundsTree({ maxLeafTris: 8 });
      const ghost = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); ghost.visible = false; ghost.updateMatrixWorld(); solids.push(ghost); }
    ready = true;
  }
  const floorAt = (x, yTop, z, far = 60) => { rc.set(tmp.set(x, yTop, z), DOWN); rc.far = far; const h = rc.intersectObjects(solids, false)[0]; return h ? h.point.y : null; };
  function place(k) {
    const p = P[k]; if (!p) return; const x = p.x, z = -p.y;
    if (fly) setFly(false);
    // h: look down from under a roof, for the places indoors
    const f = floorAt(x, p.h ?? 60, z, 80); pos.set(x, f === null ? 0 : f, z); vel.set(0, 0, 0); yaw = p.yaw; pitch = -0.04;
    document.querySelectorAll('[data-place]').forEach(b => b.classList.toggle('on', b.dataset.place === k));
  }
  // slide along walls: rays at knee, waist and head height in the direction of travel
  function collide(move) {
    for (let it = 0; it < 3; it++) {
      const L = Math.hypot(move.x, move.z); if (L < 1e-5) return move;
      const dir = tmp2.set(move.x / L, 0, move.z / L); let hit = null;
      for (const h of [STEP + 0.05, 1.05, EYE - 0.05]) {
        rc.set(tmp.set(pos.x, pos.y + h, pos.z), dir); rc.far = L + R; const q = rc.intersectObjects(solids, false)[0];
        if (q && (!hit || q.distance < hit.distance)) hit = q;
      }
      if (!hit || !hit.face) return move;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); n.y = 0; if (n.lengthSq() < 1e-4) return move; n.normalize();
      if (n.dot(dir) > 0) n.negate();
      const into = move.x * n.x + move.z * n.z;   // take away the part that heads into the wall; what is left slides along it
      move.x -= n.x * into; move.z -= n.z * into;
    }
    return move;
  }
  // fly mode (F, or the Fly button): no gravity, no walls; W/S along the view, Space or E up, C or Q down, Shift 2x faster.
  // Turning it on lifts you 40 m at once so you can look over the whole complex; turning it off drops you to whatever is below
  let fly = false; const FLY = WALK * 3;
  let nudge = 0;   // metres still to go from a two-finger spread (forward) or pinch (back), taken a little each frame
  function setFly(on) { fly = on; document.body.classList.toggle('flying', on); const b = document.getElementById('flyBtn'); if (b) b.classList.toggle('on', on);
    if (on) { vel.y = 0; onGround = false; if (pos.y < 30) pos.y += 40; } else { vel.y = 0; } }
  function update(dt) {
    if (!ready) return;
    dt = Math.min(dt, 0.05);
    if (fly) {
      let f = 0, s = 0, u = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
      if (keys.has('Space') || keys.has('KeyE')) u += 1; if (keys.has('KeyC') || keys.has('KeyQ')) u -= 1;
      f += -stick.y; s += stick.x;
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.run, sp = FLY * (run ? 2 : 1);
      const cp = Math.cos(pitch), fwd = new THREE.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp), side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const mv = fwd.multiplyScalar(f).add(side.multiplyScalar(s)).add(new THREE.Vector3(0, u, 0)); if (mv.lengthSq() > 1) mv.normalize();
      pos.addScaledVector(mv, sp * dt);
      if (nudge) { const k = THREE.MathUtils.clamp(nudge, -FLY * 2 * dt, FLY * 2 * dt); pos.addScaledVector(fwd.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp), k * 2); nudge -= k; }
      const g = floorAt(pos.x, pos.y + 1, pos.z, 500); if (g !== null && pos.y < g + 0.2) pos.y = g + 0.2;   // never below the ground or a roof
      pos.y = Math.min(pos.y, 400);
      camera.position.set(pos.x, pos.y + EYE, pos.z); camera.rotation.set(pitch, yaw, 0, 'YXZ'); return;
    }
    let f = 0, s = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) s += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) s -= 1;
    f += -stick.y; s += stick.x;
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.run, sp = WALK * (run ? 2 : 1), mag = Math.min(1, Math.hypot(f, s));
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), sx = Math.cos(yaw), sz = -Math.sin(yaw);
    const move = new THREE.Vector3((fx * f + sx * s), 0, (fz * f + sz * s)); if (move.lengthSq() > 0) move.normalize().multiplyScalar(sp * mag * dt);
    if (nudge) { const k = THREE.MathUtils.clamp(nudge, -WALK * 2 * dt, WALK * 2 * dt); move.x += fx * k; move.z += fz * k; nudge -= k; }
    collide(move); pos.x += move.x; pos.z += move.z;
    // ground: look down from just above a step's height; step up onto anything lower than that, otherwise fall
    const g = floorAt(pos.x, pos.y + STEP + 0.3, pos.z);
    vel.y -= GRAV * dt; let ny = pos.y + vel.y * dt;
    if (g !== null && ny <= g + 0.001) { if (g - pos.y <= STEP + 0.3) { ny = g; vel.y = 0; onGround = true; } }
    else if (g !== null && onGround && vel.y <= 0 && pos.y - g < 0.35) { ny = g; vel.y = 0; }   // walking down steps: stay on them
    else onGround = false;
    if (g === null && ny < -20) { place('simha'); return; }
    pos.y = ny;
    camera.position.set(pos.x, pos.y + EYE, pos.z); camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }
  function jump() { if (onGround) { vel.y = JUMP; onGround = false; } }

  // input
  const cv = renderer.domElement; let lockable = !MOBILE && 'requestPointerLock' in cv;
  const tryLock = () => { if (!lockable) return; try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => { lockable = false; }); } catch (e) { lockable = false; } };
  document.addEventListener('pointerlockerror', () => { lockable = false; });   // inside a frame that forbids it: drag to look instead
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); keys.add(e.code); if (e.code === 'Space' && !e.repeat && !fly) jump(); if (e.code === 'KeyF' && !e.repeat) setFly(!fly); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const look = (dx, dy, k) => { yaw -= dx * k; pitch = THREE.MathUtils.clamp(pitch - dy * k, -1.45, 1.45); };
  let drag = null;
  cv.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY }; if (lockable && document.pointerLockElement !== cv) tryLock(); });
  addEventListener('mouseup', () => drag = null);
  addEventListener('mousemove', e => { if (document.pointerLockElement === cv) look(e.movementX, e.movementY, 0.0022); else if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, 0.004); drag = { x: e.clientX, y: e.clientY }; } });
  document.addEventListener('pointerlockchange', () => document.body.classList.toggle('locked', document.pointerLockElement === cv));
  // touch: left third is a walking stick, the rest drags the view; two fingers spread apart to go forward, pinch together to go back
  const pad = document.getElementById('pad'), knob = document.getElementById('knob'); let stickId = null, lookId = null, st0 = null, lk = null, pin = null, tp = {};
  const spread = () => Math.hypot(tp[pin.a].x - tp[pin.b].x, tp[pin.a].y - tp[pin.b].y);
  cv.addEventListener('touchstart', e => { for (const t of e.changedTouches) {
    tp[t.identifier] = { x: t.clientX, y: t.clientY };
    if (lookId !== null && !pin && t.identifier !== stickId && stickId === null) { pin = { a: lookId, b: t.identifier }; lookId = null; pin.d = spread(); continue; }
    if (t.clientX < innerWidth * 0.38 && stickId === null) { stickId = t.identifier; st0 = { x: t.clientX, y: t.clientY }; pad.style.left = (t.clientX - 60) + 'px'; pad.style.top = (t.clientY - 60) + 'px'; pad.hidden = false; }
    else if (lookId === null) { lookId = t.identifier; lk = { x: t.clientX, y: t.clientY }; } } e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchmove', e => { for (const t of e.changedTouches) {
    tp[t.identifier] = { x: t.clientX, y: t.clientY };
    if (pin && (t.identifier === pin.a || t.identifier === pin.b)) { const d = spread(); nudge += (d - pin.d) * 0.04; pin.d = d; continue; }
    if (t.identifier === stickId) { let dx = (t.clientX - st0.x) / 50, dy = (t.clientY - st0.y) / 50; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } stick.x = dx; stick.y = dy; stick.run = m > 1.6; knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`; }
    if (t.identifier === lookId) { look(t.clientX - lk.x, t.clientY - lk.y, 0.005); lk = { x: t.clientX, y: t.clientY }; } } e.preventDefault(); }, { passive: false });
  const endT = e => { for (const t of e.changedTouches) { if (t.identifier === stickId) { stickId = null; stick.x = stick.y = 0; stick.run = false; pad.hidden = true; knob.style.transform = ''; } if (t.identifier === lookId) lookId = null; if (pin && (t.identifier === pin.a || t.identifier === pin.b)) pin = null; delete tp[t.identifier]; } };
  cv.addEventListener('touchend', endT); cv.addEventListener('touchcancel', endT);
  setTimeout(() => { const m = document.getElementById('mhelp'); if (m) m.style.opacity = 0; }, 14000);
  document.getElementById('jumpBtn').onclick = () => fly ? null : jump();
  { const b = document.getElementById('flyBtn'); if (b) b.onclick = () => { setFly(!fly); b.blur(); }; }
  document.querySelectorAll('[data-place]').forEach(b => b.onclick = () => { place(b.dataset.place); b.blur(); });
  // things built later (the sanctum's set): make them solid too
  function addSolids(list) { for (const o of list) { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position) continue; o.updateMatrixWorld(true); o.geometry.computeBoundsTree({ maxLeafTris: 8 }); solids.push(o); } }
  // (29 Dec) for the darshan journey: put the visitor down at a spot, read the floor, steer from a headset
  function set(x, y, z, yw, pt = 0) { if (fly) setFly(false); pos.set(x, y, z); vel.set(0, 0, 0); yaw = yw; pitch = pt; onGround = true; }
  const hitAt = (o, d, far) => { rc.set(o, d); rc.far = far; const h = rc.intersectObjects(solids, false)[0]; return h ? h.distance : null; };   // for the journey's path: how far to the nearest wall
  return { hitAt, prepare, place, update, P, get pos() { return pos; }, keys, look, jump, setFly, get fly() { return fly; }, addSolids, set, floorAt, stick, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, get pitch() { return pitch; } };
})();
window.__fp = FP;
controls.enabled = false;
camera.near = 0.1;
const fitFP = () => { camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 78 : 66; camera.updateProjectionMatrix(); };
fitFP(); addEventListener('resize', fitFP);
labelLayer.hidden = true;
setTimeout(() => {
  FP.prepare(); FP.place('simha');
  document.getElementById('loading').style.display = 'none'; window.__fpReady = true;
}, 30);
