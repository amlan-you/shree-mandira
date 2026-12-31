// The way from the sky view to the Kala Hata doors: every surface the fixed path can see, with the evening light worked out beforehand (30 Dec).
// Nothing here is lit live: colour and light are in the corners and in one light map; one shader draws it all. The path is cut into
// stages, and each stage draws only what can be seen from it.
import * as THREE from 'three';
const D = new URL('../route2/', import.meta.url).href;
const get = async n => { const r = await fetch(D + n); if (!r.ok) throw new Error('could not load ' + n); return r; };
async function bytes(n, k) {   // kept in parts small enough to upload, packed with gzip
  const p = await Promise.all(Array.from({ length: k }, async (_, i) => (await get(n + i + '.bin?v=14')).blob()));
  return new Uint8Array(await new Response(new Blob(p).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
const unsh = (b, o, n, k) => { const r = new Uint8Array(n * k); for (let j = 0; j < k; j++) { const s = o + j * n; for (let i = 0, q = j; i < n; i++, q += k) r[q] = b[s + i]; } return r; };   // bytes were stored kind by kind
const pic = async n => createImageBitmap(await (await get(n)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
export const TONE = `
  vec3 RO(vec3 v){ return (v*(v+0.0245786)-0.000090537)/(v*(0.983729*v+0.4329510)+0.238081); }
  const mat3 AI = mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777), AO = mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602);
  vec3 aces(vec3 c){ return clamp(AO*RO(AI*c), 0.0, 1.0); }
  vec3 grade(vec3 c){ float l=dot(c, vec3(0.299,0.587,0.114)); c=clamp(mix(vec3(l),c,0.95)*vec3(1.06,1.0,0.86)+vec3(0.004,0.002,0.0),0.0,1.0); c=mix(c,c*c*(3.0-2.0*c),0.2); return mix(1.055*pow(c,vec3(0.41666))-0.055, c*12.92, vec3(lessThanEqual(c,vec3(0.0031308)))); }`;
const SUN = new THREE.Vector3(-693.082, 97.421, 12.098).normalize();
// The sun's shafts: for every step of the path, how much open sky lies along each line from the sun outwards, past clouds, towers and trees.
// Worked out beforehand; here it is one look-up. Three axes: round the sun, away from it, along the path.
const SU = new THREE.Vector3(0, 1, 0).addScaledVector(SUN, -SUN.y).normalize(), SV = new THREE.Vector3().crossVectors(SUN, SU);
const v3 = v => `vec3(${v.x.toFixed(6)}, ${v.y.toFixed(6)}, ${v.z.toFixed(6)})`;
const RAYS = `uniform highp sampler3D ry; uniform float rs, rk;
  vec3 shafts(vec3 v){ float a = dot(v, ${v3(SUN)}); if (a < 0.12) return vec3(0.0); vec2 p = vec2(dot(v, ${v3(SU)}), dot(v, ${v3(SV)})) / a; float q = length(p); float k = texture(ry, vec3(atan(p.y, p.x) * 0.15915494, q / (q + 0.35), rs)).r; return vec3(1.0, 0.49, 0.16) * (k * k * rk * smoothstep(0.12, 0.35, a)); }`;
export async function buildRoute(renderer) {
  const M = await (await get('meta.json?v=14')).json(), gl = renderer.getContext(), nv = M.nv, nt = M.nt;
  const [rayB, pb, ab, ib, mb, lm, shB, skyB, ...sheets] = await Promise.all([bytes('r', 1), bytes('p', M.parts.p), bytes('a', M.parts.a), bytes('i', M.parts.i), bytes('m', M.parts.m), pic('light.jpg?v=14'), pic('sheen.webp?v=14'), pic('sky.webp?v=14'), ...Array.from({ length: M.sheets }, (_, i) => pic('tex' + i + '.webp?v=14'))]);
  const attr = (A, b, k, nrm) => new THREE.BufferAttribute(new A(b.buffer), k, nrm), g0 = {};
  g0.position = attr(Float32Array, unsh(pb, 0, nv, 12), 3); g0.u = attr(Uint16Array, unsh(ab, 0, nv, 4), 2); g0.l = attr(Uint16Array, unsh(ab, nv * 4, nv, 4), 2, true); 
  { const c = unsh(ab, nv * 8, nv, 6), y = ab.subarray(nv * 14, nv * 15), q = new Uint16Array(nv * 4), s = new Uint16Array(c.buffer); for (let i = 0; i < nv; i++) { q[i * 4] = s[i * 3]; q[i * 4 + 1] = s[i * 3 + 1]; q[i * 4 + 2] = s[i * 3 + 2]; q[i * 4 + 3] = y[i]; } g0.c = new THREE.BufferAttribute(q, 4, false); }
  const zz = new Uint32Array(unsh(ib, 0, nt * 3, 4).buffer), idx = new Uint32Array(nt * 3); { let p = 0; for (let i = 0; i < zz.length; i++) { const z = zz[i]; p += (z >>> 1) ^ -(z & 1); idx[i] = p; } }
  const mask = new Uint32Array(unsh(mb, 0, nt, 4).buffer);
  // ---- textures: one stack of 512 px layers, filled straight on the graphics card
  const stack = new THREE.DataArrayTexture(null, 512, 512, M.layers);
  { const t = gl.createTexture(), P = renderer.properties.get(stack); renderer.state.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.SRGB8_ALPHA8, 512, 512, M.layers);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (let i = 0; i < M.layers; i++) { const s = sheets[i >> 4], k = i & 15, c = await createImageBitmap(s, (k & 3) * 512, (k >> 2) * 512, 512, 512, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, c); c.close(); }
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const af = gl.getExtension('EXT_texture_filter_anisotropic'); if (af) gl.texParameterf(gl.TEXTURE_2D_ARRAY, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    P.__webglTexture = t; P.__webglInit = true; stack.version = 0; renderer.state.reset(); for (const s of sheets) s.close(); }
  const pt = (im, wrap) => { const t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.encoding = THREE.LinearEncoding; t.needsUpdate = true; return t; };
  const uni = { lm: { value: pt(lm) }, sh: { value: pt(shB) }, st: { value: stack }, sun: { value: SUN }, fd: { value: 0.001 }, gain: { value: 1 }, haze: { value: 1 }, ry: { value: null }, rs: { value: 0 }, rk: { value: M.rk } };
  { const t = new THREE.Data3DTexture(rayB, M.ray[0], M.ray[1], M.ray[2]); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; uni.ry.value = t; }
  const mat = leaf => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: uni, extensions: {},
    vertexShader: `in vec2 u, l; in vec4 c; out vec2 vU; out vec3 vL; out vec3 vC, vW; flat out float vY;
      void main(){ vU = u / 4096.0; vL = vec3(l, l.x + l.y > 0.0 ? 1.0 : 0.0); vec3 q = c.rgb / 65535.0; vC = q * q * ${M.vs.toFixed(4)}; vY = c.a; vec4 w = modelMatrix * vec4(position, 1.0); vW = (transpose(mat3(modelMatrix)) * (w.xyz - cameraPosition)); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp sampler2DArray; uniform sampler2D lm, sh; uniform sampler2DArray st; uniform vec3 sun; uniform float fd, gain, haze; in vec2 vU; in vec3 vL; in vec3 vC, vW; flat in float vY; out vec4 o; ${TONE} ${RAYS}
      void main(){ vec4 t = texture(st, vec3(vU, vY)); ${leaf ? 'if (t.a < 0.42) discard;' : ''}
        vec3 c = vC; float d = length(vW); vec3 v = vW / d; float s = max(dot(v, sun), 0.0);
        ${leaf ? '' : `vec4 L = texture(lm, vL.xy); vec3 q = L.rgb * L.rgb; c += vL.z * q * q * ${M.ls.toFixed(4)};`}
        c *= t.rgb;
        ${leaf ? '' : `float k = texture(sh, vL.xy).r * vL.z; vec3 r = vec3(v.x, -v.y, v.z); float h = max(dot(r, sun), 0.0); c += vec3(1.0, 0.62, 0.27) * (k * k * t.g * 1.6 * (0.55 * pow(h, 6.0) + 0.9 * pow(h, 28.0)) * (0.15 + 0.85 * pow(1.0 - max(-v.y, 0.0), 4.0)));`}
        c = aces(c * gain * 0.8333); float f = 1.0 - exp(-fd * fd * d * d); c = mix(c, vec3(0.7843, 0.5843, 0.3529), f);
        c += shafts(v) * (0.45 + 0.55 * (1.0 - exp(-d * 0.03))) + vec3(1.0, 0.5, 0.18) * (0.06 * pow(s, 6.0) * haze * (1.0 - exp(-d * 0.011)));   // the shafts lie over what is far more than over what is near
        o = vec4(grade(aces(c * 0.8333)), 1.0); }` });
  const group = new THREE.Group(); group.name = 'route'; const mo = mat(false), ml = mat(true);
  // ---- stages: 0 to 7 the flight, 8 to 27 the walk; each flight stage is drawn with the next one, the walk each with its neighbours
  const G3 = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]], WIN = [], of = [];
  for (let s = 0; s < 28; s++) of.push(s);
  for (const w of G3) WIN.push(w); for (let s = 8; s < 28; s++) WIN.push([s - 1, s, s + 1].filter(x => x < 28));
  const st = WIN.map(w => { let m = 0; for (const s of w) m |= 1 << s; const mk = (a, b, mt) => { let n = 0; for (let t = a; t < b; t++) if (mask[t] & m) n++; const I = new Uint32Array(n * 3); let k = 0; for (let t = a; t < b; t++) if (mask[t] & m) { I[k++] = idx[t * 3]; I[k++] = idx[t * 3 + 1]; I[k++] = idx[t * 3 + 2]; }
      const g = new THREE.BufferGeometry(); for (const a in g0) g.setAttribute(a, g0[a]); g.setIndex(new THREE.BufferAttribute(I, 1)); const q = new THREE.Mesh(g, mt); q.frustumCulled = false; q.matrixAutoUpdate = false; q.visible = false; group.add(q); return q; };
    return [mk(0, M.nop, mo), mk(M.nop, nt, ml)]; });
  // ---- the sky: one picture, drawn last, only where nothing else is
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: pt(skyB, true) }, ry: uni.ry, rs: uni.rs, rk: uni.rk },
    vertexShader: 'out vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix * modelMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; gl_Position.z *= 0.999999; }',
    fragmentShader: `uniform sampler2D t; in vec3 vD; out vec4 o; ${TONE} ${RAYS}
      void main(){ vec3 d = normalize(vD); float a = atan(d.x, d.z) * 0.15915494 + 0.5, e = asin(clamp(d.y, -1.0, 1.0)); vec3 q = textureLod(t, vec2(a, 1.0 - clamp((e + 0.10471976) / 1.67551608, 0.0005, 0.9995)), 0.0).rgb; vec3 c = q * q * ${M.sk.toFixed(4)};
        float s = dot(d, ${v3(SUN)}); c = mix(c, vec3(5.0, 2.9, 1.15), smoothstep(0.99980, 0.99990, s) * 0.92); c += shafts(d); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5; o = vec4(grade(aces(c * 0.8333)) + n / 255.0, 1.0); }` }));
  sky.frustumCulled = false; sky.renderOrder = 50; group.add(sky);
  let cur = -1; const api = { group, uni, meta: M, stages: st, count: () => cur < 0 ? 0 : st[cur].reduce((a, q) => a + q.geometry.index.count / 3, 0),
    stage: s => { const w = s < 0 ? -1 : of[Math.max(0, Math.min(27, s))]; if (w === cur) return; if (cur >= 0) for (const q of st[cur]) q.visible = false; cur = w; if (w >= 0) for (const q of st[w]) q.visible = true; sky.visible = w >= 0; },
    height: y => { uni.fd.value = 0.001 * Math.max(0.25, Math.min(1, 1 - (y - 60) / 600)); }, warm: (r, sc, cam) => { const keep = cur; for (const w of st) for (const q of w) q.visible = true; r.render(sc, cam); for (const w of st) for (const q of w) q.visible = false; cur = -1; api.stage(keep < 0 ? 0 : 0); } };
  return api;
}
