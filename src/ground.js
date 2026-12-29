/* ---------- ground, rebuilt (26 Dec): every level surface is drawn per pixel in world space, so nothing repeats
   Base: hand-laid stone slabs (irregular lengths, wandering joints, each slab its own colour and tilt, chips and cracks), khondalite
   ashlar, lawn (clumps, dry patches, bare earth), compacted earth with pebbles, asphalt with patches and stains.
   Layers over it: dirt and dust at 20 m and 5 m, damp patches (darker, with a sheen), polish where crowds walk, grime and moss at the
   foot of every wall, fallen leaves under trees and flower petals where devotees crowd. Bump and sheen come from the same code.
   The crowd, tree and wall information is a world-space mask built once the scene is up (buildGroundMask). ---------- */
const GROUND_U = {
  uGMask: { value: (() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })() },
  uGBox: { value: new THREE.Vector4(-230, -260, 520, 0) },   // x0, y0 (plan), size in metres, enabled
};
const lin = (r, g, b) => { const f = x => Math.pow(x / 255, 2.2).toFixed(4); return `vec3(${f(r)}, ${f(g)}, ${f(b)})`; };
const GROUND_LIB = `
uniform sampler2D uGMask; uniform vec4 uGBox;
varying vec3 vGW; varying vec3 vGN;
float gR = 0.9, gH = 0.0, gHz = 0.0;
float gh1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 gh2(vec2 p) { return vec2(gh1(p), gh1(p + 19.19)); }
float gn(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gh1(i), gh1(i + vec2(1, 0)), u.x), mix(gh1(i + vec2(0, 1)), gh1(i + vec2(1, 1)), u.x), u.y); }
float gfbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < G_OCT; i++) { s += a * gn(p); p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + 1.7; a *= 0.5; } return s / (1.0 - pow(0.5, float(G_OCT))); }
// courses of slabs: row height rowH; each row its own slab length in [lmin, lmax] and offset; some slabs split in two
void gSlabs(vec2 p, float rowH, float lmin, float lmax, out vec2 id, out float d, out vec2 L) {
  float row = floor(p.y / rowH), ry = p.y - row * rowH;
  float len = mix(lmin, lmax, gh1(vec2(row, 7.7))), x = p.x + gh1(vec2(row, 3.1)) * 9.0, c = floor(x / len), x0 = c * len, x1 = x0 + len;
  if (gh1(vec2(c, row)) < 0.45) { float sp = x0 + len * mix(0.3, 0.7, gh1(vec2(c, row) + 5.0)); if (x < sp) x1 = sp; else { x0 = sp; c += 0.5; } }
  id = vec2(c, row); d = min(min(x - x0, x1 - x), min(ry, rowH - ry)); L = vec2((x - x0) / (x1 - x0), ry / rowH);
}
vec3 gBump(vec3 sp, vec3 sn, float h) {
  vec3 sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * sn - grad);
}
// small things on the ground: in cells of size s, with chance pr, an ellipse (aspect asp) of half-length sz; returns coverage, sets tone
float gScatter(vec2 p, float s, float pr, float sz, float asp, float seed, out float tone) {
  vec2 c = floor(p / s); vec2 r = gh2(c + seed); tone = gh1(c + seed + 3.0);
  if (r.x > pr) return 0.0;
  vec2 ctr = (c + 0.3 + 0.4 * gh2(c + seed + 7.0)) * s; float a = r.y * 6.2832, k = sz * (0.7 + 0.6 * tone);
  vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * (p - ctr) / k; return 1.0 - smoothstep(0.85, 1.0, length(q * vec2(1.0, asp)));
}
`;
// kind: flag (old temple floors), khond (new Parikrama khondalite), grass, earth, asphalt
function groundBody(kind) {
  const slab = (rowH, lmin, lmax, pal, joint, jw, k) => `
    vec2 q = p + (vec2(gn(p * 0.6), gn(p * 0.6 + 9.0)) - 0.5) * 0.07;
    vec2 zn = floor((q + vec2(gn(q * 0.08) * 3.0)) / vec2(9.0, 7.0)); float zh = gh1(zn + 0.7);
    if (${k[4] || 0}.0 > 0.5 && zh < 0.35) q = q.yx;             // patches relaid at right angles
    q.y += ${k[4] || 0}.0 * zh * 3.0;
    vec2 id; float d; vec2 L; gSlabs(q, ${rowH} * (${k[4] || 0}.0 > 0.5 ? mix(0.8, 1.25, gh1(zn + 4.0)) : 1.0), ${lmin}, ${lmax}, id, d, L); id += zn * 31.0;
    vec2 hs = gh2(id); float t3 = gh1(id + 2.0);
    col = mix(mix(${pal[0]}, ${pal[1]}, smoothstep(0.0, 1.0, hs.x)), ${pal[2]}, smoothstep(0.55, 1.0, hs.y) * 0.8);
    col = mix(col, ${pal[3]}, step(0.86, t3) * 0.7);
    col *= 0.86 + 0.28 * gfbm(p * 2.2 + id * 3.1);
    float sfade = smoothstep(0.03, 0.14, fw);                      // far away: the slabs blend into their average
    col = mix(col, mix(${pal[0]}, ${pal[1]}, 0.5) * 0.98, sfade * 0.85);
    col *= mix(1.0, 0.9 + 0.2 * gn(p * 38.0), fine);
    // cracks on some slabs, chipped edges
    vec2 cdir = normalize(gh2(id + 8.0) - 0.5 + 1e-3); float cl = abs(dot(L - 0.5 - (gh2(id + 9.0) - 0.5) * 0.4, vec2(-cdir.y, cdir.x)) * 0.6 + (gn(q * 9.0) - 0.5) * 0.02);
    float crk = step(0.85, gh1(id + 8.0)) * (1.0 - smoothstep(0.002, 0.004 + fw, cl));
    float jwv = ${jw} * (0.75 + 0.5 * gn(q * 6.0));
    float jm = 1.0 - smoothstep(jwv, jwv + fw * 1.2, d);
    float jfade = 1.0 - smoothstep(0.015, 0.09, fw);
    gH = (dot(L - 0.5, hs - 0.5) * 0.004 + gn(p * 22.0) * 0.0007 * fine) - 0.0025 * (1.0 - smoothstep(0.0, 0.02, d)) - crk * 0.002;
    vec3 jc = ${joint};
    float slabWear = smoothstep(0.0, 0.06, d);
    col *= mix(0.9, 1.0, slabWear * jfade + (1.0 - jfade));
    float jointAmt = max(jm, crk * 0.8) * jfade + 0.12 * (1.0 - jfade);
    gR = 0.82 + 0.1 * hs.x;
    float kDirt = ${k[0].toFixed(2)}, kDamp = ${k[1].toFixed(2)}, kMoss = ${k[2].toFixed(2)}, kPetal = ${k[3].toFixed(2)};`;
  const body = {
    flag: slab(0.56, 0.45, 1.25, [lin(126, 118, 104), lin(104, 98, 90), lin(140, 126, 106), lin(88, 86, 82)], lin(66, 60, 52), 0.011, [1.0, 1.0, 1.0, 1.0, 1]),
    khond: slab(0.67, 0.8, 1.6, [lin(176, 158, 142), lin(160, 144, 130), lin(188, 170, 152), lin(146, 132, 122)], lin(120, 108, 98), 0.009, [0.45, 0.4, 0.0, 0.6, 0]),
    grass: `
    float g1 = gfbm(p * 0.07), g2 = gfbm(p * 0.5 + 4.0), g3 = gn(p * 6.0), bl = gn(p * 45.0) * 0.5 + gn(p * 97.0) * 0.5;
    col = mix(${lin(58, 86, 38)}, ${lin(86, 106, 46)}, smoothstep(0.3, 0.75, g1));
    col = mix(col, ${lin(134, 126, 74)}, smoothstep(0.6, 0.85, g2 * 0.6 + g1 * 0.4) * 0.6);
    col *= 0.82 + 0.36 * g3; col *= mix(1.0, 0.72 + 0.56 * bl, fine);
    float bare = clamp(smoothstep(0.74, 0.9, gfbm(p * 0.3 + 20.0)) + wear * 1.3 + occ * 0.45, 0.0, 1.0);
    col = mix(col, ${lin(122, 100, 74)} * (0.85 + 0.3 * g3), bare * 0.8);
    gH = bl * 0.012 * fine; gR = 0.96; float jointAmt = 0.0; vec3 jc = col;
    float kDirt = 0.3, kDamp = 0.4, kMoss = 0.0, kPetal = 0.0;`,
    earth: `
    float e1 = gfbm(p * 0.05), e2 = gfbm(p * 0.4 + 2.0), e3 = gn(p * 9.0);
    col = mix(${lin(186, 170, 140)}, ${lin(156, 138, 110)}, smoothstep(0.3, 0.75, e1));
    col = mix(col, ${lin(128, 112, 90)}, smoothstep(0.55, 0.85, e2) * 0.6);
    col = mix(col, ${lin(206, 194, 170)}, smoothstep(0.7, 0.9, gfbm(p * 0.9 + 8.0)) * 0.4);
    col *= mix(1.0, 0.9 + 0.2 * e3, fine);
    float pt; float pb = gScatter(p, 0.16, 0.35, 0.025, 1.3, 4.0, pt) * fine;
    col = mix(col, mix(${lin(120, 108, 92)}, ${lin(226, 214, 192)}, pt), pb * 0.8);
    gH = pb * 0.006 + e3 * 0.003 * fine; gR = 0.95; float jointAmt = 0.0; vec3 jc = col;
    float kDirt = 0.6, kDamp = 0.5, kMoss = 0.0, kPetal = 0.0;`,
    asphalt: `
    float a1 = gfbm(p * 0.06), a2 = gfbm(p * 0.35 + 6.0);
    col = diffuseColor.rgb * (0.84 + 0.3 * a1);
    vec2 pc = floor(p / vec2(7.0, 3.5)); float pat = step(0.86, gh1(pc + 1.3));
    vec2 pl = fract(p / vec2(7.0, 3.5)); float pin = pat * step(0.08, pl.x) * step(pl.x, 0.92) * step(0.1, pl.y) * step(pl.y, 0.9);
    col *= mix(1.0, 0.72, pin);
    col *= 1.0 - 0.25 * smoothstep(0.6, 0.85, a2);
    gH = gn(p * 30.0) * 0.002 * fine - pin * 0.002; gR = mix(0.85, 0.7, pin); float jointAmt = 0.0; vec3 jc = col;
    float kDirt = 0.35, kDamp = 0.3, kMoss = 0.0, kPetal = 0.0;`,
  }[kind];
  return `{
    vec2 p = vec2(vGW.x, -vGW.z);
    float fw = max(length(fwidth(p)), 1e-4), fine = 1.0 - smoothstep(0.006, 0.05, fw);
    vec2 mu = (p - uGBox.xy) / uGBox.z; vec4 MK = uGBox.w > 0.5 && mu.x > 0.0 && mu.y > 0.0 && mu.x < 1.0 && mu.y < 1.0 ? texture2D(uGMask, mu) : vec4(0.0);
    float occ = MK.r, wear = MK.g, leaf = MK.b;
    vec3 col;
    ${body}
    col *= 0.86 + 0.28 * gfbm(p * 0.55 + 5.0);   // mid-scale mottling that stays visible far off
    // big-scale dirt and dust, damp, polish, grime and moss at the foot of walls
    float n20 = gfbm(p * 0.045), n5 = gfbm(p * 0.19 + 3.0);
    float dirt = smoothstep(0.38, 0.8, n20 * 0.6 + n5 * 0.4) * kDirt;
    col *= 1.0 - 0.36 * dirt; col *= mix(vec3(1.0), vec3(1.03, 0.97, 0.88), dirt);
    float dust = smoothstep(0.55, 0.85, n5 * 0.5 + gn(p * 0.9) * 0.5) * (1.0 - wear) * kDirt;
    col = mix(col, ${lin(196, 182, 156)}, dust * 0.22);
    float damp = clamp(smoothstep(0.64, 0.8, gfbm(p * 0.07 + 11.0)) + occ * 0.7, 0.0, 1.0) * kDamp;
    col *= 1.0 - 0.3 * damp; gR = mix(gR, 0.78, damp * 0.75);   // (29 Dec) damp patches darken but barely shine
    col = mix(col, col * vec3(0.9, 0.88, 0.86), wear * 0.5); gR = mix(gR, 0.85, wear * 0.5 * kDirt);
    jc = mix(jc, ${lin(52, 60, 34)}, damp * kMoss * 0.8);
    col = mix(col, jc, jointAmt);
    col = mix(col, ${lin(58, 52, 44)}, occ * 0.62);
    col = mix(col, ${lin(66, 78, 40)}, occ * damp * kMoss * 0.45);
    // leaves under trees, petals where the crowd is thick
    float lt; float lf = gScatter(p, 0.3, leaf * 0.55, 0.05, 2.4, 11.0, lt) * fine;
    col = mix(col, mix(mix(${lin(120, 82, 40)}, ${lin(176, 140, 60)}, lt), ${lin(96, 104, 48)}, step(0.8, lt)), lf);
    col = mix(col, ${lin(120, 92, 56)}, leaf * 0.12 * (1.0 - fine));
    float ptn; float pf = gScatter(p, 0.22, wear * 0.3 * kPetal, 0.022, 1.0, 23.0, ptn) * fine;
    col = mix(col, mix(${lin(236, 128, 24)}, ${lin(244, 190, 40)}, ptn), pf);
    gH += lf * 0.004 + pf * 0.002;
    gHz = smoothstep(0.55, 0.8, abs(vGN.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, col, gHz);
    gH *= 1.0 - smoothstep(0.02, 0.2, fw);
  }`;
}
function groundify(mat, kind) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, GROUND_U);
    sh.vertexShader = 'varying vec3 vGW; varying vec3 vGN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n vGW = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = `#define G_OCT ${MOBILE ? 3 : 5}\n` + sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GROUND_LIB)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + groundBody(kind))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, gR, gHz);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 bn = gBump(-vViewPosition, normal, gH); normal = normalize(mix(normal, bn, gHz)); }');
  };
  mat.customProgramCacheKey = () => 'ground-' + kind;
  mat.needsUpdate = true;
}
groundify(MAT.court, 'flag'); groundify(MAT.paving, 'flag');
groundify(MAT.khond, 'khond'); groundify(MAT.khondRoad, 'khond');
groundify(MAT.grass, 'grass'); groundify(MAT.sand, 'earth');
groundify(MAT.road, 'asphalt'); groundify(MAT.bada, 'asphalt');

