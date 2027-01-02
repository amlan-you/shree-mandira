// Walking up to the Kala Hata dwara and knocking: first-person walking on desktop and phone, and WebXR for a headset.
// The visitor starts a few feet outside the front doors, facing them; a knock opens them onto the darshan.
import * as THREE from 'three';
import { loadHands } from '../hands/hands.js?v=6';
import { audio } from './doors.js?v=18';

export function setupNav({ renderer, scene, camera, controls, room, D, floorY = 0, extraBoxes = [], outside = null, hint, onMode }) {
  const EYE = 1.6, R = 0.28, SPEED = 1.5;
  const front = D.doors.find(d => d.name === 'front') || D.doors[0];
  // two places to begin: Garbhagriha, about 8 ft out from the doors; Nata Mandapa, about 16 m back on the same line
  const STARTS = { garbha: front.front(2.45), nata: front.front(16).addScaledVector(front.op.along, 0.8), hall: front.front(17.2) };   // Nata Mandapa: 0.8 m to the right, looking straight ahead: Balabhadra whole, half of Jagannath's face
  const start = STARTS.hall.clone();
  const yawTo = p => Math.atan2(-(front.op.c.x - p.x), -(front.op.c.z - p.z));   // facing the middle of the doorway
  const startYaw = Math.atan2(-front.op.out.x, -front.op.out.z) + Math.PI;
  let mode = 'orbit', yaw = startYaw, pitch = 0.04, glide = null, lookQ = null;   // lookQ: the phone viewer's head turn, when it drives the view
  const pos = start.clone();

  // ---- what blocks walking: the walls (at body height), the stone jambs and posts, the closed doors, the platform ----
  const B = [];
  for (const b of room.boxes) if (b[4] < 1.2) B.push({ x0: b[0], x1: b[1], z0: b[2], z1: b[3] });
  for (const b of extraBoxes) B.push(b);
  const tmp = new THREE.Box3();
  scene.updateMatrixWorld(true);
  for (const d of D.doors) for (const m of d.group.children) if (m.isMesh && m.geometry.type === 'BoxGeometry' && m.position.y > 0.1 && m.position.y < 3.5) {
    tmp.setFromObject(m); B.push({ x0: tmp.min.x, x1: tmp.max.x, z0: tmp.min.z, z1: tmp.max.z });
  }
  const doorBox = d => {                                              // the doorway itself, while its doors are shut
    const c = d.op.c, a = d.op.along, o = d.op.out, hw = d.clear / 2;
    const p1 = c.clone().addScaledVector(a, -hw).addScaledVector(o, -d.op.T - 0.05), p2 = c.clone().addScaledVector(a, hw).addScaledVector(o, 0.05);
    return { x0: Math.min(p1.x, p2.x), x1: Math.max(p1.x, p2.x), z0: Math.min(p1.z, p2.z), z1: Math.max(p1.z, p2.z) };
  };
  const blocked = p => {
    if (outside && outside(p)) return true;                           // the baked hall's own walls and pillars
    for (const b of B) if (p.x > b.x0 - R && p.x < b.x1 + R && p.z > b.z0 - R && p.z < b.z1 + R) return true;
    for (const d of D.doors) if (d.open < 0.6) { const b = doorBox(d); if (p.x > b.x0 - R && p.x < b.x1 + R && p.z > b.z0 - R && p.z < b.z1 + R) return true; }
    return false;
  };
  const tryMove = (p, dx, dz) => {                                    // move, sliding along whatever is in the way
    const q = new THREE.Vector3(p.x + dx, p.y, p.z + dz); if (!blocked(q)) { p.copy(q); return true; }
    q.set(p.x + dx, p.y, p.z); if (!blocked(q)) { p.copy(q); return true; }
    q.set(p.x, p.y, p.z + dz); if (!blocked(q)) { p.copy(q); return true; }
    return false;
  };

  // ---- pointing at things: the doors (to knock) and the floor (to walk there) ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
  function pick(origin, dir) {
    ray.set(origin, dir); ray.far = 60;
    const hits = ray.intersectObjects(D.knockables, false);
    const fp = new THREE.Vector3(); const hitF = ray.ray.intersectPlane(floorPlane, fp);
    const dk = hits.length ? hits[0] : null;
    if (dk && (!hitF || dk.distance < origin.distanceTo(fp))) return { door: dk.object.userData.door, point: dk.point, dist: dk.distance };
    if (hitF) return { floor: fp, dist: origin.distanceTo(fp) };
    return null;
  }
  let ride = null, quiet = false;
  const say = t => { if (quiet) t = ''; if (hint) { hint.textContent = t; hint.style.display = t && mode !== 'vr' && !lookQ ? '' : 'none'; } };
  const knock = d => { if (ride) return false; const ok = D.knock(d, performance.now() / 1000); if (ok) say(''); return ok; };
  function act(hit, eyePos) {
    if (!hit || ride) return;
    if (hit.door) {
      const flat = new THREE.Vector3(hit.point.x - eyePos.x, 0, hit.point.z - eyePos.z).length();
      if (mode === 'orbit' || flat < 2.3) knock(hit.door);
      else { glide = { to: hit.door.front(1.0), then: hit.door }; say(''); }      // walk up to the doors first
    } else if (hit.floor && mode === 'walk') glide = { to: hit.floor.clone() };
  }

  // ---- desktop and phone: drag to look, tap or click to walk or knock, W A S D or the arrow keys to walk ----
  const el = renderer.domElement, keys = {};
  let down = null;
  el.addEventListener('pointerdown', e => { audio(); if (lookQ) return; down = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false, id: e.pointerId }; });
  el.addEventListener('pointermove', e => {
    if (!down || mode !== 'walk' || lookQ) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) down.moved = true;
    if (down.moved) { yaw = down.yaw + dx * 0.004; pitch = THREE.MathUtils.clamp(down.pitch + dy * 0.003, -1.2, 1.2); }
  });
  el.addEventListener('pointerup', e => {
    if (!down || lookQ) { down = null; return; } const moved = down.moved || Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 6; down = null;
    if (moved || mode === 'vr') return;
    const r = el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    act(pick(camera.position.clone(), ray.ray.direction.clone()), camera.position);
  });
  addEventListener('keydown', e => { keys[e.code] = true; });
  addEventListener('keyup', e => { keys[e.code] = false; });

  function setMode(m) {
    mode = m; controls.enabled = m === 'orbit';
    camera.fov = m === 'walk' ? 62 : 35; camera.updateProjectionMatrix();
    if (m === 'walk') { pos.copy(start); yaw = startYaw; pitch = 0.04; glide = null;
      say(matchMedia('(pointer:coarse)').matches ? 'Tap the floor to walk, drag to look. Tap the doors to knock.' : 'Drag to look, W A S D or click the floor to walk. Click the doors to knock.'); }
    else say('');
    if (onMode) onMode(m);
  }

  // ---- WebXR ----
  renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor');
  renderer.xr.setFoveation(1);                                         // the headset draws the edges of the view at lower detail
  const dolly = new THREE.Group(); scene.add(dolly);
  // hands (31 Dec, Amlan): real ones, a man's or a woman's, chosen on the first screen; they bend with the visitor's own fingers. With controllers,
  // nothing is drawn. There is no pointer and no teleport: you walk with the left stick (or on foot) and knock by rapping on the doors, or by
  // pressing the trigger (or pinching) with your hand at the doors.
  const sets = {}; let kind = 'm', zone = null;
  function setHands(k) { kind = k; if (!sets[k]) sets[k] = loadHands(k === 'w' ? '_w' : '').then(h => { sets[k].h = h; for (const m of [h.left.mesh, h.right.mesh]) { scene.add(m); m.name = 'hand'; }
    for (const u of ['skin', 'nrm']) renderer.initTexture(h.mat.uniforms[u].value); renderer.compile(h.right.mesh, camera); return h; }).catch(e => { delete sets[k]; console.warn('hands', e); }); return sets[k]; }
  const light = { L: [new THREE.Vector3(), new THREE.Vector3()], C: [new THREE.Vector3(), new THREE.Vector3()], sky: new THREE.Vector3(), ground: new THREE.Vector3() }, lv = new THREE.Vector3();
  function lightHands(dt) {   // the light of the place you stand in, turning gently into the next
    const z = zone && zone(head); if (!z) return; const k = light.set ? 1 - Math.exp(-dt * 2.5) : 1; light.set = true;
    for (const i of [0, 1]) { light.L[i].lerp(lv.fromArray(z.L[i]), k); light.C[i].lerp(lv.fromArray(z.C[i]), k); } light.sky.lerp(lv.fromArray(z.sky), k); light.ground.lerp(lv.fromArray(z.ground), k);
    const h = sets[kind] && sets[kind].h; if (h) for (const i of [0, 1]) { h.light.L.value[i].copy(light.L[i]); h.light.C.value[i].copy(light.C[i]); } if (h) { h.light.sky.value.copy(light.sky); h.light.ground.value.copy(light.ground); }
  }
  function drawHands(dt) {
    const now = performance.now() / 1000, set = sets[kind] && sets[kind].h; for (const k in sets) if (sets[k].h && k !== kind) sets[k].h.left.mesh.visible = sets[k].h.right.mesh.visible = false;
    if (!set) return; const near = camera.near < 0.2; dolly.updateMatrixWorld(true); camera.getWorldPosition(head); lightHands(dt);   // in the flight the view starts half a metre out: hands would be cut open
    for (const s of ['left', 'right']) { const st = ctrls.find(c => c.src && c.src.hand && c.src.handedness === s); const on = set[s].follow(near && st ? st.hand : null, now); if (!near) set[s].mesh.visible = false; }
  }
  const nearDoor = p => {                                               // a closed door whose face is within 0.5 m of p
    for (const d of D.doors) {
      if (d.target > 0 || d.knockAt >= 0) continue;
      const rel = p.clone().sub(d.op.c), out = rel.dot(d.op.out), across = rel.dot(d.op.along);
      if (out > -0.2 && out < 0.5 && Math.abs(across) < d.clear / 2 && p.y > 0.2 && p.y < d.Hd) return d;
    }
    return null;
  };
  const ctrls = [0, 1].map(i => {
    const c = renderer.xr.getController(i); dolly.add(c);
    const g = renderer.xr.getControllerGrip(i); dolly.add(g);
    const hand = renderer.xr.getHand(i); dolly.add(hand);
    const st = { c, g, hand, src: null, last: new THREE.Vector3(), v: new THREE.Vector3(), lastKnock: 0, turned: false, prevJ: new Map() };
    c.addEventListener('connected', e => { st.src = e.data; });
    c.addEventListener('disconnected', () => { st.src = null; });
    c.addEventListener('select', () => {                                // trigger or pinch, at the doors: knock
      if (!st.src) return;
      const p = new THREE.Vector3();
      if (st.src.hand) { const j = hand.joints['index-finger-tip']; if (!j) return; j.getWorldPosition(p); } else g.getWorldPosition(p);
      const d = nearDoor(p); if (d && knock(d)) pulse(st);
    });
    return st;
  });
  function clearPath(a, b) { const p = a.clone(); p.y = 0; const n = Math.ceil(a.distanceTo(b) / 0.15); for (let k = 1; k <= n; k++) { p.lerpVectors(a, b, k / n); if (blocked(p)) return false; } return true; }
  function pulse(st) { const h = st.src && st.src.gamepad && st.src.gamepad.hapticActuators; if (h && h[0] && h[0].pulse) h[0].pulse(0.9, 70); }
  let saved = null;
  renderer.xr.addEventListener('sessionstart', () => {
    saved = { p: camera.position.clone(), q: camera.quaternion.clone(), mode };
    dolly.position.set(start.x, floorY, start.z); dolly.rotation.set(0, startYaw, 0);
    dolly.add(camera); camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
    setMode('vr'); audio();
    try {                                                                 // 72 Hz: more time for each frame than 90
      const ss = renderer.xr.getSession();
      if (ss && ss.updateTargetFrameRate && ss.supportedFrameRates && [...ss.supportedFrameRates].includes(72)) ss.updateTargetFrameRate(72);
    } catch (e) {}
  });
  renderer.xr.addEventListener('sessionend', () => {
    scene.add(camera); if (saved) { camera.position.copy(saved.p); camera.quaternion.copy(saved.q); }
    setMode(saved && saved.mode === 'walk' ? 'walk' : 'orbit');
  });
  const vp = { on: false, out: 1 / 1.3, sharp: false }, flag = v => { try { if (v) localStorage.setItem('vp-fixed', '1'); return localStorage.getItem('vp-fixed') === '1'; } catch (e) { return false; } };
  function sharpness(dt) {
    if (!vp.on || !renderer.xr.isPresenting) return; const c = renderer.xr.getCamera().cameras[0], f = renderer.xr.getFrame && renderer.xr.getFrame(); if (!c || !f) return;
    if (!vp.full) vp.full = c.viewport.z;
    if (++vp.n === 60 && !vp.sharp && c.viewport.z > vp.full * 0.9) { flag(true); renderer.xr.setFoveation(1); }   // this browser will not shrink it: plain size from the next visit
    if (vp.sharp && vp.n > 200) { vp.slow = vp.slow * 0.98 + (dt > 0.0175 ? 0.02 : 0); if (vp.slow > 0.45 && vp.top > vp.out) { vp.top = Math.max(vp.out, vp.top * 0.9); vp.slow = 0; vp.n = 100; } }   // falling behind: a little softer, never a stutter
    const k = vp.sharp ? vp.top : vp.out, pose = f.getViewerPose(renderer.xr.getReferenceSpace()); if (pose) for (const v of pose.views) v.requestViewportScale(k); vp.k = k;
  }
  async function enterVR() {
    audio();
    const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
    // (1 Jan) sharper in front of the Lord: the headset's picture is made 1.3 times finer, and the flight and the walk use only their old share of it
    vp.on = typeof XRView !== 'undefined' && 'requestViewportScale' in XRView.prototype && !flag(); vp.k = vp.out; vp.full = 0; vp.n = 0; vp.slow = 0; vp.top = 1;
    renderer.xr.setFramebufferScaleFactor(vp.on ? 1 / vp.out : 1);
    renderer.xr.setSession(s);
  }
  const xrOK = (navigator.xr && navigator.xr.isSessionSupported) ? navigator.xr.isSessionSupported('immersive-vr').catch(() => false) : Promise.resolve(false);

  // ---- every frame ----
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), head = new THREE.Vector3(), lp = new THREE.Vector3(), wq = new THREE.Quaternion();
  function update(dt) {
    sharpness(dt);
    if (ride) { ride(dt); if (mode === 'vr') drawHands(dt); return; }
    if (mode === 'walk') {
      let mx = 0, mz = 0;
      if (keys.KeyW || keys.ArrowUp) mz += 1; if (keys.KeyS || keys.ArrowDown) mz -= 1;
      if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1;
      if (keys.ArrowLeft) yaw += dt * 1.6; if (keys.ArrowRight) yaw -= dt * 1.6;
      fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw)); right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      if (mx || mz) { glide = null; const l = Math.hypot(mx, mz); tryMove(pos, (fwd.x * mz + right.x * mx) / l * SPEED * dt, (fwd.z * mz + right.z * mx) / l * SPEED * dt); }
      if (glide) {
        const dx = glide.to.x - pos.x, dz = glide.to.z - pos.z, dd = Math.hypot(dx, dz), st = Math.min(dd, SPEED * dt);
        if (dd < 0.03 || !tryMove(pos, dx / dd * st, dz / dd * st)) {
          if (glide.then) { const d = glide.then; yaw = Math.atan2(d.op.out.x, d.op.out.z); say(matchMedia('(pointer:coarse)').matches ? 'Tap the doors to knock.' : 'Click the doors to knock.'); }
          glide = null;
        } else if (glide.then) { const t = Math.atan2(-dx, -dz); yaw += Math.atan2(Math.sin(t - yaw), Math.cos(t - yaw)) * Math.min(1, dt * 3); }
      }
      camera.position.set(pos.x, floorY + EYE, pos.z);
      if (lookQ) camera.quaternion.copy(lookQ);
      else { camera.rotation.set(0, 0, 0, 'YXZ'); camera.rotation.order = 'YXZ'; camera.rotation.y = yaw; camera.rotation.x = -pitch; }
    }
    if (mode === 'vr') {
      const now = performance.now() / 1000;
      camera.getWorldPosition(head);
      drawHands(dt); camera.getWorldPosition(head);
      for (const st of ctrls) {
        const gp = st.src && st.src.gamepad;
        if (gp && gp.axes.length >= 4) {
          const ax = gp.axes[2], ay = gp.axes[3];
          if (st.src.handedness === 'left' && Math.hypot(ax, ay) > 0.25) {     // a generous dead zone: a resting stick never drifts you     // left stick: walk where you look
            camera.getWorldQuaternion(wq); fwd.set(0, 0, -1).applyQuaternion(wq); fwd.y = 0; fwd.normalize(); right.set(-fwd.z, 0, fwd.x);
            const p = head.clone(); p.y = 0; const before = p.clone();
            tryMove(p, (fwd.x * -ay + right.x * ax) * SPEED * dt, (fwd.z * -ay + right.z * ax) * SPEED * dt);
            dolly.position.x += p.x - before.x; dolly.position.z += p.z - before.z;
          }
          if (st.src.handedness === 'right') {                              // right stick: snap turn, about your head
            if (Math.abs(ax) > 0.7 && !st.turned) {
              st.turned = true; const a = -Math.sign(ax) * Math.PI / 6;
              const off = new THREE.Vector3(dolly.position.x - head.x, 0, dolly.position.z - head.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
              dolly.position.set(head.x + off.x, dolly.position.y, head.z + off.z); dolly.rotation.y += a;
            } else if (Math.abs(ax) < 0.3) st.turned = false;
          }
        }
        // a real knock: the hand (knuckles, or the controller) meeting the door face, moving towards it
        if (st.src && st.src.hand) { const j = st.hand.joints['middle-finger-phalanx-proximal'] || st.hand.joints['index-finger-tip']; if (j && j.visible) j.getWorldPosition(lp); else continue; }
        else st.g.getWorldPosition(lp);
        st.v.subVectors(lp, st.last).divideScalar(Math.max(dt, 1e-3)); st.last.copy(lp);
        for (const d of D.doors) {
          if (d.target > 0 || d.knockAt >= 0) continue;
          for (const l of d.leaves) {
            const loc = l.leaf.worldToLocal(lp.clone()), hw = l.leaf.geometry.parameters.width / 2, hh = l.leaf.geometry.parameters.height / 2, ht = l.leaf.geometry.parameters.depth / 2;
            if (Math.abs(loc.x) < hw && Math.abs(loc.y) < hh && loc.z < ht + 0.05 && loc.z > -0.02) {
              const vin = -st.v.dot(d.op.out);
              if (vin > 0.5 && now - st.lastKnock > 0.25) { st.lastKnock = now; pulse(st); D.rap(d, now); }
            }
          }
        }
      }
    }
  }
  const setStart = k => { start.copy(STARTS[k] || STARTS.garbha); };
  // for the phone viewer: it looks with the head, and acts on what is in the middle of the view
  const phone = { setLook: q => { lookQ = q; }, pick, act: (hit, eye) => act(hit, eye), get gliding() { return !!glide; }, say };
  const setRide = f => { ride = f; }, hush = q => { quiet = q; if (q && hint) hint.style.display = 'none'; };
  const place = (p, y) => { pos.set(p.x, 0, p.z); yaw = y; pitch = 0; glide = null; if (mode === 'walk') { camera.fov = 62; camera.updateProjectionMatrix(); } say(matchMedia('(pointer:coarse)').matches ? 'Tap the doors to knock. Tap the floor to walk, drag to look.' : 'Click the doors to knock. Drag to look, W A S D to walk.'); };
  return { sharp(v) { if (vp.sharp !== v) { vp.sharp = v; vp.n = 100; vp.slow = 0; } }, vp, setHands, set zone(f) { zone = f; }, ctrls, setRide, hush, place, dolly, update, setMode, setStart, get mode() { return mode; }, enterVR, xrOK, start, startYaw, phone };
}
