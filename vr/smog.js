// Black smoke hanging high in the room, so the tops of the tall walls are never seen: thin at about 8 m, thick from 10 m up,
// slowly drifting (Amlan, 24 Dec 2026)
import * as THREE from 'three';

export function buildSmog(centre, { size = 44, from = 8.2, to = 13, layers = (window.__VR_LITE ? 0 : 9) } = {}) {   // none in the headset: the walls already fade to black, and the layers cost half the frame rate
  const OCT = window.__VR_LITE ? 3 : 5;   // the headset build: three layers and lighter noise
  const g = new THREE.Group(); g.name = 'smog';
  const mats = [];
  for (let k = 0; k < layers; k++) {
    const t = k / (layers - 1), y = from + (to - from) * t;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: { value: 0 }, uA: { value: (window.__VR_LITE ? 0.35 : 0.18) + (window.__VR_LITE ? 0.6 : 0.75) * Math.pow(t, 1.3) }, uS: { value: k * 13.7 }, uC: { value: new THREE.Vector2(centre.x, centre.z) } },
      vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `
        uniform float uT, uA, uS; uniform vec2 uC; varying vec2 vP;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < ${OCT}; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
        void main(){
          vec2 p = (vP - uC) * 0.22 + uS;
          float c = fbm(p + vec2(uT * 0.020, uT * 0.013)) * 0.65 + fbm(p * 2.1 - vec2(uT * 0.031, -uT * 0.017)) * 0.35;
          float a = uA * smoothstep(0.18, 0.75, c + uA * 0.35);
          float edge = 1.0 - smoothstep(16.0, 22.0, length(vP - uC));      // fades out well beyond the walls
          gl_FragColor = vec4(vec3(0.012, 0.011, 0.012), clamp(a, 0.0, 1.0) * edge);
        }`
    });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); p.rotation.x = -Math.PI / 2; p.position.set(centre.x, y, centre.z);
    p.renderOrder = 10 + k; g.add(p); mats.push(m);
  }
  return { group: g, update: t => { for (const m of mats) m.uniforms.uT.value = t; } };
}