// world-space mask: R grime (how far the ground sits below what is around it), G crowd wear, B leaf litter
function buildGroundMask() {
  const B = GROUND_U.uGBox.value, S = B.z, N = MOBILE ? 1024 : 2048, px = S / N, cx = B.x + S / 2, cy = B.y + S / 2;
  // 1. a height map of everything built (no people, trees, sky or the endless ground), drawn from straight above
  const rt = new THREE.WebGLRenderTarget(N, N), cam = new THREE.OrthographicCamera(-S / 2, S / 2, S / 2, -S / 2, 1, 900);
  cam.position.set(cx, 500, -cy); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, -cy); cam.updateMatrixWorld();
  const hmat = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
    vertexShader: 'varying float vH; void main() { vec4 lp = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n lp = instanceMatrix * lp;\n#endif\n vec4 w = modelMatrix * lp; vH = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying float vH; void main() { float h = clamp(vH / 64.0, 0.0, 1.0) * 65535.0; gl_FragColor = vec4(floor(h / 256.0) / 255.0, mod(h, 256.0) / 255.0, 0.0, 1.0); }' });
  const hidden = [];
  scene.traverse(o => { if (!o.visible) return; let hide = o.userData.noGround || o.isSkinnedMesh || o.isPoints || o.isSprite || o.isLine;
    if (o.isMesh && !hide) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m.transparent || m.alphaTest > 0) hide = true; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > 1500) hide = true; }
    if (hide) { o.visible = false; hidden.push(o); } });
  const prev = { ov: scene.overrideMaterial, fog: scene.fog, bg: scene.background, rt: renderer.getRenderTarget(), tm: renderer.toneMapping, enc: renderer.outputEncoding };
  scene.overrideMaterial = hmat; scene.fog = null; scene.background = null; renderer.toneMapping = THREE.NoToneMapping;
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0x000000, 1);
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
  const buf = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, buf);
  renderer.setRenderTarget(prev.rt); renderer.setClearColor(cc, ca); scene.overrideMaterial = prev.ov; scene.fog = prev.fog; scene.background = prev.bg; renderer.toneMapping = prev.tm;
  hidden.forEach(o => o.visible = true); rt.dispose(); hmat.dispose();
  const H = new Float32Array(N * N); for (let i = 0; i < N * N; i++) H[i] = (buf[i * 4] * 256 + buf[i * 4 + 1]) / 65535 * 64;
  const blur = (src, r) => {   // two passes of a separable box blur
    let a = src, b = new Float32Array(N * N);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < N; y++) { let s = 0; const o = y * N; for (let x = -r; x <= r; x++) s += a[o + Math.min(N - 1, Math.max(0, x))];
        for (let x = 0; x < N; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(N - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
      const c = new Float32Array(N * N);
      for (let x = 0; x < N; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(N - 1, Math.max(0, y)) * N + x];
        for (let y = 0; y < N; y++) { c[y * N + x] = s / (2 * r + 1); s += b[Math.min(N - 1, y + r + 1) * N + x] - b[Math.max(0, y - r) * N + x]; } }
      a = c;
    }
    return a;
  };
  const r1 = Math.max(1, Math.round(0.6 / px)), r2 = Math.round(3 / px), B1 = blur(H, r1), B2 = blur(H, r2);
  // 2. crowd: every placed person, spread over a few metres
  const W = new Float32Array(N * N), P = window.__placed || [];
  for (const q of P) { const i = Math.floor((q.x - B.x) / px), j = Math.floor((q.y - B.y) / px); if (i >= 0 && j >= 0 && i < N && j < N) W[j * N + i] += 1; }
  const WB = blur(W, Math.round(2.5 / px));
  // 3. leaf litter under each tree's crown (palms drop little)
  const LF = new Float32Array(N * N);
  for (const t of (typeof PLANTS !== 'undefined' ? PLANTS : [])) {
    const R = (t.sp === 'coconut' ? 3 : (TREE_SP[t.sp] ? TREE_SP[t.sp].R : 3)) * t.s * 1.1, amt = t.sp === 'coconut' ? 0.25 : 0.9, ri = Math.ceil(R / px), ci = Math.floor((t.x - B.x) / px), cj = Math.floor((t.y - B.y) / px);
    if (ci < -ri || cj < -ri || ci > N + ri || cj > N + ri) continue;
    for (let j = Math.max(0, cj - ri); j < Math.min(N, cj + ri); j++) for (let i = Math.max(0, ci - ri); i < Math.min(N, ci + ri); i++) { const d = Math.hypot(i - ci, j - cj) / ri; if (d < 1) LF[j * N + i] += amt * (1 - d * d); }
  }
  const out = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) {
    const h = H[k], o = Math.min(1, Math.max(0, (B1[k] - h) / 0.9) * 0.65 + Math.max(0, (B2[k] - h) / 4) * 0.45);
    out[k * 4] = o * 255; out[k * 4 + 1] = (1 - Math.exp(-WB[k] / (px * px) * 1.6)) * 255; out[k * 4 + 2] = Math.min(1, LF[k]) * 255; out[k * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(out, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  const old = GROUND_U.uGMask.value; GROUND_U.uGMask.value = tex; if (old) old.dispose(); B.w = 1;
  renderer.shadowMap.needsUpdate = true;
  window.__gmaskData = { out, N };
  return { N, people: P.length };
}
