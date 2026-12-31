// Real hands for the darshan, a test on their own (31 Dec). The shape is the WebXR "generic hand" (MIT, Amazon/Meta), made finer,
// with nails, creases, knuckles and an Indian skin painted for it. It bends with the 25 joints the headset tracks.
import * as THREE from 'three';
const here = new URL('./', import.meta.url).href, V = '?v=5';
const TL = new THREE.TextureLoader(), tex = (n, srgb) => TL.loadAsync(here + n + V).then(t => { t.flipY = false; t.encoding = srgb ? THREE.sRGBEncoding : THREE.LinearEncoding; t.anisotropy = 8; return t; });
const VERT = `attribute float wrist; varying vec2 vU; varying vec3 vP, vN; varying float vW; #include <skinning_pars_vertex>
  void main(){ #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vU = uv; vW = wrist; vN = objectNormal; vP = transformed; gl_Position = projectionMatrix * viewMatrix * vec4(transformed, 1.0); }`.replace(/; #include/, ';\n#include').replace('{ #include', '{\n#include');
const FRAG = `precision highp float; uniform sampler2D skin, nrm; uniform vec3 L[2], C[2], sky, ground; varying vec2 vU; varying vec3 vP, vN; varying float vW;
  vec3 bend(vec3 N, vec2 m){ vec3 q0 = dFdx(vP), q1 = dFdy(vP); vec2 a = dFdx(vU), b = dFdy(vU); vec3 u = cross(q1, N), v = cross(N, q0), T = u * a.x + v * b.x, B = u * a.y + v * b.y;
    float d = max(dot(T, T), dot(B, B)), s = d == 0.0 ? 0.0 : inversesqrt(d); return normalize(T * m.x * s + B * m.y * s + N * sqrt(max(0.05, 1.0 - dot(m, m)))); }
  float spec(float nh, float nv, float nl, float r){ float a = r * r, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0, k = a * 0.5; return a2 / (3.1416 * d * d) * 0.25 / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k)); }
  vec3 film(vec3 c){ c *= 1.75; c = vec3(dot(c, vec3(.59719,.35458,.04823)), dot(c, vec3(.076,.90834,.01566)), dot(c, vec3(.0284,.13383,.83777)));
    c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081); return clamp(vec3(dot(c, vec3(1.60475,-.53108,-.07367)), dot(c, vec3(-.10208,1.10813,-.00605)), dot(c, vec3(-.00327,-.07276,1.07602))), 0., 1.); }
  void main(){ vec3 t = texture2D(nrm, vU).rgb, N0 = normalize(vN), N = bend(N0, vec2(t.r * 2.0 - 1.0, 1.0 - t.g * 2.0)), E = normalize(cameraPosition - vP); vec3 A = texture2D(skin, vU).rgb; float r = clamp(t.b, 0.2, 0.9), nv = max(dot(N, E), 0.05);
    vec3 soft = normalize(mix(N, N0, 0.45)), c = A * mix(ground, sky, N.y * 0.5 + 0.5);
    for (int i = 0; i < 2; i++) { vec3 l = L[i] - vP; float d = length(l); l /= d; vec3 I = C[i] / max(d * d, 1.6);
      vec3 nl = vec3(dot(soft, l), dot(mix(soft, N, 0.6), l), dot(N, l)), w = vec3(0.28, 0.16, 0.11);          // light seeps a little way under skin, the red furthest
      vec3 D = clamp((nl + w) / (1.0 + w), 0.0, 1.0); c += A * D * D * (3.0 - 2.0 * D) * I * 1.05;
      float n1 = max(dot(N, l), 0.0) * smoothstep(0.02, 0.30, dot(N0, l)) * smoothstep(0.0, 0.35, dot(N0, E)); vec3 H = normalize(l + E); float f = 0.028 + 0.5 * pow(1.0 - max(dot(H, E), 0.0), 5.0), nh = max(dot(N, H), 0.0);
      c += I * n1 * f * (0.75 * spec(nh, nv, max(n1, 0.05), r) + 0.25 * spec(nh, nv, max(n1, 0.05), r * 0.62)) * 3.1416; }
    c = film(c); gl_FragColor = vec4(mix(1.055 * pow(c, vec3(.41666)) - .055, c * 12.92, vec3(lessThanEqual(c, vec3(.0031308)))), 1.0 - vW); if (vW > 0.99) discard; }`;
const [aX, aW, aS, aD, aP, aE, aB] = Array.from({ length: 7 }, () => new THREE.Vector3()), aQ = new THREE.Quaternion(), aM = new THREE.Matrix4();
export async function loadHands(kind = '') {   // '' his, '_w' hers
  const [J, B, skin, nrm] = await Promise.all([fetch(here + 'hand' + kind + '.json' + V).then(r => r.json()), fetch(here + 'hand' + kind + '.bin' + V).then(r => r.arrayBuffer()), tex('skin' + kind + '.webp', true), tex('skin_n' + kind + '.webp')]);
  const v = J.v, n = J.names.length; let o = 0; const f = k => { const a = new Float32Array(B, o, k); o += k * 4; return a; };
  const P = f(v * 3), N = f(v * 3), U = f(v * 2), W = f(v), SW = f(v * 4), BM = f(n * 16), F = new Uint16Array(B, o, J.f * 3); o += J.f * 6; const SI = new Uint8Array(B, o, v * 4);
  const light = { L: { value: [new THREE.Vector3(0.6, 3.4, 2.6), new THREE.Vector3(0.2, 1.9, -2.6)] }, C: { value: [new THREE.Vector3(7.4, 6.1, 4.7), new THREE.Vector3(7.0, 6.0, 4.8)] }, sky: { value: new THREE.Vector3(0.135, 0.112, 0.090) }, ground: { value: new THREE.Vector3(0.060, 0.047, 0.036) } };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, extensions: { derivatives: true }, uniforms: { skin: { value: skin }, nrm: { value: nrm }, ...light } });
  const make = left => {                                            // the left hand is the right one in a mirror
    const g = new THREE.BufferGeometry(), flip = a => { if (!left) return a; const b = a.slice(); for (let i = 2; i < b.length; i += 3) b[i] = -b[i]; return b; }; let ix = F;
    if (left) { ix = F.slice(); for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    const A = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s)); A('position', flip(P), 3); A('normal', flip(N), 3); A('uv', U, 2); A('wrist', W, 1); A('skinWeight', SW, 4); A('skinIndex', SI, 4); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const S = new THREE.Matrix4().makeScale(1, 1, -1), Sx = new THREE.Matrix4().makeScale(-1, 1, 1);
    const rest = J.names.map((_, i) => { const m = new THREE.Matrix4().fromArray(BM, i * 16); return left ? S.clone().multiply(m).multiply(Sx) : m; });
    const bones = J.names.map((name, i) => { const b = new THREE.Bone(); b.name = name; b.matrixAutoUpdate = false; b.matrixWorld.copy(rest[i]); return b; });
    const iW = J.names.indexOf('wrist'), iF = J.names.indexOf('forearm'), mesh = new THREE.SkinnedMesh(g, mat); mesh.frustumCulled = false; mesh.bind(new THREE.Skeleton(bones, rest.map(m => m.clone().invert())), new THREE.Matrix4()); mesh.visible = false; mesh.renderOrder = 5;
    return { mesh, bones, rest, names: J.names, left, seen: 0,
      // The headset tracks nothing past the wrist, so the forearm is worked out: a shoulder guessed from the head, an elbow that hangs down and a
      // little outwards, and the arm turned from the hand towards it, never bent further than a wrist can
      arm(hand, eye, dt) { const w = bones[iW].matrixWorld, f = bones[iF].matrixWorld; f.copy(w); if (!eye) return; const e = eye.matrixWorld.elements;
        aX.set(-e[8], 0, -e[10]); if (aX.lengthSq() > 0.05) (this.fwd || (this.fwd = new THREE.Vector3())).copy(aX.normalize()); if (!this.fwd) return; const fw = this.fwd, sd = left ? -1 : 1;
        aW.setFromMatrixPosition(w); aS.set(e[12] - fw.z * 0.17 * sd - fw.x * 0.04, e[13] - 0.24, e[14] + fw.x * 0.17 * sd - fw.z * 0.04);
        const up = 0.29, lo = 0.26; aD.subVectors(aW, aS); let D = aD.length(); aD.divideScalar(D || 1); D = Math.min(Math.max(D, 0.08), (up + lo) * 0.985); const x = (D * D + up * up - lo * lo) / (2 * D), h = Math.sqrt(Math.max(0, up * up - x * x));
        aP.set(-fw.z * 0.45 * sd - fw.x * 0.25, -1, fw.x * 0.45 * sd - fw.z * 0.25); aP.addScaledVector(aD, -aP.dot(aD)).normalize(); aE.copy(aS).addScaledVector(aD, x).addScaledVector(aP, h);   // the elbow
        aE.sub(aW).normalize(); aB.setFromMatrixColumn(w, 2).normalize(); const ang = aB.angleTo(aE), lim = 1.1; aX.crossVectors(aB, aE); if (aX.lengthSq() < 1e-8) return; aQ.setFromAxisAngle(aX.normalize(), Math.min(ang, lim));
        if (!this.q || dt > 0.3) this.q = aQ.clone(); else this.q.slerp(aQ, 1 - Math.exp(-dt * 14)); aM.makeRotationFromQuaternion(this.q); f.setPosition(0, 0, 0).premultiply(aM).setPosition(aW); },
      // the tracked joints, straight onto the bones; a hand the headset loses is hidden after a moment
      follow(hand, now, eye) { let ok = !!hand && hand.visible, wr = ok && hand.joints.wrist; if (!wr || !wr.visible) ok = false;
        if (ok) { const tip = hand.joints['middle-finger-tip'], d = tip ? tip.position.distanceTo(wr.position) : 0; ok = wr.position.lengthSq() > 1e-4 && d > 0.03 && d < 0.35; }
        if (ok) { hand.updateWorldMatrix(true, false); for (const b of bones) { const j = hand.joints[b.name]; if (j && j.visible) b.matrixWorld.multiplyMatrices(hand.matrixWorld, j.matrix); } this.arm(hand, eye, now - (this.at || 0)); this.at = now; this.seen = now; }
        mesh.visible = this.seen > 0 && now - this.seen < 0.18; return mesh.visible; } };
  };
  return { right: make(false), left: make(true), light, mat };
}
// ---- made-up poses, for a screen with no headset: each finger's three bends and how far it spreads, in degrees
const CH = { thumb: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'] }; for (const f of ['index', 'middle', 'ring', 'pinky']) CH[f] = [f + '-finger-metacarpal', f + '-finger-phalanx-proximal', f + '-finger-phalanx-intermediate', f + '-finger-phalanx-distal', f + '-finger-tip'];
export const POSES = { open: { thumb: [0, 0, 0], index: [0, 2, 2, 0], middle: [0, 2, 2, 0], ring: [0, 3, 3, 0], pinky: [0, 4, 4, 0] }, rest: { thumb: [6, 10, 12], index: [0, 16, 20, 10], middle: [0, 22, 26, 13], ring: [0, 27, 30, 15], pinky: [0, 30, 30, 15] },
  fist: { thumb: [16, 30, 48, 30], index: [0, 72, 92, 48], middle: [0, 78, 94, 50], ring: [2, 80, 92, 50], pinky: [4, 80, 88, 48] } };
export function pose(H, p, root) {
  const at = n => H.names.indexOf(n), w = H.rest[at('wrist')], inv = w.clone().invert(), out = {}, m = new THREE.Matrix4(), X = new THREE.Matrix4(); out.wrist = root.clone(); H.bones[at('wrist')].matrixWorld.copy(root); H.bones[at('forearm')].matrixWorld.copy(root);
  for (const f in CH) { let pr = 'wrist'; CH[f].forEach((n, k) => { m.copy(H.rest[at(pr)]).invert().multiply(H.rest[at(n)]); const a = (p[f][k] || 0) * Math.PI / 180; X.makeRotationX(-a); if (f === 'thumb' && k === 0 && p[f][3]) X.multiply(new THREE.Matrix4().makeRotationY((H.left ? -1 : 1) * p[f][3] * Math.PI / 180));
    out[n] = out[pr].clone().multiply(m).multiply(X); H.bones[at(n)].matrixWorld.copy(out[n]); pr = n; }); }
  H.mesh.visible = true;
}
export const mixPose = (a, b, t) => { const o = {}; for (const f in a) o[f] = [0, 1, 2, 3].map(k => (a[f][k] || 0) * (1 - t) + (b[f][k] || 0) * t); return o; };
