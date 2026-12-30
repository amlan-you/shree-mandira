// test board, ?fps=1: frames a second, late frames, triangles; on the hall wall and just inside the sanctum doors
import * as THREE from 'three';
export function setup() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; let made = false, last = 0, t0 = 0, n = 0, slow = 0;
  window.__fps = s => { const V = window.__vr, H = window.__hall; if (!V || !H) return;
    if (!made) { made = true; const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, toneMapped: false }), q = new THREE.PlaneGeometry(1.1, 0.344); const b = new THREE.Mesh(q, m); b.position.set(0.25, 1.55, 3.1); b.rotation.y = Math.PI / 2; H.group.add(b);
      const i = new THREE.Mesh(q, m); i.position.set(-0.6, 1.55, 2.6); i.rotation.y = -Math.PI / 2; H.group.add(i); H.group.updateMatrixWorld(true); }
    n++; if (s - last > 0.02) slow++; last = s;
    if (s - t0 > 1) { const r = V.renderer.info.render; g.fillStyle = '#100c08'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#f0e2c8'; g.font = '30px monospace'; [(n / (s - t0)).toFixed(0) + ' frames a second', slow + ' late frames', (r.triangles / 1000).toFixed(0) + 'k triangles, ' + r.calls + ' draws'].forEach((l, i) => g.fillText(l, 18, 46 + i * 44)); t.needsUpdate = true; n = slow = 0; t0 = s; } };
}
