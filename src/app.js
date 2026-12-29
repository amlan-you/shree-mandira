import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeBufferGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
__EXPLORE_IMPORT__
__VIMANA__

const PLAN = JSON.parse(document.getElementById('plan').textContent);
/* corrections from the audit (26 Dec, claude/shree-mandira-audit.md):
   Kurma Bedha 420 x 315 ft (128 x 96 m) and about 5 ft thick (Odisha Review, harekrsna.com): its west side moves in, and shrines in
   the way move east with it; Bada Danda 180 ft (55 m) wide (OrissaPOST); the Snana Mandapa is built on its own further down */
{ const W = PLAN.walls[1]; W.x0 = W.x1 - 128; W.thick = 1.5;
  for (const f of PLAN.shrines) if (f.x0 < W.x0 + W.thick + 0.5) { const d = W.x0 + W.thick + 0.5 - f.x0; f.x0 += d; f.x1 += d; }
  { const ar = PLAN.outer_court.find(f => /Ananda Bazar arcade/.test(f.name)); if (ar) ar.x0 = 56; }   // narrowed to 4 m, clear of the inner wall (27 Dec map)
  const sg = PLAN.shrines.find(f => /Shrine group/.test(f.name) && f.y0 < -20 && f.y1 > -2); if (sg) sg.x1 = Math.min(sg.x1, -61.5);   // clear of Narasimha
  const bd = PLAN.outside.find(f => /Bada/.test(f.name)); if (bd) bd.w = 55;
  PLAN.outer_court = PLAN.outer_court.filter(f => !/Snana/.test(f.name));
  // (28 Dec, round 3, Amlan: "a temple sits right in the west inner gate's opening") the shrine north of that gate, where his map
  // puts it: clear of the passage (y 1.2..4.8). The old override never applied: the line above had already moved its x0
  const sw = PLAN.shrines.find(f => f.name === 'Shrine' && f.x0 < -60 && f.y0 < 5); if (sw) Object.assign(sw, { x0: -70.5, x1: -63.95, y0: 6.45, y1: 13, fixed: true }); }
const ROAD = 0, OUTER = 1.4, INNER = 15 * 5.1 / 22;   // the outer court is 7 steps up from the road; the inner court 15 steps up from the Simhadwara (the other 7 of the 22 are at the nata mandapa's entrance)            // ground levels, metres above road
const V = (x, y) => new THREE.Vector3(x, 0, -y);    // plan (x east, y north) -> three
let rng = 7; const rand = () => (rng = (rng * 16807) % 2147483647) / 2147483647;

/* ---------- (28 Dec, realism round 1) tile breaking: the textures drawn in code repeat every couple of metres, and the repeat shows as
   bands along walls and floors. Materials marked TILE_BREAK sample their map three times, shifted along the courses, and pick between
   them by a slow noise, then vary the brightness over a larger scale, so no tile is seen twice the same. */
THREE.ShaderChunk.map_pars_fragment += `
#ifdef TILE_BREAK
  float tbH( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float tbN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( tbH( i ), tbH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( tbH( i + vec2( 0.0, 1.0 ) ), tbH( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
#endif`;
THREE.ShaderChunk.map_fragment = THREE.ShaderChunk.map_fragment.replace('vec4 sampledDiffuseColor = texture2D( map, vUv );', `
  #ifdef TILE_BREAK
    float tn = tbN( vUv * 0.55 ) * 0.65 + tbN( vUv * 1.7 + 3.1 ) * 0.35;
    vec4 tA = texture2D( map, vUv ), tB = texture2D( map, vUv + vec2( 0.437, 0.0 ) ), tC = texture2D( map, vUv + vec2( 0.719, 0.0 ) );
    vec4 sampledDiffuseColor = mix( mix( tA, tB, smoothstep( 0.36, 0.42, tn ) ), tC, smoothstep( 0.62, 0.68, tn ) );
    float tv = tbN( vUv * 0.09 + 11.0 ) * 0.7 + tbN( vUv * 0.31 + 5.0 ) * 0.3;
    sampledDiffuseColor.rgb *= mix( 0.84, 1.1, tv );
  #else
    vec4 sampledDiffuseColor = texture2D( map, vUv );
  #endif`);

/* ---------- (28 Dec, realism round 3) weathering, in world space, on walls, plaster and stone (materials marked WEATHER):
   damp and dirt rising from the ground, rain streaks down vertical faces, dark lichen on faces that look up, and (MOSS) green moss low
   down. The ground is the inner court inside the Kurma Bedha, the outer court elsewhere. */
THREE.ShaderChunk.common += `
#ifdef WEATHER
  varying vec3 vWPos;
#endif`;
THREE.ShaderChunk.project_vertex += `
#ifdef WEATHER
  vWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  #ifdef USE_INSTANCING
    vWPos = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
  #endif
#endif`;
THREE.ShaderChunk.map_pars_fragment += `
#ifdef WEATHER
  float wH( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 45758.5453 ); }
  float wN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( wH( i ), wH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( wH( i + vec2( 0.0, 1.0 ) ), wH( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
  float wF( vec2 p ) { return wN( p ) * 0.55 + wN( p * 2.3 + 1.7 ) * 0.3 + wN( p * 5.1 + 4.2 ) * 0.15; }
#endif`;
THREE.ShaderChunk.map_fragment += `
#ifdef WEATHER
  {
    vec3 wn = normalize( cross( dFdx( vWPos ), dFdy( vWPos ) ) );
    bool inner = vWPos.x > -72.0 && vWPos.x < 56.0 && -vWPos.z > -48.5 && -vWPos.z < 48.0;
    float ground = inner ? ${INNER.toFixed(3)} : ${OUTER.toFixed(3)}, h = vWPos.y - ground, vert = 1.0 - abs( wn.y );
    float along = abs( wn.x ) > abs( wn.z ) ? vWPos.z : vWPos.x;
    // damp and dirt at the foot of the wall: a ragged band, browner and darker
    float damp = ( 1.0 - smoothstep( 0.0, 0.55 + 0.75 * wF( vec2( along * 0.7, 3.0 ) ), h ) ) * vert;
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.66, 0.6, 0.52 ), damp * WEATHER );
    // rain streaks: long thin stains running down
    float st = smoothstep( 0.55, 0.95, wN( vec2( along * 2.4, vWPos.y * 0.18 ) ) ) * smoothstep( 0.3, 0.8, wN( vec2( along * 0.35, vWPos.y * 0.05 + 7.0 ) ) );
    diffuseColor.rgb *= 1.0 - 0.22 * st * vert * WEATHER;
    // lichen and soot on faces that look up (tier tops, copings, ledges)
    float up = smoothstep( 0.45, 0.9, wn.y ), li = smoothstep( 0.35, 0.75, wF( vWPos.xz * 0.6 + vWPos.y * 0.3 ) );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.55, 0.55, 0.52 ), up * li * 0.75 * WEATHER );
    // broad blotches of grime over everything
    diffuseColor.rgb *= mix( 1.0, 0.86, smoothstep( 0.45, 0.85, wF( vec2( along * 0.18, vWPos.y * 0.25 ) + vWPos.xz * 0.05 ) ) * WEATHER );
    #ifdef MOSS
      float ms = ( 1.0 - smoothstep( 0.0, 0.35 + 0.9 * wF( vec2( along * 0.5, 9.0 ) ), h ) ) * smoothstep( 0.4, 0.7, wF( vec2( along * 1.3, vWPos.y * 1.3 ) ) );
      ms = max( ms, up * smoothstep( 0.62, 0.8, wF( vWPos.xz * 1.1 + 3.0 ) ) * 0.8 );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.2, 0.25, 0.12 ) * ( 0.8 + 0.4 * wN( vWPos.xz * 7.0 ) ), ms * MOSS );
    #endif
  }
#endif`;

// (28 Dec) materials marked NO_SUN take no light from the sun at all: the sanctum, lit only by its own lamps as in the VR darshan.
// Shadows could not keep it out: at sunrise the sun runs straight down the temple's axis through the open doors.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( NO_SUN )');
// (29 Dec, Amlan: the road still shines) materials marked NO_SPEC keep no highlight and no sky reflection at all: even fully rough,
// a low evening sun ahead gave tar and concrete a broad glaze
THREE.ShaderChunk.lights_fragment_end = THREE.ShaderChunk.lights_fragment_end + '\n#ifdef NO_SPEC\n reflectedLight.directSpecular = vec3( 0.0 ); reflectedLight.indirectSpecular = vec3( 0.0 );\n#endif\n';

/* ---------- the earth bends away from the temple, so distant ground and town sink towards the horizon ---------- */
const CURVE_K = 1 / (2 * 4000), CURVE_R0 = 300;   // flat within 300 m of the temple; beyond, as if the earth's radius were 4 km (10 m down at 500 m, 180 m at 1.5 km)
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;',
  `vec4 cwp = modelMatrix * mvPosition; float cR = max( length( cwp.xz ) - ${CURVE_R0.toFixed(1)}, 0.0 ); cwp.y -= cR * cR * ${CURVE_K.toExponential(6)}; mvPosition = viewMatrix * cwp;`);
THREE.ShaderChunk.worldpos_vertex = THREE.ShaderChunk.worldpos_vertex.replace('worldPosition = modelMatrix * worldPosition;',
  `worldPosition = modelMatrix * worldPosition; float wR = max( length( worldPosition.xz ) - ${CURVE_R0.toFixed(1)}, 0.0 ); worldPosition.y -= wR * wR * ${CURVE_K.toExponential(6)};`);
// haze that glows towards the sun: the fog takes on the sunlight's colour when you look into the light
THREE.ShaderChunk.fog_pars_vertex = THREE.ShaderChunk.fog_pars_vertex.replace('#ifdef USE_FOG', '#ifdef USE_FOG\n  varying vec2 vFarXZ;');
THREE.ShaderChunk.fog_vertex = THREE.ShaderChunk.fog_vertex.replace('#ifdef USE_FOG', '#ifdef USE_FOG\n  vFarXZ = ( inverse( viewMatrix ) * mvPosition ).xz;');
THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace('#ifdef USE_FOG', '#ifdef USE_FOG\n  varying vec2 vFarXZ;');
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  fogFactor = max( fogFactor, smoothstep( 480.0, 680.0, length( vFarXZ ) ) );
  vec3 fogC = fogColor;
  #if ( defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG ) ) && NUM_DIR_LIGHTS > 0
    float sunAmt = max( dot( normalize( - vViewPosition ), directionalLights[ 0 ].direction ), 0.0 );
    fogC += directionalLights[ 0 ].color * ( 0.006 * pow( sunAmt, 4.0 ) + 0.025 * pow( sunAmt, 24.0 ) );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogC, fogFactor );
#endif`;

/* ---------- renderer, scene ---------- */
// (29 Dec, "on VR everything fell apart") a standalone headset (Quest, Pico) gets a light page: no screen effects (they are drawn
// straight, as in the headset itself), the phone-sized scene, no kept drawing buffer, one pixel per pixel. ?lite=1 / ?lite=0 force it
const QL = new URLSearchParams(location.search).get('lite');
const LITE = QL !== null ? QL === '1' : /OculusBrowser|Quest|Pico|Wolvic|VR Safari/i.test(navigator.userAgent);
window.__lite = LITE; if (LITE) window.__VR_LITE = true;   // the sanctum's modules read this when they load: the VR darshan's headset build
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !LITE, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
// phones and tablets get a lighter scene: lower resolution, smaller shadows, fewer people, simpler trees
const QM = new URLSearchParams(location.search).get('mobile');   // ?mobile=1 or ?mobile=0 forces either
const MOBILE = QM !== null ? QM === '1' : LITE || (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) || Math.max(screen.width, screen.height) < 900;
window.__mobile = MOBILE;
renderer.setPixelRatio(LITE ? 1 : Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = THREE.PCFSoftShadowMap;   // no shadows on a headset's own browser
// (28 Dec, round 2) the sun does not move, so its shadow map is drawn only when something changes (time of day, a model arriving),
// not every frame: that pass drew every triangle in the scene a second time, half the cost of a frame
renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
{ let n = 0; const t = setInterval(() => { renderer.shadowMap.needsUpdate = true; if (++n > 20) clearInterval(t); }, 1000); }   // while the scene is still filling in
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 1, 6000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.6; controls.minDistance = 2; controls.maxDistance = 460;
window.__s = { scene, camera, renderer, controls, THREE }; window.__skyMatRef = () => skyMat; setTimeout(() => { window.__s.MAT = MAT; }, 0);

/* ---------- textures ---------- */
function canvasTex(w, h, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8; t.repeat.set(rep, rep); return t;
}
function noise(g, w, h, base, amp, n) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = (rand() - 0.5) * amp; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; const s = 1 + rand() * 3; g.fillRect(rand() * w, rand() * h, s, s); }
}
// masonry courses: 1 texture unit = 2 m; courses every 0.4 m
const courseTex = (base, line, amp) => canvasTex(256, 256, (g, w, h) => {
  noise(g, w, h, base, amp, 9000);
  for (let r = 0; r < 5; r++) {
    const y = r * h / 5; g.fillStyle = line; g.fillRect(0, y, w, 2.5);
    let x = rand() * 40; while (x < w) { g.fillRect(x, y, 2, h / 5); x += 30 + rand() * 45; }
  }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(20,15,10,${0.04 + rand() * 0.08})`; g.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 10 + rand() * 50); }
});
const groundTex = (base, amp) => canvasTex(256, 256, (g, w, h) => noise(g, w, h, base, amp, 14000));
const uvScale = 0.5; // texture repeats per metre
/* ---------- materials, all drawn in code (26 Dec): colours from Amlan's reference photos and published sources ----------
   Meghanada Pacheri: dressed laterite, lime-plastered band and rounded merlons on top (Odisha Review; his photo).
   Parikrama: khondalite paving, sandstone bollards, laterite plinth with an iron railing round a 7 m green buffer.
   Bada Danda: asphalt; the buildings along it light peach with white borders (Berger, 2026).
   Each texture tiles exactly; M is the size of one tile in metres. */
const PWAIT = [];
function tileNoise(seed, Px, Py = Px) {          // tileable fbm on [0,1)^2; base period Px x Py cells
  const r = srng(seed), oct = [];
  for (let o = 0; o < 5; o++) { const px = Px << o, py = Py << o, g = new Float32Array(px * py); for (let i = 0; i < g.length; i++) g[i] = r(); oct.push([px, py, g]); }
  const vn = (px, py, g, x, y) => { x *= px; y *= py; const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
    const A = g[y0 * px + x0], B = g[y0 * px + x1], C = g[y1 * px + x0], D = g[y1 * px + x1]; return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v; };
  return (x, y, n = 4) => { let s = 0, a = 0.5, t = 0; for (let o = 0; o < n; o++) { s += vn(oct[o][0], oct[o][1], oct[o][2], x, y) * a; t += a; a *= 0.5; } return s / t; };
}
const clamp8 = v => v < 0 ? 0 : v > 255 ? 255 : v;
// a texture from a per-pixel colour function f(u, v, i) -> [r, g, b]; tiles when f does
function procTex(N, f, M, uvPerM = uvScale) {
  const t = texFromPixels(N, px => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = f(x / N, y / N), i = (y * N + x) * 4; px[i] = clamp8(c[0]); px[i + 1] = clamp8(c[1]); px[i + 2] = clamp8(c[2]); px[i + 3] = 255; } });
  t.repeat.set(1 / (uvPerM * M), 1 / (uvPerM * M)); return t;
}
const withRepeat = (t, M, uvPerM) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(1 / (uvPerM * M), 1 / (uvPerM * M)); return c; };
// slabs in courses: rows (count) of slabs whose lengths fall in [minL, maxL] (fractions of the tile); returns a lookup
function slabLayout(seed, rows, minL, maxL, rowVar = 0) {
  const r = srng(seed), R = [];
  let hs = []; for (let k = 0; k < rows; k++) hs.push(1 + (r() - 0.5) * 2 * rowVar); const hsum = hs.reduce((a, b) => a + b, 0);
  let acc = 0;
  for (let k = 0; k < rows; k++) {
    const ls = []; let s = 0; while (s < 1) { const l = minL + r() * (maxL - minL); ls.push(l); s += l; }
    const br = [0]; let c = 0; for (const l of ls) { c += l / s; br.push(c); }
    R.push({ y0: acc, y1: acc + hs[k] / hsum, br, shift: r(), tones: ls.map(() => r()), tones2: ls.map(() => r()) }); acc += hs[k] / hsum;
  }
  return (u, v) => {       // -> { row, k, du (distance to nearest vertical joint, tile units), dv, tone, tone2 }
    let row = R[R.length - 1]; for (const q of R) if (v < q.y1) { row = q; break; }
    const w = ((u - row.shift) % 1 + 1) % 1; let k = 0; while (k < row.br.length - 2 && w >= row.br[k + 1]) k++;
    return { du: Math.min(w - row.br[k], row.br[k + 1] - w), dv: Math.min(v - row.y0, row.y1 - v), tone: row.tones[k], tone2: row.tones2[k], k, row };
  };
}
// stone slabs: base colour, tone spread, joint colour and width (tile units), soft wear near joints, mottling and speckle
function slabTex({ N = 1024, M, uvPerM = uvScale, rows, minL, maxL, rowVar = 0, base, spread = 0.08, hue = [0, 0, 0], joint, jw = 0.002, wear = 0.006, mott = 0.07, speck = 0, speckCol = [90, 40, 40], seed = 1 }) {
  const L = slabLayout(seed, rows, minL, maxL, rowVar), n1 = tileNoise(seed + 1, 6), n2 = tileNoise(seed + 2, 48), n3 = tileNoise(seed + 3, 160), r = srng(seed + 4);
  return procTex(N, (u, v) => {
    const s = L(u, v), d = Math.min(s.du, s.dv), k = 1 + (s.tone - 0.5) * 2 * spread, h = (s.tone2 - 0.5) * 2;
    let c = [base[0] * k + hue[0] * h, base[1] * k + hue[1] * h, base[2] * k + hue[2] * h];
    const m = 1 + (n1(u, v) - 0.5) * mott * 2 + (n2(u, v) - 0.5) * mott * 1.2 + (n3(u, v) - 0.5) * mott * 0.8;
    c = c.map(x => x * m);
    if (d < wear) { const t = 1 - d / wear; c = c.map(x => x * (1 - 0.07 * t * t)); }
    if (d < jw) { const t = Math.min(1, (jw - d) / (jw * 0.6)); c = c.map((x, i) => x + (joint[i] - x) * t); }
    if (speck && r() < speck) c = c.map((x, i) => x * 0.55 + speckCol[i] * 0.45);
    return c;
  }, M, uvPerM);
}
// plaster or weathered render: mottled, with streaks running down from the top
function renderTex({ N = 512, M = 4, base, streak = [0, 0, 0], sAmt = 0.1, mott = 0.05, grain = 0.03, seed = 7 }) {
  const n1 = tileNoise(seed, 5), n2 = tileNoise(seed + 1, 14, 3), n4 = tileNoise(seed + 4, 3, 6), n3 = tileNoise(seed + 2, 90), r = srng(seed + 3);
  return procTex(N, (u, v) => {
    const m = 1 + (n1(u, v) - 0.5) * mott * 2 + (r() - 0.5) * grain + (n3(u, v) - 0.5) * mott;
    const st = Math.max(0, n2(u, v) * 0.6 + n4(u, v) * 0.4 - 0.5) * 2 * sAmt * 4 * (1 - v * 0.5);
    return [0, 1, 2].map(i => (base[i] * (1 - st) + streak[i] * st) * m);
  }, M);
}
// loose surfaces: sand, grass, asphalt
function grainTex({ N = 512, M = 6, uvPerM = uvScale, base, alt = base, mix = 0.3, mott = 0.08, grain = 0.12, fleck = 0, fleckCol = [255, 255, 255], seed = 11 }) {
  const n1 = tileNoise(seed, 4), n2 = tileNoise(seed + 1, 24), r = srng(seed + 2);
  return procTex(N, (u, v) => {
    const a = Math.min(1, Math.max(0, (n1(u, v) - 0.5) * 3 + 0.5)) * mix, m = 1 + (n2(u, v) - 0.5) * mott * 2 + (r() - 0.5) * grain;
    let c = [0, 1, 2].map(i => (base[i] * (1 - a) + alt[i] * a) * m);
    if (fleck && r() < fleck) c = c.map((x, i) => x * 0.4 + fleckCol[i] * 0.6);
    return c;
  }, M, uvPerM);
}
const TX = {
  // dressed laterite of the outer wall: courses 0.3 m, blocks 0.4-0.75 m, mauve-brown with grey and rust blocks, pitted
  laterite: slabTex({ M: 2.4, N: 768, rows: 8, minL: 0.17, maxL: 0.31, base: [138, 126, 122], spread: 0.07, hue: [5, 0, -2], joint: [112, 102, 98], jw: 0.004, wear: 0.012, mott: 0.09, speck: 0.03, speckCol: [60, 45, 40], seed: 301 }),
  plinth: slabTex({ M: 2.4, N: 512, rows: 6, minL: 0.22, maxL: 0.4, base: [118, 98, 86], spread: 0.08, hue: [6, 0, -3], joint: [84, 70, 62], jw: 0.004, wear: 0.01, mott: 0.09, speck: 0.03, speckCol: [55, 40, 32], seed: 307 }),
  // lime render of the upper band: greyed, with dark rain streaks from the top
  limeBand: renderTex({ M: 4, base: [204, 200, 186], streak: [112, 116, 104], sAmt: 0.22, mott: 0.06, seed: 311 }),
  lime: renderTex({ M: 4, base: [236, 228, 212], streak: [168, 156, 136], sAmt: 0.09, mott: 0.05, seed: 313 }),   // warm lime-wash (28 Dec, round 3)
  // khondalite paving of the Parikrama: 4 m tile, courses 0.67 m, slabs 0.8-1.6 m, pinkish beige with garnet flecks
  khond: slabTex({ M: 4, N: 1024, rows: 6, minL: 0.2, maxL: 0.4, base: [208, 172, 148], spread: 0.06, hue: [5, 0, -4], joint: [158, 128, 110], jw: 0.0016, wear: 0.004, mott: 0.05, speck: 0.012, speckCol: [120, 60, 55], seed: 321 }),
  // old floors inside the temple: big slabs in irregular courses, muted grey-brown, worn
  // (28 Dec, round 2) plain grain for the worn steps: the joints come from the blocks themselves, so the texture has none
  stepStone: slabTex({ M: 3, N: 512, rows: 1, minL: 1, maxL: 1, base: [164, 148, 128], spread: 0.0, hue: [6, 2, -4], joint: [164, 148, 128], jw: 0.0001, wear: 0.01, mott: 0.12, speck: 0.012, speckCol: [86, 74, 62], seed: 341 }),
  court: slabTex({ M: 6, N: 1024, rows: 6, minL: 0.13, maxL: 0.36, rowVar: 0.3, base: [158, 142, 124], spread: 0.1, hue: [6, 2, -4], joint: [104, 92, 80], jw: 0.0022, wear: 0.008, mott: 0.08, speck: 0.006, speckCol: [80, 70, 60], seed: 331 }),
  sand: grainTex({ M: 6, uvPerM: 0.1, base: [214, 200, 172], alt: [196, 180, 150], mix: 0.35, mott: 0.06, grain: 0.1, seed: 341 }),
  grass: grainTex({ M: 4, base: [88, 116, 58], alt: [124, 132, 70], mix: 0.45, mott: 0.12, grain: 0.22, fleck: 0.02, fleckCol: [60, 80, 40], seed: 343 }),
  asphalt: grainTex({ M: 8, uvPerM: 0.1, base: [96, 97, 100], alt: [112, 112, 114], mix: 0.4, mott: 0.05, grain: 0.12, fleck: 0.02, fleckCol: [150, 146, 140], seed: 347 }),
  // weathered khondalite of the small rekha shrines; polished black chlorite of the door frames and the Aruna stambha
  stone: renderTex({ M: 3, base: [124, 110, 100], streak: [62, 58, 56], sAmt: 0.25, mott: 0.1, grain: 0.06, seed: 351 }),
  black: grainTex({ M: 2, base: [56, 56, 54], alt: [44, 46, 46], mix: 0.4, mott: 0.05, grain: 0.1, fleck: 0.01, fleckCol: [110, 110, 104], seed: 353 }),
  gold: grainTex({ M: 1, base: [222, 176, 80], alt: [196, 148, 60], mix: 0.5, mott: 0.08, grain: 0.06, seed: 355 }),
};
TX.khondRoad = withRepeat(TX.khond, 4, 0.1);   // for the corridor and plaza, whose UVs run 0.1 per metre
// the railing on the plinth: iron bars with a row of rings and spikes along the top, alpha cut
TX.rail = canvasTex(512, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  g.fillRect(0, 12, w, 6); g.fillRect(0, 58, w, 6); g.fillRect(0, h - 14, w, 6);
  for (let x = 6; x < w; x += 25.6) { g.fillRect(x - 1.5, 0, 3, h); g.beginPath(); g.moveTo(x - 4, 6); g.lineTo(x, 0); g.lineTo(x + 4, 6); g.fill(); }
  g.lineWidth = 3; for (let x = 6 + 12.8; x < w; x += 25.6) { g.beginPath(); g.arc(x, 38, 10, 0, Math.PI * 2); g.stroke(); }
}); TX.rail.encoding = THREE.LinearEncoding;
const M = (col, map, extra = {}) => { const m = new THREE.MeshStandardMaterial({ color: col, map, roughness: 0.92, metalness: 0, flatShading: true, ...extra }); if (map) m.defines = { TILE_BREAK: '' }; return m; };
const MAT = {
  vimana: M(0xffffff, TX.stone), stoneDark: M(0xffffff, TX.stone), plaster: M(0xffffff, TX.lime), carvedStone: M(0x9c857a, TX.lime), ochreRed: M(0xc4643c, TX.lime),
  laterite: M(0xffffff, TX.laterite), plinth: M(0xffffff, TX.plinth), limeBand: M(0xffffff, TX.limeBand), coping: M(0xf6f3ec, TX.lime), innerWall: M(0xf0e4c8, TX.lime),
  court: M(0xffffff, TX.court, { flatShading: false }), sand: M(0xffffff, TX.sand, { flatShading: false }), grass: M(0xffffff, TX.grass, { flatShading: false }),
  paving: M(0xffffff, TX.court, { flatShading: false }), khond: M(0xffffff, TX.khond, { flatShading: false }), khondRoad: M(0xffffff, TX.khondRoad, { flatShading: false, side: THREE.DoubleSide }),
  road: M(0xffffff, TX.asphalt, { flatShading: false, side: THREE.DoubleSide, roughness: 0.85 }), bada: M(0xffffff, TX.asphalt, { flatShading: false, side: THREE.DoubleSide, roughness: 0.85 }),
  bollard: M(0xd2a070, TX.lime, { flatShading: false }),
  rail: new THREE.MeshStandardMaterial({ color: 0x2b2b2d, map: TX.rail, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.55 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x5a4a38, metalness: 0.85, roughness: 0.35 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffffff, map: TX.gold, metalness: 0.7, roughness: 0.4 }),
  roofRed: M(0xb0503a, TX.lime), roofGrey: M(0xb9b6ae, TX.lime), roofSolar: M(0x3c4a5c, null, { roughness: 0.4 }), roofBlue: M(0x3f6fa8, null),
  gatePaint: M(0xf0ebe0, TX.lime), water: new THREE.MeshStandardMaterial({ color: 0x2c5f78, roughness: 0.15, metalness: 0.2 }),
  black: M(0xffffff, TX.black, { roughness: 0.6 }), white: M(0xf7f4ee, TX.lime), paintRoof: M(0xffffff, TX.lime, { vertexColors: true }), pink: M(0xe8b0a2, TX.lime),
  statue: M(0xffffff, canvasTex(256, 256, (g, w, h) => noise(g, w, h, '#9d9283', 0.22, 16000)), { flatShading: false, roughness: 0.85 }), statueBase: M(0xd9cfbf, TX.lime),
};
const T = { sand: TX.sand };
__GROUND__
Promise.all(PWAIT).then(() => { window.__photosReady = true; });


/* ---------- geometry helpers ---------- */
// pancha-ratha plan: unit polygon, raha projects r, anuratha a, konaka 0; returns [x,z] with max extent 1
function rathaPlan(a = 0.05, r = 0.1, segs = [0.6, 0.25]) {
  const prof = [[-1, 0], [-segs[0], 0], [-segs[0], a], [-segs[1], a], [-segs[1], r], [segs[1], r], [segs[1], a], [segs[0], a], [segs[0], 0]];
  const pts = [];
  for (let k = 0; k < 4; k++) {
    const th = k * Math.PI / 2, n = [Math.cos(th), Math.sin(th)], t = [-Math.sin(th), Math.cos(th)];
    for (const [u, o] of prof) pts.push([(n[0] * (1 + o) + t[0] * u) / (1 + r), (n[1] * (1 + o) + t[1] * u) / (1 + r)]);
  }
  return pts;
}
const SQUARE = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(p => [p[0], p[1]]);
// loft a plan polygon through rings {y, s (half-width m), sx?} ; flat shaded, UV = perimeter/height in metres
function loft(poly, rings, cap = true) {
  const pos = [], uv = [];
  const P = (ring, i) => { const p = poly[i % poly.length]; return [p[0] * ring.s * (ring.sx || 1), ring.y, p[1] * ring.s]; };
  for (let r = 0; r < rings.length - 1; r++) {
    const A = rings[r], B = rings[r + 1]; let per = 0;
    for (let i = 0; i < poly.length; i++) {
      const a0 = P(A, i), a1 = P(A, i + 1), b0 = P(B, i), b1 = P(B, i + 1);
      const L = Math.hypot(a1[0] - a0[0], a1[2] - a0[2]);
      pos.push(...a0, ...b1, ...a1, ...a0, ...b0, ...b1);
      const u0 = per * uvScale, u1 = (per + L) * uvScale; per += L;
      uv.push(u0, A.y * uvScale, u1, B.y * uvScale, u1, A.y * uvScale, u0, A.y * uvScale, u0, B.y * uvScale, u1, B.y * uvScale);
    }
  }
  if (cap) { const R = rings[rings.length - 1]; for (let i = 1; i < poly.length - 1; i++) { const a = P(R, 0), b = P(R, i), c = P(R, i + 1); pos.push(...a, ...c, ...b); uv.push(0, 0, 0, 0, 0, 0); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}
// (28 Dec) a floor under a lofted tower, facing down: without it, a roof seen from below was open, and looked hollow
function capUnder(poly, ring) { const pos = [], P = i => { const p = poly[i % poly.length]; return [p[0] * ring.s * (ring.sx || 1), ring.y, p[1] * ring.s]; };
  for (let i = 1; i < poly.length - 1; i++) pos.push(...P(0), ...P(i), ...P(i + 1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); g.computeVertexNormals(); return g; }
function lathe(profile, seg = 32) { // profile [[r,y]]
  const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[0], p[1])), seg); return g.toNonIndexed();
}
function amalaka(R, h, ribs = 32) {
  const pts = []; const N = 10;
  for (let i = 0; i <= N; i++) { const v = i / N; pts.push([R * (0.62 + 0.38 * Math.sin(Math.PI * v)), h * v]); }
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), ribs * 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z); const k = 1 + 0.07 * Math.max(0, Math.cos(a * ribs)) - 0.04; p.setX(i, Math.cos(a) * r * k); p.setZ(i, Math.sin(a) * r * k); }
  return g.toNonIndexed();
}
const kalasa = s => lathe([[0, 0], [0.55 * s, 0], [0.62 * s, 0.25 * s], [0.5 * s, 0.75 * s], [0.25 * s, 0.95 * s], [0.3 * s, 1.15 * s], [0.12 * s, 1.35 * s], [0.06 * s, 1.7 * s], [0, 1.8 * s]], 20);
const place = (g, x, y, z, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };

/* ---------- generators ---------- */
// mouldings for pitha+bada: returns rings starting at y0, half-width hw
function baseRings(y0, hw, pitha, bada) {
  const p = pitha, b = bada, R = [];
  const add = (dy, k) => R.push({ y: y0 + dy, s: hw * k });
  add(0, 1.07); add(p * 0.3, 1.07); add(p * 0.3, 1.04); add(p * 0.62, 1.04); add(p * 0.62, 1.06); add(p, 1.06); add(p, 1.0);
  // pabhaga: five mouldings
  for (let i = 0; i < 5; i++) { const yy = p + b * 0.04 * i; add(yy, 1.0); add(yy + b * 0.02, 1.025); add(yy + b * 0.04, 1.0); }
  add(p + b * 0.48, 1.0); add(p + b * 0.48, 1.03); add(p + b * 0.56, 1.03); add(p + b * 0.56, 1.0); // bandhana
  add(p + b * 0.9, 1.0); add(p + b * 0.9, 1.035); add(p + b * 0.95, 1.05); add(p + b, 1.05); add(p + b, 0.99); // varanda
  return R;
}
// Rekha deula (curvilinear tower). opts: W, H (to top of finial), pitha, bada, mastaka scale, plan, ayudha
function rekha({ W, H, pitha = W * 0.07, bada = W * 0.37, plan = rathaPlan(0.06, 0.12), finial = 'kalasa', anga = false }) {
  const hw = W / 2, parts = [];
  const top = { beki: 0.045, amal: 0.06, khap: 0.03, kal: 0.05, ay: finial === 'chakra' ? 0.065 : 0 };
  const mast = (top.beki + top.amal + top.khap + top.kal + top.ay) * H;
  const y0 = pitha + bada, hg = H - y0 - mast;
  const R = baseRings(0, hw, pitha, bada);
  const sTop = 0.43, N = 80;
  const sAt = t => hw * (1 - (1 - sTop) * Math.pow(t, 2.3));
  for (let i = 0; i <= N; i++) {
    const t = i / N, b = t * 10; let bump = 0;
    for (let k = 1; k <= 10; k++) bump = Math.max(bump, Math.exp(-((b - k) ** 2) / 0.012));
    R.push({ y: y0 + hg * t, s: sAt(t) * (1 + 0.055 * bump) });   // bhumi bands a little deeper (round 3)
  }
  parts.push(loft(plan, R), capUnder(plan, R[0]));
  const st = sAt(1), yT = y0 + hg;
  // beki (neck), amalaka, khapuri, kalasa
  parts.push(place(lathe([[st * 0.98, 0], [st * 0.62, 0.15 * H * top.beki], [st * 0.6, H * top.beki]], 32), 0, yT, 0));
  const ya = yT + H * top.beki;
  parts.push(place(amalaka(st * 1.08, H * top.amal), 0, ya, 0));
  const yk = ya + H * top.amal;
  parts.push(place(lathe([[st * 0.75, 0], [st * 0.6, H * top.khap * 0.6], [st * 0.25, H * top.khap], [0, H * top.khap]], 24), 0, yk, 0));
  parts.push(place(kalasa(H * top.kal / 1.8), 0, yk + H * top.khap, 0));
  // anga-shikharas: 3 diminishing replicas on each anuratha (24 in all)
  if (anga) {
    const k = rathaPlan(0.05, 0.1);
    for (let side = 0; side < 4; side++) for (const u of [-0.43, 0.43]) for (let j = 0; j < 3; j++) {
      const t = [0.02, 0.2, 0.36][j], w = W * [0.16, 0.13, 0.1][j], hh = w * 2.1;
      const s = sAt(t), out = s * (1.06 / 1.12) + w * 0.18;
      const g = rekha({ W: w, H: hh, plan: k, finial: 'kalasa' }).geo;
      g.translate(out, y0 + hg * t, u * s / 1.12);
      g.rotateY(side * Math.PI / 2); parts.push(g);
    }
  }
  return { geo: mergeBufferGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)), top: yk + H * top.khap + H * top.kal, st };
}
// Pidha deula (stepped pyramidal roof). tiers: pidha counts per potala
// (28 Dec, painting) colour each triangle by the height of its centre: red in the given bands, the kalasa yellow, white elsewhere
function paintByY(g, red, kal, redC = [0.62, 0.07, 0.06], kalC = [0.95, 0.72, 0.2]) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    let col = [1, 1, 1]; if (kal && y > kal[0] && y < kal[1]) col = kalC; else for (const [a, b] of red) if (y > a + 1e-4 && y < b - 1e-4) { col = redC; break; }
    for (let j = 0; j < 3; j++) c.set(col, (i + j) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
// (28 Dec, painting) the survey of the vimana's east face near the top, for placing the tilak
// (28 Dec, painting) the blood-red tilak on the vimana's khapuri, facing east: a grid of rays finds the dome's surface, and a thin
// skin laid just off it carries the U painted on a canvas
window.__vimanaTilak = (root, vx, vy) => {
  const NZ = 12, NY = 16, Z = 1.245, Y0 = 53.55, Y1 = 55.5, P = [], U = [];   // the patch 2.49 m by 1.95 m: the frame's own proportions, 981 by 768
  // (29 Dec, Amlan's own shape, Figma 329:1209, used exactly as drawn) two vermilion shapes on a clear ground: the open U and the
  // tapering line down its middle, on an 801 x 768 canvas in the frame's own coordinates
  const cv = document.createElement('canvas'); cv.width = 981; cv.height = 768; const g = cv.getContext('2d'); g.fillStyle = '#b73d00';   // (29 Dec, second edit: the frame is now 981 x 768)
  const shp = (tx, ty, d) => { g.save(); g.translate(tx, ty); g.fill(new Path2D(d), 'nonzero'); g.restore(); };
  shp(24, 23, 'M 197.47190856933594 647.01220703125 C 46.76966857910156 549.7489013671875 5.196629047393799 195.93616485595703 0 16.91535186767578 L 282.8105163574219 -3.637978807091713e-12 L 282.8105163574219 457.8587341308594 C 282.8105163574219 536.6345825195312 381.2857971191406 600.4949951171875 478.08990478515625 600.4949951171875 C 574.8939743041992 600.4949951171875 673.3692626953125 536.6343994140625 673.3692626953125 457.8585510253906 L 673.3692626953125 0 L 925 16.91535186767578 C 918.0711889266968 207.21308135986328 867.8370895385742 562.4354248046875 763.9044799804688 647.01220703125 C 652.1467666625977 737.956787109375 365.7898712158203 755.6446533203125 197.47190856933594 647.01220703125 Z');
  shp(444, 23, 'M 49.074449742411254 23.473353628252372 C 63.029378176899485 164.29129426072151 76.97840542036357 305.1097188452717 90.93333486308536 445.9276433460048 C 91.7086221081155 453.7510191063534 92.48721232628678 461.57765347738064 93.26249957131692 469.40099697425717 C 94.50208240346174 481.73812926699577 90.68320824869383 493.5664343417881 81.93879455363795 502.2901222901266 C 73.23586866132467 511.01361766586615 60.32187080073985 515.918212890625 46.74528503417969 515.918212890625 C 33.16869926761952 515.918212890625 20.25469737410046 511.01361766586615 11.551771481787192 502.2901222901266 C 2.8073577867313144 493.5664343417881 -1.011516462558505 481.73812926699577 0.22806636958632048 469.40099697425717 C 1.003353614616461 461.57765347738064 1.7819439273096378 453.7510191063534 2.5572311723397783 445.9276433460048 C 16.51216061506157 305.1097188452717 30.461191891459897 164.29129426072151 44.41612032594813 23.473353628252372 C 45.19140731891988 15.649952662066216 45.96999804120794 7.823351562744556 46.74528503417969 0 C 47.52057202715144 7.823351562744556 48.2991627494395 15.649952662066216 49.074449742411254 23.473353628252372 Z');
  // the khapuri is turned, round the vimana's axis: its outline from a survey of the model's east face (height, x of the surface)
  const PROF = [[52.85, -38.14], [53.1, -38.27], [53.35, -38.61], [53.6, -38.8], [53.85, -38.98], [54.1, -39.14], [54.35, -39.3], [54.6, -39.47], [54.85, -39.66], [55.1, -39.79], [55.35, -39.92], [55.6, -40.61], [55.85, -41.43]];
  const AX = -42.48, rAt = y => { for (let k = 0; k < PROF.length - 1; k++) if (y <= PROF[k + 1][0]) { const [y0, x0] = PROF[k], [y1, x1] = PROF[k + 1], f = (y - y0) / (y1 - y0); return x0 + (x1 - x0) * f - AX; } return PROF[PROF.length - 1][1] - AX; };
  const grid = [];
  for (let j = 0; j <= NY; j++) { const row = []; const y = Y0 + (Y1 - Y0) * j / NY, r = rAt(y) + 0.05;
    for (let i = 0; i <= NZ; i++) { const th = (-Z + 2 * Z * i / NZ) / r; row.push(new THREE.Vector3(AX + r * Math.cos(th), y, -vy + r * Math.sin(th))); } grid.push(row); }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NZ; i++) { const q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]; if (q.some(v => !v)) continue;
    const uv = [[i / NZ, j / NY], [(i + 1) / NZ, j / NY], [(i + 1) / NZ, (j + 1) / NY], [i / NZ, (j + 1) / NY]];
    for (const k of [0, 2, 1, 0, 3, 2]) { P.push(q[k].x, q[k].y, q[k].z); U.push(1 - uv[k][0], uv[k][1]); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.computeVertexNormals();
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding;
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.userData.noGround = true; scene.add(m); window.__tilakTris = P.length / 9;
};
// (28 Dec, painting) on each ledge between tier groups: a seated lion at every corner, painted yellow with a white face, looking out,
// and small white pinnacles tipped red along the faces, as on the jagamohana and bhoga mandapa
function pidhaOrnaments(orn, plan) {
  const out = [], col = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; };
  const Y = [0.96, 0.74, 0.18], W = [1, 1, 1], Rd = [0.66, 0.08, 0.06], GR = [0.35, 0.62, 0.5];
  for (const { y, s, h } of orn) {
    const c = s / 1.08;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {   // the corner lions
      const ang = Math.atan2(sz, sx), put1 = (g, x, yy, z) => { g.rotateY(-ang); g.translate(c * sx + x, y + yy, c * sz + z); return g; };
      const fx = Math.cos(ang), fz = Math.sin(ang);
      out.push(col(put1(new THREE.SphereGeometry(h * 0.28, 10, 8).scale(1.3, 1, 0.9), 0, h * 0.3, 0), Y));                       // body, sitting up
      out.push(col(put1(new THREE.SphereGeometry(h * 0.2, 10, 8), fx * h * 0.12, h * 0.68, fz * h * 0.12), W));                  // white face
      out.push(col(put1(new THREE.SphereGeometry(h * 0.22, 10, 8).scale(0.7, 1.05, 1.1), -fx * h * 0.03, h * 0.7, -fz * h * 0.03), Y));   // mane
    }
    for (let f = 0; f < 4; f++) { const th = f * Math.PI / 2, n = [Math.cos(th), Math.sin(th)], t = [-Math.sin(th), Math.cos(th)];
      for (const u of [-0.62, -0.3, 0, 0.3, 0.62]) { const px = (n[0] + t[0] * u) * c * 0.98, pz = (n[1] + t[1] * u) * c * 0.98;
        out.push(col(new THREE.CylinderGeometry(h * 0.13, h * 0.16, h * 0.42, 8).translate(px, y + h * 0.21, pz), u === 0 ? GR : W));
        out.push(col(new THREE.ConeGeometry(h * 0.15, h * 0.3, 8).translate(px, y + h * 0.57, pz), Rd)); } }
  }
  return out;
}
function pidha({ W, pitha = 1.5, bada, tiers = [5], roofH, topS = 0.3, plan = rathaPlan(0.04, 0.08), mastaka = true, flatTop = false }) {
  const red = [], orn = [];
  const hw = W / 2, R = baseRings(0, hw, pitha, bada), y0 = pitha + bada;
  const total = tiers.reduce((a, b) => a + b, 0), kanthiH = tiers.length > 1 ? roofH * 0.07 : 0;
  const th = (roofH - kanthiH * (tiers.length - 1)) / total;
  let y = y0, k = 0;
  const sOf = i => hw * (1.08 - (1.08 - topS) * (i / total));
  tiers.forEach((n, ti) => {
    for (let i = 0; i < n; i++, k++) {
      const s = sOf(k), s2 = sOf(k + 1);
      // (28 Dec, round 3) each tier: a recessed band, a lip standing out over a dark undercut, then the slope up to the next
      R.push({ y, s: s * 0.88 }, { y: y + th * 0.08, s: s * 0.88 }, { y: y + th * 0.08, s: s * 1.0 }, { y: y + th * 0.14, s: s * 1.0 }, { y: y + th * 0.3, s: s * 1.0 }, { y: y + th * 0.36, s: s * 0.95 }, { y: y + th, s: Math.min(s2 * 0.9, s * 0.88) });
      red.push([y + th * 0.08, y + th * 0.14]);   // (28 Dec, painting) the thin red line along the foot of each tier's lip
      y += th;
    }
    if (ti < tiers.length - 1) { const s = sOf(k) * 0.78; orn.push({ y, s: sOf(k) * 0.84, h: kanthiH * 1.2 }); R.push({ y, s }, { y: y + kanthiH * 0.35, s }, { y: y + kanthiH, s }); red.push([y, y + kanthiH * 0.35]); y += kanthiH; }
  });
  const nB = baseRings(0, hw, pitha, bada).length, wallParts = [loft(plan, R.slice(0, nB), false), capUnder(plan, R[0])];
  const parts = [loft(plan, R.slice(nB - 1))];
  let top = y; const sEnd = sOf(total) * 0.93;
  if (flatTop) { parts.push(loft(SQUARE, [{ y, s: sEnd * 0.8 }, { y: y + 0.6, s: sEnd * 0.8 }])); top = y + 0.6; }
  let kal = null;
  if (mastaka) {
    const bell = sEnd * 0.85, bh = roofH * 0.22;
    // the bell: white, ringed in red at the rim, the waist and the neck, as painted at Puri
    parts.push(place(lathe([[bell, 0], [bell * 1.015, bh * 0.08], [bell * 1.02, bh * 0.15], [bell * 0.97, bh * 0.25], [bell * 0.8, bh * 0.55], [bell * 0.72, bh * 0.64], [bell * 0.45, bh * 0.92], [bell * 0.3, bh]], 28), 0, y, 0));
    red.push([y, y + bh * 0.08], [y + bh * 0.55, y + bh * 0.64], [y + bh * 0.92, y + bh]);
    parts.push(place(amalaka(bell * 0.5, bh * 0.35, 24), 0, y + bh, 0));
    kal = [y + bh * 1.35, y + bh * 1.35 + bh * 0.8];
    parts.push(place(kalasa(bh * 0.45), 0, y + bh * 1.35, 0));
    top = y + bh * 1.35 + bh * 0.8;
  }
  const roofP = paintByY(mergeBufferGeometries(parts.map(g => g.index ? g.toNonIndexed() : g)), red, kal);
  const roof = orn.length ? mergeBufferGeometries([roofP, ...pidhaOrnaments(orn, plan)]) : roofP;
  const wall = mergeBufferGeometries(wallParts.map(g => g.index ? g.toNonIndexed() : g)), plain = roof.clone(); plain.deleteAttribute('color');
  const geo = mergeBufferGeometries([wall, plain]);   // the plain one, for buckets without vertex colours   // the plain one, for buckets without vertex colours
  return { geo, wall, roof, top };
}
// worn steps (round 2) take the paving with vertex colours for the darker walking line
const MAT_STEP = (() => { const m = M(0xffffff, TX.stepStone, { flatShading: false }); m.vertexColors = true; m.flatShading = false; m.defines = { TILE_BREAK: '' }; return m; })();
const boxG = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); boxUV(g); return place(g, x, y + h / 2, z); };
function boxUV(g) { // world-scaled UVs
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [a, b] = ax > 0.5 ? [p.getZ(i), p.getY(i)] : ay > 0.5 ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv.setXY(i, a * uvScale, b * uvScale);
  }
}

__TREES__
/* ---------- scene assembly ---------- */
const buckets = new Map(); // material -> geometries (merged at end)
const put = (mat, g, sh = true) => { const k = mat.uuid; if (!buckets.has(k)) buckets.set(k, { mat, gs: [], sh }); if (!g || !g.attributes) { console.error("PUT-UNDEF " + (new Error().stack || "").split("\n").slice(2, 4).join(" | ")); return; } buckets.get(k).gs.push(g); };
__HOLLOW__
const byName = (list, s) => PLAN[list].find(f => f.name.startsWith(s));
const ctr = f => [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2];
const LABELS = [];
const OCC = []; // invisible boxes used to hide labels behind big buildings
const occ = (x0, x1, y0, y1, b, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, y1 - y0)); m.position.set((x0 + x1) / 2, b + h / 2, -(y0 + y1) / 2); m.updateMatrixWorld(); OCC.push(m); };
const label = (text, x, y, h, cls = '') => LABELS.push({ text, p: new THREE.Vector3(x, h, -y), cls });

// ground layers
{
  const g = new THREE.PlaneGeometry(12000, 12000, 240, 240).rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 12000 * 0.1, uv.getY(i) * 12000 * 0.1);
  const m = new THREE.Mesh(g, MAT.sand); m.receiveShadow = true; scene.add(m);
}
const W0 = PLAN.walls[0], W1 = PLAN.walls[1];
// the outer court rises towards the inner wall, so the inner gates need only one step; flat at OUTER beyond RISE metres
const RISE = 18, NEARG = INNER - 0.3;
function outerG(x, y) {
  const dx = Math.max(W1.x0 - x, 0, x - W1.x1), dy = Math.max(W1.y0 - y, 0, y - W1.y1), d = Math.hypot(dx, dy);
  if (d <= 0) return INNER; const t = Math.min(1, d / RISE), sm = t * t * (3 - 2 * t); return NEARG + (OUTER - NEARG) * sm;
}
const gLoHi = (x0, x1, y0, y1) => { let lo = 1e9, hi = -1e9; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const g = outerG(x0 + (x1 - x0) * i / 4, y0 + (y1 - y0) * j / 4); lo = Math.min(lo, g); hi = Math.max(hi, g); } return [lo, hi]; };
// a patch of ground that follows the slope, lifted a little (court, lawns)
function groundPatch(mat, x0, x1, y0, y1, lift = 0, step = 1.5) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / step)), ny = Math.max(1, Math.ceil((y1 - y0) / step));
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0, nx, ny).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, -(y0 + y1) / 2);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = -p.getZ(i); p.setY(i, outerG(x, y) + lift); uv.setXY(i, x * uvScale, y * uvScale); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return m;
}
// a box standing on the slope: its base reaches down to the lowest ground under it; returns the top of the ground under it
function putOnGround(mat, w, h, d, cx, cy) { const [lo, hi] = gLoHi(cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2); put(mat, boxG(w, h + hi - lo + 0.3, d, cx, lo - 0.3, -cy)); return hi; }
// the court, with the strip of the Baisi Pahacha (from the Simhadwara to the inner gate) left open, so its ground stops at the
// stair walls instead of crossing the stairs as a slab
// the Baisi Pahacha's plan: 15 steps from the Simhadwara's passage to a landing before the inner gate; past the outer wall the flight
// spreads, its two ends running at an angle (Amlan's Figma 287:1181), wider at the foot than at the top
const BAISI = { x0: 101.65, x1: 59.5, n: 15, xw: 100.2, top0: [6, -10], foot: [11, -15] };
BAISI.step = (BAISI.x0 - BAISI.x1) / BAISI.n; BAISI.rise = INNER / BAISI.n;
BAISI.yn = x => BAISI.top0[0] + (BAISI.foot[0] - BAISI.top0[0]) * (x - BAISI.x1) / (BAISI.xw - BAISI.x1);
BAISI.ys = x => BAISI.top0[1] + (BAISI.foot[1] - BAISI.top0[1]) * (x - BAISI.x1) / (BAISI.xw - BAISI.x1);
BAISI.low = BAISI.x0 - BAISI.step * Math.ceil(OUTER / BAISI.rise - 1);   // below this x the steps stand above the court
BAISI.top = x => BAISI.rise * (Math.min(BAISI.n - 1, Math.max(0, Math.floor((BAISI.x0 - x) / BAISI.step))) + 1);
{ const hx = BAISI.low;
  groundPatch(MAT.court, W0.x0 + 0.5, hx, W0.y0 + 0.5, W0.y1 - 0.5, 0, 2);
  for (let a = hx; a < W0.x1 - 0.5; a += 1) { const b = Math.min(a + 1, W0.x1 - 0.5), xe = Math.min(b, BAISI.xw);
    groundPatch(MAT.court, a, b, W0.y0 + 0.5, BAISI.ys(xe), 0, 2); groundPatch(MAT.court, a, b, BAISI.yn(xe), W0.y1 - 0.5, 0, 2); } }
put(MAT.court, boxG(W1.x1 - W1.x0, INNER, W1.y1 - W1.y0, (W1.x0 + W1.x1) / 2, 0, -(W1.y0 + W1.y1) / 2));

// walls: outer laterite with white coping; inner hollow wall, ochre-white
function wallRing(f, base, h, t, mat, copMat, gaps = []) {
  const sides = [['x', f.y1 - t / 2, f.x0, f.x1, 'N'], ['x', f.y0 + t / 2, f.x0, f.x1, 'S'], ['y', f.x0 + t / 2, f.y0 + t, f.y1 - t, 'W'], ['y', f.x1 - t / 2, f.y0 + t, f.y1 - t, 'E']];
  for (const [ax, fixed, a0, a1, sd] of sides) {
    const cuts = gaps.filter(g => g.side === sd).map(g => [g.at - g.w / 2, g.at + g.w / 2]).sort((p, q) => p[0] - q[0]);
    let st = a0; const spans = []; for (const [c0, c1] of cuts) { if (c0 > st) spans.push([st, c0]); st = c1; } if (a1 > st) spans.push([st, a1]);
    for (const [s0, s1] of spans) {
      const L = s1 - s0, m = (s0 + s1) / 2, [sw, sdp, x, y] = ax === 'x' ? [L, t, m, fixed] : [t, L, fixed, m];
      put(mat, boxG(sw, h, sdp, x, base, -y)); put(copMat, boxG(sw + 0.3, 0.45, sdp + 0.3, x, base + h, -y));
      const n = Math.floor(L / 3);
      for (let i = 0; i < n; i++) { const o = -L / 2 + (i + 0.5) * L / n; put(copMat, boxG(0.5, 0.5, 0.5, x + (ax === 'x' ? o : 0), base + h + 0.45, -(y + (ax === 'x' ? 0 : o)))); }
    }
  }
}
// gate openings (plan coordinates): outer wall gates on the four axes, inner wall gates opposite them
const GATE_W = 3.6;
const SHRUBS = [], BOLLARDS = [];
const OUTER_GAPS = [{ side: 'E', at: -2, w: 15.2 }, { side: 'N', at: 15, w: GATE_W }, { side: 'S', at: -1.5, w: GATE_W }, { side: 'W', at: 3, w: GATE_W }];
const INNER_GAPS = [{ side: 'E', at: -2, w: GATE_W }, { side: 'N', at: 24, w: GATE_W }, { side: 'S', at: -1.5, w: GATE_W }, { side: 'W', at: 3, w: GATE_W }, { side: 'E', at: 38, w: 3, door: true }, { side: 'E', at: -19.9, w: 3, door: true, passage: true }];
// Meghanada Pacheri as in Amlan's photo: dressed laterite to 5.35 m, a lime-rendered band with ledges, a white cornice, and a
// parapet of rounded merlons along the outer edge (20-24 ft wall, 6 ft thick: Odisha Review)
const MERLON = (() => { const w = 0.46, h = 0.5, sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h); sh.absarc(0, h, w / 2, 0, Math.PI, false); sh.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: false, curveSegments: 5 }); g.translate(0, 0, -0.18); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale); return g; })();
function meghanada(f, gaps, base = 0, H = f.h) {
  const t = f.thick, LAT = H - 1.35;
  const sides = [['x', f.y1 - t / 2, f.x0, f.x1, 'N', 1], ['x', f.y0 + t / 2, f.x0, f.x1, 'S', -1], ['y', f.x0 + t / 2, f.y0 + t, f.y1 - t, 'W', -1], ['y', f.x1 - t / 2, f.y0 + t, f.y1 - t, 'E', 1]];
  for (const [ax, fixed, a0, a1, sd, out] of sides) {
    // (28 Dec) at a gatehouse the wall now stops inside its piers, so the two never share a face (they flickered) and nothing pokes into the passage
    const cuts = gaps.filter(g => g.side === sd).map(g => { const e = g.door || g.w > 10 ? 0 : 0.45; return [g.at - g.w / 2 - e, g.at + g.w / 2 + e]; }).sort((p, q) => p[0] - q[0]);
    let st = a0; const spans = []; for (const [c0, c1] of cuts) { if (c0 > st) spans.push([st, c0]); st = c1; } if (a1 > st) spans.push([st, a1]);
    for (const [s0, s1] of spans) {
      const L = s1 - s0, m = (s0 + s1) / 2, B = (w, h, d, y, off = 0, mat) => {   // off: shift outward (+) from the wall centre line
        const e0 = s0 === a0 ? w / 2 : 0, e1 = s1 === a1 ? w / 2 : 0, lw = L + e0 + e1, mm = m + (e1 - e0) / 2;   // mouldings run past the corners only, not into an opening
        const [bw, bd, x, yy] = ax === 'x' ? [lw, t + d, mm, fixed + out * off] : [t + d, lw, fixed + out * off, mm]; put(mat, boxG(bw, h, bd, x, base + y, -yy)); };
      B(0, LAT, 0, 0, 0, MAT.laterite);
      B(0.1, 0.12, 0.2, LAT, 0, MAT.coping);                 // ledge
      B(0, H - LAT - 0.37, 0, LAT + 0.12, 0, MAT.limeBand);  // weathered lime band
      B(0.1, 0.1, 0.16, H - 0.25, 0, MAT.limeBand);           // thin moulding
      B(0.2, 0.15, 0.3, H - 0.15, 0, MAT.coping);            // cornice
      const n = Math.floor(L / 0.58);
      for (let i = 0; i < n; i++) { const o = -L / 2 + (i + 0.5) * L / n, g = MERLON.clone();
        if (ax === 'y') g.rotateY(Math.PI / 2);
        const [x, y] = ax === 'x' ? [m + o, fixed + out * (t / 2 - 0.22)] : [fixed + out * (t / 2 - 0.22), m + o];
        g.translate(x, base + H, -y); put(MAT.coping, g); }
    }
  }
}
meghanada(W0, OUTER_GAPS);

meghanada(W1, INNER_GAPS, OUTER, INNER + 4.5 - OUTER);   // the Kurma Bedha, finished like the outer wall (Amlan, 26 Dec)
label('Meghanada Pacheri', W0.x0 + 20, W0.y1, 9, 'small'); label('Kurma Bedha', W1.x0 + 18, W1.y1, 12, 'small');

// main temple on the inner court
{
  const vm = byName('main_temple', 'Vimana'), [vx, vy] = ctr(vm);
  // the carved vimana from the VR darshan, scaled so the chakra's top stands about 65 m above the road
  const VS = 0.9, VV = buildVimanaVR(() => { if (window.__vimanaCut) cutModel(VV.vg, window.__vimanaCut); if (window.__matteAll) window.__matteAll(VV.vg); renderer.shadowMap.needsUpdate = true; window.__vimanaReady = true; window.__vimanaTilak && window.__vimanaTilak(VV.vg, vx, vy); if (window.__simhaCrown) window.__simhaCrown(VV.vg); if (GROUND_U.uGBox.value.w) window.__gmask = buildGroundMask(); });
  VV.vg.scale.setScalar(VS); VV.vg.position.set(vx, INNER, -vy); scene.add(VV.vg);
  const R = { top: VV.TOP * VS + VV.CH * VS };
  const yC = INNER + VV.TOP * VS, P0 = yC + VV.CH * 0.6 * VS, P1 = yC + (VV.CH + 5) * VS;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, P1 - P0, 8), MAT.metal); pole.position.set(vx, (P0 + P1) / 2, -vy); pole.castShadow = true; scene.add(pole);
  // the Patitapabana bana: a long triangle, right angle at the foot of the hoist; the top edge falls to a thin trailing tail
  const FL = 12, FH = 3.4, fg = new THREE.PlaneGeometry(FL, FH, 48, 4); fg.translate(FL / 2, 0, 0);
  { const p = fg.attributes.position, uv = fg.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = Math.max(1 - x / (FL * 0.9), 0.022), y2 = -FH / 2 + (y + FH / 2) * k; p.setY(i, y2); uv.setXY(i, x / FL, (y2 + FH / 2) / FH); } }
  const flagTex = canvasTex(1024, 290, (g, w, h) => {
    g.fillStyle = '#f0c020'; g.fillRect(0, 0, w, h);
    const cx = w * 0.15, cy = h * 0.6, r = h * 0.21;
    g.fillStyle = '#b3261c'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();                       // the moon: a thick crescent, horns up
    g.fillStyle = '#f0c020'; g.beginPath(); g.arc(cx, cy - r * 0.45, r * 0.7, 0, 7); g.fill();
    g.fillStyle = '#b3261c'; g.beginPath(); g.arc(cx, cy - r * 0.5, r * 0.36, 0, 7); g.fill();       // the bindu, sitting in the crescent's cup
  });
  const flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8 }));
  flag.position.set(vx, P1 - FH / 2 - 0.1, -vy); flag.rotation.y = 0.5; flag.castShadow = true; scene.add(flag);
  window.__flag = { flag, base: fg.attributes.position.array.slice() };
  // the foot of the vimana, as in the photographs: a parsva shrine on each free raha (north, west, south), a lion leaping
  // from each raha half-way up the tower, the platform left open
  const VR = VV.VR, Rf = VS * VR.halfAt(VR.Y0);
  const faces = [[-1, 0, 'Narasimha'], [0, -1, 'Trivikrama'], [0, 1, 'Varaha']]; // three dirs: west, north (-z), south (+z)
  // (28 Dec, round 2, Amlan: "the structure between the vimana and the jagamohana is black") the vimana is cut open round the sanctum;
  // the notch is closed with the vimana's own stone, so from outside nothing of the darshan room shows: its two sides and its top
  { const JS = VR.stoneNV, x0 = -39.4, x1 = -30.2, top = INNER + 1.8 + 16.6, w = 6.4;
    for (const s of [-1, 1]) { const m = new THREE.Mesh(boxG(x1 - x0, top - INNER + 0.2, 0.5, (x0 + x1) / 2, INNER - 0.2, s * (w + 0.25)), JS); m.castShadow = m.receiveShadow = true; scene.add(m); }
    const m = new THREE.Mesh(boxG(x1 - x0, 0.5, 2 * w + 1, (x0 + x1) / 2, top, 0), JS); m.castShadow = m.receiveShadow = true; scene.add(m); }
  for (const [dx, dz, nmz] of faces) {
    const ang = Math.atan2(dx, dz), c = Rf + 2.6, cx = vx + dx * c, cz = -vy + dz * c;
    const P = pidha({ W: 6.4, pitha: 0.9, bada: 4.2, tiers: [4, 3], roofH: 4.8, topS: 0.3, plan: rathaPlan(0.05, 0.1) });
    const g = P.geo.clone(); g.rotateY(ang); g.translate(cx, INNER, cz);
    const m = new THREE.Mesh(g, VR.stoneNV); m.castShadow = m.receiveShadow = true; scene.add(m);
    const f = Rf + 2.6 + 3.45;                     // the shrine's front face
    const door = boxG(1.5, 2.5, 0.5, 0, 0, 0); door.rotateY(ang); door.translate(vx + dx * f, INNER + 0.9, -vy + dz * f); put(MAT.black, door);
    const fr = boxG(2.1, 3.0, 0.3, 0, 0, 0); fr.rotateY(ang); fr.translate(vx + dx * (f - 0.15), INNER + 0.9, -vy + dz * (f - 0.15)); put(MAT.gold, fr);
    for (let i = 0; i < 3; i++) { const st = boxG(2.6, 0.3 * (3 - i), 0.45, 0, 0, 0); st.rotateY(ang); st.translate(vx + dx * (f + 0.25 + i * 0.45), INNER, -vy + dz * (f + 0.25 + i * 0.45)); put(MAT.stoneDark, st); }
  }
  for (const [dx, dz] of [[-1, 0], [0, -1], [0, 1], [1, 0]]) {   // the leaping lions (jhapa simha) on the raha, half-way up
    const yl = VR.Y0 + (VR.Y1 - VR.Y0) * 0.43, r = VS * (VR.halfAt(yl) + 0.35);
    // (28 Dec, round 2, Amlan) the Simhadwara's lion, on its carved bracket, in the vimana's stone; a little over a quarter of it,
    // from the back, sunk into the tower
    lionGLB(src => { const bb = new THREE.Box3().setFromObject(src), HT = 3.8, k = HT / (bb.max.y - bb.min.y), c = bb.getCenter(new THREE.Vector3()), dep = (bb.max.z - bb.min.z) * k;
      const L = src.clone(true); L.traverse(o => { if (o.isMesh) { o.material = VR.stoneNV; o.castShadow = o.receiveShadow = true; } });
      L.position.set(-c.x * k, -bb.min.y * k, -c.z * k); L.scale.setScalar(k); const w = new THREE.Group(); w.add(L);
      const rr = r - 0.35 * VS + dep * (0.5 - 0.28); w.rotation.y = Math.atan2(dx, dz); w.position.set(vx + dx * rr, INNER + VS * yl - HT * 0.35, -vy + dz * rr); scene.add(w);
      renderer.shadowMap.needsUpdate = true; });
  }
  // the parapet round the vimana's platform was removed (27 Dec); its footprint still keeps shrines and people where they were
  window.__parapet = [vx - 20.5, -30.4, vy - 20.5, vy + 20.5];
  label('Vimana · 65 m', vx, vy, INNER + R.top + 14, 'main');
  occ(vm.x0, vm.x1, vm.y0, vm.y1, INNER, 12); occ(vm.x0 + 2, vm.x1 - 2, vm.y0 + 2, vm.y1 - 2, INNER + 12, 18); occ(vm.x0 + 4.5, vm.x1 - 4.5, vm.y0 + 4.5, vm.y1 - 4.5, INNER + 30, 16);
  occ(-30.4, -6, -12.2, 12.2, INNER, 16); occ(-27, -9.4, -8.8, 8.8, INNER + 16, 9); occ(-6, 18.4, -12.2, 12.2, INNER, 8); occ(18.4, 36.1, -8.85, 8.85, INNER, 11);

  const jg = byName('main_temple', 'Jagamohana'), [jx, jy] = ctr(jg);
  const J = pidha({ W: 24.4, pitha: 1.8, bada: 9.6, tiers: [7, 6], roofH: 14.5, topS: 0.32 });
  label('Jagamohana', jx, jy, INNER + J.top + 3, 'main');
  const nm = byName('main_temple', 'Nata'), [nx, ny] = ctr(nm);
  // (27 Dec) taller walls, so the hall inside has room for its pillars (16 ft 8 in) and a stepped ceiling; about 50 ft overall
  const N = pidha({ W: 24.4, pitha: 1.2, bada: 6.0, tiers: [4, 3], roofH: 8.0, topS: 0.42, mastaka: false, flatTop: true });
  label('Nata mandapa', nx, ny, INNER + N.top + 3, 'main');
  const bm = byName('main_temple', 'Bhoga'), [bx, by] = ctr(bm);
  const B = pidha({ W: 17.7, pitha: 2.1, bada: 4.7, tiers: [5, 4, 4], roofH: 6.5, topS: 0.3 });
  put(MAT.ochreRed, place(B.wall, bx, INNER, -by)); put(MAT.paintRoof, place(B.roof, bx, INNER, -by)); label('Bhoga mandapa', bx, by, INNER + B.top + 3, 'main');   // (28 Dec, round 2, Amlan) the real walls are plain red ochre: back to it, no carvings here
  /* ---- inside the temple (Amlan, 27 Dec; measurements from "Temples of Purusottama", ch. 3): in by the nata mandapa's north door,
     through the Jaya-Vijaya dwara into the jagamohana, and through the Kala Hata dwara to the Ratnavedi. The nata mandapa: 69 x 67 ft
     inside, sixteen pillars in four rows of four (the inner rows 4 ft square and 16 ft 8 in tall, the outer 3 ft 6 in and 12 ft 8 in),
     aisles of 10 ft 6 in and 7 ft 9 in, the nave between the inner rows kept clear so the deities can be seen from the Garuda
     stambha by the east doorway. The jagamohana: a square hall on four heavy square pillars. Dark stone inside, lit from the doorways. */
  const FJ = INNER + 1.8, FN = INNER + 1.2, JVW = 2.9, JVH = 4.6;
  const KH = { w: 3.275, h: 0.12 + (3.275 - 0.66) * (1344 / 756) + 0.5 };   // the Kala Hata dwara's opening, as in the VR darshan
  const NI = { x0: -4.3, x1: 16.7, y0: -10.2, y1: 10.2 }, JI = { x0: -27.4, x1: -9.0, y0: -9.2, y1: 9.2 };
  // (27 Dec, Amlan's map 296:2904) two north doors, each with its Sata Pahacha; a wide south door in the jagamohana
  const NDS = [{ x: 1.5, w: 3.4, h: 3.3 }, { x: 11.5, w: 3.4, h: 3.3 }], ND = NDS[1];   // (29 Dec, Amlan) the two north doors spread apart, 1.5 m each way
  const SD = { x: -13.9, w: 5.5, h: 4.4, n: 8 };   // the jagamohana's south door, open, steps down to the inner court
  {
    // (28 Dec, painting) walls and roofs apart: the roofs are lime-painted white with red lines, as in Amlan's photo
    let jgeo = [place(J.wall, jx, INNER, -jy), place(J.roof, jx, INNER, -jy)], ngeo = [place(N.wall, nx, INNER, -ny), place(N.roof, nx, INNER, -ny)];
    jgeo = jgeo.map(g => punchGeo(g, { x0: -31.6, x1: -27.0, y0: INNER - 0.2, y1: FJ + 16.6, z0: -6.4, z1: 6.4 }));          // where the sanctum joins the jagamohana
    const jvR = { x0: -9.3, x1: -4.0, y0: FJ - 0.62, y1: FJ + JVH, z0: -JVW / 2 - 0.08, z1: JVW / 2 + 0.08 };    // the Jaya-Vijaya doorway
    jgeo = jgeo.map(g => punchGeo(g, jvR)); ngeo = ngeo.map(g => punchGeo(g, jvR));
    for (const D of NDS) ngeo = ngeo.map(g => punchGeo(g, { x0: D.x - D.w / 2 - 0.07, x1: D.x + D.w / 2 + 0.07, y0: FN - 0.01, y1: FN + D.h, z0: -13.4, z1: -10.0 }));   // the north doors
    jgeo = jgeo.map(g => punchGeo(g, { x0: SD.x - SD.w / 2 - 0.07, x1: SD.x + SD.w / 2 + 0.07, y0: FJ - 0.01, y1: FJ + SD.h, z0: 9.0, z1: 12.9 }));              // the south door
    put(MAT.carvedStone, jgeo[0]); put(MAT.carvedStone, ngeo[0]); put(MAT.paintRoof, jgeo[1]); put(MAT.paintRoof, ngeo[1]);   // (29 Dec, Amlan) the walls in the carved panels' sandstone, so no white shows between them
    // (28 Dec, round 2, Amlan) the carved panels go on the jagamohana's and nata mandapa's outer walls, clear of every doorway and of
    // the faces where the two halls, and the jagamohana and the vimana, meet
    const allY = { y0: INNER - 1, y1: INNER + 40 };
    carveBhoga(jx, jy, 12.2, 1.8, 9.6, [{ x0: -31.6, x1: -27.0, y0: INNER - 0.2, y1: FJ + 16.6, z0: -6.4, z1: 6.4 }, jvR, { x0: SD.x - SD.w / 2 - 0.35, x1: SD.x + SD.w / 2 + 0.35, y0: INNER - 1, y1: FJ + SD.h + 0.35, z0: 9.0, z1: 16 },
      { x0: -7.5, x1: -4.5, z0: -14, z1: 14, ...allY }, { x0: -32, x1: -29.5, z0: -14, z1: 14, ...allY }]);
    carveBhoga(nx, ny, 12.2, 1.2, 6.0, [jvR, ...NDS.map(D => ({ x0: D.x - D.w / 2 - 0.35, x1: D.x + D.w / 2 + 0.35, y0: INNER - 1, y1: FN + D.h + 0.35, z0: -16, z1: -10.0 })),
      { x0: -7.5, x1: -4.5, z0: -14, z1: 14, ...allY }, { x0: 16.5, x1: 20, z0: -3.3, z1: 3.3, y0: INNER - 1, y1: INNER + 4.3 }]);
    window.__vimanaCut = { x0: -39.2, x1: -27.0, y0: INNER - 0.2, y1: FJ + 16.6, z0: -6.4, z1: 6.4 };
    { // (28 Dec) the vimana is cut open round the sanctum, so the sun found its way onto the deities' back wall at sunrise. A closed shell,
      // drawn into the shadow map only, puts the sanctum back in the dark; its front face stops short of the Kala Hata doorway
      const C = window.__vimanaCut, sm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), sg = [];
      const bx = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); sg.push(g); };
      const W = C.x1 - C.x0, H = C.y1 - C.y0, D = C.z1 - C.z0, cx = (C.x0 + C.x1) / 2, cy = (C.y0 + C.y1) / 2;
      const T = 2.0;   // thicker than the sun's 0.6 m shadow offset, or light slips through
      bx(W + 2 * T, T, D + 2 * T, cx, C.y1 + T / 2, 0);                  // roof
      bx(T, H, D + 2 * T, C.x0 - T / 2, cy, 0);                          // back
      bx(W + 2 * T, H, T, cx, cy, C.z0 - T / 2); bx(W + 2 * T, H, T, cx, cy, C.z1 + T / 2);   // sides
      bx(T, H - 3.2, D + 2 * T, C.x1 + T / 2 + 0.25, cy + 1.6, 0);       // front, above the doorway
      bx(0.4, 7, 6, C.x1 - 0.1, FJ + 3.5, 0);   // a curtain across the Kala Hata doorway, for the sun only: at sunrise it ran down the axis through the open doors
      const shell = new THREE.Mesh(mergeBufferGeometries(sg), sm); shell.castShadow = true; shell.receiveShadow = false; shell.frustumCulled = false; shell.userData.noGround = true; scene.add(shell); }   // cut from the vimana's own model when it loads
  }
  const S = HOLLOW.stone, Fl = HOLLOW.floor, V3 = (x, y, h) => new THREE.Vector3(x, h, -y);
  // the light inside: the doorways, and the brass lamps hanging in each hall
  const NLAMP = [1.2, 7.0, 12.7];   // over the nave, one in line with each pair of pillars
  const NL = [...NDS.map(D => ({ p: V3(D.x, 9.6, FN + 1.6), reach: 6.5 })), { p: V3(-3.6, 0, FN + 2.2), reach: 4, amt: 0.55 }, ...NLAMP.map(x => ({ p: V3(x, 0, FN + 4.4), reach: 5.5, amt: 0.45 }))];
  const JL = [{ p: V3(-9.6, 0, FJ + 2.2), reach: 5.5, amt: 0.8 }, { p: V3(-18.2, 0, FJ + 6), reach: 6.5, amt: 0.38 }, { p: V3(-26.6, 0, FJ + 3.8), reach: 5, amt: 0.6 }, { p: V3(SD.x, -8.4, FJ + 2.0), reach: 7, amt: 0.9 }];
  // (28 Dec, interior round 1) pillars, beams and ceilings: smooth dark khondalite as in the Simhadwara room, not small courses that read as brick
  const HS = (() => { const t = softRock({ base: [74, 68, 62], amp: 0.22, seed: 933 }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / (uvScale * 3)); t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.62, envMapIntensity: 0.25 }); })();
  const hb = (Ls, fl) => (x0, x1, y0, y1, h, b, m = HS) => put(m, litBoxL(x0, x1, y0, y1, h, b, Ls, fl, 0.9));
  // (28 Dec, interior round 1, Amlan: "like the Simhadwara room") the halls' walls are lime-washed off-white over the stone, sooted by
  // the lamps towards the ceiling and grimy at the foot; pillars, beams and ceilings stay dark stone. Brighter overall so the walls read.
  const hallPaint = floorY => { const t = softRock({ base: [226, 218, 202], amp: 0.07, seed: 821 }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / (uvScale * 3)); t.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.97, envMapIntensity: 0 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = 'varying vec3 vHW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vHW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vHW;\nfloat hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat hn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }\n' +
        sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { float y = vHW.y - ${floorY.toFixed(3)}; vec2 q = vec2(vHW.x + vHW.z, vHW.y);
    float n = hn(q * 1.7) * 0.6 + hn(q * 6.0) * 0.4, st = hn(vec2((vHW.x + vHW.z) * 3.0, vHW.y * 0.25));
    float soot = smoothstep(2.6, 7.5, y) * (0.45 + 0.35 * n) + exp(-max(y, 0.0) / 0.45) * 0.45 + st * smoothstep(1.2, 4.5, y) * 0.12;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.13, 0.1), clamp(soot, 0.0, 0.85)); }`);
    };
    m.customProgramCacheKey = () => 'hp' + floorY; return m; };
  const PN = hallPaint(FN), PJ = hallPaint(FJ);
  // no direct sun on the halls' insides: through their thin inner walls the shadow map let it light whole panels at sunrise (the
  // light from the doorways is already in each corner's colour)
  // (28 Dec, round 2, Amlan: "how are the sun's rays entering the room directly?") inside the halls nothing takes the sun's direct light;
  // what light there is arrives as it does in a real hall, bounced in through the doorways: a soft fill that follows the time of day
  // (HALL_FILL), brighter near each doorway through the corner colours. Walls, pillars, ceilings and floors alike.
  const HF = Fl.clone(); HF.vertexColors = true;
  hallFill(PN, 1.3); hallFill(PJ, 1.3); hallFill(HS, 6.0); hallFill(HF, 8.0);
  window.__garbhaMats = { wall: PJ.map, floor: Fl.map };   // the sanctum takes the halls' lime wash (darker) and their flagstones (28 Dec, round 3)   // the dark stone needs more of it to read at all
  const nb = hb(NL, 0.55), jb = hb(JL, 0.5);   // brighter inside (28 Dec): lamp light and the doorways reach the whole hall
  { // the nata mandapa
    const { x0, x1, y0, y1 } = NI, T = 0.3, CO = FN + 4.2, CI = FN + 5.45, CN = FN + 6.4, RO = 7.3, RI = 2.96;
    nb(x0, x1, y0, y1, 0.06, FN - 0.05, HF);
    for (const s of [-1, 1]) {   // the long walls, north and south; the north one with its door
      const y = s > 0 ? y1 - T : y0, yy = y + T;
      if (s > 0) { let a = x0; for (const D of NDS) { nb(a, D.x - D.w / 2, y, yy, CO - FN, FN, PN); nb(D.x - D.w / 2, D.x + D.w / 2, y, yy, CO - FN - D.h, FN + D.h, PN); a = D.x + D.w / 2; } nb(a, x1, y, yy, CO - FN, FN, PN); }
      else nb(x0, x1, y, yy, CO - FN, FN, PN);
    }
    nb(x1 - T, x1, y0, y1, CN - FN, FN, PN);   // east wall, towards the bhoga mandapa
    nb(x0, x0 + T, y0, -JVW / 2, CN - FN, FN, PN); nb(x0, x0 + T, JVW / 2, y1, CN - FN, FN, PN); nb(x0, x0 + T, -JVW / 2, JVW / 2, CN - FN - JVH, FN + JVH, PN);   // west wall, with the Jaya-Vijaya dwara
    // a stepped ceiling: low over the outer aisles, higher over the inner aisles, highest over the nave; beams over each row
    for (const s of [-1, 1]) { nb(x0, x1, s > 0 ? RO : y0, s > 0 ? y1 : -RO, 0.3, CO); nb(x0, x1, s > 0 ? RI : -RO, s > 0 ? RO : -RI, 0.3, CI);
      nb(x0, x1, s * RO - 0.35, s * RO + 0.35, CI - CO + 0.3, CO - 0.3); nb(x0, x1, s * RI - 0.4, s * RI + 0.4, CN - CI + 0.3, CI - 0.35); }
    nb(x0, x1, -RI, RI, 0.3, CN);
    // (27 Dec, Amlan's map) six pillars, two rows of three either side of the nave
    for (const px of [1.1, 6.9, 12.6]) {
      for (const [py, a, top] of [[-RI, 1.22, CI - 0.35], [RI, 1.22, CI - 0.35]]) {
        nb(px - a / 2 - 0.12, px + a / 2 + 0.12, py - a / 2 - 0.12, py + a / 2 + 0.12, 0.35, FN);            // base
        roundShaft(px, py, a / 2, FN + 0.35, top - 0.35, HS);                                                   // shaft, round (28 Dec, Amlan)
        nb(px - a / 2 - 0.15, px + a / 2 + 0.15, py - a / 2 - 0.15, py + a / 2 + 0.15, 0.35, top - 0.35); } }   // capital
    // three steps up to the Jaya-Vijaya dwara, which stands a little higher, at the jagamohana's floor
    for (let k = 0; k < 3; k++) nb(x0 + T, x0 + T + 0.36 * (3 - k), -JVW / 2 - 0.25, JVW / 2 + 0.25, (FJ - FN) * (k + 1) / 3, FN);
    // the Garuda stambha (Amlan): black chlorite, round, 8 ft tall and 2 ft across, on the axis by the east doorway, Garuda kneeling
    // on top with folded hands, facing the deities
    { const gx = 8.85, r = 0.6096, H = 16 * 0.3048, GSM = hallFill(MAT.black.clone(), 5.0);   // (28 Dec, round 2) no sun on it either   // (28 Dec, Amlan) twice as tall and twice as thick: 16 ft, 4 ft across
      put(GSM, boxG(1.9, 0.5, 1.9, gx, FN, 0)); put(GSM, place(lathe([[0.84, 0], [0.8, 0.2], [r + 0.06, 0.4], [r, 0.6]], 32), gx, FN + 0.5, 0));
      put(GSM, place(new THREE.CylinderGeometry(r, r * 1.02, H - 1.9, 32, 1).toNonIndexed(), gx, FN + 1.1 + (H - 1.9) / 2, 0));
      put(GSM, place(lathe([[r, 0], [r + 0.16, 0.2], [r + 0.24, 0.44], [r + 0.04, 0.6], [r * 0.7, 0.8]], 32), gx, FN + H - 0.8, 0));
      const G = new THREE.Group(), gm = GSM, add = (geo, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, gm); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; G.add(m); return m; };
      add(new THREE.SphereGeometry(0.13, 14, 10), 0, 0.12, 0, 1.1, 0.7, 1);                     // folded legs
      add(new THREE.CapsuleGeometry(0.1, 0.2, 4, 12), 0, 0.33, 0);                               // body
      add(new THREE.SphereGeometry(0.085, 14, 10), -0.02, 0.56, 0);                              // head
      add(new THREE.ConeGeometry(0.03, 0.09, 8).rotateZ(Math.PI / 2), -0.11, 0.54, 0);           // beak, towards the deities (west)
      add(new THREE.SphereGeometry(0.035, 8, 6), -0.1, 0.36, 0);                                 // folded hands
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.34, 0.15), 0.09, 0.36, s * 0.09).rotation.x = s * 0.2;   // wings folded at the back
      G.position.set(gx, FN + H, 0); G.scale.setScalar(2); scene.add(G);
      label('Garuda stambha', gx, 0, FN + H + 1.2, 'small'); }
    // the north doors: a short passage through the wall, and wooden leaves open outwards
    for (const D of NDS) {
      nb(D.x - D.w / 2 - 0.1, D.x - D.w / 2, y1, 12.2, D.h, FN); nb(D.x + D.w / 2, D.x + D.w / 2 + 0.1, y1, 12.2, D.h, FN); nb(D.x - D.w / 2, D.x + D.w / 2, y1, 12.2, 0.1, FN + D.h);
      nb(D.x - D.w / 2, D.x + D.w / 2, y1 - 0.3, 12.3, 0.06, FN - 0.05, HF);
      woodLeaves(D.x, 12.05 + 0.3, [0, 1], D.w, D.h, FN); }
    // hanging brass lamps over the nave
    for (const lx of NLAMP) lampAt(lx, 0, FN + 4.4, CN);
  }
  { // the passage of the Jaya-Vijaya dwara, through both walls, at the jagamohana's floor
    const a = JI.x1, b = NI.x0 + 0.3, w = JVW;
    jb(a, b, -w / 2 - 0.15, -w / 2, JVH, FJ); jb(a, b, w / 2, w / 2 + 0.15, JVH, FJ); jb(a, b, -w / 2 - 0.15, w / 2 + 0.15, 0.15, FJ + JVH); jb(a, b, -w / 2, w / 2, 0.06, FJ - 0.05, HF);
  }
  { // the jagamohana: two heavy square pillars on its cross axis (27 Dec, Amlan's map), a corbelled ceiling stepping in towards the top
    const { x0, x1, y0, y1 } = JI, T = 0.3, CH = FJ + 9.0, cx = (x0 + x1) / 2;
    jb(x0, x1, y0, y1, 0.06, FJ - 0.05, HF);
    jb(x0, SD.x - SD.w / 2, y0, y0 + T, 12.6, FJ, PJ); jb(SD.x + SD.w / 2, x1, y0, y0 + T, 12.6, FJ, PJ); jb(SD.x - SD.w / 2, SD.x + SD.w / 2, y0, y0 + T, 12.6 - SD.h, FJ + SD.h, PJ); jb(x0, x1, y1 - T, y1, 12.6, FJ, PJ);
    // the south door: a passage through the thick wall, dark metal-studded wooden leaves open outwards
    jb(SD.x - SD.w / 2 - 0.15, SD.x - SD.w / 2, -12.2, y0, SD.h, FJ); jb(SD.x + SD.w / 2, SD.x + SD.w / 2 + 0.15, -12.2, y0, SD.h, FJ); jb(SD.x - SD.w / 2 - 0.15, SD.x + SD.w / 2 + 0.15, -12.2, y0, 0.15, FJ + SD.h); jb(SD.x - SD.w / 2, SD.x + SD.w / 2, -12.3, y0 + 0.3, 0.06, FJ - 0.05, HF);
    woodLeaves(SD.x, -12.35, [0, -1], SD.w, SD.h, FJ);
    jb(x1 - T, x1, y0, -JVW / 2, 12.6, FJ, PJ); jb(x1 - T, x1, JVW / 2, y1, 12.6, FJ, PJ); jb(x1 - T, x1, -JVW / 2, JVW / 2, 12.6 - JVH, FJ + JVH, PJ);
    // the west wall, with the Kala Hata dwara; the dwara's carved frame and its doors come with the sanctum
    jb(x0 - T, x0, y0, -KH.w / 2, 16.6, FJ, PJ); jb(x0 - T, x0, KH.w / 2, y1, 16.6, FJ, PJ); jb(x0 - T, x0, -KH.w / 2, KH.w / 2, 16.6 - KH.h, FJ + KH.h, PJ);
    for (let k = 0; k < 3; k++) { const i0 = 1.2 * k, i1 = 1.2 * (k + 1), yb = CH + k * 1.2;   // corbel courses
      jb(x0 + i0, x1 - i0, y0 + i0, y0 + i1, 1.2, yb); jb(x0 + i0, x1 - i0, y1 - i1, y1 - i0, 1.2, yb);
      jb(x0 + i0, x0 + i1, y0 + i1, y1 - i1, 1.2, yb); jb(x1 - i1, x1 - i0, y0 + i1, y1 - i1, 1.2, yb); }
    jb(x0 + 3.6, x1 - 3.6, y0 + 3.6, y1 - 3.6, 0.3, CH + 3.6);
    for (const px of [cx]) for (const py of [-4.6, 4.6]) {
      jb(px - 1.05, px + 1.05, py - 1.05, py + 1.05, 0.4, FJ); roundShaft(px, py, 0.9, FJ + 0.4, CH - 0.4, HS); jb(px - 1.1, px + 1.1, py - 1.1, py + 1.1, 0.4, CH - 0.4); }
    lampAt(cx, 0, FJ + 6, CH + 3.6);
  }
  // the sanctum's floor level and where its door is, for the VR darshan set that is loaded into the vimana
  window.__garbhaAt = { front: JI.x0, floor: FJ, jv: { x: NI.x0 + 0.3 - 0.3, floor: FJ, w: JVW }, inside: [-55, 18.4, -12.2, 12.2], sanctum: -27.4 };
  // the nata mandapa's north doors (Sata Pahacha): seven steps up from the inner court, where devotees go in for darshan
  for (const D of NDS) { const dx = D.x, face = 11.75, w = D.w, h = D.h, n = 7, tread = 0.36, rise = 1.2 / n, sw = w + 0.4;
    for (const o of [-1, 1]) put(MAT.black, boxG(0.45, h + 0.4, 0.8, dx + o * (w / 2 + 0.22), INNER + 1.2, -(face + 0.3)));
    put(MAT.black, boxG(w + 0.9, 0.45, 0.8, dx, INNER + 1.2 + h, -(face + 0.3)));
    put(MAT_STEP, wornFlight({ origin: [dx, face + 0.45 + tread * n], dir: [0, -1], n, rise, tread, base: INNER, vRange: () => [-sw / 2, sw / 2], wear: 0.035, seed: 7 + dx }));   // (28 Dec, round 2) worn
    for (const o of [-1, 1]) put(MAT.pink, boxG(0.35, 1.5, n * tread + 0.45, dx + o * (sw / 2 + 0.17), INNER, -(face + (n * tread + 0.45) / 2)));
    if (D === ND) window.__nataDoor = { x: dx, y: face, top: face + 0.45 + n * tread };
  }
  // the jagamohana's south door: eight steps down from its floor to the inner court, between low side walls
  { const { x: dx, w, n } = SD, face = 12.2, tread = 0.35, rise = (FJ - INNER) / n, sw = w + 0.4;
    put(MAT_STEP, wornFlight({ origin: [dx, -(face + n * tread)], dir: [0, 1], n, rise, tread, base: INNER, vRange: () => [-sw / 2, sw / 2], wear: 0.03, seed: 31 }));   // (28 Dec, round 2) worn
    for (const o of [-1, 1]) put(MAT.pink, boxG(0.4, FJ - INNER + 0.4, n * tread, dx + o * (sw / 2 + 0.2), INNER, face + n * tread / 2));
    for (const o of [-1, 1]) put(MAT.black, boxG(0.5, SD.h + 0.5, 0.7, dx + o * (w / 2 + 0.25), FJ, face + 0.1));
    put(MAT.black, boxG(w + 1.0, 0.5, 0.7, dx, FJ + SD.h, face + 0.1));
    window.__jagaDoor = { x: dx, y: -face, top: -face - n * tread, n, tread, rise };
  }
  // the route devotees take: in by the nata mandapa's north door; out by the jagamohana's south door (back, 27 Dec, Amlan's map)
  window.__queue = [[60, 0], [45, 4], [44, 29], [11, 30], [10, 15.4]];
  label('Entry for darshan', 10, 21, INNER + 5, 'small');
  // the link between the nata mandapa and the bhoga mandapa
  put(MAT.plaster, boxG(3, 4, 6, 18.4, INNER, -vy));
}

// (28 Dec, Amlan's six carving panels) the bhoga mandapa's outer walls dressed in carved relief: thin panels laid just proud of each
// face of the ratha plan, band by band. Pitha: a lattice-and-animal course at the foot, the gaja-thara and nara-thara over it, base
// mouldings above. Lower jangha: crouching lions on the corners, pilasters and jali on the anurathas, deity niches on the raha.
// Upper jangha: deity niches, the painted reliefs on the raha. Bump from the panels' own light and shade, so they catch the sun.
// (28 Dec, round 2) the halls' light: no direct sun, a fill that stands for the light bounced in through the doors (var: used above)
var HALL_FILL = HALL_FILL || { value: new THREE.Color(0.5, 0.47, 0.42) };
function hallFill(m, k = 1) {
  HALL_FILL ||= { value: new THREE.Color(0.5, 0.47, 0.42) };
  m.defines = { ...(m.defines || {}), NO_SUN: '' }; const prev = m.onBeforeCompile, key = m.customProgramCacheKey && m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); sh.uniforms.uHallFill = HALL_FILL;
    sh.fragmentShader = 'uniform vec3 uHallFill;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * uHallFill * ' + k.toFixed(2) + ';'); };
  m.customProgramCacheKey = () => 'hall' + k + (key || m.uuid); m.needsUpdate = true; return m;
}
// a round pillar shaft, with a plain colour per vertex for the corner-lit hall materials (a missing colour attribute reads as black)
function roundShaft(x, y, r, b, t, m) {
  const col = g => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.75), 3)); return g; };
  const g = new THREE.CylinderGeometry(r, r * 1.04, t - b, 28, 1).toNonIndexed(); g.translate(x, b + (t - b) / 2, -y); put(m, col(g));
  for (const [yy, rr] of [[b, r * 1.12], [t - 0.12, r * 1.1]]) { const q = new THREE.CylinderGeometry(rr, rr, 0.12, 28, 1).toNonIndexed(); q.translate(x, yy + 0.06, -y); put(m, col(q)); }
}
var CARV = {};   // var: carveBhoga runs before this line is reached
function carvTex(k) { CARV ||= {}; if (!CARV[k]) { const t = new THREE.TextureLoader().load((CARV.src ||= JSON.parse(document.getElementById('sg').textContent).carv)[k]); t.anisotropy = 8;   // SGD is not set yet when this runs. (29 Dec) The comment here had swallowed this line: the panels were always read without sRGB decoding, and that is the look Amlan approved, so it stays
  CARV[k] = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.04, roughness: 0.92, color: 0xffffff, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }); CARV[k].userData.shine = false; } return CARV[k]; }
function carveBhoga(cx, cy, hw, p, b, open = []) {   // (28 Dec, round 2) now used for the jagamohana, nata mandapa and shrines; skips the openings (world boxes)
  // (29 Dec, Amlan: "only patches, it should cover almost all faces") every band from the plinth's foot to the cornice is dressed,
  // the small return faces between the projections too; doorways are cut out narrowly (half-metre columns, clipped above a door's
  // top) instead of dropping whole panels
  const R0 = 1.08, out = 0.012, G = {};
  const KAN = [[-1, -0.6, 0], [0.6, 1, 0]], ANU = [[-0.6, -0.25, 0.04], [0.25, 0.6, 0.04]], RAH = [[-0.25, 0.25, 0.08]], ALL = [...KAN, ...ANU, ...RAH];
  // [key, image rect (x0,y0,x1,y1 as fractions, y from the top), height band, plan scale k, segments, continuous]
  const bands = [
    ['C', [0, 0.66, 1, 1], [0.02, p * 0.3], 1.07, ALL, true],
    ['B', [0, 0.15, 1, 0.68], [p * 0.3, p * 0.62], 1.04, ALL, true],
    ['C', [0, 0.36, 1, 0.66], [p * 0.62 + 0.02, p - 0.02], 1.06, ALL, true],
    ['C', [0, 0.0, 1, 0.36], [p + 0.02, p + b * 0.2], 1.026, ALL, true],          // pabhaga: the base mouldings panel over the mouldings
    ['F', [0, 0.02, 1, 0.56], [p + b * 0.2, p + b * 0.48], 1.0, KAN],
    ['D', [0, 0, 1, 1], [p + b * 0.2, p + b * 0.48], 1.0, ANU],
    ['A', [0, 0.4, 1, 0.92], [p + b * 0.2, p + b * 0.48], 1.0, RAH],
    ['B', [0, 0.68, 1, 0.98], [p + b * 0.48, p + b * 0.56], 1.031, ALL, true],    // bandhana: a narrow figure frieze
    ['A', [0, 0.02, 1, 0.92], [p + b * 0.56, p + b * 0.9], 1.0, [...KAN, ...ANU]],
    ['E', [0, 0.05, 1, 0.97], [p + b * 0.56, p + b * 0.9], 1.0, RAH],
    ['B', [0, 0.0, 1, 0.15], [p + b * 0.9, p + b * 0.995], 1.051, ALL, true],      // varanda: the top course
  ];
  const hits = (x0, x1, z0, z1, y0, y1) => open.filter(R => Math.max(x0, x1) > R.x0 - 0.05 && Math.min(x0, x1) < R.x1 + 0.05 && Math.max(z0, z1) > R.z0 - 0.05 && Math.min(z0, z1) < R.z1 + 0.05 && y1 > R.y0 && y0 < R.y1);
  // one wall strip from a to b (world x,z at the base), between heights h0..h1, with texture columns su0..su1 across it
  const strip = (key, rect, A, B, h0, h1, su0, su1) => {
    const [rx0, ry0, rx1, ry1] = rect; let y0 = INNER + h0; const y1 = INNER + h1;
    const H = hits(A[0], B[0], A[1], B[1], y0, y1); if (H.length) { const top = Math.max(...H.map(R => R.y1)); if (top >= y1 - 0.05) return; y0 = top; }   // above a door's head only
    const v = y => 1 - (ry1 - (ry1 - ry0) * (y - INNER - h0) / (h1 - h0)), P = [A[0], y0, A[1]], Q = [B[0], y0, B[1]], Q2 = [B[0], y1, B[1]], P2 = [A[0], y1, A[1]];
    const uv = [[su0, v(y0)], [su1, v(y0)], [su1, v(y1)], [su0, v(y1)]], pts = [P, Q, Q2, P2];
    (G[key] ||= { P: [], U: [] }); for (const i of [0, 1, 2, 0, 2, 3]) { G[key].P.push(...pts[i]); G[key].U.push(rx0 + (rx1 - rx0) * uv[i][0], uv[i][1]); }
  };
  for (let f = 0; f < 4; f++) {
    const th = f * Math.PI / 2, n = [Math.cos(th), Math.sin(th)], t = [-Math.sin(th), Math.cos(th)];
    const W = (d, u) => [cx + n[0] * d + t[0] * u, -(cy + n[1] * d + t[1] * u)];
    for (const [key, rect, [h0, h1], k, segs, cont] of bands) {
      const [rx0, ry0, rx1, ry1] = rect, H = h1 - h0, aspect = (rx1 - rx0) * 400 / ((ry1 - ry0) * 313), s = hw * k / R0;
      for (const [u0, u1, o] of segs) {
        const d = s * (1 + o) + out, A = s * u0, L = s * (u1 - u0), rep = cont ? L / (H * aspect) : Math.max(1, Math.round(L / (H * aspect))), w = L / rep;
        const nc = Math.max(1, Math.ceil(L / 0.5)), cw = L / nc;   // half-metre columns
        for (let c = 0; c < nc; c++) { const ua = A + c * cw, ub = ua + cw, ta = (ua - A) / w, tb = (ub - A) / w, ja = Math.floor(ta + 1e-6), jb = Math.floor(tb - 1e-6);
          if (ja === jb) strip(key, rect, W(d, ua), W(d, ub), h0, h1, ta - ja, tb - ja);
          else { const um = A + jb * w; strip(key, rect, W(d, ua), W(d, um), h0, h1, ta - ja, 1); strip(key, rect, W(d, um), W(d, ub), h0, h1, 0, tb - jb); } }
      }
      // the return faces where one projection steps out from the next (kanika to anuratha, anuratha to raha), on the wall bands
      if (k === 1.0) for (const [uu, oa, ob] of [[-0.6, 0, 0.04], [0.6, 0, 0.04], [-0.25, 0.04, 0.08], [0.25, 0.04, 0.08]]) {
        const da = s * (1 + oa) + out, db = s * (1 + ob) + out, u = s * uu, sw = Math.min(1, (db - da) / (H * aspect));
        const [P1, P2] = uu < 0 ? [W(db, u - out), W(da, u - out)] : [W(da, u + out), W(db, u + out)];
        strip('D', [0, 0, 1, 1], P1, P2, h0, h1, 0, sw);
      }
    }
  }
  for (const key in G) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G[key].P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(G[key].U, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, carvTex(key)); m.material.side = THREE.DoubleSide; m.receiveShadow = true; m.userData.noGround = true; scene.add(m); }
}
// the vimana's carved model, opened where the sanctum meets the jagamohana (its east face there is hidden by the jagamohana)
function cutModel(root, R) {
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const bb = new THREE.Box3().setFromObject(o); if (bb.max.x < R.x0 || bb.min.x > R.x1 || bb.max.y < R.y0 || bb.min.y > R.y1 || bb.max.z < R.z0 || bb.min.z > R.z1) return;
    const inv = o.matrixWorld.clone().invert(), a = new THREE.Vector3(R.x0, R.y0, R.z0).applyMatrix4(inv), b = new THREE.Vector3(R.x1, R.y1, R.z1).applyMatrix4(inv);
    const L = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) };
    const g = punchGeo(o.geometry, L, 0.3); g.computeBoundingBox(); g.computeBoundingSphere(); o.geometry = g;
  });
}
// the Kala Hata dwara VR darshan set inside the vimana (Amlan, 27 Dec): loaded once the camera comes near the main temple
{ let started = false;
  const go = () => { const A = window.__garbhaAt, c = camera.position;
    if (started || !A || !window.__vimanaReady || (!window.__forceGarbha && Math.hypot(c.x + 18, c.z) > 170)) return; started = true;
    import('./darshan/garbha.js').then(m => m.buildGarbha({ renderer, camera, front: A.front, floor: A.floor, jv: A.jv, closed: !!window.__doorsClosed })).then(G => {
      scene.add(G.group, G.jv); window.__garbha = G;
          // (28 Dec) the VR darshan set, the deities and the Ratnavedi keep their own look: no matte pass, no ambient occlusion
          G.group.traverse(o => { if (o.isMesh) { o.userData.idol = true; o.layers.enable(2); for (const m of [].concat(o.material)) if (m && m.isMeshStandardMaterial) { m.defines = { ...(m.defines || {}), NO_SUN: '' }; m.needsUpdate = true; } } }); G.on = true; G.dim = false;   // no sunlight inside the sanctum
      G.group.traverse(o => { if (o.isMesh) o.userData.noTone = true; });
      if (window.__fp && window.__fp.addSolids) window.__fp.addSolids(G.solids);
      // (28 Dec, round 2) build its shaders and send its textures to the GPU now, on the way in, not at the sanctum door
      try { const env0 = scene.environment; renderer.compile(scene, camera); if (window.__envDark) { scene.environment = window.__envDark.texture; renderer.compile(scene, camera); scene.environment = env0; }
        G.group.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'bumpMap', 'alphaMap', 'aoMap']) if (m && m[k]) renderer.initTexture(m[k]); }); } catch (e) { console.warn('precompile', e); }
      renderer.shadowMap.needsUpdate = true; window.__garbhaReady = true;
    }).catch(e => { console.error('garbha', e); window.__garbhaError = String(e); }); };
  setInterval(go, 1000); }
// inside the main temple the sanctum's lamps come on; inside the sanctum the sky's light is shut out
window.__interiorLight = () => interiorLight();
window.__planx = () => ({ units: PLAN_UNITS, cells: HOLLOW_LIST, labels: LABELS.map(l => ({ t: l.text, x: l.p.x, y: -l.p.z, c: l.cls })), OUTER_GAPS, INNER_GAPS, GATE_W, W0, W1,
  baisi: { x0: BAISI.x0, n: BAISI.n, step: BAISI.step, xw: BAISI.xw, x1: BAISI.x1, edge: Array.from({ length: 47 }, (_, k) => { const x = 56 + k; return [x, BAISI.ys(x), BAISI.yn(x)]; }), gate: BAISI.gate } });
function interiorLight() {
  const G = window.__garbha, A = window.__garbhaAt; if (!G || !A) return;
  G.update(performance.now() / 1000);
  const c = window.__eyeW || camera.position, px = c.x, py = -c.z, inT = px > A.inside[0] && px < A.inside[1] && py > A.inside[2] && py < A.inside[3] && c.y < INNER + 24, inS = inT && px < A.sanctum;
  // (28 Dec) the sanctum's lamps are never switched on or off: changing the number of lights recompiled every shader in the scene,
  // the ten-second freeze on entering the Nata Mandapa. They stay on, dimmed to nothing when you are far from the temple
  // (29 Dec) the journey keeps the sanctum drawn: showing it first at the inner gate was the stall there
  { const far = window.__sanctumAlways || Math.hypot(px + 30, py) <= 90 ? 1 : 0; if (far !== G.on) { G.on = far; for (const l of G.lights) { l.userData.i0 ??= l.intensity; l.intensity = l.userData.i0 * far; }
      // the sanctum cannot be seen from that far: its heavy models are not drawn (the lamps stay, so no shader is rebuilt)
      if (!G.meshes) { G.meshes = []; G.group.traverse(o => { if (o.isMesh && o.visible) G.meshes.push(o); }); }
      for (const m of G.meshes) m.visible = !!far; } }
  // (28 Dec, round 2) the sky's reflections are swapped for a black one, never removed: taking scene.environment away rebuilt every
  // shader in the scene, the 10-15 second stall at the Kala Hata door
  // (28 Dec, round 3, Amlan: "an extra light gets turned on as I enter") stepping into the sanctum changes nothing of the light any
  // more: no exposure jump, no change of sky, haze or ambient. The deities look as they do from the Kala Hata door
  if (inS !== G.dim) { G.dim = inS; window.__sanctum = inS; }
}
// shrines in the inner court
const PLAN_UNITS = [];   // every tower, for the plan export
// (27 Dec, Amlan's map 296:2904) shrines moved or resized: keyed by the plan entry's name and west edge, one entry per tower [dx, dy, scale]
const SHRINE_OV = { 'Mahalakshmi temple group@-79': [[1.1, 0, 1.18], [2.5, 0, 1.22]], 'Shrine@-72.5': [[0.9, 4.7, 1]],
  'Shrine group (white)@-70.5': [[1.1, 0, 1], [1.1, 0, 1]], 'Shrine (white)@0': [[1.5, 0, 1]], 'Shrine (white)@12.75': [[0, -6.8, 1]],
  'Shrine group (white)@-35': [[-1.5, 0, 1], [-1.5, 0, 1]], 'Shrine (white)@41': [[0, 2.0, 1]] };
for (const f0 of PLAN.shrines) {
  const f = { ...f0 }, pp = window.__parapet;
  if (pp && f.x0 < pp[1] && f.x1 > pp[0] - 1 && f.y0 < pp[3] + 1 && f.y1 > pp[2] - 1) {   // overlaps the vimana's parapet: move clear
    const dW = f.x1 - (pp[0] - 1.5), dN = (pp[3] + 1.5) - f.y0, dS = f.y1 - (pp[2] - 1.5), dE = (pp[1] + 0.5) - f.x0, mn = Math.min(dW, dN, dS, dE);
    if (mn === dW) { f.x0 -= dW; f.x1 -= dW; } else if (mn === dN) { f.y0 += dN; f.y1 += dN; } else if (mn === dS) { f.y0 -= dS; f.y1 -= dS; } else { f.x0 += dE; f.x1 += dE; }
  }
  const [cx, cy] = ctr(f), w = f.x1 - f.x0, d = f.y1 - f.y0, group = /group/.test(f.name);
  if (f.kind === 'hall') { put(MAT.plaster, boxG(w, f.h * 0.7, d, cx, INNER, -cy)); put(MAT.roofGrey, boxG(w - 1, 0.5, d - 1, cx, INNER + f.h * 0.7, -cy)); continue; }
  const dark = f.kind === 'rekha', mat = dark ? MAT.stoneDark : MAT.plaster;
  // Odia stone temples (Vimala, Mahalakshmi): the rekha deula with its pidha jagamohana joined on its east, in proportions of the type
  const s1 = Math.min(d * 0.62, w * 0.42), odia = dark && group;
  let units = odia ? [[cx - s1 * 0.52, cy, s1], [cx + s1 * 0.5, cy, s1 * 0.9]] : group ? (w > d ? [[f.x0 + w * 0.3, cy, Math.min(d, w * 0.55) * 0.75], [f.x0 + w * 0.75, cy, Math.min(d, w * 0.4) * 0.7]] : [[cx, f.y0 + d * 0.68, Math.min(w, d * 0.5) * 0.8], [cx, f.y0 + d * 0.25, Math.min(w, d * 0.4) * 0.7]]) : [[cx, cy, Math.min(w, d) * 0.85]];
  // which way the doorway faces: most shrines in the compound face east; those just north of the main temple face south
  // (as Sri Rama does), the south-east ones face north (Satya-Narayana), and one on the south side faces west (Sarva-Mangala)
  const face = /Vimala|Mahalakshmi/.test(f.name) ? 'E' : (cy > 12 && cx > -35 && cx < 25) ? 'S' : (cx > 20 && cy < -10) ? 'N' : (cx > -12 && cx < 0 && cy < -12) ? 'W' : 'E';
  let fd = { E: [1, 0], W: [-1, 0], N: [0, 1], S: [0, -1] }[face];
  const ov = !f0.fixed && SHRINE_OV[f0.name + '@' + f0.x0]; if (ov) units = units.map(([x, y, s], i) => ov[i] ? [x + ov[i][0], y + ov[i][1], s * ov[i][2]] : [x, y, s]);
  // (29 Dec, Amlan's marked-up view) the two shrines north of the nata mandapa: the east one moves east beside the bhoga mandapa, the
  // middle one closer in, between the nata mandapa's two doors; both now open to the north
  units = units.map(([x, y, s]) => { const m = [[16, 16.2, 19.1, 14.8], [4.5, 18, 6.5, 16.9]].find(([fx, fy]) => Math.hypot(x - fx, y - fy) < 1.2); if (m) { fd = [0, 1]; return [m[2], m[3], s]; } return [x, y, s]; });
  units.forEach(([x, y, s], i) => {
    PLAN_UNITS.push({ x, y, s, rekha: !!(dark && i === 0), odia: !!odia, name: f.name, fd, i });
    if (odia && i === 0) { const [bx, , bs] = units[1], e0 = x + s * 0.4, e1 = bx - bs * 0.4;   // the joint between deula and jagamohana, a short covered passage
      put(mat, boxG(e1 - e0, Math.max(s1 * 0.4, 2.6), Math.max(s1 * 0.5, 2.2), (e0 + e1) / 2, INNER, -cy)); }
    const rk = dark && i === 0, pitha = rk || odia ? s * 0.07 : 0.6, bada = rk ? s * 0.37 : odia ? s * 0.33 : s * 0.45;
    const tower = dark && i === 0 ? place(rekha({ W: s, H: odia ? Math.min(f.h, s * 2.35) : Math.min(f.h, s * 2.4), plan: rathaPlan(0.05, 0.1) }).geo, x, INNER, -y)
      : odia ? place(pidha({ W: s, pitha: s * 0.07, bada: s * 0.33, tiers: [4, 3], roofH: s * 0.52, topS: 0.28 }).geo, x, INNER, -y)
      : place(pidha({ W: s, pitha: 0.6, bada: s * 0.45, tiers: [4, 3], roofH: Math.min(s * 0.75, Math.max(2, f.h - s * 0.45 - 0.6) * 0.7), topS: 0.3 }).geo, x, INNER, -y);
    const tm = dark ? MAT.stoneDark : odia ? mat : (rand() < 0.45 ? MAT.pink : MAT.plaster);
    if (odia && i === 0) { put(mat, tower); return; }   // the deula behind: its sanctum opens into the jagamohana, not outside
    // hollow, with the doorway cut through the wall and the leaves open (27 Dec)
    const dw = THREE.MathUtils.clamp(s * 0.24, 0.8, 2.0), dh = Math.min(2.6, bada * 0.8), off = s / 2;
    const [g] = hollowCell({ cx: x, cy: y, hx: s / 2, hy: s / 2, base: INNER + pitha, H: bada, fd, dw, dh, geos: [tower] });
    put(tm, g);
    const [dx, dy] = [x + fd[0] * off, y + fd[1] * off];
    put(MAT.paving, boxG(fd[0] ? 0.8 : dw + 0.8, pitha, fd[0] ? dw + 0.8 : 0.8, dx + fd[0] * 0.45, INNER, -(dy + fd[1] * 0.45)));
  });
  if (/Vimala/.test(f.name)) label('Vimala', cx, cy, INNER + f.h + 3); if (/Mahalakshmi/.test(f.name)) label('Mahalakshmi', cx, cy, INNER + f.h + 3);
}

// (27 Dec, Amlan's map) a grey-roofed hall against the inner east wall, south of the Baisi Pahacha; a covered way runs through its south end
// from the doorway in the inner wall (the covered passage from the Rosaghara), so the route to the bhoga mandapa stays open
// (28 Dec, round 2, Amlan's updated map) the hall is now an L: a strip along its north end reaching west to x 41, the body south of it
// against the inner wall. It is hollow and roofed: the covered way comes in from the Rosaghara's doorway on the east (y -21.3..-18.3)
// and leaves by a doorway in the west end of the north strip (y -7.7..-5.7), past a small shrine built into the hall's west side (its door
// to the west, its tower through the roof); a second shrine stands in the corner outside, its door to the north
{ const h = 4.9, T = 0.4, P = (x0, x1, y0, y1, hh = h, bb = INNER, m = MAT.plaster) => put(m, boxG(x1 - x0, hh, y1 - y0, (x0 + x1) / 2, bb, -(y0 + y1) / 2));
  const yN = -8.58, yT = -4.83, xW = 41.0, xM = 45.5, xE = 54.5, yS = -22.5, dh = 3.2;
  P(xW, xE, yT - T, yT);                                                          // north wall
  P(xW, xW + T, yN, -7.67); P(xW, xW + T, -5.67, yT); P(xW, xW + T, -7.67, -5.67, h - dh, INNER + dh);    // west end, with the way out
  P(xW, xM, yN, yN + T);                                                          // the strip's south wall, west of the body
  P(xM, xM + T, yS, -15.0); P(xM, xM + T, -10.2, yN);                             // the body's west wall; the inner shrine's front stands in it
  P(xM, xE, yS, yS + T);                                                          // south wall
  P(xE - T, xE, yS, -21.3); P(xE - T, xE, -18.3, yT); P(xE - T, xE, -21.3, -18.3, h - dh, INNER + dh);   // east wall, the way in
  put(MAT.paving, boxG(xE - xM, 0.06, yT - yS, (xM + xE) / 2, INNER, -(yS + yT) / 2)); put(MAT.paving, boxG(xM - xW, 0.06, yT - yN, (xW + xM) / 2, INNER, -(yN + yT) / 2));
  // the roof: grey slabs, open round the inner shrine's tower
  const R = (x0, x1, y0, y1) => put(MAT.roofGrey, boxG(x1 - x0, 0.4, y1 - y0, (x0 + x1) / 2, INNER + h, -(y0 + y1) / 2));
  R(xW - 0.2, xE + 0.2, yN, yT + 0.2); R(xM - 0.2, xE + 0.2, yS - 0.2, -15.1); R(50.4, xE + 0.2, -15.1, yN); R(xM - 0.2, 45.4, -15.1, yN);
  window.__hallShrines = [[47.9, -12.6, 4.8, 4.8, 7.4, [[-1, 0]]], [43.1, -20.1, 4.8, 4.8, 7.0, [[0, 1]]]];
  label('Hall', (xM + xE) / 2, -18, INNER + h + 3, 'small'); }

// gates: a gatehouse with a walk-through passage and a pyramidal roof; 7 steps up under the north, south and west gates
const STATUES = JSON.parse(document.getElementById('statues').textContent), STAT_CACHE = {};
function statueGeo(kind) { // the gatekeepers: lion (east), elephant (north), horse (south), tiger (west); y up, facing +z, feet at 0
  if (!STAT_CACHE[kind]) {
    const d = STATUES[kind], b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
    const q = new Int16Array(b(d.v)), idx = new Uint16Array(b(d.f)), pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = q[i] / 32767 * d.s;
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g = g.toNonIndexed(); g.computeVertexNormals(); g.computeBoundingBox();
    const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = (p.getX(i) + p.getZ(i)) * 0.6; uv[2 * i + 1] = p.getY(i) * 0.6; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const bb = g.boundingBox; STAT_CACHE[kind] = { g, ext: { x: bb.max.x - bb.min.x, y: bb.max.y - bb.min.y, z: bb.max.z - bb.min.z } };
  }
  const c = STAT_CACHE[kind]; return { geo: c.g.clone(), ext: c.ext };
}
function animal(kind) { // simple stone guardians: lion (east), elephant (north), horse (south), tiger (west)
  const parts = []; const B = (w, h, d, x, y, z) => parts.push(boxG(w, h, d, x, y, z));
  if (kind === 'elephant') { B(1.7, 1.7, 3.0, 0, 1.2, 0); for (const [x, z] of [[-0.55, -1], [0.55, -1], [-0.55, 1], [0.55, 1]]) B(0.5, 1.2, 0.5, x, 0, z); B(1.4, 1.4, 1.0, 0, 1.9, 1.8); B(0.35, 1.6, 0.35, 0, 0.4, 2.35); B(0.15, 1.1, 0.9, -0.78, 2.0, 1.7); B(0.15, 1.1, 0.9, 0.78, 2.0, 1.7); }
  else if (kind === 'horse') { B(0.8, 0.9, 2.0, 0, 1.0, 0); for (const [x, z] of [[-0.25, -0.75], [0.25, -0.75], [-0.25, 0.75], [0.25, 0.75]]) B(0.22, 1.0, 0.22, x, 0, z); B(0.45, 1.0, 0.5, 0, 1.6, 0.95); B(0.4, 0.4, 0.8, 0, 2.4, 1.3); }
  else if (kind === 'tiger') { B(0.8, 0.7, 1.9, 0, 0.5, 0); for (const [x, z] of [[-0.25, -0.7], [0.25, -0.7], [-0.25, 0.7], [0.25, 0.7]]) B(0.22, 0.55, 0.22, x, 0, z); B(0.7, 0.6, 0.6, 0, 1.0, 1.1); B(0.12, 0.12, 1.1, 0, 0.9, -1.4); }
  else { B(1.4, 1.6, 2.4, 0, 0, -0.2); B(1.2, 1.8, 1.2, 0, 1.6, 0.4); }
  return mergeBufferGeometries(parts);
}
function gatehouse(cx, cy, s, h, base, dir, mat, outerFace, steps, guard, roofMat = mat) {
  // dir: unit plan vector pointing outwards from the court; the passage runs along it
  const along = Math.abs(dir[0]) > 0.5 ? 'x' : 'y', pw = GATE_W, ph = 4.6, bh = Math.max(ph + 1.4, h * 0.45);
  const pier = (s - pw) / 2;
  if (base > 0.5) put(mat, boxG(s, base - 0.01, s, cx, 0, -cy));   // a hair below the passage paving, so the two don't fight   // a raised gatehouse stands on a solid plinth; its passage floor is the plinth top
  const B = (w_al, w_ac, hh, oal, oac, y, m) => { const [w, d, x, z] = along === 'x' ? [w_al, w_ac, cx + oal, cy + oac] : [w_ac, w_al, cx + oac, cy + oal]; put(m, boxG(w, hh, d, x, y, -z)); };
  B(s, pier, bh, 0, -(pw / 2 + pier / 2), base, mat); B(s, pier, bh, 0, pw / 2 + pier / 2, base, mat);   // piers
  B(s, pw, bh - ph, 0, 0, base + ph, mat);                                                               // lintel block
  const sg = Math.sign(along === 'x' ? dir[0] : dir[1]);
  for (const o of [-1, 1]) B(0.5, 0.55, ph + 0.4, sg * (s / 2 + 0.05), o * (pw / 2 + 0.28), base, MAT.black);  // chlorite door frame
  B(0.5, pw + 1.1, 0.55, sg * (s / 2 + 0.05), 0, base + ph, MAT.black);
  const G = pidha({ W: s, pitha: 0.2, bada: 0.5, tiers: [6], roofH: h * 0.42, topS: 0.3, plan: rathaPlan(0.03, 0.06) });
  put(roofMat, place(G.geo, cx, base + bh - 0.7, -cy));
  // passage floor and steps: from the outer face inwards
  if (steps) {
    const n = steps.n, tread = 0.42, rise = (steps.to - steps.from) / n;
    for (let i = 0; i < n; i++) B(tread + 0.02, pw, steps.from + rise * (i + 1), sg * (outerFace - tread * (i + 0.5)), 0, 0, MAT.paving);
    const rest = s - n * tread; if (rest > 0) B(rest, pw, steps.to, sg * (outerFace - n * tread - rest / 2), 0, 0, MAT.paving);
  }
  if (guard) for (const o of [-1, 1]) {
    const st = statueGeo(guard), g = st.geo; const yaw = Math.atan2(dir[0], -dir[1]); g.rotateY(yaw);
    const al = sg * (s / 2 + 0.6 + st.ext.z / 2), ac = o * (pw / 2 + 0.6 + st.ext.x / 2), [px, py] = along === 'x' ? [cx + al, cy + ac] : [cx + ac, cy + al];
    const ph = 0.6; g.translate(px, ph, -py); put(MAT.statue, g);
    const [pwid, pdep] = along === 'x' ? [st.ext.z + 0.5, st.ext.x + 0.5] : [st.ext.x + 0.5, st.ext.z + 0.5];
    put(MAT.statueBase, boxG(pwid, ph, pdep, px, 0, -py)); put(MAT.coping, boxG(pwid + 0.15, 0.12, pdep + 0.15, px, ph - 0.12, -py));
  }
}
/* ---------- the Simhadwara (26 Dec): built from the reference sheets and the Figma plan 284:1169 ----------
   Front: a 7 m sandstone bay with the door in painted frames, banded jambs, carved door guardians, the frieze with the
   Narasimha medallion, and a stepped pidha roof; lower carved bays either side. Inside: a hall 6.6 m wide and 6.35 m deep,
   dark stone walls and a flagstone floor, a platform 1 m high and 1.5 m wide along each side; Patitapabana's shrine at the
   inner end of the right platform facing the entrance, Hanuman's on the left platform facing the passage. Every texture
   here is drawn in code. */
const SGD = JSON.parse(document.getElementById('sg').textContent);
function srng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function noiseField(seed) {
  const r = srng(seed), G = 128, grid = new Float32Array(G * G); for (let i = 0; i < grid.length; i++) grid[i] = r();
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const at = (a, b) => grid[(((b % G) + G) % G) * G + (((a % G) + G) % G)];
    const A = at(xi, yi), B = at(xi + 1, yi), C = at(xi, yi + 1), D = at(xi + 1, yi + 1); return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v; };
  return (x, y) => vn(x, y) * 0.5 + vn(x * 2.03, y * 2.03) * 0.27 + vn(x * 4.1, y * 4.1) * 0.15 + vn(x * 8.3, y * 8.3) * 0.08;
}
function texFromPixels(N, fill, srgb = true, rep = 1) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); fill(im.data); g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.repeat.set(rep, rep); return t;
}
// coursed stone blocks (the darshan room's walls): joints never stacked, worn edges, a little colour drift per block
function coursedStone({ N = 1024, M = 2.4, CH = 0.3, base = [50, 37, 25], warm = [12, 6, 0], joint = [14, 12, 11], seed = 9137, spread = 0.56 }) {
  const r = srng(seed), fb = noiseField(seed + 1), PX = N / M, J = 0.006, NC = Math.round(M / CH), courses = []; let prev = [];
  for (let c = 0; c < NC; c++) {
    let edges;
    for (let tries = 0; tries < 50; tries++) {
      edges = [r() * 0.5]; for (;;) { const nx = edges[edges.length - 1] + 0.45 + r() * 0.35; if (nx > edges[0] + M - 0.45) break; edges.push(nx); }
      if (edges.every(e => prev.every(p => Math.abs(((e - p) % M + M + M / 2) % M - M / 2) > 0.1))) break;
    }
    courses.push(edges.map((e, i) => ({ x0: e, x1: i + 1 < edges.length ? edges[i + 1] : edges[0] + M, tone: 1 - spread / 2 + r() * spread, w: r(), wear: 0.5 + r() * 1.5, ox: r() * 50, oy: r() * 50 }))); prev = edges;
  }
  const bump = new Uint8ClampedArray(N * N);
  const map = texFromPixels(N, px => {
    for (let y = 0; y < N; y++) {
      const my = y / PX, c = Math.min(NC - 1, Math.floor(my / CH)), fy = my - c * CH, row = courses[c];
      for (let x = 0; x < N; x++) {
        const mx = x / PX; let bk = row[row.length - 1], fx;
        for (const q of row) { const rx = ((mx - q.x0) % M + M) % M; if (rx < q.x1 - q.x0) { bk = q; fx = rx; break; } }
        if (fx === undefined) fx = ((mx - bk.x0) % M + M) % M;
        const e = Math.min(fx, bk.x1 - bk.x0 - fx, fy, CH - fy) - J / 2 + (fb(x / 14 + bk.ox, y / 14 + bk.oy) - 0.5) * 0.014 * bk.wear;
        const n1 = fb(x / 70 + bk.ox, y / 70 + bk.oy), n3 = fb(x / 6 + bk.ox, y / 6), st = fb(x / 9, y / 120 + bk.oy);   // st: vertical weathering streaks
        const i = (y * N + x) * 4;
        if (e > 0) {
          const edge = Math.min(1, e / 0.012), s = bk.tone * (0.7 + 0.5 * n1 + 0.2 * (n3 - 0.5) - 0.18 * (st - 0.5)) * (0.75 + 0.25 * edge);
          px[i] = (base[0] + warm[0] * bk.w) * s; px[i + 1] = (base[1] + warm[1] * bk.w) * s; px[i + 2] = (base[2] + warm[2] * bk.w) * s;
          bump[y * N + x] = Math.max(0, Math.min(1, 0.5 + 0.38 * (1 - (1 - edge) ** 2) + 0.16 * (n1 - 0.5) + 0.12 * (n3 - 0.5))) * 255;
        } else { const s = 0.6 + 0.5 * n3; px[i] = joint[0] * s; px[i + 1] = joint[1] * s; px[i + 2] = joint[2] * s; bump[y * N + x] = 12; }
        px[i + 3] = 255;
      }
    }
  });
  const bmp = texFromPixels(N, px => { for (let k = 0; k < N * N; k++) { px[4 * k] = px[4 * k + 1] = px[4 * k + 2] = bump[k]; px[4 * k + 3] = 255; } }, false);
  return { map, bump: bmp, M };
}
// irregular flagstones, big and quiet: jittered cells, each its own tone, dark joints between
function flagstones({ N = 1024, M = 4, cells = 5, base = [132, 118, 100], seed = 4441 }) {
  const r = srng(seed), fb = noiseField(seed + 3), P = [], T = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { P.push([(i + 0.15 + r() * 0.7) / cells, (j + 0.15 + r() * 0.7) / cells]); T.push(0.78 + r() * 0.4); }
  return texFromPixels(N, px => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N; let d1 = 9, d2 = 9, k1 = 0;
      const ci = Math.floor(u * cells), cj = Math.floor(v * cells);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = ci + di, jj = cj + dj, k = (((jj % cells) + cells) % cells) * cells + (((ii % cells) + cells) % cells);
        const px_ = P[k][0] + Math.floor(ii / cells), py_ = P[k][1] + Math.floor(jj / cells), dd = Math.hypot(u - px_, v - py_);
        if (dd < d1) { d2 = d1; d1 = dd; k1 = k; } else if (dd < d2) d2 = dd;
      }
      const edge = (d2 - d1) * M, n = fb(x / 40, y / 40), n2 = fb(x / 5 + k1 * 7, y / 5), i = (y * N + x) * 4;
      const wob = edge + (fb(x / 12, y / 12) - 0.5) * 0.02;
      if (wob > 0.012) { const s = T[k1] * (0.8 + 0.35 * n + 0.15 * (n2 - 0.5)) * Math.min(1, 0.85 + wob * 3); px[i] = base[0] * s; px[i + 1] = base[1] * s; px[i + 2] = base[2] * s; }
      else { const s = 0.45 + 0.2 * n2; px[i] = base[0] * s * 0.5; px[i + 1] = base[1] * s * 0.5; px[i + 2] = base[2] * s * 0.5; }
      px[i + 3] = 255;
    }
  }, true, 0.5);
}
// soft rock: a quiet, warm sand colour with gentle streaks and weathering, no blocks or grain (Amlan's reference, 26 Dec)
function softRock({ N = 512, M = 3, base = [196, 158, 108], amp = 0.16, seed = 515 }) {
  const fb = noiseField(seed), fb2 = noiseField(seed + 9);
  const t = texFromPixels(N, px => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const n = fb(x / 60, y / 60), st = fb2(x / 140, y / 14), d = fb(x / 9 + 30, y / 9), i = (y * N + x) * 4;
      const s = 1 + amp * ((n - 0.5) * 1.6 + (st - 0.5) * 1.2 + (d - 0.5) * 0.35);
      px[i] = base[0] * s; px[i + 1] = base[1] * s; px[i + 2] = base[2] * s; px[i + 3] = 255;
    }
  });
  t.repeat.set(1 / (uvScale * M), 1 / (uvScale * M)); return t;
}
const SOFT = softRock({}), SOFTDK = softRock({ base: [150, 118, 82], seed: 616 }), BLACKST = softRock({ base: [48, 44, 41], amp: 0.22, seed: 717 });
// silver: a fine repoussé pattern of small lozenges and dots, as a bump on polished metal
const SILVERBUMP = texFromPixels(256, px => {
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = (x % 32) / 32 - 0.5, v = (y % 32) / 32 - 0.5, lz = Math.abs(u) + Math.abs(v), dot = Math.hypot(u, v);
    const h = lz > 0.42 && lz < 0.5 ? 1 : dot < 0.1 ? 0.9 : lz < 0.3 && lz > 0.24 ? 0.6 : 0.25, i = (y * 256 + x) * 4;
    px[i] = px[i + 1] = px[i + 2] = h * 255; px[i + 3] = 255;
  }
}, false, 1);
const FLAG = flagstones({});
const SGM = {
  rock: new THREE.MeshStandardMaterial({ map: SOFT, roughness: 0.92 }),
  black: new THREE.MeshStandardMaterial({ map: BLACKST, roughness: 0.55 }),
  sand: new THREE.MeshStandardMaterial({ map: SOFT, roughness: 0.92 }),
  sandDark: new THREE.MeshStandardMaterial({ map: SOFTDK, roughness: 0.92 }),
  silver: new THREE.MeshStandardMaterial({ color: 0xe4e6ea, metalness: 0.9, roughness: 0.26, bumpMap: SILVERBUMP, bumpScale: 0.18, envMapIntensity: 1.4 }),
  silverPlain: new THREE.MeshStandardMaterial({ color: 0xdcdee2, metalness: 0.9, roughness: 0.22, envMapIntensity: 1.4 }),
  floor: new THREE.MeshStandardMaterial({ map: TX.court, roughness: 0.85, color: 0xe4dcd2 }),
  pink: M(0xe08aa0, null), green: M(0x3a9a68, null), blue: M(0x4a74c4, null), sky: M(0x6f9bd6, null), yellow: M(0xe8b83c, null), red: M(0xb8342a, null),
  gold: new THREE.MeshStandardMaterial({ color: 0xd9a63a, metalness: 0.6, roughness: 0.38 }), brass: new THREE.MeshStandardMaterial({ color: 0xb48c3c, metalness: 0.7, roughness: 0.35 }),
  white: M(0xf4efe6, null), maroon: M(0x6e1f1a, null),
};
const paint = (w, h, draw) => canvasTex(w, h, draw);
const jaliTex = paint(256, 420, (g, w, h) => {                  // the hinged lattice door: grey iron, see-through
  g.clearRect(0, 0, w, h); g.strokeStyle = '#3f4448'; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16); g.lineWidth = 6;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const cx = 70 + i * 116, cy = 62 + j * 98; g.beginPath(); g.arc(cx, cy, 40, 0, 7); g.stroke(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.ellipse(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, 18, 7, a, 0, 7); g.stroke(); } }
  g.beginPath(); g.moveTo(w / 2, 8); g.lineTo(w / 2, h - 8); g.stroke();
});
const jpgTex = (b64, mime = 'image/jpeg') => { const t = new THREE.Texture(), im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = `data:${mime};base64,` + b64; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
// a plan-coordinate box: x0..x1, y0..y1 (plan), h tall from base
const SB = (m, x0, x1, y0, y1, h, base = 0) => put(m, boxG(x1 - x0, h, y1 - y0, (x0 + x1) / 2, base, -(y0 + y1) / 2));
function panel(tex, w, h, x, y, z, ry, extra = {}) {            // a painted face; (x, y, z) world centre; ry = PI/2 faces +x
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, ...extra });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.y = ry; p.receiveShadow = true; scene.add(p); return p;
}

// the door of the first VR darshan (Amlan's screenshot): six carved, painted bands (pink, blue, red, gold, beaded green, pink)
// stepping back to the door on dark carved bases, and two leaves of embossed silver with beaded ring knockers, standing open inward.
// Built as in that page (8 ft x 12 ft door, the frame cut from one photograph), scaled by S to this gate.
function vrDoor(xC, cy, S) {
  const V = SGD.vr, FT = 0.3048, DOOR_W = 8 * FT, DOOR_H = 12 * FT, BACK = 0.08;
  const tl = (src, srgb = true, rep = 0) => { const t = new THREE.TextureLoader().load(src); if (srgb) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); } return t; };
  const frameTex = tl(V.frame), frameBand = new THREE.MeshStandardMaterial({ map: frameTex, bumpMap: frameTex, bumpScale: 0.005, roughness: 0.82 });
  const silver = k => new THREE.MeshStandardMaterial({ color: 0xf6f8fc, map: tl(V['face' + k]), metalness: 0.55, roughness: 0.4, bumpMap: tl(V['bump' + k], false), bumpScale: 0.0045 });
  const ringM = new THREE.MeshStandardMaterial({ color: 0xeef0f4, map: tl(V.hamcol, true, 3), metalness: 1.0, roughness: 0.3, bumpMap: tl(V.hambump, false, 3), bumpScale: 0.0015 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2e2824, roughness: 0.8 });
  const g = new THREE.Group(); g.scale.setScalar(S); g.rotation.y = Math.PI / 2; g.position.set(xC - BACK * S, 0, -cy); scene.add(g);
  const IW = 1199, IH = 1312, CX = 593.5, SX = DOOR_W / 537, SY = 0.0041, TOPY = 366;
  const X = px => (px - CX) * SX, Y = py => DOOR_H + (TOPY - py) * SY, GROUND = TOPY + DOOR_H / SY;
  const BANDS = [[20, 98, 1100, 1178, 14, 100, 0.40], [98, 156, 1040, 1100, 100, 172, 0.34], [156, 200, 998, 1040, 172, 220, 0.29],
    [200, 240, 958, 998, 220, 262, 0.25], [240, 292, 905, 958, 262, 300, 0.21], [292, 325, 862, 905, 300, 366, 0.16]];
  const piece = (x0, x1, y0, y1, zf) => {
    const bg = new THREE.BoxGeometry(X(x1) - X(x0), Y(y0) - Y(y1), zf - BACK), uv = bg.attributes.uv, u0 = x0 / IW, u1 = x1 / IW, v0 = 1 - y1 / IH, v1 = 1 - y0 / IH, e = 2 / IW, ev = 2 / IH;
    const face = (f, a0, a1, b0, b1) => { for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, a0 + (a1 - a0) * uv.getX(i), b0 + (b1 - b0) * uv.getY(i)); } };
    face(4, u0, u1, v0, v1); face(0, u1 - e, u1, v0, v1); face(1, u0, u0 + e, v0, v1); face(2, u0, u1, v1 - ev, v1); face(3, u0, u1, v0, v0 + ev); face(5, u0, u1, v0, v1);
    const m = new THREE.Mesh(bg, frameBand); m.position.set((X(x0) + X(x1)) / 2, (Y(y0) + Y(y1)) / 2, (BACK + zf) / 2); m.castShadow = m.receiveShadow = true; g.add(m);
  };
  for (const [lx0, lx1, rx0, rx1, ly0, ly1, zf] of BANDS) { piece(lx0, lx1, ly0, GROUND, zf); piece(rx0, rx1, ly0, GROUND, zf); piece(lx1, rx0, ly0, ly1, zf); }
  const thr = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.1, 0.06, 0.5), dark); thr.position.set(0, 0.03, -0.1); g.add(thr);
  const lw = DOOR_W / 2 - 0.006, lh = DOOR_H - 0.035, FACE = 0.06;
  for (const side of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(side * DOOR_W / 2, 0, -0.06); pv.rotation.y = -side * Math.PI / 2 * 0.94; g.add(pv);   // open, into the passage
    const cx = -side * lw / 2, cyy = 0.02 + lh / 2;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, 0.12), dark); leaf.position.set(cx, cyy, 0); leaf.castShadow = true; pv.add(leaf);
    const fm = silver(side < 0 ? 'L' : 'R');
    const f1 = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), fm); f1.position.set(cx, cyy, FACE + 0.002); pv.add(f1);
    const ku = side < 0 ? 0.4915 : 0.507, kx = cx + (ku - 0.5) * lw, ky = 0.02 + 1.734, ry = 0.02 + 1.613;
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.022, 32), ringM); boss.rotation.x = Math.PI / 2; boss.position.set(kx, ky, FACE + 0.016); pv.add(boss);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 12, 72), ringM); ring.position.set(kx, ry, FACE + 0.036); pv.add(ring);
  }
  return { W: DOOR_W * S, H: DOOR_H * S, outer: X(1178) * S, top: Y(14) * S };
}

function simhadwara(cy) {
  const xC = 113.6, xS = 112.0, xI = 100.85, xH0 = 105.65, xH1 = 112.0, HW = 3.3, PW = GATE_W / 2, DS = 1.15, DW = 8 * 0.3048 * DS / 2, DH = 12 * 0.3048 * DS, FO = 3.05, BH = 6.6, CEIL = 5.4;
  // ---- (27 Dec, Amlan's elevation) two parts: behind, the large gatehouse, brown carved stone to 9.6 m and a white tiered pidha with its
  // ribbed dome, kalasha and Nila Chakra; in front, the brown stone porch with the door, two polychrome pillars, Jaya and Vijaya above
  // them, the Gaja Lakshmi lintel, a cornice and its own stepped roof. Carved faces are cut from his photos and drawings.
  const G = SGD.sgate, gT = {}, gM = (k, rx = 1, ry = 1, mir = false) => { const id = k + rx + ry + mir; if (gT[id]) return gT[id]; const t = jpgTex(G[k]); t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(mir ? -rx : rx, ry); if (mir) t.offset.x = 1; return gT[id] = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.01, roughness: 0.86 }); };
  // (27 Dec, Amlan's turntable model) the outside is painted with frames from it: salmon sandstone, a cream pidha, a brown porch roof
  const VSTN = new THREE.MeshStandardMaterial({ map: softRock({ base: [183, 122, 94], amp: 0.14, seed: 7311 }), roughness: 0.88 });
  const VCREAM = new THREE.MeshStandardMaterial({ map: softRock({ base: [228, 182, 120], amp: 0.1, seed: 7312 }), roughness: 0.85 });
  const VBROWN = new THREE.MeshStandardMaterial({ map: softRock({ base: [150, 101, 80], amp: 0.2, seed: 7313 }), roughness: 0.88 });
  const PV = /porch=video/.test(location.search);   // the porch front: Amlan's drawing crops; ?porch=video for the frames of his model
  const STN = gM(PV ? 'vpside' : 'stone', 1, 1), BH2 = 9.6, PY = 4.5, PH2 = 10.72, xP = xC;
  const face = (k, w, h, x, y0, yc, rx = 1, ry = 1, mir = false) => { const m = gM(k, rx, ry, mir); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y0 + h / 2, -yc); p.rotation.y = Math.PI / 2; p.receiveShadow = true; scene.add(p); return p; };
  const stoneBox = (x0, x1, y0, y1, h, b = 0) => { SB(VSTN, x0, x1, y0, y1, h, b); };
  // the gatehouse body: side bays, back wall, the block over the hall
  for (const s of [-1, 1]) stoneBox(xI, xS, s > 0 ? cy + HW : cy - 7.5, s > 0 ? cy + 7.5 : cy - HW, BH2);
  stoneBox(xI, xH0, cy - HW, cy - PW, BH2); stoneBox(xI, xH0, cy + PW, cy + HW, BH2); stoneBox(xI, xH0, cy - PW, cy + PW, BH2 - DH, DH);
  stoneBox(xH0, xH1, cy - HW, cy + HW, BH2 - CEIL, CEIL);
  // carved walls either side of the porch, and the back towards the steps
  for (const s of [-1, 1]) face('vwing', 7.5 - PY, BH2, xS + 0.01, 0, cy + s * (PY + 7.5) / 2, 1, 1, s > 0);
  // the back, towards the steps: dressed laterite like the Meghanada wall either side of it, the passage open (Amlan, 27 Dec)
  { const LAT = W0.h - 1.35;   // laterite to the same height as the wall's, the lime band above
    for (const s of [-1, 1]) { const yy = -(cy + s * (PW + 7.5) / 2); put(MAT.laterite, boxG(0.04, LAT, 7.5 - PW, xI - 0.02, 0, yy)); put(MAT.limeBand, boxG(0.04, BH2 - LAT, 7.5 - PW, xI - 0.02, LAT, yy)); }
    put(MAT.laterite, boxG(0.04, LAT - DH, 2 * PW, xI - 0.02, DH, -cy)); put(MAT.limeBand, boxG(0.04, BH2 - LAT, 2 * PW, xI - 0.02, LAT, -cy)); }
  for (const s of [-1, 1]) { const p = face('vside', xS - xI, BH2, 0, 0, 0, 1, 1, s > 0); p.rotation.y = s < 0 ? 0 : Math.PI; p.position.set((xI + xS) / 2, BH2 / 2, -(cy + s * 7.51)); }
  // the porch's own sides, plain coursed stone
  for (const s of [-1, 1]) { const p = face('vpside', xP - xS, PH2, 0, 0, 0, 1, 1, s > 0); p.rotation.y = s < 0 ? 0 : Math.PI; p.position.set((xS + xP) / 2, PH2 / 2, -(cy + s * (PY + 0.005))); }
  stoneBox(xI - 0.1, xS + 0.15, cy - 7.65, cy + 7.65, 0.3, BH2);                                           // the body's cornice
  // the white tiered pidha, notched, with its ribbed dome, kalasha, Nila Chakra and flag
  { const Wp = 13.6, Dp = xS - xI, base = BH2 + 0.3, R = pidha({ W: Wp, pitha: 0.05, bada: 0.35, tiers: [4, 4, 3], roofH: 6.4, topS: 0.3, plan: rathaPlan(0.05, 0.1) });
    const g = R.geo.clone(); g.scale(Dp / Wp, 1, 1); put(VCREAM, place(g, (xI + xS) / 2, base, -cy));
    const top = base + 0.35 + 6.4 + 0.4, xm = (xI + xS) / 2, rT = Wp * 0.3 / 2;
    put(VCREAM, place(lathe([[rT * 0.9, 0], [rT * 0.75, 0.25], [rT * 0.7, 0.45]], 24), xm, top - 0.45, -cy));
    // the crown is the vimana's own (neck guardians, ribbed amalaka, kalasha, Nila Chakra), scaled down: built once the vimana has loaded
    window.__simhaCrown = vg => {
      const cm = new Map(), cream = mt => { if (Array.isArray(mt)) return mt.map(cream); if (!cm.has(mt)) { const c = mt.clone(); if (c.color) c.color.multiply(new THREE.Color(0xf3c98a)); cm.set(mt, c); } return cm.get(mt); };   // in the cream of the pidha below (Amlan's model)
      vg.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(vg.matrixWorld).invert(), CUT = 48.6, SC = 0.4, grp = new THREE.Group();
      vg.traverse(o => { if (!o.isMesh || !o.visible) return; const rel = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g0.attributes.position, v = new THREE.Vector3();
        const keep = []; for (let t = 0; t < p.count; t += 3) { let lo = 1e9; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, t + k).applyMatrix4(rel); lo = Math.min(lo, v.y); } if (lo >= CUT) keep.push(t); }
        if (!keep.length) return; const g = new THREE.BufferGeometry();
        for (const name of ['position', 'normal', 'uv', 'color']) { const A = g0.attributes[name]; if (!A) continue; const n = A.itemSize, arr = new A.array.constructor(keep.length * 3 * n);
          keep.forEach((t, j) => { for (let k = 0; k < 3; k++) for (let c = 0; c < n; c++) arr[(j * 3 + k) * n + c] = A.array[(t + k) * n + c]; }); g.setAttribute(name, new THREE.BufferAttribute(arr, n, A.normalized)); }
        g.applyMatrix4(rel); g.translate(0, -CUT, 0); const m = new THREE.Mesh(g, cream(o.material)); m.castShadow = m.receiveShadow = true; grp.add(m); });
      grp.scale.setScalar(SC); grp.position.set(xm, top - 0.1, -cy); scene.add(grp);
      const bb = new THREE.Box3().setFromObject(grp), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.2, 6), MAT.metal); pole.position.set(xm, bb.max.y + 0.9, -cy); scene.add(pole);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.6), new THREE.MeshStandardMaterial({ color: 0xf4f0e6, side: THREE.DoubleSide, roughness: 0.9 })); fl.position.set(xm, bb.max.y + 1.6, -(cy + 0.56)); scene.add(fl);
      renderer.shadowMap.needsUpdate = true;
    };
  }
  // the porch: walls round the door, Jaya and Vijaya, the Gaja Lakshmi lintel, the cornice, its own roof
  stoneBox(xH1, xP, cy - PY, cy - DW, PH2); stoneBox(xH1, xP, cy + DW, cy + PY, PH2); stoneBox(xH1, xP, cy - DW, cy + DW, PH2 - DH, DH);
  for (const s of [-1, 1]) face(PV ? 'vpside' : 'stone', PY - DW, PH2, xP + 0.005, 0, cy + s * (PY + DW) / 2, PV ? 1.5 : 2, PV ? 1.6 : 4);
  face(PV ? 'vpside' : 'stone', 2 * DW, PH2 - DH, xP + 0.005, DH, cy, PV ? 1.5 : 2, PV ? 1 : 3);
  // the plinth, broken at the door
  for (const s of [-1, 1]) { SB(VSTN, xP, xP + 0.32, s < 0 ? cy - PY - 0.1 : cy + DW + 0.4, s < 0 ? cy - DW - 0.4 : cy + PY + 0.1, 0.62); face('base', PY - DW - 0.3, 0.62, xP + 0.325, 0, cy + s * (PY + DW + 0.3) / 2, 0.5, 1); }
  // the two pillars behind the lions: round, after Amlan's cylindrical pilaster sheet: carved base, lattice drum, a moulded band, the
  // lattice shaft, a pink band, five painted ribs, the ribbed blue capital and a pedestal on which Jaya and Vijaya stand
  { const prof = [[72, 545], [72, 425], [56, 425], [56, 372], [64, 370], [70, 352], [64, 335], [54, 333], [53, 252], [57, 250], [57, 216], [56, 215]];
    for (let k = 0; k < 5; k++) { const y0 = 215 - k * 27; prof.push([56, y0], [63, y0 - 7], [64, y0 - 13.5], [63, y0 - 20], [56, y0 - 27]); }
    prof.push([58, 80], [60, 70], [64, 40], [66, 27], [52, 25], [52, 2], [48, 0]);
    const S = 4.45 / 545, pts = prof.map(([r, y]) => [r * S, (545 - y) * S]);
    const pt = jpgTex(G.pillar); const pm = new THREE.MeshStandardMaterial({ map: pt, bumpMap: pt, bumpScale: 0.008, roughness: 0.7 });
    for (const s of [-1, 1]) { const yc = cy + s * 3.75, g = lathe(pts, 40), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) || 1; uv.setXY(i, 0.5 - 0.5 * z / r, p.getY(i) / 4.45); }
      g.computeVertexNormals(); const m = new THREE.Mesh(g, pm); m.position.set(xP + 0.47, 0.1, -yc); m.castShadow = m.receiveShadow = true; scene.add(m);
      face(PV ? (s < 0 ? 'vjaya' : 'vvijaya') : (s < 0 ? 'niche' : 'niche2'), 0.95, 1.7, xP + 0.03, 4.6, yc);                                  // Jaya and Vijaya on the pedestals
      SB(VSTN, xP, xP + 0.8, yc - 0.62, yc + 0.62, 0.36, 6.32); SB(VSTN, xP, xP + 0.9, yc - 0.7, yc + 0.7, 0.1, 6.68); }
  }
  SB(VSTN, xP, xP + 0.2, cy - PY, cy + PY, 0.14, 6.78);                                               // a band over the door frame
  face(PV ? 'vfrieze' : 'frieze', 7.0, 7.0 * 310 / 1072, xP + 0.03, 7.72, cy);                                                 // Gaja Lakshmi and the attendants
  SB(VSTN, xP, xP + 0.08, cy - PY, cy - 3.5, 2.02, 7.72); SB(VSTN, xP, xP + 0.08, cy + 3.5, cy + PY, 2.02, 7.72);
  const crn = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 2 * PY + 0.3), [gM('cornice'), STN, VSTN, VSTN, gM('cornice', 0.3), gM('cornice', 0.3)]);
  crn.position.set(xP - 0.05, 9.74 + 0.5, -cy); crn.castShadow = true; scene.add(crn);
  { const Wq = 2 * PY + 0.4, Dq = 3.4, R = pidha({ W: Wq, pitha: 0.1, bada: 0.25, tiers: [4], roofH: 4.4, topS: 0.3, plan: rathaPlan(0.03, 0.06) });
    const g = R.geo.clone(); g.scale(Dq / Wq, 1, 1); const xq = xP + 0.3 - Dq / 2; put(VBROWN, place(g, xq, PH2, -cy));
    const t = PH2 + 0.35 + 4.4; put(VBROWN, place(amalaka(0.95, 0.75, 20), xq, t, -cy)); put(VBROWN, place(kalasa(0.5), xq, t + 0.75, -cy)); }
  // the door and its frame from the first VR darshan
  vrDoor(xC, cy, DS);
  // ---- inside: dark stone lining, flagstone floor, platforms
  const L = 0.05;
  // (27 Dec) a dark room: off-white paint, dark stone floor, platforms of warm grey-black stone with chamfered edges and carved lines
  const PNT = RM.paint;
  // (28 Dec, round 2, Amlan: three floors in the gate, one is enough) one dark flagstone floor from the porch, through the room, to
  // the foot of the Baisi Pahacha, laid over the old porch and back-passage paving
  { const SF = new THREE.MeshStandardMaterial({ map: HOLLOW.floor.map, roughness: 1, color: 0xd8cfc4 }); SF.defines = { NO_SPEC: '' };   // (29 Dec, Amlan) the halls' flagstones, matte, not the old glossy court paving
    SB(SF, xI + 0.4, xC + 0.95, cy - HW, cy + HW, 0.1); }
  SB(PNT, xH0, xH1, cy - HW, cy - HW + L, CEIL); SB(PNT, xH0, xH1, cy + HW - L, cy + HW, CEIL);
  SB(PNT, xH1 - L, xH1, cy - HW, cy - DW, CEIL); SB(PNT, xH1 - L, xH1, cy + DW, cy + HW, CEIL); SB(PNT, xH1 - L, xH1, cy - DW, cy + DW, CEIL - DH, DH);
  SB(PNT, xH0, xH0 + L, cy - HW, cy - PW, CEIL); SB(PNT, xH0, xH0 + L, cy + PW, cy + HW, CEIL); SB(PNT, xH0, xH0 + L, cy - PW, cy + PW, CEIL - DH, DH);
  SB(PNT, xH0, xH1, cy - HW, cy + HW, L, CEIL - L);
  for (const s of [-1, 1]) chamferBlock(xH0 + L, xH1 - L, s > 0 ? cy + PW : cy - HW + L, s > 0 ? cy + HW - L : cy - PW, 1.0, 0, 0.05);   // the platforms
  // ---- Patitapabana's shrine at the inner end of the right (north) platform, facing the entrance
  patitaShrine(xH0 + L, cy + PW, cy + HW - L, 1.0);
  // ---- Hanuman's, on the left (south) platform, against the wall, facing the passage
  hanumanShrine((xH0 + xH1) / 2, cy - HW + L, 1.0);   // centred on the platform (Amlan, 27 Dec)
  // ---- the two lions either side of the door: a full 3D model (lion and carved pedestal) made with TRELLIS from Amlan's reference
  // sheet, 2.95 m tall in all; the north one is the mirror image. Invisible blocks stand in for them for walking and the ground mask.
  { const HT = 2.95;
    const spots = [-1, 1].map(s => ({ s, px: xC + 1.75, py: cy + s * 3.05 }));
    const ghost = new THREE.MeshBasicMaterial({ visible: false });
    for (const { px, py } of spots) { const g = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 1.5), ghost); g.position.set(px, 0.55, -py); scene.add(g); }
    lionGLB(src => {
      const bb = new THREE.Box3().setFromObject(src), k = HT / (bb.max.y - bb.min.y), c = bb.getCenter(new THREE.Vector3());
      for (const { s, px, py } of spots) { const L = src.clone(true), w = new THREE.Group(); L.position.set(-c.x * k, -bb.min.y * k, -c.z * k); L.scale.setScalar(k); w.add(L);
        w.rotation.y = Math.PI / 2; if (s > 0) w.scale.x = -1; w.position.set(px, 0, -py); scene.add(w); }
      renderer.shadowMap.needsUpdate = true;
    });
  }
  label('Simhadwara', (xI + xC) / 2, cy, 15, 'main');
  label('Patitapabana', xH0 + 0.35, cy + 2.55, 5.0, 'small'); label('Hanuman', (xH0 + xH1) / 2, cy - 3.0, 3.6, 'small');
}
// (28 Dec, round 2) the Simhadwara lion model, parsed once and handed to everyone who wants it (the gate, the vimana's raha)
function lionGLB(cb) {
  if (!window.__lionP) window.__lionP = new Promise((res, rej) => { const bin = Uint8Array.from(atob(JSON.parse(document.getElementById('sg').textContent).lionglb), c => c.charCodeAt(0)).buffer;
    new GLTFLoader().parse(bin, '', gltf => { const src = gltf.scene; src.traverse(o => { if (o.isMesh) { o.material.metalness = 0; o.material.roughness = 0.88; o.castShadow = o.receiveShadow = true; } }); res(src); }, rej); });
  window.__lionP.then(cb, e => console.error('lion', e));
}
// the Simhadwara lion: a hull carved from Amlan's six elevations, coloured from them (vertex colours, sRGB to linear)
let LIONG = null;
function lionMesh(h, mat) {
  if (!LIONG) { const L = SGD.lion, b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, q = new Int16Array(b(L.v)), cc = new Uint8Array(b(L.c));
    const pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] / 32767 * 2;
    const col = new Float32Array(cc.length); for (let i = 0; i < cc.length; i++) col[i] = Math.pow(cc[i] / 255, 2.2);
    LIONG = new THREE.BufferGeometry(); LIONG.setAttribute('position', new THREE.BufferAttribute(pos, 3)); LIONG.setAttribute('color', new THREE.BufferAttribute(col, 3));
    LIONG.setIndex(new THREE.BufferAttribute(L.i32 ? new Uint32Array(b(L.f)) : new Uint16Array(b(L.f)), 1)); LIONG.computeVertexNormals(); }
  const m = new THREE.Mesh(LIONG, mat || LIONVC); const k = h / SGD.lion.H; m.scale.set(k, k, k); m.castShadow = m.receiveShadow = true; return m;
}
const LIONVC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
const LIONM = new THREE.MeshStandardMaterial({ roughness: 0.92, flatShading: false, side: THREE.DoubleSide, map: texFromPixels(512, px => {   // weathered grey-brown rock
  const fb = noiseField(2024), fb2 = noiseField(77);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const n = fb(x / 30, y / 30), m = fb2(x / 6, y / 6), d = fb(x / 90 + 9, y / 90), i = (y * 512 + x) * 4, s = 0.62 + 0.45 * n + 0.18 * (m - 0.5) - (d > 0.62 ? 0.25 : 0);
    px[i] = 206 * s; px[i + 1] = 168 * s; px[i + 2] = 118 * s; px[i + 3] = 255; }
}) });
MAT.statue = LIONM;   // all the gatekeeper animals in the same sandstone (Amlan, 26 Dec)

// ---------- inside the Simhadwara (27 Dec, Amlan's reference sheet and photo) ----------
// a dark room: off-white paint, platforms of warm grey-black stone with chamfered edges and soft carved lines; light from the
// lamps more than from the sky. The room's surfaces take only a third of the sky's fill light, so the diyas carry it.
function dimIndirect(m, k, soot) {
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n irradiance *= ${k.toFixed(2)};`);
    if (soot) {
      sh.vertexShader = 'varying vec3 vSW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vSW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vSW;\nfloat sh1(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat sn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(sh1(i), sh1(i + vec3(1,0,0)), f.x), mix(sh1(i + vec3(0,1,0)), sh1(i + vec3(1,1,0)), f.x), f.y), mix(mix(sh1(i + vec3(0,0,1)), sh1(i + vec3(1,0,1)), f.x), mix(sh1(i + vec3(0,1,1)), sh1(i + vec3(1,1,1)), f.x), f.y), f.z); }\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 w = vSW; float ex = min(w.x - 105.7, 111.95 - w.x), ez = min(w.z + 1.25, 5.25 - w.z), ey = 5.35 - w.y;
    float n = sn(w * 2.3) * 0.6 + sn(w * 7.0) * 0.4;
    float soot = exp(-length(vec2(max(ex, 0.0), max(ez, 0.0))) / 0.55) * 0.85 + exp(-max(ey, 0.0) / 1.1) * 0.6 + exp(-max(w.y, 0.0) / 0.35) * 0.25;
    for (int i = 0; i < 2; i++) { vec2 d = i == 0 ? vec2(106.5, -0.55) : vec2(108.83, 4.4); float r = length(w.xz - d); soot += exp(-r / 0.7) * smoothstep(0.8, 3.5, w.y) * 0.9; }
    soot = clamp(soot * (0.75 + 0.5 * n), 0.0, 0.94);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.028, 0.022), soot); }`);
    }
  };
  m.customProgramCacheKey = () => 'dim' + k + (soot ? 's' : ''); return m;
}
const RM = (() => {
  const paintT = softRock({ base: [222, 214, 198], amp: 0.06, seed: 818 });
  const stoneT = softRock({ base: [66, 62, 58], amp: 0.26, seed: 919 });
  const sideT = texFromPixels(512, px => {
    const fb = noiseField(929), fb2 = noiseField(31);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      const v = 1 - y / 512, n = fb(x / 50, y / 50), m = fb2(x / 7, y / 7), i = (y * 512 + x) * 4;
      let s = 0.78 + 0.32 * n + 0.1 * (m - 0.5);
      for (const g of [0.13, 0.18, 0.82, 0.87]) { const d = Math.abs(v - g) * 512; if (d < 3) s *= 0.55 + 0.15 * d; else if (d < 5) s *= 1.12; }
      const band = v > 0.36 && v < 0.64; if (band) { const ph = (x / 512 * 8) % 1, w = Math.abs(((v - 0.5) / 0.14)); const ch = Math.abs(ph - 0.5) * 2; if (Math.abs(ch - w) < 0.05) s *= 0.6; }
      px[i] = 70 * s; px[i + 1] = 65 * s; px[i + 2] = 60 * s; px[i + 3] = 255;
    }
  });
  return {
    paint: dimIndirect(new THREE.MeshStandardMaterial({ map: paintT, roughness: 0.96 }), 0.12, true),
    stoneTop: dimIndirect(new THREE.MeshStandardMaterial({ map: stoneT, roughness: 0.5 }), 0.14),
    stoneSide: dimIndirect(new THREE.MeshStandardMaterial({ map: sideT, roughness: 0.55, bumpMap: sideT, bumpScale: 0.015 }), 0.14),
    floor: dimIndirect(new THREE.MeshStandardMaterial({ map: TX.court, roughness: 0.7, color: 0x5e5852 }), 0.16, true),
  };
})();
// a stone block with rounded (filleted) edges and corners, plan x0..x1, y0..y1, h tall from base
function chamferBlock(x0, x1, y0, y1, h, base, c = 0.05) {
  const sh = new THREE.Shape(); sh.moveTo(x0 + c, y0); sh.lineTo(x1 - c, y0); sh.absarc(x1 - c, y0 + c, c, -Math.PI / 2, 0); sh.lineTo(x1, y1 - c); sh.absarc(x1 - c, y1 - c, c, 0, Math.PI / 2);
  sh.lineTo(x0 + c, y1); sh.absarc(x0 + c, y1 - c, c, Math.PI / 2, Math.PI); sh.lineTo(x0, y0 + c); sh.absarc(x0 + c, y0 + c, c, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(sh, { depth: h - c, bevelEnabled: true, bevelThickness: c, bevelSize: c * 0.999, bevelOffset: -c, bevelSegments: 6, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); g.translate(0, base, 0);
  const m = new THREE.Mesh(g, [RM.stoneTop, RM.stoneSide]); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
// a brown clay diya with its wick and a living flame, spout towards (dx, dy) in plan
const FLAMES = [];
const CLAY = new THREE.MeshStandardMaterial({ roughness: 0.92, map: texFromPixels(128, px => { const fb = noiseField(5151); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const n = fb(x / 9, y / 9), i = (y * 128 + x) * 4, s = 0.8 + 0.4 * n; px[i] = 132 * s; px[i + 1] = 72 * s; px[i + 2] = 40 * s; px[i + 3] = 255; } }) });
const GLOW = paint(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,200,110,0.9)'); r.addColorStop(0.35, 'rgba(255,150,60,0.35)'); r.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
function diya(x, y, base, dx, dy, light = 1.2) {
  const g = new THREE.Group(); g.position.set(x, base, -y); g.rotation.y = Math.atan2(dy, dx); scene.add(g);
  const bowl = lathe([[0, 0], [0.03, 0], [0.05, 0.012], [0.058, 0.028], [0.06, 0.034], [0.054, 0.036], [0.046, 0.02], [0.02, 0.014], [0, 0.014]], 28);
  const p = bowl.attributes.position; for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vz = p.getZ(i), a = Math.atan2(vz, vx), k = 1 + 0.55 * Math.pow(Math.max(0, Math.cos(a)), 8) * Math.min(1, p.getY(i) / 0.02); p.setX(i, vx * k); p.setZ(i, vz * (1 - 0.15 * Math.pow(Math.max(0, Math.cos(a)), 8))); }
  bowl.computeVertexNormals(); const bm = new THREE.Mesh(bowl, CLAY); bm.castShadow = true; g.add(bm);
  const oil = new THREE.Mesh(new THREE.CircleGeometry(0.046, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a5a1c, roughness: 0.15, metalness: 0.1 })); oil.position.y = 0.026; g.add(oil);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.03, 6).rotateZ(-0.9), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 })); wick.position.set(0.075, 0.034, 0); g.add(wick);
  const piv = new THREE.Group(); piv.position.set(0.086, 0.044, 0); g.add(piv);
  const flameM = new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending });
  const fl = new THREE.Mesh(lathe([[0, 0], [0.008, 0.006], [0.0105, 0.016], [0.008, 0.03], [0.003, 0.046], [0, 0.055]], 14), flameM); piv.add(fl);
  const core = new THREE.Mesh(lathe([[0, 0], [0.004, 0.004], [0.005, 0.012], [0.002, 0.022], [0, 0.026]], 10), new THREE.MeshBasicMaterial({ color: 0xfff2d2 })); core.position.y = 0.002; piv.add(core);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(0.22, 0.22, 1); glow.position.set(0, 0.022, 0); piv.add(glow);
  const L = new THREE.PointLight(0xff9a40, light, 4.2, 2); L.position.set(0.086, 0.11, 0); g.add(L);
  FLAMES.push({ piv, L, glow, base: light, ph: Math.random() * 10 });
  fl.onBeforeRender = () => { const t = performance.now() / 1000; for (const f of FLAMES) {
    const k = 0.84 + 0.1 * Math.sin(t * 8.3 + f.ph) + 0.06 * Math.sin(t * 21 + f.ph * 2.1);
    f.L.intensity = f.base * k; f.piv.scale.set(1 - 0.08 * (k - 0.84), 0.85 + 0.35 * (k - 0.6), 1); f.piv.rotation.z = 0.12 * Math.sin(t * 2.7 + f.ph) + 0.05 * Math.sin(t * 7.1 + f.ph); f.piv.rotation.x = 0.08 * Math.sin(t * 3.3 + f.ph * 1.7);
    f.glow.material.opacity = 0.7 + 0.3 * k; } };
  return g;
}

// ---- Patitapabana's shrine: grey metalwork after the reference sheet. Faces +x (east, towards the door); the niche fits His face
const GM = (() => {
  const fb = noiseField(4242), fb2 = noiseField(4343);
  const brushed = texFromPixels(512, px => { for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const n = fb(x / 80, y / 80), st = fb2(x / 1.5, y / 60), p = fb(x / 18 + 7, y / 18), i = (y * 512 + x) * 4;
    const s = 0.86 + 0.14 * n + 0.06 * (st - 0.5) - (p > 0.7 ? 0.08 : 0); px[i] = 196 * s; px[i + 1] = 198 * s; px[i + 2] = 200 * s; px[i + 3] = 255; } });
  brushed.repeat.set(2, 2);
  // repoussé panels drawn on canvas: dark recesses, bright raised work; used as colour and as bump
  const relief = (w, h, draw) => paint(w, h, (g, W, H) => { g.fillStyle = '#9fa1a3'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round'; draw(g, W, H);
    g.strokeStyle = '#5c5f62'; g.lineWidth = 5; g.strokeRect(2.5, 2.5, W - 5, H - 5); });
  const vine = (g, x0, x1, yc, a) => { g.beginPath(); for (let x = x0; x <= x1; x += 2) { const y = yc + Math.sin((x - x0) / a * Math.PI) * a * 0.32; x === x0 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
    for (let x = x0 + a / 2; x < x1; x += a) { const up = Math.round((x - x0 - a / 2) / a) % 2 ? 1 : -1; g.beginPath(); g.arc(x, yc + up * a * 0.12, a * 0.28, 0, 7); g.stroke(); g.beginPath(); g.arc(x, yc + up * a * 0.12, a * 0.08, 0, 7); g.fill(); } };
  const rosette = (g, cx, cy, r) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.ellipse(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5, r * 0.42, r * 0.18, a, 0, 7); g.fill(); g.stroke(); } g.beginPath(); g.arc(cx, cy, r * 0.22, 0, 7); g.fill(); g.stroke(); };
  const deep = g => { g.strokeStyle = '#4e5154'; g.fillStyle = '#d4d6d8'; g.lineWidth = 4; };
  const scroll = relief(1024, 192, (g, W, H) => { deep(g); vine(g, 30, W / 2 - 70, H / 2, 70); vine(g, W / 2 + 70, W - 30, H / 2, 70); rosette(g, W / 2, H / 2, 60); });
  const ros = relief(192, 192, (g, W, H) => { deep(g); rosette(g, W / 2, H / 2, 70); });
  const band = relief(1024, 64, (g, W, H) => { deep(g); for (let x = 16; x < W; x += 32) { g.beginPath(); g.arc(x, H / 2, 9, 0, 7); g.fill(); g.stroke(); } });
  const deities = relief(1024, 256, (g, W, H) => { deep(g);   // carved base: small arched niches with seated figures
    for (let k = 0; k < 7; k++) { const cx = W * (k + 0.5) / 7, w = W / 7 - 22;
      g.strokeStyle = '#4e5154'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - w / 2, H - 18); g.lineTo(cx - w / 2, 80); g.quadraticCurveTo(cx, 10, cx + w / 2, 80); g.lineTo(cx + w / 2, H - 18); g.stroke();
      g.fillStyle = k === 3 ? '#e2e4e6' : '#c8cacc'; g.beginPath(); g.arc(cx, 92, 17, 0, 7); g.fill(); g.stroke();   // head
      g.beginPath(); g.moveTo(cx - 30, H - 30); g.quadraticCurveTo(cx - 26, 118, cx, 112); g.quadraticCurveTo(cx + 26, 118, cx + 30, H - 30); g.closePath(); g.fill(); g.stroke();   // seated body
      g.beginPath(); g.ellipse(cx, H - 32, 40, 12, 0, 0, 7); g.fill(); g.stroke(); } });
  const mk = (map, rough = 0.4) => new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.012, color: 0xffffff, metalness: 0.45, roughness: rough, envMapIntensity: 1.0 });
  return { plain: new THREE.MeshStandardMaterial({ map: brushed, color: 0xf0f2f4, metalness: 0.45, roughness: 0.36, envMapIntensity: 1.0 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x3e4144, metalness: 0.5, roughness: 0.55 }),
    scroll: mk(scroll), ros: mk(ros), band: mk(band), deities: mk(deities) };
})();
const jali2 = paint(300, 560, (g, w, h) => {   // the pierced door: a square grid, each square a four-petal floral knot
  g.clearRect(0, 0, w, h); g.strokeStyle = '#5d6164'; g.lineCap = 'round';
  g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16);
  const n = 2, m = 4, cw = (w - 30) / n, ch = (h - 30) / m; g.lineWidth = 6;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = 15 + i * cw, y = 15 + j * ch, cx = x + cw / 2, cy = y + ch / 2, r = Math.min(cw, ch) * 0.42;
    g.strokeRect(x, y, cw, ch);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.ellipse(cx + Math.cos(a) * r * 0.48, cy + Math.sin(a) * r * 0.48, r * 0.5, r * 0.22, a, 0, 7); g.stroke(); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2); g.lineTo(cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * 1.15); g.stroke(); }
    g.beginPath(); g.arc(cx, cy, r * 0.16, 0, 7); g.stroke(); }
  g.lineWidth = 10; g.beginPath(); g.moveTo(w - 40, h / 2 - 40); g.lineTo(w - 40, h / 2 + 40); g.stroke();   // the latch
});

// ---- Patitapabana's shrine, third pass (27 Dec): built to Amlan's front and side elevations, every carved face cut from the
// drawing itself, the plain metal from his material swatch. Faces +x (east). One drawing pixel is SPX metres: the widest parts
// (base, cornice) fit the 1.45 m platform.
const SHR = SGD.shrine, SPX = 1.45 / 682;
const shrTex = {}, shrMat = {};
function sTex(k, mirror) { const id = k + (mirror ? 'm' : ''); if (shrTex[id]) return shrTex[id];
  const t = jpgTex(SHR[k], k === 'halo' ? 'image/png' : 'image/jpeg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (mirror) { t.repeat.x = -1; t.offset.x = 1; } return shrTex[id] = t; }
function sMat(k, mirror) { const id = k + (mirror ? 'm' : ''); if (shrMat[id]) return shrMat[id]; const t = sTex(k, mirror);
  return shrMat[id] = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.006, metalness: 0.3, roughness: 0.5, envMapIntensity: 0.8 }); }
const SMETAL = (() => { const t = jpgTex(SHR.metal); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.5, 1.5);
  return new THREE.MeshStandardMaterial({ map: t, metalness: 0.35, roughness: 0.45, envMapIntensity: 0.8 }); })();
// a box in plan coordinates with its own face textures: front (+x), south side (the drawing's side view), north side (mirrored)
function tBox(x0, x1, y0, y1, h, b, front, side) {
  const g = new THREE.BoxGeometry(x1 - x0, h, y1 - y0);
  const mats = [front ? sMat(front) : SMETAL, SMETAL, SMETAL, SMETAL, side ? sMat(side) : SMETAL, side ? sMat(side, true) : SMETAL];
  const m = new THREE.Mesh(g, mats); m.position.set((x0 + x1) / 2, b + h / 2, -(y0 + y1) / 2); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
// a sloping eave: wide at the bottom, narrower at the top, its back against the wall at xb; front and sides carry the eave carving
function eaveF(xb, yc, w0, d0, w1, d1, h, b, tex) {
  const P = [], U = [], grp = [], add = (pts, uvs, mi) => { const s = P.length / 3; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...pts[k]); U.push(...uvs[k]); } grp.push([s, 6, mi]); };
  const B = (x, y, z) => [x, z, -y];   // plan x, plan y, height to world
  const f0 = xb + d0, f1 = xb + d1, a0 = yc - w0 / 2, a1 = yc + w0 / 2, c0 = yc - w1 / 2, c1 = yc + w1 / 2;
  add([B(f0, a0, b), B(f0, a1, b), B(f1, c1, b + h), B(f1, c0, b + h)], [[0, 0], [1, 0], [1, 1], [0, 1]], 0);          // front
  add([B(xb, a0, b), B(f0, a0, b), B(f1, c0, b + h), B(xb, c0, b + h)], [[0, 0], [1, 0], [1, 1], [0, 1]], 1);          // south side, front on the right
  add([B(f0, a1, b), B(xb, a1, b), B(xb, c1, b + h), B(f1, c1, b + h)], [[0, 0], [1, 0], [1, 1], [0, 1]], 1);          // north side
  add([B(xb, c0, b + h), B(f1, c0, b + h), B(f1, c1, b + h), B(xb, c1, b + h)], [[0, 0], [1, 0], [1, 1], [0, 1]], 2);  // top
  add([B(xb, a1, b), B(f0, a1, b), B(f0, a0, b), B(xb, a0, b)], [[0, 0], [1, 0], [1, 1], [0, 1]], 2);                  // underside
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  for (const [s, c, mi] of grp) g.addGroup(s, c, mi); g.computeVertexNormals();
  const m = new THREE.Mesh(g, [sMat(tex), sMat(tex), SMETAL]); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
}
function patitaShrine(xb, ya, yb, base) {
  const yc = (ya + yb) / 2, s = SPX, px = v => v * s;
  const W = px(615), FW = px(345), FH = FW * 576 / 483, bay = (W - FW) / 2, dN = px(345);
  let z = base;
  // base with its row of seated figures, and the step in front
  tBox(xb, xb + px(350), yc - px(341), yc + px(341), px(290), z, 'f_base', 's_base');
  SB(SMETAL, xb + px(350), xb + px(350) + 0.16, yc - 0.34, yc + 0.34, 0.09, z); SB(SMETAL, xb + px(350), xb + px(350) + 0.08, yc - 0.34, yc + 0.34, 0.17, z);
  z += px(290);
  // the niche: two carved bays with their twisted pillars, a lintel and a sill; His face fills the opening exactly
  const sill = px(22), lint = px(24), NH = sill + FH + lint, xf = xb + dN;
  tBox(xb, xf, yc - W / 2, yc - FW / 2, NH, z, 'f_bayL', 's_mid'); tBox(xb, xf, yc + FW / 2, yc + W / 2, NH, z, 'f_bayR', 's_mid');
  tBox(xb, xf, yc - FW / 2, yc + FW / 2, sill, z, 'f_sill'); tBox(xb, xf, yc - FW / 2, yc + FW / 2, lint, z + sill + FH, 'f_lintel');
  SB(GM.dark, xb, xb + 0.04, yc - FW / 2, yc + FW / 2, FH, z + sill);
  const fx = xf - 0.13, fy0 = z + sill;   // His face brought forward; what He wears hangs 7 cm in front of it (Amlan, 27 Dec)
  for (const side of [-1, 1]) SB(GM.dark, xb, xf, side < 0 ? yc - FW / 2 : yc + FW / 2 - 0.001, side < 0 ? yc - FW / 2 + 0.001 : yc + FW / 2, FH, fy0);
  const faceM = new THREE.MeshStandardMaterial({ map: jpgTex(SGD.face), roughness: 0.95, metalness: 0 });
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), faceM); fm.position.set(fx, fy0 + FH / 2, -yc); fm.rotation.y = Math.PI / 2; scene.add(fm);
  const om = new THREE.Mesh(new THREE.PlaneGeometry(FW * 1.02, FH * 1.02), new THREE.MeshStandardMaterial({ map: jpgTex(SGD.orn, 'image/png'), alphaTest: 0.45, roughness: 0.95, metalness: 0 }));
  om.position.set(fx + 0.07, fy0 + FH / 2 + 0.005, -yc); om.rotation.y = Math.PI / 2; scene.add(om);
  // the inside of the niche, between face and front, in shadow
  SB(GM.dark, fx - 0.02, xf, yc - FW / 2, yc + FW / 2, 0.002, fy0 + FH - 0.002);
  z += NH;
  // frieze with the deities and scrolls, then the cornice
  tBox(xb, xb + dN, yc - W / 2, yc + W / 2, px(85), z, 'f_frieze', 's_frieze'); z += px(85);
  tBox(xb, xb + px(370), yc - px(341), yc + px(341), px(67), z, 'f_cornice', 's_cornice'); z += px(67);
  // the roof: a leaf-carved eave, a band, a second eave, a top band
  eaveF(xb, yc, px(642), px(362), px(500), px(272), px(62), z, 'f_eave'); z += px(62);
  tBox(xb, xb + px(270), yc - px(250), yc + px(250), px(37), z, 'f_tier', 'f_tier'); z += px(37);
  eaveF(xb, yc, px(405), px(232), px(340), px(190), px(46), z, 'f_eave2'); z += px(46);
  tBox(xb, xb + px(185), yc - px(170), yc + px(170), px(38), z, 'f_top', 'f_top'); z += px(38);
  // the crown: the dome (its carving wrapped round it), kalasha, the halo on top; two lions either side
  const cx = xb + px(185) / 2 + 0.02;
  const dome = lathe([[0, 0], [px(50), 0], [px(52), px(10)], [px(50), px(32)], [px(40), px(52)], [px(18), px(64)], [0, px(64)]], 28);
  const dt = sTex('dome'); dt.repeat.set(3, 1);
  const dm = new THREE.Mesh(dome, new THREE.MeshStandardMaterial({ map: dt, bumpMap: dt, bumpScale: 0.006, metalness: 0.3, roughness: 0.5 })); dm.position.set(cx, z, -yc); scene.add(dm);
  put(SMETAL, place(lathe([[0, 0], [px(18), 0], [px(26), px(12)], [px(20), px(24)], [px(9), px(32)], [px(12), px(40)], [px(4), px(56)], [0, px(60)]], 20), cx, z + px(64), -yc));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(px(80), px(90)), new THREE.MeshStandardMaterial({ map: sTex('halo'), alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.3, roughness: 0.5 }));
  halo.position.set(cx, z + px(64) + px(58) + px(42), -yc); halo.rotation.y = Math.PI / 2; scene.add(halo);
  for (const sd of [-1, 1]) { const st = statueGeo('lion2'), g = st.geo.clone(); g.computeBoundingBox(); const bb = g.boundingBox, sc = px(92) / (bb.max.y - bb.min.y);
    g.scale(sc, sc, sc); g.rotateY(Math.PI / 2); g.translate(cx + 0.01, z, -(yc + sd * px(118))); put(SMETAL, g); }
  // doves on the eaves, as in the drawing
  const e1 = base + px(290) + NH + px(85) + px(67);
  for (const t of [-1, -0.5, 0, 0.5, 1]) bird(xb + px(362) - 0.02, e1 + 0.01, yc + t * px(300), t === 0);
  bird(xb + px(232) - 0.02, e1 + px(62) + px(37) + 0.005, yc - px(200), false); bird(xb + px(232) - 0.02, e1 + px(62) + px(37) + 0.005, yc + px(200), false);
  // the lattice door, hinged on the right and swung open towards the visitor
  const NWd = FW / 2 + 0.04, jd = new THREE.Mesh(new THREE.PlaneGeometry(NWd, FH), new THREE.MeshStandardMaterial({ map: jali2, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.45 }));
  jd.position.set(xf + NWd / 2 * Math.cos(0.4), fy0 + FH / 2, -(yc + FW / 2 + NWd / 2 * Math.sin(0.4))); jd.rotation.y = -0.4; scene.add(jd);
  // the glow of the lamps on Him, and the clay diya on the step below, its flame towards Him
  markDeity(fm); markDeity(om);
  glowDeity(fm, 0.35); glowDeity(om, 0.35);   // lit as by a lamp on Him, without a lamp
  diya(xb + px(350) + 0.1, yc, base + 0.17, -1, 0, 1.6);
}

function bird(x, y, yy, big) {   // a small dove on the eave, facing out: plump body, round head, short beak, tail up
  const s = big ? 0.034 : 0.028;
  const body = new THREE.SphereGeometry(s, 12, 9).toNonIndexed().scale(1.5, 0.95, 0.9);
  const head = new THREE.SphereGeometry(s * 0.52, 10, 8).toNonIndexed().translate(s * 1.25, s * 0.85, 0);
  const beak = new THREE.ConeGeometry(s * 0.16, s * 0.45, 6).toNonIndexed().rotateZ(-Math.PI / 2).translate(s * 1.85, s * 0.8, 0);
  const tail = new THREE.BoxGeometry(s * 1.1, s * 0.12, s * 0.7).toNonIndexed().rotateZ(0.45).translate(-s * 1.75, s * 0.35, 0);
  [body, head, beak, tail].forEach(g => g.deleteAttribute('uv'));
  const m = mergeBufferGeometries([body, head, beak, tail]); m.translate(x, y + s * 0.85, -yy); put(GM.dark === undefined ? SMETAL : BIRDM, m);
}
const BIRDM = new THREE.MeshStandardMaterial({ color: 0x8e9094, metalness: 0.35, roughness: 0.55 });

// (28 Dec, Amlan) deities are never shaded: no occlusion, no matte pass, no cast shadow on them; like the temple, a lamp keeps them seen
const glowDeity = (o, k) => o.traverse(c => { if (c.isMesh) for (const m of [].concat(c.material)) if (m && m.isMeshStandardMaterial) { if (m.map) { m.emissiveMap = m.map; m.emissive.set(0xffe2b8); } else m.emissive.copy(m.color).multiplyScalar(0.8); m.emissiveIntensity = k; } });
const markDeity = o => o.traverse(c => { if (c.isMesh) { c.userData.idol = true; c.layers.enable(2); } });   // they still take shadow: sunlight never reaches through a roof
function hanumanShrine(xc, yw, base) {
  // black stone: base, niche, frieze, stepped roof, a small brass finial; it faces +y, into the passage
  const W = 1.5, D = 0.55, x0 = xc - W / 2, x1 = xc + W / 2, yf = yw + D;
  const S2 = (m, ya, yb, xa, xb, h, b) => SB(m, xa, xb, ya, yb, h, base + b);
  S2(SGM.black, yw, yf, x0, x1, 0.45, 0); S2(SGM.black, yw, yf + 0.05, x0 - 0.03, x1 + 0.03, 0.06, 0.45);
  S2(SGM.black, yw, yw + 0.06, x0, x1, 1.25, 0.51); S2(SGM.black, yw, yf, x0, x0 + 0.18, 1.25, 0.51); S2(SGM.black, yw, yf, x1 - 0.18, x1, 1.25, 0.51);
  S2(SGM.black, yw, yf + 0.04, x0 - 0.04, x1 + 0.04, 0.16, 1.76); S2(SGM.black, yw, yf + 0.1, x0 - 0.1, x1 + 0.1, 0.14, 1.92);
  S2(SGM.black, yw, yf, x0 + 0.05, x1 - 0.05, 0.14, 2.06); S2(SGM.black, yw, yf - 0.1, x0 + 0.2, x1 - 0.2, 0.13, 2.2);
  put(SGM.brass, place(kalasa(0.18), xc, base + 2.33, -(yw + D / 2)));
  for (const xx of [x0 + 0.24, x1 - 0.24]) put(SGM.brass, place(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 10).toNonIndexed(), xx, base + 0.51 + 0.6, -(yf - 0.05)));
  const d = SGD.han, b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b(d.pos)), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b(d.uv)), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(b(d.idx)), 1)); for (const [s, c] of d.groups) g.addGroup(s, c, g.groups.length);
  g.scale(1, 1, 2.2); g.computeVertexNormals(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ map: jpgTex(d.tex), roughness: 0.45 }), new THREE.MeshStandardMaterial({ color: 0xb8401c, roughness: 0.5 })]);
  m.position.set(xc, base + 0.51, -(yw + 0.2)); m.rotation.y = Math.PI; m.castShadow = true; scene.add(m);   // +z turned to face +y
  // a mala of white and yellow flowers with green leaves, over His shoulders and down to the waist (in the idol's own frame)
  { const bb = g.boundingBox, H = bb.max.y - bb.min.y, Wd = bb.max.x - bb.min.x, cxl = (bb.min.x + bb.max.x) / 2, zf = bb.max.z;
    const fl = new THREE.SphereGeometry(0.02, 8, 6), lf = new THREE.SphereGeometry(0.022, 6, 4).scale(1.6, 0.35, 0.8);
    const wM = new THREE.MeshStandardMaterial({ color: 0xf6f2e6, roughness: 0.7 }), yM = new THREE.MeshStandardMaterial({ color: 0xf2b21e, roughness: 0.6 }), gM = new THREE.MeshStandardMaterial({ color: 0x3e7a2c, roughness: 0.6 });
    const strands = [[0.27, 0.74, 0.36, 46], [0.2, 0.7, 0.24, 34]], put3 = [];
    for (const [sx, ys, sag, n] of strands) for (let i = 0; i <= n; i++) { const t = i / n, u = 2 * t - 1;
      const p = new THREE.Vector3(cxl + u * sx * Wd, bb.min.y + H * (ys - sag * (1 - u * u)), zf * (0.55 + 0.45 * (1 - Math.abs(u))) + 0.02); put3.push([p, i % 4 === 2 ? 'g' : i % 2 ? 'y' : 'w', t]); }
    const mesh = (geo, mat, list) => { const im = new THREE.InstancedMesh(geo, mat, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      list.forEach(([p, , t], i) => { q.setFromEuler(new THREE.Euler(0, 0, (t - 0.5) * 2)); M4.compose(p, q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M4); }); m.add(im); };
    mesh(fl, wM, put3.filter(a => a[1] === 'w')); mesh(fl, yM, put3.filter(a => a[1] === 'y')); mesh(lf, gM, put3.filter(a => a[1] === 'g')); }
  markDeity(m);
  glowDeity(m, 0.3);   // lit as by a lamp on Him, without a lamp (every lamp costs the whole scene)
  diya(xc, yf + 0.25, base, 0, -1, 1.2);
}

for (const f of PLAN.gates) {
  const [cx0, cy0] = ctr(f), w = f.x1 - f.x0, d = f.y1 - f.y0, inner = /Inner/.test(f.name), s = Math.min(w, d);
  if (inner) continue;
  const east = /Simha/.test(f.name), north = /Hasti/.test(f.name), south = /Ashwa/.test(f.name);
  const dir = east ? [1, 0] : north ? [0, 1] : south ? [0, -1] : [-1, 0];
  const cx = east ? cx0 : north ? 15 : south ? -1.5 : cx0, cy = east ? -2 : north ? cy0 : south ? cy0 : 3;
  if (east) { simhadwara(cy); continue; }
  gatehouse(cx, cy, s, f.h, 0, dir, MAT.gatePaint, s / 2, { n: 7, from: 0, to: OUTER + 0.012 }, north ? 'elephant' : south ? 'horse' : 'tiger');
  label(f.name.split(' (')[0], cx, cy, f.h + 4, 'small');
}
// inner wall gates: small white gatehouses standing at the inner court's level; the outer court has risen to meet them, so one step up
for (const g of INNER_GAPS) {
  const t = W1.thick, dir = { E: [1, 0], W: [-1, 0], N: [0, 1], S: [0, -1] }[g.side];
  const wx = g.side === 'E' ? W1.x1 - t / 2 : g.side === 'W' ? W1.x0 + t / 2 : g.at, wy = g.side === 'N' ? W1.y1 - t / 2 : g.side === 'S' ? W1.y0 + t / 2 : g.at;
  const stepAt = (o, w) => { const [x, y] = [wx + dir[0] * o, wy + dir[1] * o]; put(MAT.paving, boxG(dir[0] ? 0.45 : w, INNER - 0.15, dir[0] ? w : 0.45, x, 0, -y)); };
  if (g.door) {   // a plain opening through the wall, from Ananda Bazar: floor, lintel and wall above, chlorite frame, one step
    const top = INNER + 4.5, oh = 3.2, ax = g.side === 'E' ? 'y' : 'x', B = (w, h, y, o = 0) => put(MAT.innerWall, ax === 'y' ? boxG(t, h, w, wx + dir[0] * o, y, -wy) : boxG(w, h, t, wx, y, -(wy + dir[1] * o)));
    B(g.w, INNER, 0); put(MAT.paving, ax === 'y' ? boxG(t, 0.05, g.w, wx, INNER, -wy) : boxG(g.w, 0.05, t, wx, INNER, -wy)); B(g.w + 0.2, top - INNER - oh, INNER + oh);
    put(MAT.coping, ax === 'y' ? boxG(t + 0.3, 0.45, g.w + 0.3, wx, top, -wy) : boxG(g.w + 0.3, 0.45, t + 0.3, wx, top, -wy));
    const f = t / 2 + 0.2, fr = (w, h, y, o) => put(MAT.black, ax === 'y' ? boxG(0.45, h, w, wx + dir[0] * f, y, -(wy + o)) : boxG(w, h, 0.45, wx + o, y, -(wy + dir[1] * f)));
    for (const o of [-1, 1]) fr(0.45, oh + 0.4, INNER, o * (g.w / 2 + 0.22)); fr(g.w + 0.9, 0.45, INNER + oh, 0);
    if (g.passage) { put(MAT.black, boxG(0.1, oh, g.w, wx - dir[0] * 0.15, INNER, -wy)); continue; }   // the dark covered passage beyond
    stepAt(t / 2 + 0.45, g.w + 0.6); window.__eastDoor = { x: wx + dir[0] * (t / 2 + 0.7), y: wy }; continue;
  }
  // (28 Dec, round 2, Amlan's photo) the east gate at the head of the Baisi Pahacha is red ochre like the bhoga mandapa, its roof white
  gatehouse(wx, wy, 7, 12, INNER, dir, g.side === 'E' ? MAT.ochreRed : MAT.innerWall, 3.5, { n: 1, from: INNER, to: INNER + 0.012 }, null, MAT.innerWall);
  if (g.side !== 'E') stepAt(3.5 + 0.22, GATE_W + 0.6);
}
/* ---------- (28 Dec, realism round 2) worn steps ----------
   A flight built stone by stone: each step is a row of blocks of uneven length with hairline joints, each block a little proud or
   sunk and a little tilted; the tread is hollowed where feet have gone for centuries (deepest on the walking line, next to the nose),
   the nose rounded and here and there chipped, and the walking line darker. u runs up the flight from the bottom nose, v across it. */
function wornFlight({ origin, dir, n, rise, tread, base, vRange, wearV = () => 0, wear = 0.06, seed = 1, sides = null }) {
  let sd = seed * 9301 + 49297; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const [ox, oy] = origin, [dx, dy] = dir, px = -dy, py = dx;
  const P = [], C = [], U = [], I = [];
  const W = (x, y) => [ox + dx * x + px * y, oy + dy * x + py * y];   // (u, v) to plan
  const vert = (u, v, h, c) => { const [x, y] = W(u, v); P.push(x, h, -y); C.push(c, c * 0.985, c * 0.96); U.push((x + y * 0.7) * uvScale, (y - x * 0.7) * uvScale); return P.length / 3 - 1; };
  const gs = (d, s) => Math.exp(-d * d / (2 * s * s));
  for (let i = 0; i < n; i++) {
    const u0 = i * tread, u1 = u0 + tread, top = base + rise * (i + 1), drop = (i === 0 ? rise : rise) + 0.04;
    const mid = vRange(u0 + tread / 2), stepTint = 0.94 + rnd() * 0.1;
    // the blocks across this step
    const cuts = [mid[0]]; while (cuts[cuts.length - 1] < mid[1] - 0.6) cuts.push(cuts[cuts.length - 1] + 0.9 + rnd() * 1.4); cuts[cuts.length - 1] = mid[1];
    const chips = Array.from({ length: Math.ceil((mid[1] - mid[0]) / 3) }, () => [mid[0] + rnd() * (mid[1] - mid[0]), 0.08 + rnd() * 0.25, 0.02 + rnd() * 0.04]);
    for (let b = 0; b + 1 < cuts.length; b++) {
      const first = b === 0, last = b + 2 === cuts.length, g0 = cuts[b] + (first ? 0 : 0.007), g1 = cuts[b + 1] - (last ? 0 : 0.007);
      const dz = (rnd() - 0.5) * 0.025, tu = (rnd() - 0.5) * 0.012, tv = (rnd() - 0.5) * 0.012, tint = stepTint * (0.93 + rnd() * 0.12);
      const nu = Math.max(4, Math.ceil(tread / 0.16)), nv = Math.max(2, Math.ceil((g1 - g0) / 0.2)), row = nv + 1, start = P.length / 3;
      const vAt = (u, t) => { const r = vRange(u); const a = first ? r[0] : g0, z = last ? r[1] : g1; return a + (z - a) * t; };
      const hAt = (u, v) => { const k = (u - u0) / tread;   // k: 0 at the nose, 1 at the back
        const wv = gs(v - wearV(u), 1.5) + 0.45 * gs(v - wearV(u) - 3.6, 1.2) + 0.45 * gs(v - wearV(u) + 3.6, 1.2);   // the main line and two lesser ones
        const along = Math.pow(Math.sin(Math.PI * Math.min(1, k * 1.6 + 0.04)), 0.8);   // worn most just behind the nose, where the feet land
        const r = 0.035 + 0.065 * wv, d = k * tread; let nose = d < r ? r - Math.sqrt(Math.max(0, r * r - (r - d) * (r - d))) : 0;
        for (const [cv, cw, cd] of chips) if (d < 0.12 && Math.abs(v - cv) < cw) nose += cd * (1 - d / 0.12) * (1 - Math.abs(v - cv) / cw);
        return top + dz + tu * (k - 0.5) + tv * (v - (g0 + g1) / 2) / Math.max(1, g1 - g0) - wear * wv * along - nose; };
      const cAt = (u, v) => { const k = (u - u0) / tread, wv = gs(v - wearV(u), 1.6); return tint * (1 - 0.3 * wv * (1 - k * 0.5)) * (k * tread < 0.06 ? 1.06 : 1); };
      for (let a = 0; a <= nu; a++) { const u = u0 + tread * a / nu; for (let c = 0; c <= nv; c++) { const v = vAt(u, c / nv); vert(u, v, hAt(u, v), cAt(u, v)); } }
      for (let a = 0; a < nu; a++) for (let c = 0; c < nv; c++) { const q = start + a * row + c; I.push(q, q + row, q + 1, q + 1, q + row, q + row + 1); }
      // the riser: the nose's edge down past the step below
      const fs = P.length / 3;
      for (let c = 0; c <= nv; c++) { const v = vAt(u0, c / nv), h = hAt(u0, v); vert(u0, v, h, tint * 0.9); vert(u0, v, top - drop, tint * 0.75); }
      for (let c = 0; c < nv; c++) { const q = fs + c * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      // the block's ends, so a block standing proud of its neighbour shows a face, and the joint reads dark
      for (const [t, sgn] of [[0, -1], [1, 1]]) { const es = P.length / 3;
        for (let a = 0; a <= nu; a++) { const u = u0 + tread * a / nu, v = vAt(u, t); vert(u, v, hAt(u, v), tint * 0.85); vert(u, v, top - drop, tint * 0.6); }
        for (let a = 0; a < nu; a++) { const q = es + a * 2; if (sgn > 0) I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); else I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I); g.computeVertexNormals();
  // the winding depends on the flight's handedness: make every face point up or out
  const nn = g.attributes.normal; let up = 0; for (let i = 0; i < nn.count; i++) up += nn.getY(i); if (up < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(I); g.computeVertexNormals(); }
  return g.toNonIndexed();
}

// Baisi Pahacha (Amlan's proposal, Figma 287:1181): 15 steps; inside the gate the passage's width, then spreading between two walls
// set at an angle; the small temple stands on the steps against the south wall; a gateway in the north wall near the top leads out
// to the Ananda Bazar
{ const B = BAISI, { x0, n, step, rise } = B;
  const trap = (xa, xb, h) => {   // a slab with angled ends: plan x from xa to xb, between the two edge lines, h tall from the road
    const sh = new THREE.Shape([new THREE.Vector2(xa, B.ys(xa)), new THREE.Vector2(xb, B.ys(xb)), new THREE.Vector2(xb, B.yn(xb)), new THREE.Vector2(xa, B.yn(xa))]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale); return g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g; };
  // (28 Dec, round 2) the fifteen steps, stone by stone and worn: u runs west up the flight, v = -y; inside the gate the passage's width
  { const vR = u => { const x = x0 - u; return x > B.xw ? [-(2 + GATE_W / 2 + 0.2), -(2 - GATE_W / 2 - 0.2)] : [-B.yn(x), -B.ys(x)]; };
    const wv = u => { const x = x0 - u, t = THREE.MathUtils.clamp((B.xw - x) / 14, 0, 1); return -(2 + ((B.ys(x) + B.yn(x)) / 2 - 2) * t); };
    put(MAT_STEP, wornFlight({ origin: [x0, 0], dir: [-1, 0], n, rise, tread: step, base: 0, vRange: vR, wearV: wv, wear: 0.1, seed: 22 })); }
  put(MAT.paving, boxG(B.x1 - 56, INNER, B.yn(B.x1) - B.ys(B.x1), (B.x1 + 56) / 2, 0, -(B.ys(B.x1) + B.yn(B.x1)) / 2));   // the landing
  // the side walls, as before but along the angled ends; the north one has the Ananda Bazar gateway in it
  const WH = INNER + 1.2, T = 0.6, gx = 61.3, gw = 3.0;   // gateway moved up beside the inner gate (Amlan, 27 Dec)
  const wall = (xa, xb, edge, out) => { const ya = edge(xa) + out * T / 2, yb = edge(xb) + out * T / 2, L = Math.hypot(xb - xa, yb - ya);
    const g = new THREE.BoxGeometry(L, WH, T).toNonIndexed(); boxUV(g); g.translate(0, WH / 2, 0); g.rotateY(Math.atan2(yb - ya, xb - xa)); g.translate((xa + xb) / 2, 0, -(ya + yb) / 2); put(MAT.innerWall, g);
    const c = new THREE.BoxGeometry(L + 0.1, 0.2, T + 0.2).toNonIndexed(); boxUV(c); c.translate(0, WH + 0.1, 0); c.rotateY(Math.atan2(yb - ya, xb - xa)); c.translate((xa + xb) / 2, 0, -(ya + yb) / 2); put(MAT.coping, c); };
  const OUTS = [[80.5, 3.2], [84.8, 2.8]];   // temples set into the south wall: the wall stops at each
  { let st = 56; for (const [tx, W] of OUTS) { wall(st, tx - W / 2 - 0.2, B.ys, -1); st = tx + W / 2 + 0.2; } wall(st, B.xw, B.ys, -1); }
  wall(56, gx - gw / 2, B.yn, 1); wall(gx + gw / 2, B.xw, B.yn, 1);
  // the gateway: chlorite frame and a small pidha roof over the gap, a platform outside level with the step, steps down to the court
  { const h = B.top(gx), yw = B.yn(gx) + T / 2, ang = Math.atan2(B.yn(gx + 1) - B.yn(gx), 1);
    const at = (geo, dx, y, dz) => { geo.rotateY(ang); geo.translate(gx + dx, y, -(yw + dz)); return geo; };
    const OH = 3.0, tp = h + OH + 0.3;   // a 3 m clear opening; the beam sits on the frame and the piers, the roof on the beam (Amlan, 27 Dec)
    for (const s of [-1, 1]) { put(MAT.plaster, at(boxG(0.9, tp - h, T + 0.5, 0, 0, 0), s * (gw / 2 + 0.45), h, 0)); put(MAT.black, at(boxG(0.22, OH, T + 0.1, 0, 0, 0), s * (gw / 2 - 0.08), h, 0)); }
    put(MAT.black, at(boxG(gw, 0.3, T + 0.1, 0, 0, 0), 0, h + OH, 0));
    put(MAT.plaster, at(boxG(gw + 2.0, 0.5, T + 0.8, 0, 0, 0), 0, tp, 0));
    put(MAT.plaster, at(pidha({ W: 3.4, pitha: 0.1, bada: 0.2, tiers: [3], roofH: 1.6, topS: 0.25 }).geo, 0, tp + 0.5, 0));
    const py1 = yw + T / 2 + 3.0; put(MAT.paving, boxG(gw + 1.2, h, py1 - yw, gx, 0, -(yw + py1) / 2));
    const g = outerG(gx, py1 + 2), ns = Math.max(1, Math.ceil((h - g) / 0.22));
    put(MAT_STEP, wornFlight({ origin: [gx, py1 + ns * 0.34], dir: [0, -1], n: ns, rise: (h - g) / ns, tread: 0.34, base: g - (h - g) / ns, vRange: () => [-(gw + 1.2) / 2, (gw + 1.2) / 2], wear: 0.05, seed: 11 }));   // worn (round 3)
    B.gate = { x: gx, w: gw, y0: yw - T, y1: py1 + ns * 0.34 + 0.3 };
    label('Entrance to Ananda Bazar', gx, yw, h + 6.5, 'small'); }
  // the shrines on the south side of the steps (Odisha Review 2016; shreekhetra.com): Kashi Viswanath, a Shiva temple facing west, with
  // a small trishula on its roof and a black bull on a small pillar in front; Ramachandra adjoining it; Abhaya Narasimha (with Siddha
  // Vinayaka) adjoining that. Each stands on its own base on the steps, against the south wall
  const shrine = (tx, W, H, face, name, extra, outside) => {
    const ty = outside ? B.ys(tx) - W / 2 + 0.3 : B.ys(tx) + W / 2 + 0.25, hb = B.top(tx - W / 2) + 0.2;
    put(MAT.plaster, boxG(W + 0.4, hb, W + 0.4, tx, 0, -ty));                   // its base, down to the road level under the steps
    const [fx, fy] = face;   // hollow, the leaves open (27 Dec)
    put(MAT.plaster, hollowCell({ cx: tx, cy: ty, hx: W / 2, hy: W / 2, base: hb + 0.25, H: H * 0.42, fd: face, dw: Math.max(0.8, W * 0.32), dh: Math.min(2.2, H * 0.42 * 0.82),
      geos: [place(pidha({ W, pitha: 0.25, bada: H * 0.42, tiers: [4], roofH: H * 0.48, topS: 0.3 }).geo, tx, hb, -ty)] })[0]);
    put(MAT.plaster, boxG(fx ? 0.8 : W * 0.5, 0.18, fx ? W * 0.5 : 0.8, tx + fx * (W / 2 + 0.6), B.top(tx + fx * (W / 2 + 0.6)), -(ty + fy * (W / 2 + 0.6))));   // a step to the door
    B.blocks.push([tx - W / 2 - 0.4, tx + W / 2 + 0.4, ty - W / 2 - 0.4, ty + W / 2 + 0.4]); label(name, tx, ty, hb + H + 2.5, 'small');
    if (extra) extra(tx, ty, hb, W, H);
  };
  B.blocks = [];
  shrine(80.5, 3.2, 5.2, [0, 1], 'Abhaya Narasimha', null, true);
  shrine(98, 3.3, 5.3, [-1, 0], 'Kashi Viswanath', (tx, ty, hb, W, H) => {   // Mahadev faces west, up the steps (Amlan, 27 Dec)
    const top = hb + 0.25 + H * 0.42 + H * 0.48 + 0.6;                            // a small trishula on the roof
    put(MAT.metal, boxG(0.05, 0.9, 0.05, tx, top, -ty)); put(MAT.metal, boxG(0.45, 0.05, 0.05, tx, top + 0.6, -ty));
    for (const o of [-0.2, 0, 0.2]) put(MAT.metal, boxG(0.05, 0.3, 0.05, tx + o, top + 0.62, -ty));
    const px = tx - W / 2 - 2.0, py = ty, pb = B.top(px);                          // the bull on its pillar, on the steps in front of the door
    put(MAT.plaster, boxG(0.5, 1.1, 0.5, px, pb, -py)); B.blocks.push([px - 0.5, px + 0.5, py - 0.5, py + 0.5]);
    const bull = new THREE.Group(), bm = MAT.black;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10), bm); body.rotation.z = Math.PI / 2; body.position.y = 0.22; bull.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), bm); head.position.set(0.36, 0.32, 0); bull.add(head);
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), bm); hump.position.set(0.16, 0.38, 0); bull.add(hump);
    for (const [lx, lz] of [[0.18, 0.1], [0.18, -0.1], [-0.2, 0.1], [-0.2, -0.1]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 6), bm); l.position.set(lx, 0.06, lz); bull.add(l); }
    bull.rotation.y = 0; bull.position.set(px, pb + 1.1, -py); scene.add(bull);   // facing east, towards Shiva
  });
  shrine(84.8, 2.8, 4.6, [0, 1], 'Ramachandra', null, true);
  B.temple = B.blocks[0];
  label('Baisi Pahacha', 80, -2, WH + 5, 'small'); }

/* outer-court building kinds (26 Dec): openings on every face, flat roofs with parapets, steel sheds with sheet roofs, and tensile
   fabric canopies over the Ananda Bazar shops (SJTA is replacing the polythene covers there with tensile fabric: Kalinga TV) */
const DARK = M(0x2a2622, null, { roughness: 0.9 });
const pbox0 = (mat, x0, x1, y0, y1, h, b = 0) => put(mat, boxG(x1 - x0, h, y1 - y0, (x0 + x1) / 2, b, -(y0 + y1) / 2));
function openings(x0, x1, y0, y1, b, h, every = 4, door = [1.4, 2.4], win = true) {
  const faces = [[x0, y0, x1, y0, 0, -1], [x1, y0, x1, y1, 1, 0], [x1, y1, x0, y1, 0, 1], [x0, y1, x0, y0, -1, 0]];
  for (const [ax, ay, bx, by, nx, ny] of faces) { const len = Math.hypot(bx - ax, by - ay), n = Math.floor(len / every);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = ax + (bx - ax) * t + nx * 0.03, y = ay + (by - ay) * t + ny * 0.03, along = nx ? [0.08, door[0]] : [door[0], 0.08];
      put(DARK, boxG(along[0], door[1], along[1], x, b, -y), false);
      put(MAT.coping, boxG(nx ? 0.14 : door[0] + 0.3, 0.14, nx ? door[0] + 0.3 : 0.14, x + nx * 0.03, b + door[1], -(y + ny * 0.03)), false);
      if (win && h > 5.5) put(DARK, boxG(nx ? 0.08 : 1.1, 1.2, nx ? 1.1 : 0.08, x, b + door[1] + 1.2, -y), false); } }
}
function flatRoof(x0, x1, y0, y1, top) { put(MAT.coping, boxG(x1 - x0 + 0.3, 0.25, y1 - y0 + 0.3, (x0 + x1) / 2, top, -(y0 + y1) / 2));
  for (const [a, b, c, d] of [[x0, x1, y0, y0 + 0.25], [x0, x1, y1 - 0.25, y1], [x0, x0 + 0.25, y0, y1], [x1 - 0.25, x1, y0, y1]]) put(MAT.coping, boxG(b - a, 0.8, d - c, (a + b) / 2, top + 0.25, -(c + d) / 2)); }
const FABRIC = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.85, side: THREE.DoubleSide });
const STEEL = new THREE.MeshStandardMaterial({ color: 0xa8acb0, metalness: 0.7, roughness: 0.4 });
function tensile(x0, x1, y0, y1, b, H = 4.2, mod = 6) {   // a field of cone modules: posts at the corners, the fabric drawn up to a ring in the middle
  const nx = Math.max(1, Math.round((x1 - x0) / mod)), ny = Math.max(1, Math.round((y1 - y0) / mod)), sx = (x1 - x0) / nx, sy = (y1 - y0) / ny;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) put(STEEL, place(new THREE.CylinderGeometry(0.08, 0.1, H, 8).toNonIndexed(), x0 + i * sx, b + H / 2, -(y0 + j * sy)));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const g = new THREE.PlaneGeometry(sx, sy, 10, 10), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const u = p.getX(k) / sx * 2, v = p.getY(k) / sy * 2, r = Math.max(Math.abs(u), Math.abs(v)), rr = Math.hypot(u, v) / Math.SQRT2;
      const edge = Math.min(1, r), lift = 1.7 * Math.pow(1 - Math.min(1, rr * 1.15), 1.6), sag = 0.35 * (1 - Math.pow(Math.max(Math.abs(u) === edge ? Math.abs(v) : Math.abs(u), 0), 2)) * (edge > 0.98 ? 1 : 0);
      p.setZ(k, lift - sag); }
    g.rotateX(-Math.PI / 2); g.translate(x0 + (i + 0.5) * sx, b + H, -(y0 + (j + 0.5) * sy)); g.computeVertexNormals(); put(FABRIC, g, true);
    put(STEEL, place(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6).toNonIndexed(), x0 + (i + 0.5) * sx, b + H + 0.8, -(y0 + (j + 0.5) * sy)));   // the mast under the ring
  }
}
function steelShed(x0, x1, y0, y1, b, H, sheet) {   // open steel shed: posts every 5 m, a low gable roof of profiled sheet
  const along = (x1 - x0) >= (y1 - y0), L = along ? x1 - x0 : y1 - y0, W = along ? y1 - y0 : x1 - x0, n = Math.max(1, Math.round(L / 5));
  for (let i = 0; i <= n; i++) for (const s of [0, 1]) { const a = (along ? x0 : y0) + L * i / n, c = (along ? y0 : x0) + W * s; put(STEEL, place(new THREE.CylinderGeometry(0.09, 0.09, H, 8).toNonIndexed(), along ? a : c, b + H / 2, -(along ? c : a))); }
  const rise = W * 0.12;
  for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(L + 0.6, Math.hypot(W / 2 + 0.4, rise)); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (L + 0.6) * 2, uv.getY(k) * 2);
    g.rotateX(-Math.PI / 2); g.rotateX(s * Math.atan2(rise, W / 2 + 0.4)); g.translate(0, b + H + rise / 2, s * (W / 4 + 0.2));
    if (!along) g.rotateY(Math.PI / 2), g.translate(0, 0, 0); g.translate((x0 + x1) / 2, 0, -(y0 + y1) / 2); put(sheet, g, true); }
}
const SHEET = c => new THREE.MeshStandardMaterial({ color: c, metalness: 0.45, roughness: 0.45, side: THREE.DoubleSide, bumpScale: 0.6,
  bumpMap: canvasTex(64, 8, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 128 + 120 * Math.sin(x / w * Math.PI * 8); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, h); } }) });
const SH_BLUE = SHEET(0x4f7fb5), SH_RED = SHEET(0xa8503a), SH_GREY = SHEET(0xbfc3c6);
// outer court buildings and gardens
const roofFor = n => /Ananda/.test(n) ? MAT.roofRed : /solar/.test(n) ? MAT.roofSolar : /Queue/.test(n) ? MAT.roofBlue : /red roof/.test(n) ? MAT.roofRed : MAT.roofGrey;
for (const f of PLAN.outer_court) {
  if (f.shape === 'line') {
    let [a, b] = f.pts; if (/Baisi/.test(f.name)) continue;
    if (/Covered passage/.test(f.name)) {   // run it right up to the inner wall (Amlan, 27 Dec): stop where its near corner meets the wall, then fill the wedge
      const L0 = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L0, uy = (b[1] - a[1]) / L0, px = -uy, py = ux, ex = W1.x1 + Math.abs(px) * f.w / 2 + 0.02;
      const k = (ex - a[0]) / (b[0] - a[0]); b = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      const c = [[b[0] + px * f.w / 2, b[1] + py * f.w / 2], [b[0] - px * f.w / 2, b[1] - py * f.w / 2]], fx1 = Math.max(c[0][0], c[1][0]), fy0 = Math.min(c[0][1], c[1][1]), fy1 = Math.max(c[0][1], c[1][1]), g0 = outerG(fx1 + 0.5, b[1]);
      const far = c[0][0] > c[1][0] ? c[0] : c[1], near = far === c[0] ? c[1] : c[0], hit = [W1.x1 - 0.05, far[1] + (W1.x1 - far[0]) * uy / ux];   // the far edge carried on to the wall
      const sh = new THREE.Shape([new THREE.Vector2(W1.x1 - 0.05, near[1]), new THREE.Vector2(far[0], far[1]), new THREE.Vector2(hit[0], hit[1])]);
      const wg = new THREE.ExtrudeGeometry(sh, { depth: 3.5, bevelEnabled: false }).rotateX(-Math.PI / 2).toNonIndexed(); boxUV(wg); wg.translate(0, g0 - 0.3, 0); put(MAT.plaster, wg);
    }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const n = Math.ceil(L / 3);   // in short pieces, each reaching down to the ground under it
    for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, xa = a[0] + (b[0] - a[0]) * t0, ya = a[1] + (b[1] - a[1]) * t0, xb = a[0] + (b[0] - a[0]) * t1, yb = a[1] + (b[1] - a[1]) * t1;
      const lo = Math.min(outerG(xa, ya), outerG(xb, yb)), hi = Math.max(outerG(xa, ya), outerG(xb, yb));
      const g = boxG(L / n + 0.05, 3.2 + hi - lo + 0.3, f.w, 0, lo - 0.3, 0); g.rotateY(ang); g.translate((xa + xb) / 2, 0, -(ya + yb) / 2); put(MAT.plaster, g); }
    continue;
  }
  const [cx, cy] = ctr(f), w = f.x1 - f.x0, d = f.y1 - f.y0;
  if (f.kind === 'garden') {
    groundPatch(MAT.grass, f.x0 + 1, f.x1 - 1, f.y0 + 1, f.y1 - 1, 0.1);
    const koili = /Koili/.test(f.name), mix = koili ? ['mango', 'neem', 'coconut', 'bakul', 'champa', 'mango', 'coconut', 'kadamba', 'peepal', 'neem'] : ['coconut', 'nageswar', 'champa', 'coconut', 'mango', 'goldchampa', 'bakul', 'neem'];
    if (koili) plant('banyan', -48, 80, outerG(-48, 80), 1.0);
    for (let i = 0; i < (koili ? 30 : 22); i++) {
      const x = f.x0 + 3 + rand() * (w - 6), y = f.y0 + 3 + rand() * (d - 6);
      if (koili && x > -83 && x < -71 && y > 61 && y < 85) continue; if (koili && Math.hypot(x + 48, y - 80) < 10) continue;
      plant(mix[i % mix.length], x, y, outerG(x, y), 0.6 + rand() * 0.45);
    }
    if (/Koili/.test(f.name)) put(MAT.water, boxG(8, 0.2, 20, -77, outerG(-77, 73) + 0.05, -73), false);
    label(f.name.split(' (')[0], cx, cy, OUTER + 10, 'small'); continue;
  }
  if (/Rosaghara/.test(f.name)) { // ring of kitchen ranges around a courtyard
    const ci = [55, 90, -84, -65];
    putOnGround(MAT.plaster, w, f.h, ci[2] - f.y0, cx, (f.y0 + ci[2]) / 2); putOnGround(MAT.plaster, w, f.h, f.y1 - ci[3], cx, (ci[3] + f.y1) / 2);
    putOnGround(MAT.plaster, ci[0] - f.x0, f.h, ci[3] - ci[2], (f.x0 + ci[0]) / 2, (ci[2] + ci[3]) / 2); putOnGround(MAT.plaster, f.x1 - ci[1], f.h, ci[3] - ci[2], (ci[1] + f.x1) / 2, (ci[2] + ci[3]) / 2);
    const top = OUTER + f.h;
    for (const [a0, a1, b0, b1] of [[f.x0, f.x1, f.y0, ci[2]], [f.x0, f.x1, ci[3], f.y1], [f.x0, ci[0], ci[2], ci[3]], [ci[1], f.x1, ci[2], ci[3]]]) {
      openings(a0, a1, b0, b1, OUTER, f.h, 3.2, [1.1, 2.1], false); flatRoof(a0, a1, b0, b1, top);
      for (let x = a0 + 1.6; x < a1 - 1; x += 3.2) for (let y = b0 + 1.6; y < b1 - 1; y += 4.5) { put(MAT.plaster, boxG(0.6, 1.1, 0.6, x, top + 0.25, -y)); put(DARK, boxG(0.66, 0.18, 0.66, x, top + 1.35, -y)); }   // chimney vents of the hearths
    }
    label('Rosaghara (kitchen)', cx, cy, OUTER + f.h + 6, 'small'); continue;
  }
  const h = f.h || 5, b0 = OUTER;
  if (/Ananda Bazar/.test(f.name)) {   // shop platforms under tensile fabric; the arcade has a flat roof on columns
    if (/arcade/.test(f.name)) { for (let y = f.y0; y <= f.y1 + 0.01; y += 4) for (const x of [f.x0 + 0.3, f.x1 - 0.3]) put(MAT.plaster, boxG(0.45, h - 0.4, 0.45, x, b0, -y)); flatRoof(f.x0, f.x1, f.y0, f.y1, b0 + h - 0.4); pbox0(MAT.paving, f.x0, f.x1, f.y0, f.y1, 0.3, b0); }
    else { for (let y = f.y0 + 1; y < f.y1 - 2; y += 4.5) pbox0(MAT.plinth, f.x0 + 1, f.x1 - 1, y, y + 2.2, 0.5, b0 - 0.05); tensile(f.x0, f.x1, f.y0, f.y1, b0); }
    if (f.x0 < 40) label('Ananda Bazar', cx, cy, OUTER + h + 8, 'small'); continue;
  }
  if (/Queue/.test(f.name)) { steelShed(f.x0, f.x1, f.y0, f.y1, b0, h, SH_BLUE); continue; }
  if (/red roof/.test(f.name)) { steelShed(f.x0, f.x1, f.y0, f.y1, b0, h, SH_RED); continue; }
  // offices and stores: plastered blocks with doors and windows, flat roofs; the solar one carries rows of panels
  const gtop = putOnGround(MAT.plaster, w, h, d, cx, cy);
  openings(f.x0, f.x1, f.y0, f.y1, gtop, h); flatRoof(f.x0, f.x1, f.y0, f.y1, gtop + h);
  if (/solar/.test(f.name)) { for (let y = f.y0 + 2; y < f.y1 - 2; y += 3.2) { const g = new THREE.BoxGeometry(w - 3, 0.06, 1.9).toNonIndexed(); g.rotateX(-0.35); g.translate(cx, gtop + h + 0.9, -y); put(MAT.roofSolar, g); for (const x of [f.x0 + 1.5, f.x1 - 1.5]) put(STEEL, boxG(0.08, 0.7, 0.08, x, gtop + h + 0.25, -y)); } }
}
/* ---------- the queue in front of the Simhadwara (26 Dec, Amlan's corrections): eight barricade lanes under a pipe frame with shade sheets
   (crowd-management study: eight designated rows), coming in from Bada Danda along its line and ending just short of the Aruna stambha.
   The boundary panels are plain off-brown with the temple administration's name and a Nila Chakra and flag mark ---------- */
const QUEUE = { ax: 127.6, ay: 1.2, len: 42, w: 11.6, n: 8 };   // starts 4 m further out with the stambha (27 Dec)
{ const dx = 154 - QUEUE.ax, dy = 60 - QUEUE.ay, dl = Math.hypot(dx, dy); QUEUE.d = [dx / dl, dy / dl]; QUEUE.nv = [-QUEUE.d[1], QUEUE.d[0]]; QUEUE.lw = QUEUE.w / QUEUE.n;
  QUEUE.toPlan = (u, v) => [QUEUE.ax + QUEUE.d[0] * u + QUEUE.nv[0] * v, QUEUE.ay + QUEUE.d[1] * u + QUEUE.nv[1] * v];
  QUEUE.toLocal = (x, y) => { const px = x - QUEUE.ax, py = y - QUEUE.ay; return [px * QUEUE.d[0] + py * QUEUE.d[1], px * QUEUE.nv[0] + py * QUEUE.nv[1]]; }; }
{ const Q = QUEUE, P = Q.toPlan, ang = Math.atan2(Q.d[1], Q.d[0]), steel = new THREE.MeshStandardMaterial({ color: 0xb4b8bc, metalness: 0.75, roughness: 0.35 });
  const bar = (u0, v0, u1, v1, h, r = 0.03) => { const [x0, y0] = P(u0, v0), [x1, y1] = P(u1, v1), len = Math.hypot(x1 - x0, y1 - y0); const g = new THREE.CylinderGeometry(r, r, len, 6).toNonIndexed(); g.rotateZ(Math.PI / 2); g.rotateY(Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, h, -(y0 + y1) / 2); put(steel, g, false); };
  const post = (u, v, h, r = 0.035) => { const [x, y] = P(u, v); put(steel, place(new THREE.CylinderGeometry(r, r, h, 6).toNonIndexed(), x, h / 2, -y), false); };
  const V0 = -Q.w / 2, V1 = Q.w / 2;
  // lane railings: two rails on posts every 2.5 m
  for (let k = 0; k <= Q.n; k++) { const v = V0 + k * Q.lw; for (const h of [0.55, 1.05]) bar(0, v, Q.len, v, h); for (let u = 0; u <= Q.len + 0.01; u += 2.5) post(u, v, 1.1); }
  // the frame overhead and its shade
  const FH = 3.8, BAY = 7;
  for (let u = 0; u <= Q.len + 0.01; u += BAY) { for (const v of [V0, V1]) post(u, v, FH, 0.06); bar(u, V0, u, V1, FH, 0.05); }
  for (const v of [V0, V1]) bar(0, v, Q.len, v, FH, 0.05);
  const shade = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, map: canvasTex(256, 64, (g, w, h) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f2ede2' : '#d9822b'; g.fillRect(k * w / 8, 0, w / 8, h); } }) });
  for (let u = 0; u < Q.len - 0.1; u += BAY) { const g = new THREE.PlaneGeometry(BAY, Q.w, 8, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i) / BAY + 0.5, b = p.getY(i) / Q.w + 0.5; p.setZ(i, -0.25 * Math.sin(Math.PI * a) * Math.sin(Math.PI * b)); }
    g.rotateX(-Math.PI / 2); g.rotateY(ang); const [x, y] = P(u + BAY / 2, 0); g.translate(x, FH + 0.25, -y); g.computeVertexNormals(); const m = new THREE.Mesh(g, shade); m.receiveShadow = true; scene.add(m); }
  // the boundary: off-brown panels with the administration's name and its mark, a railing above; open at the stambha end
  const PW = 2.4, PH = 1.25;
  const panelTex = canvasTex(480, 250, (g, w, h) => {
    g.fillStyle = '#8a6a4c'; g.fillRect(0, 0, w, h);                                   // off-brown
    g.strokeStyle = '#6e5238'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    const cx = 92, cy = h / 2 + 14, r = 46;                                           // Nila Chakra with the Patitapabana bana above, as a silhouette
    g.strokeStyle = '#f1e6d2'; g.fillStyle = '#f1e6d2'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    g.lineWidth = 4; for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; g.beginPath(); g.moveTo(cx + Math.cos(t) * r * 0.2, cy + Math.sin(t) * r * 0.2); g.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); g.stroke(); }
    g.beginPath(); g.arc(cx, cy, r * 0.2, 0, 7); g.fill();
    g.fillRect(cx - 2, cy - r - 44, 4, 44);                                            // the pole
    g.beginPath(); g.moveTo(cx + 2, cy - r - 44); g.lineTo(cx + 50, cy - r - 30); g.lineTo(cx + 2, cy - r - 16); g.closePath(); g.fill();   // the flag
    g.fillStyle = '#8a6a4c'; g.beginPath(); g.arc(cx + 18, cy - r - 30, 5, 0, 7); g.fill();                                              // crescent mark on the flag
    g.fillStyle = '#f1e6d2'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = '600 30px Georgia, serif'; g.fillText('Shree Jagannath', 168, h / 2 - 34); g.fillText('Temple Administration', 168, h / 2 + 4);
    g.font = '500 20px Georgia, serif'; g.fillText('Puri', 168, h / 2 + 40); });
  const PM = new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.8 }), PB = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x8a6a4c).convertSRGBToLinear(), roughness: 0.8 });
  const panelRun = (u0, v0, u1, v1) => { const [xa, ya] = P(u0, v0), [xb, yb] = P(u1, v1), len = Math.hypot(xb - xa, yb - ya), n = Math.max(1, Math.round(len / PW)), a2 = Math.atan2(yb - ya, xb - xa);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = xa + (xb - xa) * t, y = ya + (yb - ya) * t;
      const m = new THREE.Mesh(new THREE.BoxGeometry(len / n - 0.06, PH, 0.05), [PB, PB, PB, PB, PM, PM]); m.position.set(x, 0.12 + PH / 2, -y); m.rotation.y = a2; m.receiveShadow = true; scene.add(m); }
    bar(u0, v0, u1, v1, 0.12 + PH + 0.05, 0.04); bar(u0, v0, u1, v1, 2.0, 0.04); for (let i = 0; i <= n; i++) post(u0 + (u1 - u0) * i / n, v0 + (v1 - v0) * i / n, 2.05, 0.05); };
  panelRun(0, V0 - 0.15, Q.len, V0 - 0.15); panelRun(0, V1 + 0.15, Q.len, V1 + 0.15); panelRun(Q.len + 0.15, V0, Q.len + 0.15, V0 + Q.lw * 2); panelRun(Q.len + 0.15, V1 - Q.lw * 2, Q.len + 0.15, V1);
  const [lx, ly] = P(Q.len / 2, V0 - 1); label('Queue from Bada Danda', lx, ly, 7, 'small'); }

// the painted mural on Bada Danda (Amlan's artwork), placed as in Figma 289:1191: a strip 36.4 m wide and 109 m long along the road's
// line from just past the stambha, two whole pictures end to end
{ const A = [125.3, 1.5], B = [163.35, 104.6], d = [B[0] - A[0], B[1] - A[1]], L = Math.hypot(...d), ang = Math.atan2(d[1], d[0]), W = 36.4;
  for (const k of [0, 1]) {
    const t = new THREE.TextureLoader().load(SGD.mural); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    const g = new THREE.PlaneGeometry(L / 2, W); g.rotateX(-Math.PI / 2); g.rotateY(ang);
    const c = [A[0] + d[0] * (k + 0.5) / 2, A[1] + d[1] * (k + 0.5) / 2]; g.translate(c[0], 0.1, -c[1]);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 1, envMapIntensity: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.userData.dull = true; m.material.defines = { NO_SPEC: '' }; m.receiveShadow = true; scene.add(m); } }   // (29 Dec) paint on tar: no sheen

/* ---------- added from the audit (26 Dec) ---------- */
const XBLOCK = [];   // footprints people keep off
const pbox = (mat, x0, x1, y0, y1, h, b = 0, sh = true) => put(mat, boxG(x1 - x0, h, y1 - y0, (x0 + x1) / 2, b, -(y0 + y1) / 2), sh);
// Snana Mandapa: a square platform of stone 54 ft 6 in a side (record of rights), north-east of the Ananda Bazar beside the outer wall,
// facing east and high enough to be seen from Bada Danda (shreekhetra.com, OrissaPOST); a frame of steel pipes over it carries a
// temporary cloth shade, with steps up from the court on its west side
{ const S = 54.5 * 0.3048, x1 = W0.x1 - W0.thick, x0 = x1 - S, y0 = 12.6, y1 = y0 + S, H = 5.4, cy = (y0 + y1) / 2;
  pbox(MAT.paving, x0, x1, y0, y1, H - 0.25); pbox(MAT.court, x0 - 0.15, x1, y0 - 0.15, y1 + 0.15, 0.25, H - 0.25);
  pbox(MAT.plinth, x0 - 0.3, x1, y0 - 0.3, y1 + 0.3, 0.45);                     // its foot
  { // (27 Dec, Amlan's map) the platform carried on south to meet the slanting north wall of the Baisi Pahacha
    const ys = x => BAISI.yn(x) + 0.25, sh = new THREE.Shape([new THREE.Vector2(x0, -y0), new THREE.Vector2(x1, -y0), new THREE.Vector2(x1, -ys(x1)), new THREE.Vector2(x0, -ys(x0))]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: H - OUTER, bevelEnabled: false }).toNonIndexed(); g.rotateX(Math.PI / 2); g.translate(0, H, 0); boxUV(g); put(MAT.paving, g);
    const t = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false }).toNonIndexed(); t.rotateX(Math.PI / 2); t.translate(0, H + 0.001, 0); boxUV(t); put(MAT.court, t); }
  const ns = Math.ceil((H - OUTER) / 0.21), tr = 0.3;
  put(MAT_STEP, wornFlight({ origin: [x0 - ns * tr, cy], dir: [1, 0], n: ns, rise: (H - OUTER) / ns, tread: tr, base: OUTER, vRange: () => [-2.2, 2.2], wear: 0.04, seed: 46 }));   // worn (round 3)
  for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(Math.hypot(ns * tr, H - OUTER), 0.5, 0.4).toNonIndexed(); boxUV(g); g.rotateZ(Math.atan2(H - OUTER, ns * tr)); g.translate(x0 - ns * tr / 2, (H + OUTER) / 2 + 0.25, -(cy + s * 2.4)); put(MAT.plinth, g); }
  // the pipe frame: posts on a 5 x 5 grid, two rings of rails, a ridge; then the shade
  const pipe = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.8, roughness: 0.35 }), PH = 5.2, n = 4;
  const tube = (ax, ay, az, bx, by, bz) => { const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), L = a.distanceTo(b); const g = new THREE.CylinderGeometry(0.045, 0.045, L, 8).toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))); g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); put(pipe, g, false); };
  const gx = i => x0 + 0.4 + (S - 0.8) * i / n, gy = j => y0 + 0.4 + (S - 0.8) * j / n;
  // (27 Dec, Amlan) posts and rails only along the two sides, nothing in the middle or across the front and back
  for (let i = 0; i <= n; i++) for (const j of [0, n]) tube(gx(i), H, -gy(j), gx(i), H + PH, -gy(j));
  for (const h of [H + 1.2, H + PH]) for (const j of [0, n]) tube(gx(0), h, -gy(j), gx(n), h, -gy(j));
  for (const i of [0, n]) tube(gx(i), H + PH, -gy(0), gx(i), H + PH, -gy(n));   // the eaves that hold the sheets' edges, overhead
  for (const j of [0, n]) tube(gx(n / 2), H + PH, -gy(j), gx(n / 2), H + PH + 1.0, -gy(j));
  tube(gx(n / 2), H + PH + 1.0, -gy(0), gx(n / 2), H + PH + 1.0, -gy(n));
  const cloth = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, map: canvasTex(256, 256, (g, w, h) => {
    for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f3ece0' : '#e8a33a'; g.fillRect(k * w / 8, 0, w / 8, h); } }) });
  for (const s of [-1, 1]) {   // two sloping sheets from the ridge to the outer rails, sagging a little
    const g = new THREE.PlaneGeometry(S - 0.4, Math.hypot((S - 0.8) / 2, 1.0), 16, 8), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = (p.getY(i) / Math.hypot((S - 0.8) / 2, 1.0)) + 0.5, along = p.getX(i), sag = 0.18 * Math.sin(Math.PI * u);
      const x = gx(n / 2) + s * u * (S - 0.8) / 2, y = H + PH + 1.0 - u * 1.0 - sag; p.setXYZ(i, x, y + 0.06, -(cy + along)); uv.setXY(i, along / 2, u * 3); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, cloth); m.castShadow = m.receiveShadow = true; scene.add(m); }
  // the Snana Bedi: the dais at the back, where the deities sit at Snana Purnima, the painted wall behind them
  // (27 Dec, Amlan's Figma 293:1230) the Snana Bedi: a stage across the whole width of the mandapa, its back about six tenths of the way
  // from the court side, the deities facing east to Bada Danda; behind them, standing on the stage, a white wall stepped along its top
  // and painted with kadamba flowers and lotuses after his reference, facing east
  { const xw = x0 + 0.62 * S, SH = 1.25, red = new THREE.MeshStandardMaterial({ color: 0xa3231b, roughness: 0.9 }), sx1 = x1 - 1.0;
    const sy0 = cy - 1344 * 0.0105 / 2 - 0.05, sy1 = cy + 1344 * 0.0105 / 2 + 0.05;   // (27 Dec map) the stage as long as the painted wall
    pbox(MAT.plaster, xw - 0.5, sx1, sy0, sy1, 0.75, H); pbox(MAT.plaster, xw - 0.5, sx1 - 0.5, sy0 + 0.3, sy1 - 0.3, SH - 0.75, H + 0.75);
    pbox(red, xw, sx1 - 0.5, sy0 + 0.3, sy1 - 0.3, 0.03, H + SH);
    for (let k = 0; k < 3; k++) pbox(MAT.plaster, sx1 + 0.3 * k - 0.01, sx1 + 0.3 * (k + 1), cy - 2.0, cy + 2.0, SH * (3 - k) / 4, H);   // steps down at the front
    const k = 0.0105, L = 1344 * k, d = 0.4, Ys = cy - L / 2, Xb = xw - d, base = H + SH;
    const top = [[0, 443], [42, 443], [42, 345], [111, 345], [111, 221], [187, 221], [187, 200], [207, 200], [207, 182], [250, 182], [250, 205], [285, 205], [285, 225],
      [628, 225], [628, 302], [738, 302], [738, 222], [1279, 222], [1279, 342], [1344, 342]];
    const sh = new THREE.Shape(); sh.moveTo(0, 0); for (const [x, y] of top) sh.lineTo(x * k, (581 - y) * k); sh.lineTo(1344 * k, 0); sh.lineTo(0, 0);
    // facing east: as you look at it from Bada Danda the picture's left is south
    const toWorld = (g, dz) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), z = p.getZ(i) + dz; p.setXYZ(i, Xb + z, base + v, -(Ys + u)); } g.computeVertexNormals(); return g; };
    const wm = new THREE.Mesh(toWorld(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }), 0), new THREE.MeshStandardMaterial({ color: 0xe6dcdc, roughness: 0.92 })); wm.castShadow = true; scene.add(wm);
    const pg = new THREE.ShapeGeometry(sh), uv = pg.attributes.uv, pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) uv.setXY(i, pp.getX(i) / k / 1344, 1 - (581 - pp.getY(i) / k) / 756);
    const pm = new THREE.Mesh(toWorld(pg, d + 0.01), new THREE.MeshStandardMaterial({ map: jpgTex(SGD.snana), roughness: 0.9 })); scene.add(pm);
    for (const o of [wm, pm]) o.layers.enable(2); }   // (28 Dec) the painted wall shows its painting plainly: no shade, no occlusion
  XBLOCK.push([x0 - ns * tr - 0.6, x1, y0 - 0.6, y1 + 0.6]);
  label('Snana Mandapa', (x0 + x1) / 2, cy, H + PH + 4, 'small');
}
// Ananda Bazar: open sheds of raised platforms where Mahaprasad is sold in clay pots
{ const pot = [], RW = [[79, 98, 34], [79, 98, 42], [79, 98, 50], [79, 98, 58]];
  for (const [xa, xb, y, ns] of [...RW, [56, 59, 13.5, true], [64, 67, 13.5, true]]) {
    if (ns) { // (27 Dec, Amlan's map) two more rows, running north-south, north of the steps
      const y1 = 32.5; pbox(MAT.plinth, xa, xb, y, y1, 0.5, OUTER - 0.1); tensile(xa - 1.2, xb + 1.2, y - 0.4, y1 + 0.4, OUTER, 3.8, 5.4);
      for (let yy = y + 0.4; yy < y1 - 0.3; yy += 0.42) for (let k = 0; k < 4; k++) if (rand() < 0.8) pot.push([xa + 0.5 + k * 0.6 + (rand() - 0.5) * 0.1, yy + (rand() - 0.5) * 0.1]);
      XBLOCK.push([xa - 0.3, xb + 0.3, y - 0.4, y1 + 0.4]); continue; }
    pbox(MAT.plinth, xa, xb, y, y + 3, 0.5, OUTER - 0.1);
    tensile(xa - 0.4, xb + 0.4, y - 1.2, y + 4.2, OUTER, 3.8, 5.4);

    for (let x = xa + 0.4; x < xb - 0.3; x += 0.42) for (let k = 0; k < 4; k++) if (rand() < 0.8) pot.push([x + (rand() - 0.5) * 0.1, y + 0.5 + k * 0.6 + (rand() - 0.5) * 0.1]);
    XBLOCK.push([xa - 0.4, xb + 0.4, y - 0.3, y + 3.3]);
  }
  const g = new THREE.SphereGeometry(0.16, 10, 7).scale(1, 0.85, 1), im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(0x9a4a2c).convertSRGBToLinear(), roughness: 0.85 }), pot.length), m4 = new THREE.Matrix4();
  pot.forEach(([x, y], i) => { m4.makeTranslation(x, OUTER + 0.55, -y); im.setMatrixAt(i, m4); }); im.castShadow = true; scene.add(im);
}
// Niladri Vihar: the museum behind Kanapata Hanuman, between the walls by the west gate (shreekhetra.com); a newer two-storey building
{ const x0 = -95, x1 = -78, y0 = -26, y1 = -10, b = OUTER;
  pbox(MAT.plaster, x0, x1, y0, y1, 7.2, b); pbox(MAT.pink, x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1, 0.4, b + 3.4); pbox(MAT.coping, x0 - 0.2, x1 + 0.2, y0 - 0.2, y1 + 0.2, 0.3, b + 7.2);
  for (let k = 0; k < 4; k++) put(MAT.black, boxG(0.12, 1.4, 1.0, x1 + 0.02, b + 1.0, -(y0 + 2.5 + k * 3.6))), put(MAT.black, boxG(0.12, 1.4, 1.0, x1 + 0.02, b + 4.6, -(y0 + 2.5 + k * 3.6)));
  put(MAT.black, boxG(0.12, 2.6, 2.0, x1 + 0.02, b, -(y0 + y1) / 2));
  XBLOCK.push([x0 - 0.5, x1 + 0.5, y0 - 0.5, y1 + 0.5]); label('Niladri Vihar (museum)', (x0 + x1) / 2, (y0 + y1) / 2, b + 11, 'small'); }
// Mukti Mandapa: a granite platform 5 ft high and about 30 ft square, sixteen pillars 8 ft high, the roof 13 ft up, beside the Kalpa Bata
{ const cx = -13.5, cy = -31.5, S = 9.15, b = INNER, PH = 1.52, granite = M(0xffffff, grainTex({ M: 2, base: [156, 150, 142], alt: [128, 124, 120], mix: 0.4, mott: 0.06, grain: 0.22, fleck: 0.05, fleckCol: [60, 58, 56], seed: 361 }), { roughness: 0.6 });
  pbox(granite, cx - S / 2, cx + S / 2, cy - S / 2, cy + S / 2, PH, b);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) put(granite, boxG(0.42, 2.44, 0.42, cx - S / 2 + 0.6 + i * (S - 1.2) / 3, b + PH, -(cy - S / 2 + 0.6 + j * (S - 1.2) / 3)));
  pbox(granite, cx - S / 2 - 0.2, cx + S / 2 + 0.2, cy - S / 2 - 0.2, cy + S / 2 + 0.2, 0.5, b + PH + 2.44);
  put(MAT.plaster, place(pidha({ W: S - 1, pitha: 0.05, bada: 0.1, tiers: [3], roofH: 1.4, topS: 0.3 }).geo, cx, b + PH + 2.94, -cy));
  for (let k = 0; k < 6; k++) pbox(granite, cx - 1.5, cx + 1.5, cy + S / 2 + k * 0.3, cy + S / 2 + (k + 1) * 0.3 + 0.02, PH * (6 - k) / 6, b);
  XBLOCK.push([cx - S / 2 - 0.4, cx + S / 2 + 0.4, cy - S / 2 - 0.4, cy + S / 2 + 2.2]); label('Mukti Mandapa', cx, cy, b + 9, 'small'); }
// Rohini Kunda: the small sacred tank in front of the Vimala temple
{ const V = PLAN.shrines.find(f => /Vimala/.test(f.name)), VJ = PLAN_UNITS.find(u => /Vimala/.test(u.name) && u.i === 1), r = 2.0, b = INNER;   // in front of the jagamohana's door (it had been inside the jagamohana)
  const cx = (VJ ? VJ.x + VJ.s / 2 + 3.4 : V.x1 + 3.2) + 2.7,   // 2.7 m further east (27 Dec map)
    cy = VJ ? VJ.y : (V.y0 + V.y1) / 2;
  for (const [x0, x1, y0, y1] of [[cx - r - 0.4, cx + r + 0.4, cy - r - 0.4, cy - r], [cx - r - 0.4, cx + r + 0.4, cy + r, cy + r + 0.4], [cx - r - 0.4, cx - r, cy - r, cy + r], [cx + r, cx + r + 0.4, cy - r, cy + r]]) pbox(MAT.stoneDark, x0, x1, y0, y1, 0.55, b);
  const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r).rotateX(-Math.PI / 2), MAT.water); w.position.set(cx, b + 0.32, -cy); scene.add(w);
  XBLOCK.push([cx - r - 0.6, cx + r + 0.6, cy - r - 0.6, cy + r + 0.6]); label('Rohini Kunda', cx, cy, b + 4, 'small'); }
// Ratna Bhandar: the treasury on the north side of the jagamohana, outer and inner chambers
{ const x0 = -26, x1 = -11, y0 = 12.2, y1 = 17.6, b = INNER;
  pbox(MAT.stoneDark, x0, x1, y0, y1, 6.2, b); pbox(MAT.stoneDark, x0 - 0.2, x1 + 0.2, y0, y1 + 0.2, 0.4, b + 6.2);
  put(MAT.black, boxG(1.3, 2.3, 0.12, (x0 + x1) / 2, b + 0.2, -(y1 + 0.02)));
  XBLOCK.push([x0 - 0.4, x1 + 0.4, y0, y1 + 0.6]); label('Ratna Bhandar', (x0 + x1) / 2, (y0 + y1) / 2, b + 9, 'small'); }
label('Kalpa Bata', 10, -31, INNER + 16, 'small');
// two temples on the paved ground south of the plaza, inside the new boundary (Amlan, 26 Dec): the larger opens east, the smaller west
for (const [cx, cy, S, H, face, name] of [[151.4, -23.8, 8.2, 9.5, 1, 'Temple'], [121, -94, 4.6, 6, -1, 'Temple']]) {
  const b = 0.04; put(MAT.plaster, boxG(S + 1.2, 0.6, S + 1.2, cx, b, -cy));
  put(MAT.plaster, hollowCell({ cx, cy, hx: S / 2, hy: S / 2, base: b + 0.95, H: H * 0.4, fd: [face, 0], dw: S * 0.26, dh: Math.min(2.6, H * 0.4 * 0.82),
    geos: [place(pidha({ W: S, pitha: 0.35, bada: H * 0.4, tiers: [5], roofH: H * 0.5, topS: 0.28 }).geo, cx, b + 0.6, -cy)] })[0]);
  for (let k = 0; k < 3; k++) put(MAT.plaster, boxG(0.35, 0.6 - k * 0.2, S * 0.34, cx + face * (S / 2 + 0.75 + k * 0.35), b, -cy));   // steps up to the door
  XBLOCK.push([cx - S / 2 - 0.8, cx + S / 2 + 0.8, cy - S / 2 - 0.8, cy + S / 2 + 0.8]); }
// three temples around the Kalpa Bata and an open shade pavilion beside the Mukti Mandapa (Amlan's plan mark-up, 26 Dec)
{ const b = INNER, smallTemple = (cx, cy, Sx, Sy, H, doors, b = INNER, wm = MAT.plaster, roofM = null) => {
    const S = Math.min(Sx, Sy) - 0.8, k = (Sx - 0.8) / S, kz = (Sy - 0.8) / S;
    put(wm, boxG(Sx, 0.5, Sy, cx, b, -cy));                                                       // plinth
    const hx = (Sx - 0.8) / 2, hy = (Sy - 0.8) / 2, dd = doors.map(f => ({ fd: f, dw: Math.max(0.8, (f[0] ? Sy : Sx) * 0.3), dh: Math.min(2.4, H * 0.42 * 0.82) }));
    const PD = pidha({ W: S, pitha: 0.25, bada: H * 0.42, tiers: [4], roofH: H * 0.48, topS: 0.3 });
    put(wm, hollowCell({ cx, cy, hx, hy, base: b + 0.75, H: H * 0.42, ...dd[0], more: dd.slice(1),
      geos: [place((roofM ? PD.wall.clone() : PD.geo.clone()).scale(k, 1, kz), cx, b + 0.5, -cy)] })[0]);
    if (roofM) { const rg = PD.roof.clone().scale(k, 1, kz); put(roofM, place(rg, cx, b + 0.5, -cy)); }
    for (const [fx, fy] of doors) {
      const dw = (fx ? Sy : Sx) * 0.3;
      for (let j = 0; j < 2; j++) put(wm, boxG(fx ? 0.35 : dw + 0.4, 0.5 - j * 0.25, fx ? dw + 0.4 : 0.35, cx + fx * (Sx / 2 + 0.18 + j * 0.35), b, -(cy + fy * (Sy / 2 + 0.18 + j * 0.35))));
    }
    XBLOCK.push([cx - Sx / 2 - 0.8, cx + Sx / 2 + 0.8, cy - Sy / 2 - 0.8, cy + Sy / 2 + 0.8]);
  };
  smallTemple(11.1, -24.4, 6.0, 3.6, 5.0, [[1, 0]]);          // long shrine, opening east
  smallTemple(19.5, -28.6, 4.8, 5.4, 6.0, [[0, 1], [-1, 0]]);  // opening north, with a second door west towards the tree
  smallTemple(19.45, -36.0, 4.9, 7.6, 8.0, [[0, -1]]);        // the largest, opening south (narrowed from the west, 27 Dec map)
  // (28 Dec, round 2, Amlan's updated map) the two shrines by the hall on the way from the Rosaghara; the Lakshmi meeting place inside
  // the east outer wall, its white tower showing over the wall from the Bada Danda; and either side of the Simhadwara, outside, two
  // red-ochre buildings opening on to the road, the south one with a small temple on top
  for (const s of window.__hallShrines || []) smallTemple(...s, INNER, MAT.plaster, MAT.paintRoof);
  // (28 Dec, round 3, Amlan's sketch) the Lakshmi meeting place: a room on the first floor, high enough that its east doorway shows
  // over the outer wall from the Bada Danda, under a low, wide pyramid roof with its kalasa; below it a plain storey whose way in
  // faces west, into the outer court
  { const cx = 97.75, cy = -46.1, hx = 2.45, hy = 2.4, F1 = OUTER + 6.9, H1 = 3.3;
    put(MAT.plaster, boxG(2 * hx, F1 - OUTER, 2 * hy, cx, OUTER, -cy));                                       // the ground storey
    put(MAT.black, boxG(0.12, 2.3, 1.3, cx - hx - 0.02, OUTER, -cy)); woodLeaves(cx - hx - 0.08, cy, [-1, 0], 1.3, 2.3, OUTER);   // its west door
    put(MAT.plaster, boxG(2 * hx + 0.3, 0.25, 2 * hy + 0.3, cx, F1 - 0.25, -cy));                             // the floor band between
    const [g] = hollowCell({ cx, cy, hx, hy, base: F1, H: H1, fd: [1, 0], dw: 1.4, dh: 2.2, geos: [boxG(2 * hx, H1, 2 * hy, cx, F1, -cy)] }); put(MAT.plaster, g);   // the room, its door east
    const R = new THREE.ConeGeometry(3.35 * Math.SQRT2, 2.5, 4, 1).rotateY(Math.PI / 4); R.translate(cx, F1 + H1 + 1.25, -cy); put(MAT.plaster, R);
    put(MAT.plaster, boxG(6.9, 0.2, 6.8, cx, F1 + H1 - 0.05, -cy));                                            // the eave
    put(MAT.ochreRed, place(kalasa(0.55), cx, F1 + H1 + 2.4, -cy)); XBLOCK.push([cx - hx - 0.6, cx + hx + 0.3, cy - hy - 0.3, cy + hy + 0.3]); }
  { const SH = 5.6, P = (x0, x1, y0, y1, hh, bb, m) => put(m, boxG(x1 - x0, hh, y1 - y0, (x0 + x1) / 2, bb, -(y0 + y1) / 2));
    for (const [y0, y1, top] of [[9.2, 24.2, false], [-18.7, -9.7, true]]) {
      const dy = y0 < 0 ? -12.8 : 12.8, x0 = 102.2, x1 = 113.3;
      P(x0, x1, y0, y1, SH, 0, MAT.ochreRed); P(x0 - 0.15, x1 + 0.15, y0 - 0.15, y1 + 0.15, 0.45, SH, MAT.plaster);   // the block and its white coping
      put(MAT.black, boxG(0.2, 3.0, 2.6, x1 + 0.02, 0, -dy)); woodLeaves(x1 + 0.13, dy, [1, 0], 2.0, 2.6, 0.02);   // its door on the road
      // (29 Dec, Amlan) no small temple on the south building's roof any more
      XBLOCK.push([x0 - 0.5, x1 + 0.5, y0 - 0.5, y1 + 0.5]); }
  }
  // shade pavilion: a flat roof on four pillars, open on all sides
  const x0 = -18.8, x1 = -9.6, y0 = -26.2, y1 = -17.8, PH = 3.3;
  put(MAT.paving, boxG(x1 - x0, 0.15, y1 - y0, (x0 + x1) / 2, b, -(y0 + y1) / 2));
  for (const [px, py] of [[x0 + 0.4, y0 + 0.4], [x1 - 0.4, y0 + 0.4], [x0 + 0.4, y1 - 0.4], [x1 - 0.4, y1 - 0.4]]) {
    put(MAT.plaster, boxG(0.55, 0.3, 0.55, px, b + 0.15, -py)); put(MAT.plaster, boxG(0.38, PH, 0.38, px, b + 0.15, -py)); }
  put(MAT.plaster, boxG(x1 - x0 + 0.6, 0.22, y1 - y0 + 0.6, (x0 + x1) / 2, b + 0.15 + PH, -(y0 + y1) / 2));
  put(MAT.plaster, boxG(x1 - x0 + 0.8, 0.12, y1 - y0 + 0.8, (x0 + x1) / 2, b + 0.37 + PH, -(y0 + y1) / 2));
  label('Shade', (x0 + x1) / 2, (y0 + y1) / 2, b + PH + 2, 'small'); }
// trees in the outer court
[[-40, 66, 'peepal'], [-8, 45, 'neem'], [-53, -70, 'mango'], [12, -88, 'neem'], [30, -62, 'peepal'], [-8, -60, 'mango'], [42, 52, 'neem'], [88, 38, 'champa'], [-88, -40, 'coconut'], [-88, 60, 'coconut'], [32, -90, 'coconut'], [-45, 92, 'coconut']].forEach(([x, y, sp]) => plant(sp, x, y, outerG(x, y), 0.7 + rand() * 0.25));
plant('banyan', 10, -31, INNER, 0.72);                       // the Kalpa Bata, south of the main temple
// (27 Dec, Amlan's map) more trees round the Ananda Bazar and the Snana Mandapa
[[82.2, 64.4, 'bakul', 0.55], [80.1, 26.4, 'champa', 0.55], [75.9, 13.4, 'bakul', 0.6],   // (29 Dec, Amlan) low trees, not tall palms: the view of the temple from the Bada Danda stays open
  [87.2, 63.3, 'champa', 0.5], [76.2, 29.3, 'champa', 0.5]].forEach(([x, y, sp, k]) => plant(sp, x, y, outerG(x, y), k));
[[-12, 28, 'champa'], [28, -14, 'champa'], [40, 22, 'coconut'], [-50, 40, 'coconut'], [44, -42, 'coconut']].forEach(([x, y, sp]) => plant(sp, x, y, INNER, 0.8));

// outside: Aruna stambha, dome, ring road, Bada Danda, corridor
for (const f of PLAN.outside) {
  if (/Aruna/.test(f.name)) {
    // Aruna stambha (Odisha Review 2006, 2016): a carved chlorite pedestal 7 ft 9 in square and 6 ft high, a sixteen-sided monolithic
    // shaft 25 ft 2 in high and 6 ft 3.5 in round, a lotus capital 2 ft 6 in high (33 ft 8 in in all), then two diminishing square slabs
    // for the figure of Aruna (to come from Amlan); about 20 ft in front of the Simhadwara
    const ax = 123.6, ay = f.y, PS = 7.75 * 0.3048, PH = 6 * 0.3048, SH = (25 + 2 / 12) * 0.3048, R = (6.29 * 0.3048) / (2 * Math.PI), CAP = 2.5 * 0.3048;   // 10 m from the Simhadwara (Amlan, 27 Dec)
    // the base after Amlan's sheet: a low square plinth with processions, stepped square mouldings, a round lotus cushion, lions at the corners
    const ST = SGD.stambha, band = (k, rep) => { const t = jpgTex(ST[k]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, 1); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.01, color: 0x5a5854, roughness: 0.6 }); };
    const FIG = band('figs', 3), SCR = band('scroll', 4), LOT = band('lotus', 8), BLK = MAT.black;
    const sq = (w, h, b, mSide) => { const g = new THREE.BoxGeometry(w, h, w); const m = new THREE.Mesh(g, [mSide, mSide, BLK, BLK, mSide, mSide]); m.position.set(ax, b + h / 2, -ay); m.castShadow = m.receiveShadow = true; scene.add(m); };
    sq(PS + 0.62, 0.24, 0, FIG); sq(PS + 0.36, 0.34, 0.24, FIG);
    // stepped square mouldings: a four-sided lathe turned to face the axes, the profile given as half-widths
    const sqL = (prof, b) => { const g = lathe(prof.map(([hw, y]) => [hw * Math.SQRT2, y]), 4); g.rotateY(Math.PI / 4); g.computeVertexNormals(); put(BLK, place(g, ax, b, -ay)); };
    sqL([[1.33, 0], [1.33, 0.05], [1.22, 0.09], [1.27, 0.17], [1.27, 0.22], [1.15, 0.28], [1.15, 0.32], [1.22, 0.36], [1.22, 0.42], [1.08, 0.48], [1.12, 0.56], [1.12, 0.6], [1.0, 0.66], [1.0, 0.72], [1.04, 0.74], [1.04, 0.78], [0, 0.78]], 0.58);
    for (const [hw, y, h] of [[1.275, 0.58 + 0.17, 0.05], [1.225, 0.58 + 0.37, 0.05], [1.125, 0.58 + 0.56, 0.04]]) { const g = new THREE.BoxGeometry(hw * 2 + 0.01, h, hw * 2 + 0.01); const m = new THREE.Mesh(g, [SCR, SCR, BLK, BLK, SCR, SCR]); m.position.set(ax, y + h / 2, -ay); scene.add(m); }
    const deck = 0.58 + 0.78;
    // the lotus cushion: a swelling ring of petals, a beaded collar where the shaft stands
    const cush = lathe([[0.82, 0], [0.86, 0.05], [0.84, 0.16], [0.74, 0.3], [0.6, 0.38], [0.48, 0.42], [0.42, 0.44], [0, 0.44]], 48);
    const cu = cush.attributes.uv; for (let i = 0; i < cu.count; i++) cu.setY(i, cu.getY(i) * 1.6);
    const cm = new THREE.Mesh(cush, LOT); cm.position.set(ax, deck, -ay); cm.castShadow = true; scene.add(cm);
    put(BLK, place(new THREE.TorusGeometry(0.43, 0.035, 8, 40).rotateX(Math.PI / 2).toNonIndexed(), ax, deck + 0.44, -ay));
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const L = lionMesh(0.42, BLK); L.position.set(ax + sx * 0.82, deck, -(ay + sy * 0.82)); L.rotation.y = Math.atan2(sx, -sy) ; scene.add(L); }
    put(MAT.black, place(new THREE.CylinderGeometry(R * 0.96, R, SH - 0.26, 16, 1).toNonIndexed(), ax, deck + 0.44 + (SH - 0.26) / 2, -ay));   // sixteen sides
    const top = deck + 0.44 + SH - 0.26, lotus = [[R * 0.95, 0], [R * 1.05, 0.06], [R * 1.6, 0.22], [R * 2.1, 0.38], [R * 2.25, 0.46], [R * 1.4, 0.5], [R * 1.25, 0.56], [R * 1.9, 0.66], [R * 1.9, CAP], [0, CAP]];
    put(MAT.black, place(lathe(lotus, 32), ax, top, -ay));                        // the lotus capital
    put(MAT.black, boxG(1.0, 0.22, 1.0, ax, top + CAP, -ay)); put(MAT.black, boxG(0.78, 0.2, 0.78, ax, top + CAP + 0.22, -ay));   // slabs for Aruna
    label('Aruna stambha', ax, ay, top + CAP + 3, 'small'); window.__aruna = [ax, ay];
  } else if (/Dome/.test(f.name)) {
    put(MAT.white, place(new THREE.CylinderGeometry(f.r, f.r, 9, 40).toNonIndexed(), f.x, 4.5, -f.y));
    put(MAT.white, place(new THREE.SphereGeometry(f.r * 0.92, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), f.x, 9, -f.y));
  } else if (f.shape === 'line') {
    if (/Bada/.test(f.name)) label('Bada Danda, to Gundicha', 165, 95, 10, 'main');
  }
}
/* roads (26 Dec): continuous ribbons with mitred joints (no seams), kerbs, paver footpaths and street lights. Bada Danda runs right up
   to the Simhadwara, 55 m wide, plain asphalt as in photos; the Parikrama ring road has a dashed centre line and a footpath outside */
function ribbon(pts, w, y, closed = false) {   // pts in plan [x, y]; returns { geo, edges: [left[], right[]] } with UVs in metres
  const n = pts.length, L = [], R = [], pos = [], uv = []; let along = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let d0 = [p[0] - a[0], p[1] - a[1]], d1 = [b[0] - p[0], b[1] - p[1]]; const l0 = Math.hypot(...d0) || 1, l1 = Math.hypot(...d1) || 1; d0 = [d0[0] / l0, d0[1] / l0]; d1 = [d1[0] / l1, d1[1] / l1];
    if (i === 0) d0 = d1; if (i === n - 1) d1 = d0;
    const t = [d0[0] + d1[0], d0[1] + d1[1]], tl = Math.hypot(...t) || 1, nx = -t[1] / tl, ny = t[0] / tl, m = Math.min(2.5, 1 / Math.max(0.3, (nx * -d1[1] + ny * d1[0])));
    L.push([p[0] + nx * w / 2 * m, p[1] + ny * w / 2 * m]); R.push([p[0] - nx * w / 2 * m, p[1] - ny * w / 2 * m]);
  }
  for (let i = 0; i < n - 1; i++) {
    const s = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), q = [L[i], R[i], L[i + 1], R[i + 1]];
    for (const k of [0, 2, 1, 1, 2, 3]) { pos.push(q[k][0], y, -q[k][1]); uv.push((k % 2 ? w : 0), along + (k > 1 ? s : 0)); }
    along += s;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map(v => v * 0.1), 2)); g.computeVertexNormals();
  return { geo: g, L, R };
}
function kerbAlong(edge, h = 0.16, t = 0.3, mat = MAT.coping) { for (let i = 0; i < edge.length - 1; i++) { const [a, b] = [edge[i], edge[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.2) continue;
  const g = new THREE.BoxGeometry(len + 0.3, h, t).toNonIndexed(); boxUV(g); g.translate(0, h / 2, 0); g.rotateY(Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate((a[0] + b[0]) / 2, 0.06, -(a[1] + b[1]) / 2); put(mat, g, false); } }
const LAMPS = [];
function lampsAlong(edge, every, off = 0) { let acc = every / 2; for (let i = 0; i < edge.length - 1; i++) { const [a, b] = [edge[i], edge[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  while (acc < len) { const t = acc / len; LAMPS.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])]); acc += every; } acc -= len; } }
const BADA_PTS = [[110.5, -2], [124, 6], [155, 64], [180, 129], [319, 429]];   // for keeping the town back
/* road layout as Amlan drew it (26 Dec): Bada Danda opens into a plaza in front of the Simhadwara; the ring road's north arm runs on east
   and meets Bada Danda with rounded corners; a road leaves the plaza eastwards; the ring road's east arm curves round to come in from the
   south at the plaza's south-east corner */
const shapeGeo = (pts, y) => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])))); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.1, uv.getY(i) * 0.1); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
function fillet(K, d1, d2, R, n = 10) {   // the rounded inside corner between two road edges meeting at K, running away along d1 and d2
  const cosT = d1[0] * d2[0] + d1[1] * d2[1], th = Math.acos(Math.max(-1, Math.min(1, cosT))), t = R / Math.tan(th / 2);
  const T1 = [K[0] + d1[0] * t, K[1] + d1[1] * t], T2 = [K[0] + d2[0] * t, K[1] + d2[1] * t], bis = [d1[0] + d2[0], d1[1] + d2[1]], bl = Math.hypot(...bis), h = R / Math.sin(th / 2);
  const C = [K[0] + bis[0] / bl * h, K[1] + bis[1] / bl * h], a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]); let a2 = Math.atan2(T2[1] - C[1], T2[0] - C[0]); let da = a2 - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const arc = []; for (let i = 0; i <= n; i++) { const a = a1 + da * i / n; arc.push([C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R]); }
  return { poly: [K, ...arc], arc };
}
const BD = { W: 58, pts: [[155, 64], [180, 129], [319, 429]] };
{ const r = ribbon(BD.pts, BD.W, 0.09); put(MAT.bada, r.geo, false);
  const G = r.L[0], F = r.R[0];   // where the road meets the plaza
  const plaza = [[111, -15.7], [160.4, -15.7], [168.6, -15.7], [171, -5.5], [178, -5.5], [178, 5.5], [173.7, 5.5], F, G, [111, 14]];
  put(MAT.bada, shapeGeo(plaza, 0.09), false);
  const fp = ribbon(BD.pts, BD.W + 7, 0.07); put(MAT.khondRoad, fp.geo, false);   // stone footpaths along Bada Danda
  kerbAlong(r.L); kerbAlong(r.R); kerbAlong([[173.7, 5.5], F]); kerbAlong([G, [111, 14]]); kerbAlong([[111, -15.7], [160.4, -15.7]]);
  lampsAlong(r.L.map(p => [p[0] - 1.1, p[1]]), 32); lampsAlong(r.R.map(p => [p[0] + 1.1, p[1]]), 32);
  // a row of lamps down the middle, beyond the mural
  { let acc = 0; const C = [[170, 100], [180, 129], [319, 429]]; for (let i = 0; i < C.length - 1; i++) { const [p, q] = [C[i], C[i + 1]], len = Math.hypot(q[0] - p[0], q[1] - p[1]), ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
      for (; acc < len; acc += 36) { const t = acc / len, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; LAMPS.push([x, y, ang], [x, y, ang + Math.PI]); } acc -= len; } }
  // the ring road's north arm, brought on east to meet Bada Danda with rounded corners
  const u = [(F[0] - G[0]) === 0 ? 0 : 0, 0]; const ud = [0.3612, 0.9325], L0 = G;   // direction of Bada Danda's west edge
  const atY = y => [L0[0] + (y - L0[1]) / ud[1] * ud[0], y];
  const top = 119.5 + 4, bot = 119.5 - 4, K1 = atY(top), K2 = atY(bot);
  const f1 = fillet(K1, [-1, 0], ud, 15), f2 = fillet(K2, [-1, 0], [-ud[0], -ud[1]], 12);
  put(MAT.road, shapeGeo(f1.poly, 0.085), false); put(MAT.road, shapeGeo(f2.poly, 0.085), false); kerbAlong(f1.arc); kerbAlong(f2.arc);
  // the road east from the plaza
  const er = ribbon([[172, 0], [420, 0]], 11, 0.088); put(MAT.road, er.geo, false); kerbAlong(er.L.slice()); kerbAlong(er.R.slice());
  const ef = ribbon([[172, 0], [420, 0]], 15, 0.06); put(MAT.paving, ef.geo, false); lampsAlong(er.L.map(p => [p[0], p[1] + 1.2]), 30);
  const f3 = fillet([173.7, 5.5], [1, 0], [0.165, 0.986], 4), f4 = fillet([171, -5.5], [1, 0], [-0.23, -0.973], 4);
  put(MAT.road, shapeGeo(f3.poly, 0.087), false); put(MAT.road, shapeGeo(f4.poly, 0.087), false);
  // the ground between the compound's east side and the new south road: paved
  put(MAT.khondRoad, shapeGeo([[102, -15.7], [160.4, -15.7], [160.8, -24.5], [158.8, -48], [152.5, -68], [138, -91], [113, -111], [102, -114]], 0.035), false);
  BD.plaza = plaza; }
const RING_PTS = (() => { const P = PLAN.outside.find(f => /ring/.test(f.name)).pts, i = P.findIndex(p => p[0] === 45 && p[1] === -129);
  return [[150, 119.5], ...P.slice(0, i + 1), [75, -128], [114, -118], [140.8, -96.5], [156.5, -70], [162.8, -49], [164.8, -24.5], [164.5, -12]]; })();   // the SE arm swung wider round the corner (Figma 289:1191)
{ const RP = RING_PTS, r = ribbon(RP, 8, 0.08); put(MAT.road, r.geo, false);
  kerbAlong(r.L.slice(1, -1)); kerbAlong(r.R.slice(1, -1));
  // footpaths of grey pavers both sides, raised behind the kerbs; on the inner side, a boundary right round the temple: a laterite plinth
  // with an iron railing, open at the gates and where the road joins Bada Danda and the plaza (Amlan, 26 Dec)
  const PAVER = M(0xffffff, slabTex({ M: 2, N: 512, rows: 8, minL: 0.12, maxL: 0.13, base: [172, 164, 154], spread: 0.05, joint: [118, 110, 102], jw: 0.006, wear: 0.012, mott: 0.05, seed: 371 }), { flatShading: false });
  const r3 = ribbon(RP, 8 + 6, 0.2), strip = (A, B, y) => { const pos = [], uv = []; for (let i = 0; i < A.length - 1; i++) { const q = [A[i], B[i], A[i + 1], B[i + 1]];
      for (const k of [0, 1, 2, 2, 1, 3]) { pos.push(q[k][0], y, -q[k][1]); uv.push(q[k][0] * uvScale, q[k][1] * uvScale); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
  put(PAVER, strip(r3.L.slice(1, -1), r.L.slice(1, -1), 0.2), false); put(PAVER, strip(r.R.slice(1, -1), r3.R.slice(1, -1), 0.2), false);
  const GATES = [[15, 151], [-1.5, -135], [-162, 3]], B = r3.L.slice(1, -1);
  for (let i = 0; i < B.length - 1; i++) { const [a, b] = [B[i], B[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 3)), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1], m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
      if (GATES.some(g => Math.hypot(m[0] - g[0], m[1] - g[1]) < 9)) continue;
      const L = len / n, pl = new THREE.BoxGeometry(L + 0.02, 0.6, 0.4).toNonIndexed(); boxUV(pl); pl.translate(0, 0.3, 0); pl.rotateY(ang); pl.translate(m[0], 0.15, -m[1]); put(MAT.plinth, pl);
      const pi = new THREE.BoxGeometry(0.5, 0.78, 0.5).toNonIndexed(); boxUV(pi); pi.translate(0, 0.39, 0); pi.translate(p0[0], 0.15, -p0[1]); put(MAT.plinth, pi);
      const rg = new THREE.PlaneGeometry(L, 0.92), uv = rg.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, uv.getX(j) * L / 2); rg.rotateY(ang); rg.translate(m[0], 0.75 + 0.46, -m[1]); put(MAT.rail, rg, false); } }
  for (let i = 0; i < RP.length - 1; i++) { const [a, b] = [RP[i], RP[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (i === 0) continue;   // no centre line across the junction
    for (let s = 1.5; s < len - 1.5; s += 6) { const t = s / len, g = new THREE.PlaneGeometry(3, 0.15).rotateX(-Math.PI / 2); g.rotateY(ang); g.translate(a[0] + (b[0] - a[0]) * t, 0.095, -(a[1] + (b[1] - a[1]) * t)); put(MAT.white, g, false); } }
  lampsAlong(r.L.slice(1), 30); }
{ const pole = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.4 }), lampM = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0x332a18 });
  const g1 = mergeBufferGeometries([new THREE.CylinderGeometry(0.07, 0.11, 9, 8).translate(0, 4.5, 0).toNonIndexed(), new THREE.BoxGeometry(1.6, 0.08, 0.08).translate(0.75, 8.9, 0).toNonIndexed()]), g2 = new THREE.BoxGeometry(0.5, 0.12, 0.25).translate(1.5, 8.82, 0);
  const a = new THREE.InstancedMesh(g1, pole, LAMPS.length), b = new THREE.InstancedMesh(g2, lampM, LAMPS.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  LAMPS.forEach(([x, y, ang], i) => { q.setFromAxisAngle(up, ang + Math.PI / 2); m4.compose(new THREE.Vector3(x, 0, -y), q, new THREE.Vector3(1, 1, 1)); a.setMatrixAt(i, m4); b.setMatrixAt(i, m4); });
  a.castShadow = true; scene.add(a, b); }
// corridor: pale paving inside the ring road, green landscape strips, trees
const ring = PLAN.outside.find(f => /ring/.test(f.name)).pts;
const inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const corridorPoly = [...ring, [123, 60], [118, 121]];
{ const shape = new THREE.Shape(corridorPoly.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.1, uv.getY(i) * 0.1); g.translate(0, 0.03, 0);
  put(MAT.khondRoad, g, false); }
const distSeg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
const distPoly = (x, y, pts) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, distSeg(x, y, pts[i], pts[i + 1])); return m; };
// Shree Mandira Parikrama, outward from the wall on N, S and W (shreemandiraparikrama.org): 2 m hardscape and a 5 m green terrace
// 0.3 m high (the buffer), the plinth and railing, 10 m Antar Pradakshina in khondalite with sandstone bollards, 14 m landscape
// zone, 8 m Bahya Pradakshina. The east side, the Simhadwara's, is open plaza.
const GATE_AT = { N: 15, S: -1.5, W: 3 };
function bandRect(d0, d1, fn) {   // calls fn(x0, x1, y0, y1, side, along0, along1) for each side's strip at d0..d1 m from the wall, gaps at the gates
  const X0 = W0.x0, X1 = W0.x1, Y0 = W0.y0, Y1 = W0.y1, xe = X1 + d1;
  const strips = [['N', X0 - d1, xe, Y1 + d0, Y1 + d1], ['S', X0 - d1, xe, Y0 - d1, Y0 - d0], ['W', X0 - d1, X0 - d0, Y0 - d0, Y1 + d0]];
  for (const [sd, x0, x1, y0, y1] of strips) {
    const along = sd === 'W' ? [y0, y1] : [x0, x1], g = GATE_AT[sd], cut = [g - 5, g + 5];
    for (const [p, q] of [[along[0], cut[0]], [cut[1], along[1]]]) if (q - p > 0.5) sd === 'W' ? fn(x0, x1, p, q, sd) : fn(p, q, y0, y1, sd);
  }
}
const slab = (mat, x0, x1, y0, y1, h, b = 0, sh = false) => put(mat, boxG(x1 - x0, h, y1 - y0, (x0 + x1) / 2, b, -(y0 + y1) / 2), sh);
bandRect(0, 2, (x0, x1, y0, y1) => slab(MAT.plinth, x0, x1, y0, y1, 0.06));
bandRect(2, 7, (x0, x1, y0, y1, sd) => { slab(MAT.grass, x0, x1, y0, y1, 0.3);
  const L = sd === 'W' ? y1 - y0 : x1 - x0, n = Math.floor(L / 2.2);
  for (let i = 0; i < n; i++) { const k = (i + 0.3 + rand() * 0.4) / n, x = sd === 'W' ? (x0 + x1) / 2 + (rand() - 0.5) * 2.5 : x0 + L * k, y = sd === 'W' ? y0 + L * k : (y0 + y1) / 2 + (rand() - 0.5) * 2.5; SHRUBS.push([x, y, 0.3, 0.7 + rand() * 0.6]); } });
// the plinth with its railing, on the outer edge of the green terrace
bandRect(7, 7.45, (x0, x1, y0, y1, sd) => {
  slab(MAT.plinth, x0, x1, y0, y1, 0.6, 0, true);
  const L = sd === 'W' ? y1 - y0 : x1 - x0, n = Math.max(1, Math.round(L / 3));
  for (let i = 0; i <= n; i++) { const k = i / n, x = sd === 'W' ? (x0 + x1) / 2 : x0 + L * k, y = sd === 'W' ? y0 + L * k : (y0 + y1) / 2; put(MAT.plinth, boxG(0.55, 0.78, 0.55, x, 0, -y)); }
  const g = new THREE.PlaneGeometry(L, 0.92); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 2);
  if (sd === 'W') g.rotateY(Math.PI / 2); g.translate((x0 + x1) / 2, 0.6 + 0.46, -(y0 + y1) / 2); put(MAT.rail, g, false);
});
// bollards along the outer edge of the Antar Pradakshina
bandRect(16.6, 17, (x0, x1, y0, y1, sd) => { const L = sd === 'W' ? y1 - y0 : x1 - x0, n = Math.floor(L / 6);
  for (let i = 0; i <= n; i++) { const k = i / n, x = sd === 'W' ? (x0 + x1) / 2 : x0 + L * k, y = sd === 'W' ? y0 + L * k : (y0 + y1) / 2; BOLLARDS.push([x, y]); } });
// landscape zone: lawn with trees, kept clear of the ring road
bandRect(17, 31, (x0, x1, y0, y1) => {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 6)), ny = Math.max(1, Math.ceil((y1 - y0) / 6));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a0 = x0 + (x1 - x0) * i / nx, a1 = x0 + (x1 - x0) * (i + 1) / nx, b0 = y0 + (y1 - y0) * j / ny, b1 = y0 + (y1 - y0) * (j + 1) / ny;
    const cx = (a0 + a1) / 2, cy = (b0 + b1) / 2; if (inPoly(cx, cy, corridorPoly) && distPoly(cx, cy, ring) > 6 && distPoly(cx, cy, RING_PTS) > 8) slab(MAT.grass, a0, a1, b0, b1, 0.08); }
});
// the 14 m landscape zone, planted (2024) with neem, bakul, golden and kath champa, kadamba, chhatiana and nageswar, a few coconuts
const LANDSCAPE = ['neem', 'bakul', 'goldchampa', 'champa', 'kadamba', 'chathiana', 'nageswar', 'neem', 'bakul', 'coconut', 'champa', 'mango'];
for (let i = 0; i < 1500; i++) {
  const x = -150 + rand() * 260, y = -130 + rand() * 280;
  const out = Math.max(W0.x0 - x, x - W0.x1, W0.y0 - y, y - W0.y1);
  if (out < 19 || out > 29.5 || x > W0.x1 || !inPoly(x, y, corridorPoly) || distPoly(x, y, ring) < 8 || distPoly(x, y, RING_PTS) < 9) continue;
  if (rand() < 0.5) { const r2 = rand(); plant(LANDSCAPE[Math.floor(r2 * LANDSCAPE.length)], x, y, 0, 0.6 + rand() * 0.45); }
}
// shrubs on the green terrace: lumpy leaf clumps; bollards: dressed sandstone posts with a base and a cap
{ let g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('uv').deleteAttribute('normal')); const p = g.attributes.position, nf = tileNoise(901, 4);
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 0.78 + 0.45 * nf(v.x * 0.5 + 0.5, v.z * 0.5 + 0.5); p.setXYZ(i, v.x * k, Math.max(v.y * k, -0.2), v.z * k); }
  g.computeVertexNormals(); g.translate(0, 0.45, 0);
  const sm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const im = new THREE.InstancedMesh(g, sm, SHRUBS.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  SHRUBS.forEach(([x, y, b, s], i) => { s *= 0.55; q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28); m4.compose(new THREE.Vector3(x, b, -y), q, new THREE.Vector3(s * (0.8 + rand() * 0.5), s * (0.8 + rand() * 0.4), s * (0.8 + rand() * 0.5)));
    im.setMatrixAt(i, m4); im.setColorAt(i, c.setHSL(0.25 + rand() * 0.05, 0.5, 0.2 + rand() * 0.08).convertSRGBToLinear()); });
  im.castShadow = im.receiveShadow = true; scene.add(im);
  // (28 Dec, Amlan: "just green blobs") the lump stays, smaller and darker, as the shaded heart of each bush; leaf sprays round it give the outline
  im.instanceColor && im.instanceColor.array.forEach((v, i, A) => { A[i] = v * 0.55; });
  buildShrubs(SHRUBS.map(([x, y, b, s]) => [x, y, b, s * 1.55])); }
for (const [x, y] of BOLLARDS) {
  put(MAT.bollard, boxG(0.42, 0.14, 0.42, x, 0, -y)); put(MAT.bollard, boxG(0.3, 0.72, 0.3, x, 0.14, -y));
  put(MAT.bollard, boxG(0.36, 0.08, 0.36, x, 0.86, -y)); put(MAT.bollard, place(new THREE.ConeGeometry(0.2, 0.16, 4, 1).toNonIndexed().rotateY(Math.PI / 4), x, 1.02, -y));
}
for (let i = 0; i < ring.length - 1; i++) { // avenue of ashoka and neem just inside the ring road
  const [a, b] = [ring[i], ring[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let t = 0; t < L; t += 9) { const px = a[0] + (b[0] - a[0]) * t / L, py = a[1] + (b[1] - a[1]) * t / L, k = 7 / Math.hypot(px, py), x = px - px * k, y = py - py * k;
    if (inPoly(x, y, corridorPoly) && x < W0.x1 + 5 && distPoly(x, y, RING_PTS) > 8) plant(['ashoka', 'neem', 'ashoka', 'bakul'][i % 4], x, y, 0, 0.7 + rand() * 0.25); }
}
/* ---------- the town ---------- */
const BADA = BADA_PTS;
const LINEUP = /lineup/.test(location.search);
const town = [];
for (let gx = -620; gx < 620; gx += 12) for (let gy = -880; gy < 620; gy += 12) {
  const x = gx + rand() * 3, y = gy + rand() * 3;
  if (inPoly(x, y, corridorPoly) || distPoly(x, y, ring) < 12 || distPoly(x, y, BADA) < 34) continue;
  if (x > 100 && x < 180 && y > -60 && y < 140) continue; // forecourt and chariot yard
  if (distPoly(x, y, RING_PTS) < 12 || Math.abs(y) < 14 && x > 165 && x < 430 || inPoly(x, y, [[100, -12], [178, -12], [176, -48], [169, -72], [150, -103], [118, -126], [75, -136], [40, -137], [40, -110], [100, -110]])) continue;   // the new road layout
  const r = Math.hypot(x, y); if (r > 700) continue;
  if (LINEUP && x > 170 && x < 400 && y > -120 && y < 120) continue;
  if (rand() < 0.27) { // a gap between houses: usually a tree, often a coconut palm
    if (rand() < (MOBILE ? 0.45 : 0.9)) { const r2 = rand(), sea = y < -600; plant(sea ? (r2 < 0.75 ? 'coconut' : 'neem') : r2 < 0.4 ? 'coconut' : r2 < 0.58 ? 'neem' : r2 < 0.76 ? 'mango' : r2 < 0.84 ? 'peepal' : r2 < 0.88 ? 'banyan' : r2 < 0.94 ? 'ashoka' : 'champa', x, y, 0, 0.55 + rand() * 0.5); }
    continue;
  }
  const fl = 1 + Math.floor(rand() * rand() * 4.2), w = 8 + rand() * 4, d = 8 + rand() * 4;
  // the first row along Bada Danda and along the ring road round the temple must be chandan (sandalwood); they turn to face the road
  const dB = distPoly(x, y, BADA), dR = distPoly(x, y, ring), front = dB < 50 || dR < 28;
  let rot = (rand() - 0.5) * 0.08;
  if (front) { const P = dB < 50 ? BADA : ring; let best = 1e9, ang = 0; for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), dd = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (dd < best) { best = dd; ang = Math.atan2(dy, dx); } } rot = ang; }
  town.push([x, y, w, d, fl * 3.1 + 0.8, front, rot]);
}
const PASTEL = ['#e9dcc2', '#e3b9b0', '#efd38a', '#b9d2e0', '#f1ede4', '#dca9bd', '#bdb7aa', '#e6cfa2', '#9fc3d8', '#eaa982', '#f4ecd8', '#c8dcb4', '#a9a49a', '#d9c7e0', '#f0c9a0', '#cfe3d6'].map(c => new THREE.Color(c));
{
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); g.translate(0, 0.5, 0);
  // façade texture: the plaster photo with two windows per 6 m bay and a slab line per 3.1 m floor (left half); plain plaster for roofs (right half)
  const fc = document.createElement('canvas'); fc.width = 1024; fc.height = 512; const fx = fc.getContext('2d'); fx.fillStyle = '#eeeae2'; fx.fillRect(0, 0, 1024, 512);
  const ftex = new THREE.CanvasTexture(fc); ftex.encoding = THREE.sRGBEncoding; ftex.anisotropy = 8;
  { const img = TX.lime.image;
    fx.drawImage(img, 0, 0, 512, 512); fx.drawImage(img, 512, 0, 512, 512);
    const stain = fx.createLinearGradient(0, 0, 0, 512); stain.addColorStop(0, 'rgba(90,80,70,0.10)'); stain.addColorStop(0.15, 'rgba(90,80,70,0)'); stain.addColorStop(0.9, 'rgba(70,60,50,0)'); stain.addColorStop(1, 'rgba(70,60,50,0.18)');
    fx.fillStyle = stain; fx.fillRect(0, 0, 512, 512);
    for (const cx of [128, 384]) {
      fx.fillStyle = 'rgba(60,52,44,0.55)'; fx.fillRect(cx - 62, 70, 124, 6); fx.fillRect(cx - 60, 316, 120, 8);   // sunshade and sill
      fx.fillStyle = '#f6f2ea'; fx.fillRect(cx - 58, 82, 116, 232);                                                    // frame
      fx.fillStyle = '#2c2b2e'; fx.fillRect(cx - 50, 90, 100, 218);                                                    // glass, dark
      fx.fillStyle = 'rgba(150,170,180,0.35)'; fx.fillRect(cx - 50, 90, 46, 218);                                      // a lighter pane
      fx.fillStyle = '#f6f2ea'; fx.fillRect(cx - 3, 90, 6, 218); fx.fillRect(cx - 50, 180, 100, 5);                    // mullion and transom
      fx.strokeStyle = 'rgba(40,38,40,0.8)'; fx.lineWidth = 3; for (let gx = cx - 46; gx < cx + 50; gx += 14) { fx.beginPath(); fx.moveTo(gx, 92); fx.lineTo(gx, 306); fx.stroke(); }   // grille
      fx.fillStyle = 'rgba(80,60,40,0.18)'; fx.fillRect(cx - 52, 324, 104, 60);                                       // rain streak under the sill
    }
    fx.fillStyle = 'rgba(70,62,54,0.45)'; fx.fillRect(0, 496, 512, 16);                                                // floor slab line
    ftex.needsUpdate = true;
  }
  const tmat = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true, map: ftex });
  tmat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTP; varying vec3 vTN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTP = ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz; vTN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTP; varying vec3 vTN;')
      .replace('#include <map_fragment>', `
        vec3 an = abs( vTN ); vec2 raw; float half_;
        if ( an.y > 0.5 ) { raw = vTP.xz / vec2( 6.0, 6.0 ); half_ = 0.5; }
        else { float h = an.x > 0.5 ? vTP.z : vTP.x; raw = vec2( h / 6.0 + fract( ( vTP.x + vTP.z ) * 0.0137 ), vTP.y / 3.1 ); half_ = 0.0; }
        vec2 fuv = vec2( half_ + fract( raw.x ) * 0.5, fract( raw.y ) );
        vec4 sampledDiffuseColor = textureGrad( map, fuv, dFdx( raw ) * vec2( 0.5, 1.0 ), dFdy( raw ) * vec2( 0.5, 1.0 ) );
        diffuseColor *= sampledDiffuseColor;`);
  };
  const im = new THREE.InstancedMesh(g, tmat, town.length);
  const tank = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 0.7, 1.4, 10).translate(0, 0.7, 0), new THREE.MeshStandardMaterial({ color: 0x1d1d1d, roughness: 0.6 }), town.length);
  const m4 = new THREE.Matrix4(); let nt = 0;
  const CHANDAN = ['#f3c6a5', '#f0c09c', '#f5cdb0', '#eebb95'].map(c => new THREE.Color(c));   // light peach, white borders (2026)
  town.forEach(([x, y, w, d, h, front, rot], i) => {
    m4.compose(new THREE.Vector3(x, 0, -y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(w, h, d));
    im.setMatrixAt(i, m4); im.setColorAt(i, front ? CHANDAN[Math.floor(rand() * 4)] : PASTEL[Math.floor(rand() * PASTEL.length)]);
    if (rand() < 0.35) { m4.makeTranslation(x + (rand() - 0.5) * w * 0.6, h, -y + (rand() - 0.5) * d * 0.6); tank.setMatrixAt(nt++, m4); }
  });
  tank.count = nt; im.castShadow = im.receiveShadow = true; tank.castShadow = true; scene.add(im, tank);
}
// beach and sea to the south
{ const s = new THREE.Mesh(new THREE.PlaneGeometry(6000, 120, 150, 2).rotateX(-Math.PI / 2), M(0xe8dcc0, T.sand, { flatShading: false })); s.position.set(0, 0.05, 950); s.receiveShadow = true; scene.add(s);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(8000, 3000, 160, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3d7d93, roughness: 0.12, metalness: 0.1 })); sea.position.set(0, 0.1, 2510); scene.add(sea); }

// vegetation: real leaves inside the walls and the corridor, cards beyond
for (const p of PLANTS) p.near = MOBILE ? (p.x > W1.x0 && p.x < W1.x1 && p.y > W1.y0 && p.y < W1.y1) : (p.x > W0.x0 - 3 && p.x < W0.x1 + 3 && p.y > W0.y0 - 3 && p.y < W0.y1 + 3) || inPoly(p.x, p.y, corridorPoly);
window.__trees = buildTrees();

__PEOPLE__
// split triangles longer than 25 m so that long flat pieces (roads, paving) follow the earth's bend
function tessellate(g, maxE = 25) {
  const names = Object.keys(g.attributes), A = names.map(n => g.attributes[n]), out = names.map(() => []);
  const P = g.attributes.position, v = i => [P.getX(i), P.getY(i), P.getZ(i)], d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2;
  let big = false; for (let t = 0; t < P.count && !big; t += 3) { const a = v(t), b = v(t + 1), c = v(t + 2); if (Math.max(d2(a, b), d2(b, c), d2(c, a)) > maxE * maxE) big = true; }
  if (!big) return g;
  const vals = i => A.map(at => { const r = []; for (let k = 0; k < at.itemSize; k++) r.push(at.array[i * at.itemSize + k]); return r; });
  const mid = (p, q) => p.map((pa, j) => pa.map((x, k) => (x + q[j][k]) / 2));
  const emit = tri => tri.forEach(vx => vx.forEach((arr, j) => out[j].push(...arr)));
  const split = (tri, depth) => {
    const pa = tri.map(x => x[0]), e = [d2(pa[0], pa[1]), d2(pa[1], pa[2]), d2(pa[2], pa[0])], m = Math.max(...e);
    if (m <= maxE * maxE || depth > 12) { emit(tri); return; }
    const k = e.indexOf(m), i0 = k, i1 = (k + 1) % 3, i2 = (k + 2) % 3, M = mid(tri[i0], tri[i1]);
    split([tri[i0], M, tri[i2]], depth + 1); split([M, tri[i1], tri[i2]], depth + 1);
  };
  for (let t = 0; t < P.count; t += 3) split([vals(t), vals(t + 1), vals(t + 2)], 0);
  const n = new THREE.BufferGeometry(); names.forEach((nm, j) => n.setAttribute(nm, new THREE.Float32BufferAttribute(out[j], A[j].itemSize))); return n;
}
// merge buckets
for (const { mat, gs, sh } of buckets.values()) {
  const g = mergeBufferGeometries(gs.map(g => { const n = g.index ? g.toNonIndexed() : g; if (!n.attributes.uv) n.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); if (!n.attributes.normal) n.computeVertexNormals(); return tessellate(n); }));
  const m = new THREE.Mesh(g, mat); m.castShadow = sh; m.receiveShadow = true; scene.add(m);
  if (mat.userData.idol) markDeity(m);   // the small idols in the shrine cells
}

/* ---------- sky and light: a painted sky dome with drifting cloud, golden haze, and sun rays drawn in a screen pass ---------- */
const SKY_VS = `varying vec3 vDir; void main() { vDir = normalize( position ); vec4 p = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }`;
const SKY_FS = `
varying vec3 vDir; uniform vec3 uSun, uHorizon, uZenith, uSunCol, uCloudLit, uCloudDark, uGround; uniform float uCover, uTime, uPow;
float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float fbm( vec2 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 6; i++ ) { s += a * vn( p ); p = p * 2.03 + vec2( 17.1, 9.2 ); a *= 0.5; } return s; }
void main() {
  vec3 d = normalize( vDir ); float y = d.y, sd = max( dot( d, uSun ), 0.0 );
  vec3 col = mix( uHorizon, uZenith, pow( clamp( y, 0.0, 1.0 ), uPow ) );
  col += uSunCol * ( 0.12 * pow( sd, 6.0 ) + 0.22 * pow( sd, 80.0 ) + 0.35 * pow( sd, 900.0 ) );                // a soft glow round the sun
  col = mix( col, uSunCol * 5.0, smoothstep( 0.99982, 0.99989, sd ) );                      // a round disc with a clean edge, as at Konark; drawn before the clouds
  if ( y > 0.0 ) {
    // a high layer overhead
    vec2 uv = d.xz / ( y + 0.08 ) * 1.6 + vec2( uTime * 0.004, 0.0 );
    float n = fbm( uv ), n2 = fbm( uv + uSun.xz * 0.25 );
    float c = smoothstep( 1.0 - uCover, 1.25 - uCover, n ) * smoothstep( 0.0, 0.18, y );
    // a low bank of streaky cloud along the horizon, thickest round the sun, which breaks the sun up into shafts
    // (29 Dec, Amlan: a seam in the sky) the bank wraps round the horizon: two samples a full turn apart, cross-faded, so it meets itself
    float az = atan( d.x, d.z ), tw = ( az + 3.14159265 ) / 6.2831853, LW = 6.2831853 * 7.0;
    float nb = mix( fbm( vec2( tw * LW + uTime * 0.002, y * 46.0 ) ), fbm( vec2( ( tw - 1.0 ) * LW + uTime * 0.002, y * 46.0 ) ), tw ), band = smoothstep( 0.015, 0.07, y ) * ( 1.0 - smoothstep( 0.22, 0.42, y ) );
    float cl = smoothstep( 0.42 - 0.12 * pow( sd, 3.0 ), 0.66, nb ) * band;
    float lit = clamp( 0.55 + ( n - n2 ) * 5.0 + ( 1.0 - y ) * 0.2, 0.0, 1.0 );
    float cAll = max( c, cl );
    vec3 cc = mix( uCloudDark, uCloudLit, mix( lit, 0.35, cl ) );
    cc += uSunCol * ( pow( sd, 12.0 ) * 0.5 + pow( sd, 200.0 ) * 0.6 ) * ( 1.0 - cAll ) * 2.0;   // bright rims where cloud thins in front of the sun
    col = mix( col, cc, cAll * 0.95 );
    col = mix( col, uSunCol * 5.0 + vec3( 0.4, 0.3, 0.15 ), smoothstep( 0.99982, 0.99989, sd ) * 0.92 );   // the disc shows through the haze
  } else col = mix( uHorizon, uGround, clamp( - y * 6.0, 0.0, 1.0 ) );
  gl_FragColor = vec4( col, 0.0 );   // alpha 0 marks open sky for the ray pass
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  // (29 Dec) tone mapping is switched on for these only in a headset, which draws the sky straight to its screens: three of this
  // version tone-maps into the page's own buffers too, and doing it there twice took the evening glow off the sky
}`;
const skyMat = new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: LITE,
  uniforms: { uSun: { value: new THREE.Vector3() }, uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() },
    uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uCover: { value: 0.5 }, uTime: { value: 0 }, uPow: { value: 0.55 } } });
const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 48, 24), skyMat); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 1024 : 4096, MOBILE ? 1024 : 4096); Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 230, bottom: -230, near: 10, far: 1600 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6; scene.add(sun, sun.target);   // (28 Dec) normalBias 0.12 made the ground shadow itself, back to 0.6; the sanctum has its own shadow shell
const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x9a7a5a, 0.6); scene.add(hemi);
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
{ const s = new THREE.Scene(); s.background = new THREE.Color(0x000000); window.__envDark = pmrem.fromScene(s); }   // the sanctum's black sky, ready before it is needed
// colours are linear; the screen pass tone-maps them. fogD: haze density; rays: strength of the sun shafts; warm: colour grade
const LIGHTS = {
  // grade: tint, saturation, contrast curve, vignette, shadow lift; sky.pow: how quickly the horizon colour gives way to the zenith's
  sunrise: { el: 9, az: 98, sun: 0xffc04c, si: 5.2, hemi: [0x8fa8d4, 0x4a4438, 0.6], fog: 0xb4c2cf, fogD: 0.0007, exp: 0.56, rays: 0.22,
    grade: { tint: [1.0, 1.0, 0.95], sat: 1.05, curve: 0.18, vig: 0.22, lift: [0.0, 0.004, 0.01] },
    sky: { hor: 0xd8d4b8, zen: 0x3a68a8, sunC: 0xffd890, lit: 0xfff0d2, dark: 0x8494aa, cover: 0.45, pow: 0.3 } },
  midday: { el: 62, az: 160, sun: 0xffe6a0, si: 5.0, hemi: [0x8fb0e0, 0x7a6a4c, 0.78], fog: 0xa8c2dc, fogD: 0.0005, exp: 0.46, rays: 0.2,
    grade: { tint: [1.05, 1.02, 0.9], sat: 1.15, curve: 0.25, vig: 0.12, lift: [0, 0, 0] },
    sky: { hor: 0x9fc0e0, zen: 0x2458b0, sunC: 0xfff4d6, lit: 0xffffff, dark: 0xb8c4d4, cover: 0.32, pow: 0.3 } },
  evening: { el: 8, az: 269, sun: 0xff9a40, si: 5.6, hemi: [0x8a8aa6, 0x4a3a2c, 0.58], fog: 0xc8955a, fogD: 0.001, exp: 0.5, rays: 0.25,
    grade: { tint: [1.06, 1.0, 0.86], sat: 0.95, curve: 0.2, vig: 0.28, lift: [0.004, 0.002, 0.0] },
    sky: { hor: 0xc8955a, zen: 0x3c4450, sunC: 0xffa850, lit: 0xffcf8e, dark: 0x6e5a48, cover: 0.55, pow: 0.55 } },
};
let LIGHT = LIGHTS.evening;
const sunDir = new THREE.Vector3();
function setLight(k) {
  const L = LIGHT = LIGHTS[k], u = skyMat.uniforms;
  // az measured from north towards east, in the temple frame
  const el = THREE.MathUtils.degToRad(L.el), az = THREE.MathUtils.degToRad(L.az);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  u.uSun.value.copy(sunDir); u.uHorizon.value.set(L.sky.hor); u.uZenith.value.set(L.sky.zen); u.uSunCol.value.set(L.sky.sunC);
  u.uCloudLit.value.set(L.sky.lit); u.uCloudDark.value.set(L.sky.dark); u.uGround.value.set(L.fog); u.uCover.value = L.sky.cover; u.uPow.value = L.sky.pow;
  sun.position.copy(sunDir).multiplyScalar(700); sun.color.set(L.sun); sun.intensity = L.si * 1.18;
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2] * 0.72;   // (29 Dec, Amlan) a little more sun and less sky fill: shadows read, gently
  scene.fog = new THREE.FogExp2(L.fog, L.fogD); renderer.toneMappingExposure = L.exp;
  const sk = new THREE.Scene(), s2 = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat); sk.add(s2);
  if (envRT) envRT.dispose(); envRT = pmrem.fromScene(sk); scene.environment = envRT.texture;
  for (const m of Object.values(MAT)) if (m.envMapIntensity !== undefined) m.envMapIntensity = k === 'midday' ? 0.45 : 0.32;
  if (typeof HALL_FILL !== 'undefined' && HALL_FILL) HALL_FILL.value.set({ midday: 0x8a8274, sunrise: 0x7a6a58, evening: 0x6a5642 }[k] ?? 0x8a8274);   // light bounced into the halls
  renderer.shadowMap.needsUpdate = true;
  document.querySelectorAll('[data-light]').forEach(b => b.classList.toggle('on', b.dataset.light === k));
}

/* ---------- screen pass: sun shafts by radial blur of the open sky round the sun, then tone mapping and a warm grade ---------- */
const POST = (() => {
  const W = () => Math.floor(innerWidth * renderer.getPixelRatio()), H = () => Math.floor(innerHeight * renderer.getPixelRatio());
  // high-precision buffers where the device can draw into them; plain 8-bit otherwise (some older phones), so the page never goes blank
  const hf = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  const TYPE = hf ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const main = new THREE.WebGLRenderTarget(W(), H(), { type: TYPE, samples: renderer.capabilities.isWebGL2 ? (MOBILE ? 2 : 4) : 0 });
  main.depthTexture = new THREE.DepthTexture(W(), H()); main.depthTexture.type = THREE.UnsignedIntType;
  // (28 Dec, realism round 1) ambient occlusion from the depth buffer, at half size: corners, joints and the foot of every wall and object
  // darken as they do in life, so things sit on the ground instead of floating. The depth is logarithmic: z = 2^(d log2(far+1)) - 1.
  const aoT = () => new THREE.WebGLRenderTarget(Math.ceil(W() / 2), Math.ceil(H() / 2), { type: THREE.UnsignedByteType, depthBuffer: false });
  const ao1 = aoT(), ao2 = aoT(), aoM = aoT();
  // the deities are left as they were: a mask of their visible pixels (tested against the scene's depth) switches the occlusion off there
  const idolMask = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { tDepth: { value: main.depthTexture }, uLogF: { value: 1 }, uRes: { value: new THREE.Vector2() } },
    vertexShader: `varying float vZ; void main() { vec4 p = vec4( position, 1.0 );
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      vec4 mv = modelViewMatrix * p; vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vZ; uniform sampler2D tDepth; uniform float uLogF; uniform vec2 uRes;
      void main() { float d = texture2D( tDepth, gl_FragCoord.xy / uRes ).x, z = d >= 0.99999 ? 1e6 : exp2( d * uLogF ) - 1.0;
        if ( vZ > z * 1.01 + 0.03 ) discard; gl_FragColor = vec4( 1.0 ); }` });
  const half = () => new THREE.WebGLRenderTarget(Math.ceil(W() / 2), Math.ceil(H() / 2), { type: TYPE });
  const ra = half(), rb = half();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(quad);
  const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
  const sh = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const mask = sh(`varying vec2 vUv; uniform sampler2D tMain; uniform vec2 uSun; uniform float uAsp;
    void main() { vec4 c = texture2D( tMain, vUv ); vec2 d = ( vUv - uSun ) * vec2( uAsp, 1.0 ); float w = exp( - dot( d, d ) * 3.0 );
      gl_FragColor = vec4( min( max( c.rgb - vec3( 0.65 ), 0.0 ), vec3( 6.0 ) ) * ( 1.0 - c.a ) * w, 1.0 ); }`, { tMain: { value: main.texture }, uSun: { value: new THREE.Vector2() }, uAsp: { value: 1 } });
  const blur = sh(`varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uSun; uniform float uLen;
    void main() { vec2 st = ( uSun - vUv ) * uLen / 40.0; vec2 p = vUv; vec3 s = vec3( 0.0 ); float wt = 1.0, tot = 0.0;
      for ( int i = 0; i < 40; i++ ) { s += texture2D( tIn, p ).rgb * wt; tot += wt; wt *= 0.965; p += st; } gl_FragColor = vec4( s / tot, 1.0 ); }`,
    { tIn: { value: null }, uSun: { value: new THREE.Vector2() }, uLen: { value: 1 } });
  const DEPTH = `uniform sampler2D tDepth; uniform float uLogF; uniform vec4 uProj;
    float lz( vec2 uv ) { float d = texture2D( tDepth, uv ).x; return d >= 0.99999 ? 1e6 : exp2( d * uLogF ) - 1.0; }
    vec3 vpos( vec2 uv, float z ) { vec2 n = uv * 2.0 - 1.0; return vec3( ( n.x + uProj.z ) / uProj.x * z, ( n.y + uProj.w ) / uProj.y * z, -z ); }`;
  const aoU = () => ({ tDepth: { value: main.depthTexture }, uLogF: { value: 1 }, uProj: { value: new THREE.Vector4() }, uPx: { value: new THREE.Vector2() }, uR: { value: 0.9 } });
  const aoPass = sh(`varying vec2 vUv; uniform vec2 uPx; uniform float uR; ${DEPTH}
    void main() {
      float z = lz( vUv ); if ( z > 5e5 ) { gl_FragColor = vec4( 1.0 ); return; }
      vec3 p = vpos( vUv, z ), px = vpos( vUv + vec2( uPx.x, 0.0 ), lz( vUv + vec2( uPx.x, 0.0 ) ) ), py = vpos( vUv + vec2( 0.0, uPx.y ), lz( vUv + vec2( 0.0, uPx.y ) ) );
      vec3 mx = vpos( vUv - vec2( uPx.x, 0.0 ), lz( vUv - vec2( uPx.x, 0.0 ) ) ), my = vpos( vUv - vec2( 0.0, uPx.y ), lz( vUv - vec2( 0.0, uPx.y ) ) );
      vec3 dx = abs( px.z - p.z ) < abs( mx.z - p.z ) ? px - p : p - mx, dy = abs( py.z - p.z ) < abs( my.z - p.z ) ? py - p : p - my;
      vec3 n = normalize( cross( dx, dy ) );
      float rpx = clamp( uR * uProj.y / z * 0.5, 2.0 * uPx.y, 0.09 );   // the world radius on screen, in uv
      float rot = fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) * 6.2832, occ = 0.0;
      for ( int i = 0; i < 12; i++ ) {
        float t = ( float( i ) + 0.5 ) / 12.0, a = rot + float( i ) * 2.39996;
        vec2 suv = vUv + vec2( cos( a ), sin( a ) ) * rpx * t * vec2( uPx.x / uPx.y, 1.0 );
        float sz = lz( suv ); if ( sz > 5e5 ) continue;
        vec3 v = vpos( suv, sz ) - p; float vv = dot( v, v ), dn = dot( v, n );
        occ += max( dn - 0.002 * z - 0.01, 0.0 ) / ( vv + 0.02 ) * max( 0.0, 1.0 - vv / ( uR * uR * 4.0 ) );
      }
      float ao = pow( clamp( 1.0 - occ * 0.55, 0.0, 1.0 ), 1.6 );
      gl_FragColor = vec4( vec3( ao ), 1.0 ); }`, aoU());
  const aoBlur = sh(`varying vec2 vUv; uniform sampler2D tAO; uniform vec2 uDir; ${DEPTH}
    void main() { float z = lz( vUv ), s = 0.0, w = 0.0;
      for ( int i = -4; i <= 4; i++ ) { vec2 uv = vUv + uDir * float( i ); float k = exp( - float( i * i ) / 8.0 ) * exp( - abs( lz( uv ) - z ) / ( 0.04 * z + 0.05 ) * 2.0 );
        s += texture2D( tAO, uv ).r * k; w += k; }
      gl_FragColor = vec4( vec3( s / max( w, 1e-4 ) ), 1.0 ); }`, { ...aoU(), tAO: { value: null }, uDir: { value: new THREE.Vector2() } });
  const comp = sh(`varying vec2 vUv; uniform sampler2D tMain, tRays, tAO, tAOM; uniform float uAO, uAODbg; uniform float uRays, uExp, uSat, uCurve, uVig, uMB, uAsp; uniform vec3 uTint, uTintG, uLift;
    vec3 RRTAndODTFit( vec3 v ) { vec3 a = v * ( v + 0.0245786 ) - 0.000090537; vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081; return a / b; }
    vec3 aces( vec3 c ) { const mat3 i = mat3( 0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777 );
      const mat3 o = mat3( 1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602 ); c = i * c; c = RRTAndODTFit( c ); return clamp( o * c, 0.0, 1.0 ); }
    vec3 toSRGB( vec3 c ) { return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) ); }
    void main() {
      // (29 Dec, Amlan) while you move, the edges of the view blur outward from the centre, the centre stays sharp
      vec3 m0 = texture2D( tMain, vUv ).rgb;
      if ( uMB > 0.002 ) { vec2 d = vUv - 0.5; float r = length( d * vec2( uAsp, 1.0 ) ), k = smoothstep( 0.18, 0.62, r ) * uMB;
        if ( k > 0.002 ) { vec3 s = m0; for ( int i = 1; i < 10; i++ ) s += texture2D( tMain, vUv - d * k * 0.075 * float( i ) / 9.0 ).rgb; m0 = s / 10.0; } }
      vec3 c = m0 * mix( 1.0, texture2D( tAO, vUv ).r, uAO * ( 1.0 - texture2D( tAOM, vUv ).r ) ) + texture2D( tRays, vUv ).rgb * uTint * uRays;
      c = aces( c * uExp / 0.6 );
      if ( uAODbg > 0.5 ) c = vec3( texture2D( tAO, vUv ).r );
      if ( uAODbg > 1.5 ) c = vec3( texture2D( tAOM, vUv ).r );
      float l = dot( c, vec3( 0.299, 0.587, 0.114 ) );
      c = clamp( mix( vec3( l ), c, uSat ) * uTintG + uLift, 0.0, 1.0 ); c = mix( c, c * c * ( 3.0 - 2.0 * c ), uCurve );   // tint, saturation, lift, gentle contrast
      vec2 v = vUv - 0.5; c *= 1.0 - dot( v, v ) * uVig;   // soft vignette
      gl_FragColor = vec4( toSRGB( c ), 1.0 ); }`,
    { tMain: { value: main.texture }, tRays: { value: ra.texture }, tAO: { value: ao2.texture }, tAOM: { value: aoM.texture }, uAO: { value: 0.45 }, uAODbg: { value: 0 }, uRays: { value: 1 }, uExp: { value: 0.6 }, uSat: { value: 1 }, uCurve: { value: 0 }, uVig: { value: 0 }, uMB: { value: 0 }, uAsp: { value: 1 }, uTint: { value: new THREE.Color() }, uTintG: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3() } });
  const sp = new THREE.Vector3(), fw = new THREE.Vector3();
  function render() {
    sky.position.copy(camera.position); skyMat.uniforms.uTime.value = performance.now() / 1000;
    renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
    { // ambient occlusion: occlusion at half size, then a depth-aware blur across and down
      const P = camera.projectionMatrix.elements, lf = Math.log2(camera.far + 1), hw = 1 / Math.ceil(W() / 2), hh = 1 / Math.ceil(H() / 2);
      for (const m of [aoPass, aoBlur]) { m.uniforms.uLogF.value = lf; m.uniforms.uProj.value.set(P[0], P[5], P[8], P[9]); }
      aoPass.uniforms.uPx.value.set(hw, hh); aoPass.uniforms.uR.value = camera.near < 0.5 ? 0.8 : 1.3;
      quad.material = aoPass; renderer.setRenderTarget(ao1); renderer.render(qs, qc);
      quad.material = aoBlur; aoBlur.uniforms.tAO.value = ao1.texture; aoBlur.uniforms.uDir.value.set(hw, 0); renderer.setRenderTarget(ao2); renderer.render(qs, qc);
      aoBlur.uniforms.tAO.value = ao2.texture; aoBlur.uniforms.uDir.value.set(0, hh); renderer.setRenderTarget(ao1); renderer.render(qs, qc);
      aoBlur.uniforms.tAO.value = ao1.texture; aoBlur.uniforms.uDir.value.set(hw * 0.5, hh * 0.5); renderer.setRenderTarget(ao2); renderer.render(qs, qc);
      renderer.setRenderTarget(aoM); renderer.setClearColor(0x000000, 1); renderer.clear(true, false, false);
      { const lm = camera.layers.mask, bg = scene.background; camera.layers.set(2); scene.overrideMaterial = idolMask; scene.background = null;
        idolMask.uniforms.uLogF.value = lf; idolMask.uniforms.uRes.value.set(Math.ceil(W() / 2), Math.ceil(H() / 2));
        renderer.render(scene, camera); scene.overrideMaterial = null; camera.layers.mask = lm; scene.background = bg; }
      renderer.setClearColor(0x000000, 0); }
    // where the sun is on screen, and how much it faces the camera
    sp.copy(sunDir).multiplyScalar(4000).add(camera.position).project(camera); camera.getWorldDirection(fw);
    const facing = THREE.MathUtils.smoothstep(fw.dot(sunDir), 0.2, 0.75), sun2 = new THREE.Vector2(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5);
    let strength = LIGHT.rays * facing;
    if (strength > 0.01) {
      mask.uniforms.uSun.value.copy(sun2); mask.uniforms.uAsp.value = camera.aspect;
      quad.material = mask; renderer.setRenderTarget(ra); renderer.render(qs, qc);
      blur.uniforms.uSun.value.copy(sun2);
      quad.material = blur; blur.uniforms.tIn.value = ra.texture; blur.uniforms.uLen.value = 0.85; renderer.setRenderTarget(rb); renderer.render(qs, qc);
      blur.uniforms.tIn.value = rb.texture; blur.uniforms.uLen.value = 0.3; renderer.setRenderTarget(ra); renderer.render(qs, qc);
    } else strength = 0;
    { // how fast the eye is moving and turning (Explore only): the blur follows it, eased in and out
      const now = performance.now(), dt = Math.max(1e-3, (now - (POST._t || now)) / 1000); POST._t = now;
      const pp = POST._p || (POST._p = camera.position.clone()), qq = POST._q || (POST._q = camera.quaternion.clone());
      const mv = window.__fp && dt < 0.5 ? camera.position.distanceTo(pp) / dt : 0, tn = window.__fp && dt < 0.5 ? qq.angleTo(camera.quaternion) / dt : 0;
      pp.copy(camera.position); qq.copy(camera.quaternion);
      const want = Math.min(window.__mbCap ?? 1, Math.max(0, (mv - 0.6) / 7) + Math.max(0, (tn - 0.4) / 4)), cur = comp.uniforms.uMB.value;
      comp.uniforms.uMB.value = cur + (want - cur) * Math.min(1, dt * (want > cur ? 6 : 3)); comp.uniforms.uAsp.value = camera.aspect; }
    comp.uniforms.uRays.value = strength * 3.4; comp.uniforms.uExp.value = renderer.toneMappingExposure; const G = LIGHT.grade, cu = comp.uniforms; cu.uSat.value = G.sat; cu.uCurve.value = G.curve; cu.uVig.value = G.vig; cu.uAODbg.value = window.__aoDbg || 0; cu.uTintG.value.set(...G.tint); cu.uLift.value.set(...G.lift); comp.uniforms.uTint.value.set(LIGHT.sun);
    if (window.__sanctum) cu.uRays.value = 0;   // (28 Dec, round 3, Amlan) only the sun's rays go in the sanctum: the same exposure and grade as from the doorway, so nothing jumps as you step in
    quad.material = comp; renderer.setRenderTarget(null); renderer.render(qs, qc);
  }
  function resize() { main.setSize(W(), H()); ao1.setSize(Math.ceil(W() / 2), Math.ceil(H() / 2)); ao2.setSize(Math.ceil(W() / 2), Math.ceil(H() / 2)); aoM.setSize(Math.ceil(W() / 2), Math.ceil(H() / 2)); ra.setSize(Math.ceil(W() / 2), Math.ceil(H() / 2)); rb.setSize(Math.ceil(W() / 2), Math.ceil(H() / 2)); }
  return { render, resize };
})();
window.__renderFrame = () => { interiorLight(); POST.render(); };   // as the real loop does

/* ---------- views ---------- */
const VIEWS = {
  overview: { p: [262, 40, -34], t: [-30, 26, 2] },
  above: { p: [300, 190, 300], t: [-10, 15, -10] },
  approach: { p: [158, 1.7, -78], t: [40, 26, 4] },
  simha: { p: [121, 1.7, 2], t: [108.5, 2.6, 2] },        // standing before the Simhadwara, facing the temple
  temple: { p: [55, 22, 70], t: [-30, 28, 0] },
  tower: { p: [-150, 12, 6], t: [-42, 30, 0] },
  plan: { p: [0, 450, 0.1], t: [0, 0, 0] },
};
let tween = null;
// phones held upright start closer to the temple
function go(k, instant) {
  const v = (k === 'overview' && camera.aspect < 0.8) ? { p: [178, 30, -24], t: [-25, 24, 2] } : VIEWS[k]; const to = { p: new THREE.Vector3(...v.p), t: new THREE.Vector3(...v.t) };
  if (instant) { camera.position.copy(to.p); controls.target.copy(to.t); controls.update(); }
  else tween = { from: { p: camera.position.clone(), t: controls.target.clone() }, to, t0: performance.now(), dur: 1800 };
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === k));
}

/* ---------- labels ---------- */
const labelLayer = document.getElementById('labels');
LABELS.forEach(L => { const d = document.createElement('div'); d.className = 'lab ' + L.cls; d.textContent = L.text; labelLayer.appendChild(d); L.el = d; });
const PRI = { main: 0, '': 1, small: 2 };
LABELS.sort((a, b) => PRI[a.cls] - PRI[b.cls]);
const ray = new THREE.Raycaster(); let occFrame = 0;
function drawLabels() {
  if (labelLayer.hidden) return;
  if (occFrame++ % 8 === 0 || window.__forceOcc) for (const L of LABELS) { const d = L.p.clone().sub(camera.position), dist = d.length(); ray.set(camera.position, d.normalize()); ray.far = dist - 2; L.hid = ray.intersectObjects(OCC, false).length > 0; } const v = new THREE.Vector3(), cam = camera.position, boxes = [];
  for (const L of LABELS) {
    v.copy(L.p).project(camera); const dist = cam.distanceTo(L.p);
    let vis = !L.hid && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && (L.cls !== 'small' || dist < 420);
    const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
    if (vis) { const w = L.w || (L.w = L.text.length * 6.6 + 8), b = [x - w / 2, y - 34, x + w / 2, y]; if (boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) vis = false; else boxes.push(b); }
    L.el.style.display = vis ? '' : 'none';
    if (vis) L.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }
}
window.__drawLabels = drawLabels;

/* ---------- UI and loop ---------- */
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => go(b.dataset.view));
document.querySelectorAll('[data-light]').forEach(b => b.onclick = () => setLight(b.dataset.light));
document.getElementById('names').onclick = e => { labelLayer.hidden = !labelLayer.hidden; e.target.classList.toggle('on', !labelLayer.hidden); };
const fitLens = () => { camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 58 : camera.aspect < 1.2 ? 48 : 38; camera.updateProjectionMatrix(); };
fitLens();
addEventListener('resize', () => { fitLens(); renderer.setSize(innerWidth, innerHeight); POST.resize(); });
setLight('evening'); go('overview', true);
// the camera may come down to a person's eye level, 1.7 m above the ground under it, but not below
const eyeRay = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0);
function groundAt(x, z) { const y = -z, inW0 = x > W0.x0 && x < W0.x1 && y > W0.y0 && y < W0.y1; return inW0 ? outerG(x, y) : 0; }
function keepAboveGround() {
  const p = camera.position, cr = Math.max(Math.hypot(p.x, p.z) - CURVE_R0, 0), g = groundAt(p.x, p.z) - cr * cr * CURVE_K, min = g + 1.7;
  if (p.y < min) { const dy = min - p.y; p.y = min; if (controls.target.y < min - 40) controls.target.y += dy; }
}
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function frame(now) {
  if (tween) { const t = Math.min(1, (now - tween.t0) / tween.dur), e = ease(t); camera.position.lerpVectors(tween.from.p, tween.to.p, e); controls.target.lerpVectors(tween.from.t, tween.to.t, e); if (t >= 1) tween = null; }
  if (window.__fp) { window.__fp.update((now - (frame.t || now)) / 1000); frame.t = now; } else { controls.update(); keepAboveGround(); }
  if (scene.fog) scene.fog.density = LIGHT.fogD * THREE.MathUtils.clamp(1 - (camera.position.y - 60) / 600, 0.25, 1);
  const F = window.__flag; if (F) { const p = F.flag.geometry.attributes.position, b = F.base, s = now * 0.003; for (let i = 0; i < p.count; i++) { const x = b[i * 3], y = b[i * 3 + 1]; p.setZ(i, Math.sin(x * 0.7 - s * 2.4) * 0.45 * (x / 12) + Math.sin(x * 1.8 - s * 3.7 + y) * 0.1 * (x / 12)); p.setY(i, y - (x / 12) ** 2 * 1.2); } p.needsUpdate = true; F.flag.geometry.computeVertexNormals(); }
  if (renderer.xr.isPresenting || LITE) { if (LITE && window.__liteSkip && window.__liteSkip(now)) return; interiorLight(); if (window.__eyeW) sky.position.copy(window.__eyeW); skyMat.uniforms.uTime.value = now / 1000; const ex0 = renderer.toneMappingExposure; if (window.__sanctum) renderer.toneMappingExposure = ex0 * 0.5; renderer.render(scene, camera); renderer.toneMappingExposure = ex0; return; }   // the sanctum's lamps were set for the screen pass, which dims them: half the exposure drawn straight   // a headset: drawn straight to its screens, no screen effects
  interiorLight(); POST.render(); drawLabels();
}
window.__gmask = buildGroundMask();
renderer.setAnimationLoop(frame);
// (28 Dec, realism round 1) stone, plaster, earth and wood are matte: the sky shows in them only faintly. Polish stays on metal, water and
// anything marked userData.shine; the sky's light still fills the shadows through the hemisphere light.
function matteAll(root) { const seen = new Set();
  root.traverse(o => { if (!o.isMesh || !o.material || o.userData.idol) return; for (const m of [].concat(o.material)) { if (!m || seen.has(m) || !m.isMeshStandardMaterial || m.userData.shine) continue; seen.add(m);
    if (m.metalness >= 0.3) { m.envMapIntensity = Math.min(m.envMapIntensity ?? 1, 0.8); continue; }
    m.roughness = Math.max(m.roughness, 0.72); m.envMapIntensity = Math.min(m.envMapIntensity ?? 1, 0.6); } }); }   // (28 Dec) a soft sheen allowed again, by material; no mirror look
window.__matteAll = matteAll;
MAT.water.userData.shine = true;
MAT.paintRoof.color.setRGB(1.12, 1.12, 1.1);
// (29 Dec, Amlan: "the road can't shine so much, it's concrete or tar") the roads, the Bada Danda, its plaza and footpaths: fully rough, almost no sky in them
for (const k of ['road', 'bada', 'khondRoad']) if (MAT[k]) { MAT[k].roughness = 1; MAT[k].envMapIntensity = 0.1; MAT[k].userData.dull = true; MAT[k].defines = { ...(MAT[k].defines || {}), NO_SPEC: '' }; MAT[k].color.multiplyScalar(1.15); MAT[k].needsUpdate = true; }   // (28 Dec) fresh lime paint, whiter than the weathered plaster below
// (28 Dec, round 3) weathering on the built surfaces; moss on laterite, the plinths and the dark stone
for (const [k, w, m] of [['plaster', 1, 0], ['carvedStone', 0.6, 0], ['paintRoof', 0.25, 0], ['coping', 0.8, 0], ['innerWall', 1, 0], ['limeBand', 0.9, 0], ['ochreRed', 0.8, 0], ['laterite', 0.9, 0.5], ['plinth', 1, 0.6], ['stoneDark', 0.7, 0.5]]) {
  const mt = MAT[k]; if (!mt) continue; if (k === 'plaster') mt.color.set(0xfff3e2); mt.defines = { ...(mt.defines || {}), WEATHER: w.toFixed(2) }; if (m) mt.defines.MOSS = m.toFixed(2); mt.needsUpdate = true; }
matteAll(scene);
window.__ready = true;
__EXPLORE__
