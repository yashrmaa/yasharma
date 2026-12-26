// kit.js: textures, materials, geometry batching, terrain, trees, people, animals, boats.
// Units are metres. +x east, +z south, +y up. Every vertex carries an evidence grade ("ev"):
// 3 still standing, 2 recorded at the time, 1 reasoned from digs and parallels, 0 best guess, -1 ungraded ground.
const K = {};
(() => {
const V3 = THREE.Vector3, M4 = THREE.Matrix4;
K.rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
K.noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), f = x - xi, g = y - yi, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v; };
K.fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * K.noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
K.ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
K.lerp = (a, b, t) => a + (b - a) * t;
K.pick = (r, a) => a[Math.floor(r() * a.length)];

// ---------- shared uniforms ----------
K.U = { uTime: { value: 0 }, uLens: { value: 0 }, uFog: { value: .002 }, uFogCol: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() },
  uSunDir: { value: new V3(0, 1, 0) }, uZen: { value: new THREE.Color() }, uCloud: { value: .4 }, uWind: { value: 1 } };

// ---------- textures (drawn once, greyscale, tinted by vertex colour) ----------
const TX = {};
function tex(name, size, draw, metres, bump = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, size, K.rng(name.length * 77 + size));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  TX[name] = { t, metres, bump, c }; return TX[name];
}
const grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;
function grain(g, n, amt, r, step = 1) { // tileable noise speckle over whatever is drawn
  const d = g.getImageData(0, 0, n, n), a = d.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4; let s = 0, am = 1, f = 8;
    for (let o = 0; o < 4; o++) { const X = x / n * f, Y = y / n * f, xi = Math.floor(X), yi = Math.floor(Y), u = X - xi, v = Y - yi, h = (p, q) => hash((p % f) + o * 91, (q % f) + 13);
      s += am * ((h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v - .5); am *= .6; f *= 2; }
    const k = 1 + amt * s + (r() - .5) * amt * .5; a[i] *= k; a[i + 1] *= k; a[i + 2] *= k; }
  g.putImageData(d, 0, 0);
}
const fill = (g, n, v) => { g.fillStyle = typeof v == 'string' ? v : grey(v); g.fillRect(0, 0, n, n); };
function courses(g, n, rows, per, lo, hi, r, gap, joint = 95) {
  fill(g, n, joint); const h = n / rows;
  for (let j = 0; j < rows; j++) { let x = (j % 2) * n / per / 2 - n / per; while (x < n) { const w = n / per * (per > 6 ? 1 : .75 + r() * .5); const v = lo + r() * (hi - lo);
    g.fillStyle = grey(v); g.fillRect(x + gap, j * h + gap, w - gap * 2, h - gap * 2); if (x < 0) g.fillRect(x + n + gap, j * h + gap, w - gap * 2, h - gap * 2); x += w; } }
}
K.initTextures = () => {
  tex('plaster', 512, (g, n, r) => { fill(g, n, 228); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(90,75,60,${r() * .07})`; g.beginPath(); g.ellipse(r() * n, r() * n, 10 + r() * 50, 10 + r() * 60, 0, 0, 7); g.fill(); } grain(g, n, .22, r); }, 4, .6);
  tex('stone', 512, (g, n, r) => { courses(g, n, 8, 5, 195, 240, r, 2, 120); grain(g, n, .4, r); }, 3.2, 1.6);
  tex('rubble', 512, (g, n, r) => { fill(g, n, 150); for (let i = 0; i < 700; i++) { const x = r() * n, y = r() * n, a = 8 + r() * 17, v = 188 + r() * 52; for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) { g.fillStyle = grey(v); g.beginPath(); g.ellipse(x + ox, y + oy, a, a * .55, 0, 0, 7); g.fill(); } } grain(g, n, .35, r); }, 3, 1.8);
  tex('brick', 512, (g, n, r) => { courses(g, n, 24, 8, 165, 235, r, 1.5, 215); grain(g, n, .3, r); }, 1.8, .9);
  tex('plank', 512, (g, n, r) => { fill(g, n, 60); for (let i = 0; i < 8; i++) { const v = 175 + r() * 60; g.fillStyle = grey(v); g.fillRect(i * n / 8 + 2, 0, n / 8 - 4, n); for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(40,30,20,${.06 + r() * .16})`; const x = i * n / 8 + 4 + r() * (n / 8 - 8); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.stroke(); } } grain(g, n, .2, r); }, 1.8, 1.2);
  tex('clap', 512, (g, n, r) => { for (let i = 0; i < 12; i++) { const h = n / 12, v = 195 + r() * 40, gr = g.createLinearGradient(0, i * h, 0, i * h + h); gr.addColorStop(0, grey(v)); gr.addColorStop(.86, grey(v * .96)); gr.addColorStop(1, grey(v * .35)); g.fillStyle = gr; g.fillRect(0, i * h, n, h); } grain(g, n, .2, r); }, 2.4, 1.5);
  tex('thatch', 512, (g, n, r) => { fill(g, n, 150); for (let i = 0; i < 6000; i++) { const v = 90 + r() * 150; g.strokeStyle = `rgba(${v},${v},${v},.5)`; const x = r() * n, y = r() * n, l = 20 + r() * 50; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 7, y + l); g.stroke(); if (y + l > n) { g.beginPath(); g.moveTo(x, y - n); g.lineTo(x, y + l - n); g.stroke(); } } }, 2.6, 2.2);
  tex('tile', 512, (g, n, r) => { fill(g, n, 70); for (let j = 0; j < 14; j++) for (let i = 0; i < 12; i++) { const w = n / 12, h = n / 14, x = (i + (j % 2) / 2) * w, v = 160 + r() * 85; for (const ox of [0, -n]) { const gr = g.createLinearGradient(0, j * h, 0, j * h + h); gr.addColorStop(0, grey(v * .75)); gr.addColorStop(1, grey(v)); g.fillStyle = gr; g.fillRect(x + ox + 1, j * h, w - 2, h - 3); } } grain(g, n, .2, r); }, 2.2, 1.8);
  tex('pantile', 512, (g, n, r) => { for (let i = 0; i < 10; i++) { const w = n / 10, gr = g.createLinearGradient(i * w, 0, i * w + w, 0); gr.addColorStop(0, grey(80)); gr.addColorStop(.35, grey(235)); gr.addColorStop(.75, grey(190)); gr.addColorStop(1, grey(75)); g.fillStyle = gr; g.fillRect(i * w, 0, w, n); } for (let j = 0; j < 8; j++) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, j * n / 8, n, 5); } grain(g, n, .3, r); }, 2.4, 2);
  tex('ground', 512, (g, n, r) => { fill(g, n, 205); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < .5 ? '40,34,28' : '255,250,240'},${r() * .2})`; g.beginPath(); g.ellipse(r() * n, r() * n, 1 + r() * 5, 1 + r() * 4, 0, 0, 7); g.fill(); } grain(g, n, .4, r); }, 5, .7);
  tex('cobble', 512, (g, n, r) => { fill(g, n, 90); const m = 14; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const v = 150 + r() * 90, s = n / m, x = (i + .5 + (j % 2) * .5) * s, y = (j + .5) * s; for (const ox of [0, -n]) { const gr = g.createRadialGradient(x + ox - 4, y - 4, 2, x + ox, y, s * .55); gr.addColorStop(0, grey(v)); gr.addColorStop(1, grey(v * .55)); g.fillStyle = gr; g.beginPath(); g.ellipse(x + ox, y, s * .5, s * .44, 0, 0, 7); g.fill(); } } grain(g, n, .2, r); }, 2.6, 2.2);
  tex('bark', 512, (g, n, r) => { fill(g, n, 165); for (let i = 0; i < 700; i++) { const v = 60 + r() * 150; g.strokeStyle = `rgba(${v},${v},${v},.55)`; g.lineWidth = 1 + r() * 4; const x = r() * n, y = r() * n; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 8 * r(), y + 20, x - 8 * r(), y + 40, x + 6 * (r() - .5), y + 50 + r() * 50); g.stroke(); } grain(g, n, .3, r); }, 1.5, 2.2);
  tex('cloth', 256, (g, n, r) => { fill(g, n, 235); g.globalAlpha = .1; for (let i = 0; i < n; i += 4) { g.fillStyle = '#000'; g.fillRect(i, 0, 1, n); g.fillRect(0, i, n, 1); } g.globalAlpha = 1; grain(g, n, .12, r); }, .5, .4);
  tex('ice', 512, (g, n, r) => { fill(g, n, 225); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(70,95,115,${.1 + r() * .3})`; g.lineWidth = .5 + r() * 2; let x = r() * n, y = r() * n; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - .5) * 120; y += (r() - .5) * 120; g.lineTo(x, y); } g.stroke(); } grain(g, n, .22, r); }, 14, .7);
  // Oak left silver-grey and limewashed infill: the stark black-and-white look is mostly a later fashion.
  const timber = win => (g, n, r) => { fill(g, n, '#e6dcc4'); grain(g, n, .16, r); g.fillStyle = '#978a75'; const p = n / 4;
    g.fillRect(0, 0, n, 34); g.fillRect(0, n - 34, n, 34); if (!win) g.fillRect(0, n * .5 - 11, n, 22); for (let i = 0; i <= 4; i++) g.fillRect(i * p - 12, 0, 24, n);
    g.save(); g.lineWidth = 20; g.strokeStyle = '#9b8e79'; g.beginPath(); g.moveTo(10, n - 20); g.quadraticCurveTo(p * .35, n * .55, p, n * .3); g.moveTo(n - 10, n - 20); g.quadraticCurveTo(n - p * .35, n * .55, n - p, n * .3); g.stroke(); g.restore();
    if (win) { g.fillStyle = '#85796a'; g.fillRect(p * 1.12, n * .24, p * 1.76, n * .46); for (let i = 0; i < 4; i++) { g.fillStyle = '#26282a'; g.fillRect(p * 1.17 + i * p * .42, n * .27, p * .36, n * .4); } }
    for (let i = 0; i < 500; i++) { g.strokeStyle = `rgba(30,20,10,${r() * .1})`; const x = r() * n, y = r() * n; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 20); g.stroke(); } };
  tex('frame', 512, timber(false), 2.6, 1.2); tex('framewin', 512, timber(true), 2.6, 1.2);
  // Carved stone: rows of niches, figures, mouldings.
  tex('carved', 1024, (g, n, r) => { fill(g, n, 215); const rows = 4, cols = 8; for (let j = 0; j < rows; j++) { const y = j * n / rows, H = n / rows;
      for (const [o, h, v] of [[0, 8, 120], [8, 14, 245], [22, 6, 110], [28, 12, 225], [H - 34, 6, 110], [H - 28, 16, 245], [H - 12, 12, 140]]) { g.fillStyle = grey(v); g.fillRect(0, y + o, n, h); }
      for (let k = 0; k < 64; k++) { g.fillStyle = k % 2 ? grey(150) : grey(240); g.beginPath(); g.arc((k + .5) * n / 64, y + H - 44, 6, 0, 7); g.fill(); }
      for (let i = 0; i < cols; i++) { const w = n / cols, x = i * w; g.fillStyle = grey(118); g.fillRect(x + 14, y + 52, w - 28, H - 108); g.fillStyle = grey(235); g.fillRect(x + 4, y + 44, 10, H - 96); g.fillRect(x + w - 14, y + 44, 10, H - 96);
        const cx = x + w / 2, by = y + H - 60, s = 1 + (r() - .5) * .15, sw = (r() - .5) * 16; g.strokeStyle = g.fillStyle = grey(222); g.lineCap = 'round';
        g.beginPath(); g.arc(cx + sw * .4, by - 108 * s, 13, 0, 7); g.fill(); g.lineWidth = 24; g.beginPath(); g.moveTo(cx + sw * .3, by - 84 * s); g.lineTo(cx - sw * .3, by - 50 * s); g.stroke(); g.lineWidth = 12; g.beginPath(); g.moveTo(cx - 6, by - 46 * s); g.lineTo(cx - 10 + sw, by); g.moveTo(cx + 6, by - 46 * s); g.lineTo(cx + 13, by); g.stroke();
        g.lineWidth = 8; g.beginPath(); g.moveTo(cx - 12, by - 86 * s); g.lineTo(cx - 28, by - 70 - r() * 30); g.moveTo(cx + 12, by - 86 * s); g.lineTo(cx + 28, by - 60 - r() * 40); g.stroke(); } }
    grain(g, n, .35, r); }, 5.2, 2.6);
  tex('leaf', 256, (g, n, r) => { g.clearRect(0, 0, n, n); for (let i = 0; i < 150; i++) { const a = r() * 7, d = Math.sqrt(r()) * n * .43, v = 135 + r() * 115; g.save(); g.translate(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d); g.rotate(r() * 7); g.fillStyle = grey(v); g.beginPath(); g.ellipse(0, 0, 12 + r() * 6, 6 + r() * 3, 0, 0, 7); g.fill(); g.restore(); } }, 1, 0);
  tex('needle', 256, (g, n, r) => { g.clearRect(0, 0, n, n); for (let i = 0; i < 900; i++) { const x = r() * n, y = n * .5 + (r() - .5) * n * .7 * (1 - Math.abs(x / n - .5) * 1.7), v = 90 + r() * 140; g.strokeStyle = grey(v); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 26, y + 8 + r() * 20); g.stroke(); } }, 1, 0);
  tex('grass', 256, (g, n, r) => { g.clearRect(0, 0, n, n); for (let i = 0; i < 44; i++) { const x = n * .5 + (r() + r() - 1) * n * .34, v = 175 + r() * 80, h = n * (.35 + r() * .63), dx = (r() - .5) * 150; g.fillStyle = grey(v); g.beginPath(); g.moveTo(x - 4, n); g.quadraticCurveTo(x, n - h * .5, x + dx, n - h); g.quadraticCurveTo(x + 5, n - h * .5, x + 5, n); g.fill(); } }, 1, 0);
  tex('puff', 128, (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(.5, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); }, 1, 0);
  TX.grass.t.wrapT = TX.grass.t.wrapS = THREE.ClampToEdgeWrapping;
};
K.TX = TX;

// ---------- materials ----------
const FOGPARS = `varying vec3 vWP; varying float vEv; uniform float uTime,uLens,uFog; uniform vec3 uFogCol,uFogSun,uSunDir;
vec3 fogIt(vec3 c, vec3 wp){ vec3 d=wp-cameraPosition; float l=length(d); d/=l; float dens=uFog*mix(1.,.45,clamp(wp.y/70.,0.,1.)); float f=1.-exp(-pow(l*dens,1.35)); vec3 fc=mix(uFogCol,uFogSun,pow(max(dot(d,uSunDir),0.),7.)*.85); return mix(c,fc,f*.97);} 
vec3 lensCol(float e){ return e>2.5?vec3(.05,.42,1.):e>1.5?vec3(1.,.72,.04):e>.5?vec3(1.,.28,.03):e>-.5?vec3(1.,.03,.24):vec3(.34); }`;
function patch(m, sway, big) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, K.U);
    s.vertexShader = 'attribute float ev; varying vec3 vWP; varying float vEv; uniform float uTime,uWind;\n' + s.vertexShader
      .replace('#include <project_vertex>', `vec4 wp0=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        wp0=instanceMatrix*wp0;
        #endif
        wp0=modelMatrix*wp0; ${sway ? `float sw=${sway}*uWind; wp0.x+=sin(uTime*1.3+wp0.x*.35+wp0.z*.2)*sw*${sway > .1 ? 'uv.y*' : ''}.6; wp0.z+=cos(uTime*1.1+wp0.z*.4)*sw*${sway > .1 ? 'uv.y*' : ''}.4;` : ''}
        vWP=wp0.xyz; vEv=ev; vec4 mvPosition=viewMatrix*wp0; gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = FOGPARS + "\n" + s.fragmentShader.replace('#include <map_fragment>', big ? `#include <map_fragment>
        { float a=texture2D(map,vMapUv*.137).g, b2=texture2D(map,vMapUv.yx*.031+.4).g; diffuseColor.rgb*=mix(1.,a*1.45,.6)*mix(1.,b2*1.45,.6)*1.12; }` : '#include <map_fragment>').replace('#include <tonemapping_fragment>', `
        float lum=dot(gl_FragColor.rgb,vec3(.3,.55,.15)); gl_FragColor.rgb=mix(gl_FragColor.rgb,lensCol(vEv)*(lum*1.5+.04),uLens*.93);
        gl_FragColor.rgb=fogIt(gl_FragColor.rgb,vWP);\n#include <tonemapping_fragment>`); };
  m.customProgramCacheKey = () => 'k' + (sway || 0) + (big || ''); return m;
}
K.M = {};
K.initMaterials = () => {
  for (const n of ['plaster', 'stone', 'rubble', 'brick', 'plank', 'clap', 'thatch', 'tile', 'pantile', 'ground', 'cobble', 'bark', 'cloth', 'frame', 'framewin', 'carved', 'ice']) {
    const x = TX[n]; K.M[n] = patch(new THREE.MeshStandardMaterial({ map: x.t, bumpMap: x.t, bumpScale: x.bump * 1.6, vertexColors: true, roughness: n == 'ice' ? .32 : .93, metalness: 0, side: ['cloth','plank','bark','thatch'].includes(n) ? THREE.DoubleSide : THREE.FrontSide }), 0, n == 'ground' || n == 'ice'); }
  K.M.flat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }));
  K.M.metal = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .75 }));
  K.M.glass = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .2 }));
  K.M.leaf = patch(new THREE.MeshStandardMaterial({ map: TX.leaf.t, alphaTest: .45, side: THREE.DoubleSide, vertexColors: true, roughness: .8 }), .09);
  K.M.needle = patch(new THREE.MeshStandardMaterial({ map: TX.needle.t, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true, roughness: .85 }), .06);
  K.M.grass = patch(new THREE.MeshStandardMaterial({ map: TX.grass.t, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true, roughness: .9 }), .16);
};

// ---------- geometry batching ----------
const tc = new THREE.Color(), tv = new V3(), tn = new V3(), up = new V3(0, 1, 0), tt = new V3(), tb = new V3(), nm = new THREE.Matrix3(), eul = new THREE.Euler(), qq = new THREE.Quaternion();
class Batch {
  constructor(seed = 1) { this.g = {}; this.m = new M4(); this.st = []; this.ev = 1; this.cols = []; this.plats = []; this.r = K.rng(seed); this.jit = .06; }
  push(x, y, z, rot = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, rot), new V3(s, s, s))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  geo(g, mat, col = 0xffffff, o = {}) {
    if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, N = p.count, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), T = new Float32Array(N * 2), C = new Float32Array(N * 3), E = new Float32Array(N).fill(o.ev ?? this.ev);
    const met = (TX[mat] || { metres: 1 }).metres * (o.ts || 1); tc.set(col); const j = 1.16 + (this.r() - .5) * 2 * (o.jit ?? this.jit), cr = tc.r * j, cg = tc.g * j, cb = tc.b * j; let y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < N; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const H = y1 - y0, ao = o.ao ?? (H > 1.2 ? .34 : .08), uo = this.r() * 5, vo = o.fit ? 0 : this.r() * 5; nm.getNormalMatrix(this.m);
    for (let i = 0; i < N; i++) { tv.fromBufferAttribute(p, i); tn.fromBufferAttribute(n, i);
      if (o.uv == 'native') { T[i * 2] = u.getX(i) * (o.us || 1); T[i * 2 + 1] = u.getY(i) * (o.vs || 1); }
      else if (o.fit) { tt.crossVectors(up, tn); if (tt.lengthSq() < .01) tt.set(1, 0, 0); tt.normalize(); T[i * 2] = tv.dot(tt) / o.fit[0] + .5; T[i * 2 + 1] = (tv.y - y0) / o.fit[1]; }
      else { tt.crossVectors(up, tn); if (tt.lengthSq() < .01) tt.set(1, 0, 0); tt.normalize(); tb.crossVectors(tn, tt); T[i * 2] = tv.dot(tt) / met + uo; T[i * 2 + 1] = tv.dot(tb) / met + vo; }
      const k = 1 - ao * (1 - (H ? (tv.y - y0) / H : 1)); C[i * 3] = cr * k; C[i * 3 + 1] = cg * k; C[i * 3 + 2] = cb * k;
      tv.applyMatrix4(this.m); tn.applyMatrix3(nm).normalize(); P[i * 3] = tv.x; P[i * 3 + 1] = tv.y; P[i * 3 + 2] = tv.z; Q[i * 3] = tn.x; Q[i * 3 + 1] = tn.y; Q[i * 3 + 2] = tn.z; }
    (this.g[mat] ||= []).push({ P, Q, T, C, E, N }); return this;
  }
  place(g, x, y, z, o = {}) { eul.set(o.rx || 0, o.ry || 0, o.rz || 0); g.applyQuaternion(qq.setFromEuler(eul)); g.translate(x, y, z); return g; }
  box(x, y, z, w, h, d, mat, col, o = {}) { const g = new THREE.BoxGeometry(w, h, d); this.place(g, x, y + h / 2, z, o); if (o.solid) this.solid(x, z, w, d, o.ry || 0, y, y + h); return this.geo(g, mat, col, o); }
  cyl(x, y, z, r0, r1, h, mat, col, o = {}) { const g = new THREE.CylinderGeometry(r1, r0, h, o.seg || 10, o.hs || 1, !!o.open, o.t0 || 0, o.tl || Math.PI * 2); this.place(g, x, y + h / 2, z, o); if (o.solid) this.solid(x, z, r0 * 1.7, r0 * 1.7, 0, y, y + h); return this.geo(g, mat, col, { uv: 'native', us: Math.max(1, Math.round(6.28 * r0 / ((TX[mat] || { metres: 1 }).metres))), vs: h / ((TX[mat] || { metres: 1 }).metres), ...o }); }
  sph(x, y, z, rx, ry, rz, mat, col, o = {}) { const g = new THREE.SphereGeometry(1, o.seg || 12, o.hs || 8, 0, 6.2832, 0, o.half ? Math.PI / 2 : Math.PI); g.scale(rx, ry, rz); g.computeVertexNormals(); this.place(g, x, y, z, o); return this.geo(g, mat, col, { ao: .15, uv: 'native', us: 3, vs: 2, ...o }); }
  // gable prism: ridge runs along local z; w across, h high, d deep
  prism(x, y, z, w, h, d, mat, col, o = {}) { const a = w / 2, b = d / 2, f = [], q = (...v) => f.push(...v); q(-a, 0, b, a, 0, b, 0, h, b); q(a, 0, -b, -a, 0, -b, 0, h, -b); q(a, 0, b, a, 0, -b, 0, h, -b, a, 0, b, 0, h, -b, 0, h, b); q(-a, 0, -b, -a, 0, b, 0, h, b, -a, 0, -b, 0, h, b, 0, h, -b);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f, 3)); g.computeVertexNormals(); this.place(g, x, y, z, o); return this.geo(g, mat, col, { ao: .1, ...o }); }
  // hipped roof / pyramid with ridge
  hip(x, y, z, w, h, d, mat, col, o = {}) { const a = w / 2, b = d / 2, e = o.top ?? Math.max(0, b - a), t = o.tw ?? 0, f = [], Q = (A, B, C, D) => f.push(...A, ...B, ...C, ...A, ...C, ...D); const A = [-a, 0, b], B = [a, 0, b], C = [a, 0, -b], D = [-a, 0, -b], E = [-t, h, e], F = [t, h, e], G = [t, h, -e], I = [-t, h, -e]; Q(A, B, F, E); Q(B, C, G, F); Q(C, D, I, G); Q(D, A, E, I); Q(E, F, G, I);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f, 3)); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) if (!isFinite(nn.getX(i)) || nn.getX(i) ** 2 + nn.getY(i) ** 2 + nn.getZ(i) ** 2 < .1) nn.setXYZ(i, 0, 1, 0); this.place(g, x, y, z, o); return this.geo(g, mat, col, { ao: .1, ...o }); }
  // two slabs with overhang
  gable(x, y, z, w, h, d, mat, col, o = {}) { const ov = o.ov ?? .4, t = o.t ?? .18, a = Math.atan2(h, w / 2), L = Math.hypot(h, w / 2) + ov; for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(L, t, d + ov * 1.4); g.translate(-L / 2, t / 2, 0); if (s > 0) g.rotateY(Math.PI); g.rotateZ(s < 0 ? a : -a); g.translate(0, h, 0); if (o.ry) g.rotateY(o.ry); g.translate(x, y, z); this.geo(g, mat, col, { ao: .12, ...o }); } return this; }
  surf(nu, nv, fn, mat, col, o = {}) { const g = K.surfGeo(nu, nv, fn); return this.geo(g, mat, col, { uv: 'native', us: 4, vs: 4, ao: .1, ...o }); }
  ext(pts, depth, mat, col, o = {}) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); if (o.hole) s.holes.push(new THREE.Path(o.hole.map(p => new THREE.Vector2(p[0], p[1])))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -depth / 2); this.place(g, o.x || 0, o.y || 0, o.z || 0, o); return this.geo(g, mat, col, o); }
  beam(a, b, t, mat, col, o = {}) { const A = new V3(...a), B = new V3(...b), L = A.distanceTo(B), g = o.round ? new THREE.CylinderGeometry(o.t1 ?? t / 2, t / 2, L, o.seg || 6) : new THREE.BoxGeometry(t, L, t); g.applyQuaternion(qq.setFromUnitVectors(up, B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return this.geo(g, mat, col, { ao: .05, ...o }); }
  solid(x, z, w, d, ry = 0, y0 = -99, y1 = 99) { tv.set(x, y0, z).applyMatrix4(this.m); const e = this.m.elements, rot = Math.atan2(-e[2], e[0]) + ry, s = Math.hypot(e[0], e[2]); const bot = tv.y; this.cols.push({ x: tv.x, z: tv.z, w: w * s / 2, d: d * s / 2, c: Math.cos(rot), s: Math.sin(rot), y0: bot, y1: bot + (y1 - y0) * s }); return this; }
  plat(x, z, w, d, y, ry = 0, yEnd) { tv.set(x, y, z).applyMatrix4(this.m); const e = this.m.elements, rot = Math.atan2(-e[2], e[0]) + ry; this.plats.push({ x: tv.x, z: tv.z, w: w / 2, d: d / 2, c: Math.cos(rot), s: Math.sin(rot), y: tv.y, dy: yEnd === undefined ? 0 : yEnd - y }); return this; }
  static merge(list) { let N = 0; for (const l of list) N += l.N; const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), T = new Float32Array(N * 2), C = new Float32Array(N * 3), E = new Float32Array(N); let o = 0; for (const l of list) { P.set(l.P, o * 3); Q.set(l.Q, o * 3); T.set(l.T, o * 2); C.set(l.C, o * 3); E.set(l.E, o); o += l.N; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('ev', new THREE.BufferAttribute(E, 1)); return g; }
  build(parent) { const tile = parent.isScene; for (const k in this.g) { const cells = {}; for (const e of this.g[k]) { let key = 0; if (tile) { let x = 0, z = 0; for (let i = 0; i < e.N; i += 3) { x += e.P[i * 3]; z += e.P[i * 3 + 2]; } const n = Math.ceil(e.N / 3); x /= n; z /= n; const s = Math.hypot(x, z) > 220 ? 260 : 65; key = s + ':' + Math.floor(x / s) + ':' + Math.floor(z / s); } (cells[key] ||= []).push(e); } for (const c in cells) { const m = new THREE.Mesh(Batch.merge(cells[c]), K.M[k]); m.castShadow = m.receiveShadow = true; parent.add(m); } } return parent; }
}
K.Batch = Batch;
K.surfGeo = (nu, nv, fn) => { const p = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, d, a, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };

// ---------- sky and water ----------
const SKYFN = `uniform vec3 uZen,uFogCol,uFogSun,uSunDir; uniform float uCloud,uTime;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+3.1;a*=.5;}return s;}
vec3 skyc(vec3 d,float cl){ float y=max(d.y,0.); vec3 c=mix(uFogCol,uZen,1.-exp(-y*3.6)); float s=max(dot(d,uSunDir),0.); c=mix(c,uFogSun,pow(s,7.)*.85*exp(-y*2.)); c+=uFogSun*(pow(s,90.)*.5+pow(s,2200.)*14.);
 if(cl>.5&&d.y>.01){ vec2 q=d.xz/(d.y+.13)*1.1+uTime*.004; float n=fb(q),m=fb(q+uSunDir.xz*.25); float k=smoothstep(1.-uCloud-.28,1.-uCloud+.22,n)*smoothstep(.01,.2,d.y); vec3 cc=mix(uFogCol*1.12,uFogSun*1.1,.35)*(1.+(n-m)*1.6); c=mix(c,cc,k*.88);} return c;}`;
K.sky = () => { const m = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: K.U, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.); gl_Position=p.xyww; }', fragmentShader: SKYFN + 'varying vec3 d; void main(){ gl_FragColor=vec4(skyc(normalize(d),1.),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = -10; return m; };
K.water = (y, deep, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w || 7000, o.d || 7000), new THREE.ShaderMaterial({ transparent: true, uniforms: { ...K.U, uDeep: { value: new THREE.Color(deep) }, uAmp: { value: o.amp ?? .5 } },
  vertexShader: 'varying vec3 vWP; varying float vEv; void main(){ vEv=-1.; vec4 w=modelMatrix*vec4(position,1.); vWP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: SKYFN + `uniform vec3 uDeep; uniform float uAmp,uLens,uFog; varying vec3 vWP;
   float wv(vec2 p){ return vn(p*.35+uTime*vec2(.25,.12))*1.2+vn(p*1.1-uTime*vec2(.3,.42))*.6+vn(p*3.1+uTime*vec2(.7,.5))*.22; }
   void main(){ vec3 v=vWP-cameraPosition; float l=length(v); v/=l; float e=.12+l*.002; float a=uAmp/(1.+l*.006); float h=wv(vWP.xz); vec3 n=normalize(vec3((h-wv(vWP.xz+vec2(e,0)))/e*a*.32,1.,(h-wv(vWP.xz+vec2(0,e)))/e*a*.32));
   vec3 r=reflect(v,n); r.y=abs(r.y)+.02; float f=.03+.97*pow(1.-max(dot(-v,n),0.),5.); f=min(f,.82); vec3 c=mix(uDeep*(.75+h*.3),skyc(normalize(r),0.),f); 
   float g=max(dot(normalize(r),uSunDir),0.); c+=uFogSun*pow(g,220.)*1.6; float q=1.-exp(-pow(l*uFog,1.35)); c=mix(c,mix(uFogCol,uFogSun,pow(max(dot(v,uSunDir),0.),7.)*.85),q*.97); c=mix(c,vec3(dot(c,vec3(.33)))*.5,uLens*.9);
   gl_FragColor=vec4(c,.96);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.rotation.x = -Math.PI / 2; m.position.set(o.x || 0, y, o.z || 0); return m; };

// ---------- terrain: one grid, fine at the centre and stretching to the horizon ----------
K.terrain = (h, color, o = {}) => { const n = o.n || 280, R = o.near || 230, far = o.far || 2600, w = u => Math.sign(u) * (R * Math.abs(u) + (far - R) * Math.abs(u) ** 5), cx = o.cx || 0, cz = o.cz || 0;
  const P = new Float32Array((n + 1) ** 2 * 3), C = new Float32Array((n + 1) ** 2 * 3), U = new Float32Array((n + 1) ** 2 * 2), ix = [];
  let i = 0; for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++, i++) { const x = cx + w(b / n * 2 - 1), z = cz + w(a / n * 2 - 1), y = h(x, z); P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; U[i * 2] = x / 5; U[i * 2 + 1] = z / 5; }
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const p = a * (n + 1) + b; ix.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal;
  for (i = 0; i < (n + 1) ** 2; i++) { tc.set(color(P[i * 3], P[i * 3 + 2], P[i * 3 + 1], N.getY(i))); const k = .86 + .28 * K.fbm(P[i * 3] * .13, P[i * 3 + 2] * .13, 3); C[i * 3] = tc.r * k; C[i * 3 + 1] = tc.g * k; C[i * 3 + 2] = tc.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('ev', new THREE.BufferAttribute(new Float32Array((n + 1) ** 2).fill(-1), 1)); const m = new THREE.Mesh(g, K.M.ground); m.receiveShadow = true; return m; };
const mixc = new THREE.Color(), mixd = new THREE.Color(); K.mix = (a, b, t) => mixc.set(a).lerp(mixd.set(b), Math.min(1, Math.max(0, t))).getHex();

// ---------- plants ----------
const treeCache = {};
function treeGeo(kind, v) { const key = kind + v; if (treeCache[key]) return treeCache[key]; const r = K.rng(v * 131 + kind.length * 17), T = new Batch(v), L = new Batch(v + 5); T.ev = L.ev = 1; T.jit = 0; const tips = [];
  const S = { oak: { h: 5.5, r: .42, sp: .95, n: 4, dep: 3, leaf: 2.6 }, tall: { h: 13, r: .5, sp: .62, n: 4, dep: 3, leaf: 3 }, neem: { h: 3.8, r: .32, sp: .85, n: 4, dep: 3, leaf: 2.1 }, bare: { h: 4.5, r: .3, sp: .7, n: 4, dep: 4, leaf: 0 }, scrub: { h: .5, r: .09, sp: 1, n: 5, dep: 2, leaf: 1.1 }, banyan: { h: 3.4, r: .95, sp: 1.15, n: 6, dep: 3, leaf: 2.9 }, fruit: { h: 1.7, r: .15, sp: .9, n: 4, dep: 2, leaf: 1.5 }, oakL: { h: 5.5, r: .4, sp: .95, n: 4, dep: 2, leaf: 4.6 }, tallL: { h: 13, r: .45, sp: .62, n: 4, dep: 2, leaf: 5 }, blob: { h: 7, r: .4, sp: .9, n: 5, dep: 1, leaf: 9 } }[kind];
  if (kind == 'pine') { T.cyl(0, 0, 0, .34, .06, 19, 'bark', 0x6b5646, { seg: 7 }); for (let i = 0; i < 80; i++) { const y = 5 + 14 * Math.pow(i / 80, .9), R = (19.6 - y) * .27 + .3, a = i * 2.4; const g = new THREE.PlaneGeometry(R * 1.5, 1.6 + r()); g.rotateX(-Math.PI / 2 + .28); g.translate(0, 0, 0); g.rotateY(0); g.translate(R * .75, 0, 0); g.rotateY(a); g.translate(0, y, 0); L.geo(g, 'needle', 0xffffff, { uv: 'native', jit: .25, ao: 0 }); } }
  else { const limb = (p, d, len, rad, dep) => { const q = p.clone().addScaledVector(d, len); T.beam(p.toArray(), q.toArray(), rad * 2, 'bark', 0xffffff, { round: 1, t1: rad * .62, seg: dep > 1 ? 7 : 4, uv: 'native', us: 2, vs: 2, ao: 0 }); if (dep <= 0) { tips.push(q); return; } if (dep < S.dep - 1) tips.push(q);
      const n = S.n - (dep < 2 ? 1 : 0), a0 = r() * 6; for (let i = 0; i < n; i++) { const a = a0 + i * 6.283 / n + r() * .5, e = S.sp * (.7 + r() * .5), dd = new V3(Math.cos(a) * Math.sin(e), Math.cos(e) * .9 + .12, Math.sin(a) * Math.sin(e)).add(d.clone().multiplyScalar(.45)).normalize(); limb(q.clone(), dd, len * (kind == 'tall' && dep == S.dep ? .34 : .62) * (.8 + r() * .4), rad * .58, dep - 1); } };
    limb(new V3(0, -.3, 0), new V3((r() - .5) * .12, 1, (r() - .5) * .12).normalize(), S.h, S.r, S.dep);
    if (S.leaf) { const c = new V3(); tips.forEach(t => c.add(t)); c.multiplyScalar(1 / tips.length); for (const t of tips) for (let k = 0; k < (tips.length > 90 ? 1 : 2); k++) { const s = S.leaf * (.75 + r() * .6), g = new THREE.PlaneGeometry(s, s); g.rotateX(r() * 3); g.rotateY(r() * 6); const p = t.clone().add(new V3((r() - .5) * s * .7, (r() - .3) * s * .5, (r() - .5) * s * .7)); g.translate(p.x, p.y, p.z); const N = g.attributes.normal; for (let i = 0; i < 4; i++) { tn.set(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)).sub(c); tn.y += 1.5; tn.normalize(); N.setXYZ(i, tn.x, tn.y, tn.z); } const dep = Math.min(1, p.distanceTo(c) / (S.h * .8)); L.geo(g, 'leaf', K.mix(0x777777, 0xffffff, dep), { uv: 'native', jit: .16, ao: 0 }); } } }
  const out = { t: T.g.bark && Batch.merge(T.g.bark), l: L.g.leaf ? Batch.merge(L.g.leaf) : L.g.needle ? Batch.merge(L.g.needle) : null, lm: L.g.needle ? 'needle' : 'leaf' }; return treeCache[key] = out; }
// list: [{x,y,z,s,c}] c = leaf colour
K.trees = (parent, kind, list, bark = 0x7a6858, ev) => { const cells = {}; for (const t of list) { const s = Math.hypot(t.x, t.z) > 260 ? 500 : 90; (cells[s + ':' + Math.floor(t.x / s) + ':' + Math.floor(t.z / s)] ||= []).push(t); } for (const k in cells) treeCell(parent, kind, cells[k], bark, ev); };
const treeCell = (parent, kind, list, bark, ev) => { const V = list.length < 6 ? 1 : 3, vs = V == 1 ? (Math.abs(list[0].x * 7 | 0) % 3) : 0, d = new THREE.Object3D(); for (let v = 0; v < V; v++) { const sub = list.filter((_, i) => i % V == v); if (!sub.length) continue; const G = treeGeo(kind, v + vs + 1);
    for (const [g, mt, leaf] of [[G.t, 'bark', 0], [G.l, G.lm, 1]]) { if (!g) continue; let gg = g; if (ev !== undefined) { gg = g.clone(); gg.attributes.ev.array.fill(ev); } const im = new THREE.InstancedMesh(gg, K.M[mt], sub.length); sub.forEach((t, i) => { d.position.set(t.x, t.y, t.z); d.rotation.set(0, (i * 2.399) % 6.28, 0); const s = t.s || 1; d.scale.set(s, s * (t.sy || 1), s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, tc.set(leaf ? t.c : bark)); }); im.castShadow = kind != 'blob'; im.receiveShadow = true; im.userData.inst = 1; parent.add(im); } } };
K.grass = (parent, count, fn, seed = 3) => { const r = K.rng(seed), L = new Batch(9); for (const a of [0, 1.05, 2.1]) { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, 0); g.rotateY(a); const N = g.attributes.normal; for (let i = 0; i < 4; i++) N.setXYZ(i, 0, 1, 0); L.geo(g, 'grass', 0xffffff, { uv: 'native', ao: .25, jit: 0, ev: 1 }); }
  const g = Batch.merge(L.g.grass), im = new THREE.InstancedMesh(g, K.M.grass, count), d = new THREE.Object3D(); let n = 0; for (let i = 0; i < count * 4 && n < count; i++) { const t = fn(r); if (!t) continue; d.position.set(t.x, t.y - .04, t.z); d.rotation.set(0, r() * 6, 0); const s = t.s * (.7 + r() * .6); d.scale.set(s * (t.w || 1), s, s * (t.w || 1)); d.updateMatrix(); im.setMatrixAt(n, d.matrix); im.setColorAt(n, tc.set(t.c)); n++; } im.count = n; im.receiveShadow = true; im.frustumCulled = false; im.userData.inst = 1; parent.add(im); };

// ---------- people ----------
const one = b => { const g = new THREE.Group(); g.userData.live = 1; return b.build(g); };
function limbMesh(len, r0, r1, col, end) { const b = new Batch(2); b.jit = .02; b.cyl(0, -len, 0, r1, r0, len, 'cloth', col, { seg: 8, ao: .1 }); b.sph(0, 0, 0, r0, r0, r0, 'cloth', col, { seg: 8, hs: 6 }); if (end) end(b); return one(b); }
K.person = o => {
  const g = new THREE.Group(), b = new Batch((o.seed || 1) * 7 + 3); b.jit = .03; b.ev = o.ev ?? 1; const S = (o.h || 1.66) / 1.66, skin = o.skin || 0x8d5a3a, top = o.top ?? 0xb9a07a, bot = o.bot ?? top, hair = o.hair ?? 0x17110d, C = 'cloth', wide = o.f ? .94 : 1.06, bare = o.bare;
  // torso
  b.surf(16, 8, (u, v) => { const a = u * 6.2832, y = .86 + v * .58, R = [.165, .155, .15, .155, .17, .185, .185, .15, .06][Math.round(v * 8)] * wide * (o.fat || 1); return [Math.sin(a) * R * (v > .55 ? 1.14 : 1), y, Math.cos(a) * R * .72]; }, C, bare || o.mid ? skin : top);
  if (o.mid) b.surf(16, 4, (u, v) => { const a = u * 6.2832, y = 1.17 + v * .235, R = [.178, .192, .194, .172, .12][Math.round(v * 4)] * wide; return [Math.sin(a) * R * 1.14, y, Math.cos(a) * R * .74 + (Math.cos(a) > .3 ? .022 * Math.sin(v * 3.14) : 0)]; }, C, top);
  b.cyl(0, 1.38, 0, .052, .05, .13, C, skin, { seg: 8 });
  // head: skull, jaw, nose, eyes, brows, mouth, ears
  b.sph(0, 1.575, 0, .086, .112, .1, C, skin, { seg: 16, hs: 12 }); b.sph(0, 1.518, .022, .062, .062, .07, C, skin, { seg: 12 }); b.sph(0, 1.562, .1, .014, .026, .02, C, skin, { seg: 8 });
  for (const s of [-1, 1]) { b.sph(s * .034, 1.587, .083, .0155, .0085, .012, 'flat', 0xe9e2d4, { seg: 8 }); b.sph(s * .034, 1.587, .0925, .0072, .0078, .005, 'flat', 0x1c120c, { seg: 6 }); b.box(s * .035, 1.602, .089, .036, .006, .012, C, hair, { rz: -s * .12 }); b.sph(s * .087, 1.57, -.005, .012, .026, .018, C, skin, { seg: 6 }); }
  b.box(0, 1.521, .084, .04, .007, .012, C, 0x7a3c30);
  if (o.beard) { b.sph(0, 1.505, .03, .064, .062 * o.beard, .072, C, o.beardCol ?? hair, { seg: 12 }); }
  if (o.tash) for (const s of [-1, 1]) b.sph(s * .026, 1.535, .096, .03, .0085, .011, C, hair, { rz: s * .35, seg: 8 });
  if (o.tilak) b.sph(0, 1.625, .094, .005, .012, .004, 'flat', 0xb5201c, { seg: 6 });
  if (o.hairdo == 'long') { b.sph(0, 1.6, -.016, .096, .105, .104, C, hair, { seg: 14 }); b.box(0, 1.26, -.085, .15, .34, .045, C, hair); }
  else if (o.hairdo == 'knot') { b.sph(0, 1.6, -.016, .094, .104, .102, C, hair, { seg: 14 }); b.sph(0, 1.62, -.12, .042, .042, .045, C, hair, { seg: 8 }); }
  else if (o.hairdo == 'crest') { b.sph(0, 1.655, -.03, .03, .055, .1, C, hair, { seg: 10 }); b.beam([.02, 1.68, -.1], [.1, 1.86, -.2], .016, C, 0xe8ddc8); b.beam([-.01, 1.68, -.1], [.0, 1.9, -.22], .016, C, 0x8a3a20); }
  else if (o.hairdo == 'wig') { b.sph(0, 1.6, -.01, .115, .12, .115, C, hair, { seg: 14 }); for (const s of [-1, 1]) b.sph(s * .095, 1.47, .0, .055, .13, .075, C, hair, { seg: 10 }); }
  else b.sph(0, 1.605, -.018, .091, .1, .099, C, hair, { seg: 14 });
  const hc = o.hatCol ?? 0x2a2420;
  ({ turban: () => { for (let i = 0; i < 4; i++) { const t = new THREE.TorusGeometry(.088 - i * .008, .034, 7, 16); t.rotateX(Math.PI / 2 + (i % 2 ? .22 : -.18)); t.rotateY(i * 1.3); t.translate(0, 1.65 + i * .026, -.012); b.geo(t, C, hc, { uv: 'native', us: 4, jit: .07 }); } b.sph(0, 1.72, -.01, .062, .05, .062, C, hc); b.box(0, 1.42, -.115, .05, .24, .012, C, hc); },
    veil: () => { b.surf(14, 9, (u, v) => { const a = (u - .5) * (4.5 - v * .5), R = v < .35 ? .085 + v * .12 : .125 + (v - .35) * .24, y = 1.72 - (v < .35 ? (v / .35) ** 2 * .19 : .19 + (v - .35) * .95); return [Math.sin(a) * R * (v > .35 ? 1.25 : 1) * -1, y, -Math.cos(a) * R + (v < .35 ? .0 : -.015) + Math.sin(u * 40) * .008 * v]; }, C, hc); b.sph(0, 1.625, -.012, .1, .1, .104, C, hc, { half: 1 }); },
    coif: () => { b.sph(0, 1.6, -.014, .1, .112, .104, C, hc, { seg: 14 }); for (const s of [-1, 1]) b.box(s * .092, 1.5, -.01, .012, .1, .09, C, hc, { rz: s * .12 }); },
    cap: () => { b.sph(0, 1.66, -.015, .118, .042, .118, C, hc, { seg: 14 }); b.cyl(0, 1.63, -.01, .1, .1, .03, C, hc, { seg: 14 }); },
    hood: () => { b.sph(0, 1.6, -.022, .108, .118, .112, C, hc, { seg: 14 }); b.cyl(0, 1.34, -.008, .2, .1, .16, C, hc, { seg: 14 }); b.beam([0, 1.62, -.12], [.03, 1.42, -.2], .05, C, hc); },
    brim: () => { b.cyl(0, 1.648, -.01, .215, .215, .014, C, hc, { seg: 18 }); b.cyl(0, 1.655, -.01, .1, .085, .14, C, hc, { seg: 14 }); b.cyl(0, 1.662, -.01, .104, .102, .025, C, o.band ?? 0x6b5a3a, { seg: 14 }); },
    tallhat: () => { b.cyl(0, 1.65, -.01, .17, .17, .012, C, hc, { seg: 16 }); b.cyl(0, 1.655, -.01, .1, .078, .21, C, hc, { seg: 14 }); },
    tricorn: () => { b.cyl(0, 1.66, -.01, .2, .22, .035, C, hc, { seg: 3, ry: .5 }); b.cyl(0, 1.66, -.01, .1, .095, .1, C, hc, { seg: 12 }); },
    kulah: () => { b.sph(0, 1.65, -.01, .1, .11, .1, 'metal', 0x9a9a98, { half: 1 }); b.cyl(0, 1.75, -.01, .01, .003, .1, 'metal', 0x9a9a98); b.cyl(0, 1.5, -.03, .115, .1, .15, 'metal', 0x6f7070, { seg: 14, t0: 1.3, tl: 3.7, open: 1 }); } }[o.hat] || (() => {}))();
  if (o.ruff) { const t = new THREE.TorusGeometry(.105, .032, 6, 26); t.rotateX(Math.PI / 2); t.scale(1, .7, 1); t.translate(0, 1.44, .005); b.geo(t, C, 0xf1ece0, { uv: 'native' }); }
  if (o.collar) b.cyl(0, 1.385, 0, .19, .07, .07, C, 0xf1ece0, { seg: 14 });
  if (o.neck) { const t = new THREE.TorusGeometry(.085, .011, 5, 20); t.rotateX(1.25); t.translate(0, 1.4, .025); b.geo(t, 'metal', o.neck, { uv: 'native' }); }
  // lower garment: pleated cone from waist to hem
  const skirt = (y0, y1, r0, r1, col, pl = 12, amp = .05, open = 0) => b.surf(pl * 4, 6, (u, v) => { const a = open + u * (6.2832 - open * 2), k = 1 + Math.sin(u * pl * 6.2832) * amp * v; return [Math.sin(a) * K.lerp(r0, r1, v ** .8) * k, K.lerp(y0, y1, v), Math.cos(a) * K.lerp(r0 * .78, r1 * .9, v ** .8) * k]; }, C, col, { ao: .25 });
  if (o.skirt) skirt(1.0, o.hem ?? .06, .155 * (o.fat || 1), o.sw ?? .34, bot, 13, .06);
  if (o.coat) skirt(1.02, o.coat, .165, o.cw ?? .27, o.coatCol ?? top, 9, .04, .06);
  if (o.border) skirt((o.hem ?? .06) + .055, o.hem ?? .06, (o.sw ?? .34) * .965, (o.sw ?? .34) * 1.015, o.border, 13, .06);
  if (o.apron) b.surf(8, 5, (u, v) => { const a = (u - .5) * 1.25, R = K.lerp(.175, (o.sw ?? .3) * 1.03, v ** .8); return [Math.sin(a) * R, 1.0 - v * .72, Math.cos(a) * R * .92]; }, C, o.apron);
  if (o.sash) { b.cyl(0, .96, 0, .182, .178, .085, C, o.sash, { seg: 14 }); b.box(.05, .6, .16, .06, .38, .015, C, o.sash); }
  if (o.belt) b.cyl(0, .98, 0, .18, .178, .035, C, o.belt, { seg: 14 });
  if (o.mantle) b.surf(18, 8, (u, v) => { const a = .55 + u * 5.2, R = .15 + v * .16 + Math.sin(u * 28) * .012 * v; return [Math.sin(a) * R * 1.3, 1.45 - v * .85 + Math.sin(a) * .04, Math.cos(a) * R]; }, C, o.mantle, { ao: .3 });
  if (o.feather) for (let k = 0; k < 7; k++) b.surf(26, 2, (u, v) => { const a = .5 + u * 5.28, q = (k + v * 1.5) / 8, R = .15 + q * .15 + v * .028 + (Math.floor(u * 26) % 2) * .012 * v; return [Math.sin(a) * R * 1.3, 1.46 - q * .8 - (Math.floor(u * 26) % 2) * .025 * v + Math.sin(a) * .04, Math.cos(a) * R]; }, 'thatch', o.feather[k % o.feather.length], { ao: .35, us: 3, vs: .5, jit: .12 });
  if (o.shield) { b.sph(0, 1.2, -.2, .27, .27, .06, 'metal', 0x2b211a, { rx: 0 }); for (const [x, y] of [[.08, .08], [-.08, .08], [.08, -.08], [-.08, -.08]]) b.sph(x, 1.2 + y, -.258, .018, .018, .012, 'metal', 0xc79a3a, { seg: 6 }); }
  if (o.sword) { for (let i = 0; i < 6; i++) b.beam([.2, .95 - i * .11, -.04 - i * i * .008], [.2, .84 - i * .11, -.04 - (i + 1) ** 2 * .008], .032, C, 0x5a1f1a); b.beam([.2, .95, -.04], [.2, 1.06, .02], .025, 'metal', 0xc9b06a); }
  if (o.pot) for (let i = 0; i < o.pot; i++) { b.sph(0, 1.8 + i * .2, -.01, .125 - i * .02, .1, .125 - i * .02, 'flat', i ? 0x9c5a35 : 0xa9663d); b.cyl(0, 1.87 + i * .2, -.01, .05, .075, .05, 'flat', 0x9c5a35, { seg: 10 }); }
  if (o.basket) { b.cyl(0, 1.7, -.01, .17, .24, .13, 'thatch', 0xb89658, { seg: 14 }); for (let i = 0; i < 9; i++) b.sph(Math.cos(i * 2.4) * .13, 1.84, Math.sin(i * 2.4) * .13, .075, .05, .06, 'flat', o.basket, { seg: 6 }); }
  if (o.pack) b.box(0, 1.05, -.25, .34, .42, .22, 'bark', 0x9a7b52);
  one(b).children.slice().forEach(m => g.add(m));
  // limbs
  const slv = o.slv === 0 ? skin : (o.slvCol ?? (bare ? skin : top)), fc = o.slv == 1 || bare ? skin : slv, hand = b2 => { b2.sph(0, -.27, .008, .032, .052, .022, C, skin, { seg: 8 }); if (o.bangle) b2.cyl(0, -.235, 0, .035, .035, .05, 'metal', o.bangle, { seg: 10 }); };
  const arms = [], fore = [], legs = [];
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * .205 * wide, 1.375, 0); a.add(limbMesh(.27, o.puff ? .075 : .056, .043, slv)); const f = new THREE.Group(); f.position.y = -.265; f.add(limbMesh(.23, .043, .032, fc, b2 => { hand(b2); if (s > 0 && o.hold) o.hold(b2); })); a.add(f); g.add(a); arms.push(a); fore.push(f);
    const l = new THREE.Group(); l.position.set(s * .082, .88, 0); const shoe = o.shoe ?? (o.barefoot ? skin : 0x3a2a1e); if (o.peg && s > 0) l.add(limbMesh(.36, .088, .05, o.breech, b2 => { b2.sph(0, -.17, 0, .13, .24, .135, C, o.breech, { seg: 12 }); b2.cyl(0, -.88, 0, .022, .04, .54, 'plank', 0x7a5a38, { seg: 8 }); for (const y of [-.5, -.66]) b2.cyl(0, y, 0, .038, .039, .025, 'metal', 0xd8d8d8, { seg: 10 }); })); else l.add(limbMesh(.8, .088, .047, o.hose ?? (o.legs ?? skin), b2 => { b2.sph(0, -.835, .045, .046, .04, .115, C, shoe, { seg: 8 }); if (o.breech) b2.sph(0, -.17, 0, .125 * (o.bw || 1), .24, .13 * (o.bw || 1), C, o.breech, { seg: 12 }); if (o.boots) b2.cyl(0, -.82, 0, .06, .066, .36, C, o.boots, { seg: 10 }); })); g.add(l); legs.push(l); }
  g.scale.setScalar(S); g.userData = { arms, fore, legs, ph: (o.seed || 1) * 1.7, act: o.act || 'idle' };
  g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.frustumCulled = true; } }); return g;
};
K.pose = (g, t, sp) => { const u = g.userData, { arms: [L, R], fore: [l, r], legs: [p, q] } = u, k = t * 1 + u.ph, s = Math.sin; for (const x of [L, R, l, r, p, q]) x.rotation.set(0, 0, 0); g.rotation.x = g.rotation.z = 0; u.lift = 0;
  switch (u.act) {
    case 'walk': { const w = s(k * 4.6 * (sp || 1)), a = u.stride ?? .42; p.rotation.x = w * a; q.rotation.x = -w * a; L.rotation.x = -w * .4; R.rotation.x = w * .4; l.rotation.x = r.rotation.x = -.3; u.lift = Math.abs(s(k * 4.6 * (sp || 1))) * .02; if (u.carry) { R.rotation.set(-2.75, 0, -.12); r.rotation.x = -.55; } if (u.haul) { L.rotation.x = R.rotation.x = -.9; } break; }
    case 'hammer': { const w = Math.max(-1, s(k * 5)); R.rotation.x = -1.35 + w * .55; r.rotation.x = -.5 + w * .3; L.rotation.x = -.95; l.rotation.x = -.5; g.rotation.x = .12; break; }
    case 'work': { const w = s(k * 2.6); R.rotation.x = -.85 + w * .22; L.rotation.x = -.85 - w * .22; l.rotation.x = r.rotation.x = -.65; g.rotation.x = .1; break; }
    case 'talk': { R.rotation.x = -.5 + s(k * 1.9) * .32; r.rotation.x = -1.1 + s(k * 2.7) * .35; R.rotation.z = -.12; L.rotation.z = .1; l.rotation.x = -.25; g.rotation.z = s(k * .7) * .015; break; }
    case 'cheer': { R.rotation.x = -2.5 + s(k * 4) * .35; r.rotation.x = -.3; L.rotation.x = -.4; l.rotation.x = -.6; break; }
    case 'point': { R.rotation.x = -1.45 + s(k * .8) * .04; R.rotation.z = -.25; l.rotation.x = -.4; L.rotation.z = .15; break; }
    case 'sit': { u.lift = -.72; p.rotation.set(-1.5, -.6, 0); q.rotation.set(-1.5, .6, 0); const w = s(k * 2.4); L.rotation.x = -.75 + w * .12; R.rotation.x = -.75 - w * .15; l.rotation.x = r.rotation.x = -.7; break; }
    case 'stool': { u.lift = -.42; p.rotation.x = q.rotation.x = -1.25; L.rotation.x = R.rotation.x = -.7 + s(k * 1.5) * .08; l.rotation.x = r.rotation.x = -.6; break; }
    case 'row': { u.lift = -.55; p.rotation.x = q.rotation.x = -1.45; const w = s(k * 1.7); g.rotation.x = .12 + w * .22; L.rotation.x = R.rotation.x = -1.15 - w * .3; l.rotation.x = r.rotation.x = -.35 + w * .3; break; }
    case 'skate': { const w = s(k * 2.2); g.rotation.x = .1; g.rotation.z = w * .09; p.rotation.x = w * .55; q.rotation.x = -w * .55; L.rotation.x = -w * .7; R.rotation.x = w * .7; L.rotation.z = -.25; R.rotation.z = .25; break; }
    case 'guard': { R.rotation.x = -.75; r.rotation.x = -.75; L.rotation.z = -.08; break; }
    default: { const w = s(k * 1.1); L.rotation.z = -.06; R.rotation.z = .06; l.rotation.x = -.2 + w * .04; r.rotation.x = -.25 - w * .05; g.rotation.z = s(k * .5) * .012; } } };

// ---------- four-legged animals ----------
K.beast = (kind, col, o = {}) => { const g = new THREE.Group(), b = new Batch((o.seed || 1) * 3); b.jit = .04; b.ev = o.ev ?? 1; const C = 'cloth';
  const D = { horse: { L: 1.5, h: 1.05, R: .3, leg: .078, neck: [.42, .6], head: [.13, .16, .42], tail: .7 }, cow: { L: 1.45, h: .85, R: .34, leg: .08, neck: [.34, .2], head: [.13, .15, .27], tail: .7, horn: 1 }, zebu: { L: 1.4, h: .85, R: .31, leg: .075, neck: [.36, .32], head: [.12, .14, .27], tail: .75, horn: 1.5, hump: 1 }, camel: { L: 1.45, h: 1.45, R: .36, leg: .08, neck: [.85, .72], head: [.11, .12, .28], tail: .5, camel: 1 }, elephant: { L: 2.4, h: 1.5, R: .82, leg: .23, neck: [.5, .35], head: [.45, .52, .42], tail: .9, eleph: 1 }, pig: { L: .8, h: .33, R: .22, leg: .045, neck: [.22, .02], head: [.13, .14, .2], tail: .15 }, goat: { L: .72, h: .48, R: .17, leg: .035, neck: [.22, .28], head: [.07, .08, .15], tail: .1, horn: .6 }, dog: { L: .62, h: .36, R: .125, leg: .026, neck: [.17, .1], head: [.07, .072, .16], tail: .34, lang: 0 }, langur: { L: .42, h: .38, R: .1, leg: .028, neck: [.1, .12], head: [.065, .075, .07], tail: .75, lang: 1 }, deer: { L: .95, h: .78, R: .19, leg: .035, neck: [.32, .45], head: [.07, .08, .17], tail: .12 }, ox: { L: 1.5, h: .8, R: .36, leg: .08, neck: [.3, .1], head: [.14, .16, .27], tail: .7, horn: 1 } }[kind], y = D.h + D.R * .8;
  b.surf(16, 12, (u, v) => { const a = u * 6.2832, t = v * 2 - 1, k = Math.pow(1 - Math.pow(Math.abs(t), 3.2), .5) * (1 - .1 * t * (kind == 'horse' ? -1 : 1)); return [-Math.sin(a) * D.R * k * .86, y + Math.cos(a) * D.R * k * (D.eleph ? 1.05 : 1) - (kind == 'horse' ? Math.cos(t * 2.2) * .03 : 0), t * D.L / 2]; }, C, col, { ao: .3 });
  const nx = D.L / 2 - D.R * .35, hz = nx + D.neck[0], hy = y + D.neck[1]; b.beam([0, y + D.R * .1, nx], [0, hy, hz], D.R * 1.45, C, col, { round: 1, t1: D.R * (D.eleph ? .5 : .42), seg: 10 }); b.sph(0, hy + .02, hz, D.head[0], D.head[1], D.head[2] * .6, C, col, { seg: 12 });
  if (!D.eleph) { b.sph(0, hy - D.head[2] * .3, hz + D.head[2] * .55, D.head[0] * .68, D.head[1] * .62, D.head[2] * .6, C, D.lang ? 0x15110f : col, { rx: .35 }); for (const s of [-1, 1]) { b.sph(s * D.head[0] * .8, hy + D.head[1] * .9, hz - .02, D.head[0] * .22, D.head[1] * .5, .03, C, col, { rz: -s * (D.horn ? 1.1 : .35), seg: 6 }); b.sph(s * D.head[0] * .82, hy + .03, hz + D.head[2] * .22, .017, .017, .017, 'flat', 0x0c0a08, { seg: 6 }); } }
  if (D.horn) for (const s of [-1, 1]) { b.beam([s * D.head[0] * .5, hy + D.head[1] * .8, hz], [s * D.head[0] * 1.6, hy + D.head[1] * .9 + .16 * D.horn, hz + .03], .05, 'flat', 0x4a4038, { round: 1, t1: .017 }); b.beam([s * D.head[0] * 1.6, hy + D.head[1] * .9 + .16 * D.horn, hz + .03], [s * D.head[0] * 1.5, hy + D.head[1] * .9 + .34 * D.horn, hz + .02], .034, 'flat', 0x3a322b, { round: 1, t1: .005 }); }
  if (D.hump) b.sph(0, y + D.R * 1.02, nx - .16, .13, .2, .2, C, col); if (D.camel) b.sph(0, y + D.R * .95, -.04, .24, .42, .42, C, K.mix(col, 0x5a3b20, .25));
  if (kind == 'horse') { b.beam([0, y + D.R * .75, nx + .02], [0, hy + .16, hz - .06], .07, C, o.mane ?? 0x1c1410); }
  if (D.eleph) { let p = [0, hy - .1, hz + .3]; for (let i = 0; i < 7; i++) { const q = [0, p[1] - .27, p[2] + [.18, .1, .03, -.02, -.02, .05, .12][i]]; b.beam(p, q, .34 - i * .036, C, col, { round: 1, t1: .155 - i * .018, seg: 9 }); p = q; } for (const s of [-1, 1]) { b.surf(8, 6, (u, v) => [s * (.4 + v * .34 + Math.sin(u * 3.1) * .05), hy + .42 - u * 1.0 - v * .1, hz - .06 - v * .38 * Math.sin(u * 2.6 + .3)], C, K.mix(col, 0xb08878, .2)); b.beam([s * .2, hy - .3, hz + .34], [s * .27, hy - .62, hz + .95], .1, 'flat', 0xe9dfc6, { round: 1, t1: .02 }); b.sph(s * .39, hy + .1, hz + .22, .03, .03, .03, 'flat', 0x0c0a08, { seg: 6 }); b.sph(s * .2, hy + .42, hz + .04, .22, .2, .24, C, col); } }
  b.beam([0, y + D.R * .4, -D.L / 2 + .03], [0, y + D.R * .4 - D.tail * (D.lang ? -.6 : .85), -D.L / 2 - .16 - (D.lang ? .3 : 0)], D.eleph ? .07 : .035, C, kind == 'horse' ? 0x1c1410 : col, { round: 1, t1: .012 });
  if (o.dress) o.dress(b, D, y, nx); one(b).children.slice().forEach(m => g.add(m)); const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const l = new THREE.Group(); l.position.set(sx * D.R * .52, D.h + D.R * .35, sz * (D.L / 2 - D.R * .62)); const q = new Batch(4); q.jit = .02; const H = D.h + D.R * .35; q.cyl(0, -H * .5, 0, D.leg * .95, D.leg * 1.7, H * .5, C, col, { seg: 8 }); q.cyl(0, -H, 0, D.leg * (D.eleph ? 1.05 : .72), D.leg * .95, H * .5, C, o.sock ?? col, { seg: 8 }); q.cyl(0, -H, .012, D.leg * 1.05, D.leg * .85, D.h * .08, 'flat', D.eleph ? 0x8a8074 : 0x1e1813, { seg: 8 }); l.add(one(q)); g.add(l); legs.push(l); }
  g.scale.setScalar(o.s || 1); g.userData = { qlegs: legs, ph: (o.seed || 1) * 2.1, act: o.act || 'stand', gait: { elephant: 2.2, camel: 2.6 }[kind] || 4.2 }; g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g; };
K.beastPose = (g, t) => { const u = g.userData; if (u.act == 'walk') { const w = t * u.gait + u.ph; [0, Math.PI, Math.PI * 1.5, Math.PI * .5].forEach((p, i) => u.qlegs[i].rotation.x = Math.sin(w + p) * .36); } else g.rotation.z = Math.sin(t * .6 + u.ph) * .006; };

// ---------- boats ----------
K.hull = (b, L, W, H, o = {}) => { const sh = o.sheer ?? .3, st = o.stern ?? .25, col = o.col ?? 0x6d5238, mat = o.mat ?? 'plank', f = (u, v, k) => { const t = v * 2 - 1, w = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), t < 0 ? 5 : 2.4)), .75) * (t < 0 ? 1 - st * (-t) ** 3 * .6 : 1) + (t < -.6 ? st * (-t - .6) : 0), a = (u - .5) * Math.PI, top = H + sh * t * t * (t < 0 ? (o.aft ?? 1) : 1); return [Math.sin(a) * W / 2 * w * k * (Math.abs(Math.sin(a)) ** .2), top - (top * (1 - (1 - Math.cos(a) ** (o.box ? .45 : .8)) )) * (.98) * (k < 1 ? .86 : 1), t * L / 2 * (1 - (1 - Math.abs(Math.sin(a))) * (o.rake ?? .1)) * k]; };
  b.surf(14, 24, (u, v) => f(1 - u, v, 1), mat, col, { us: Math.max(1, W), vs: Math.max(1, L / 4) }); if (!o.solid) b.surf(14, 24, (u, v) => f(u, v, .95), mat, K.mix(col, 0x201810, .3), { us: Math.max(1, W), vs: Math.max(1, L / 4) }); return b; };
K.boat = (o = {}) => { const g = new THREE.Group(), b = new Batch(o.seed || 1); g.userData.live = 1; b.ev = o.ev ?? 2; K.hull(b, o.L || 6.7, o.W || 1.5, o.H || .55, o); if (!o.canoe) for (const z of [-1.6, -.4, .9]) b.box(0, .34, z, (o.W || 1.5) * .8, .05, .28, 'plank', 0x7d6248); if (o.extra) o.extra(b); return b.build(g); };
K.ship = (b, L, W, H, o = {}) => { const col = o.col ?? 0x4d3a2a; K.hull(b, L, W, H, { sheer: L * .1, aft: 1.5, stern: 1, col, box: 1, rake: .12 }); b.box(0, H * .62, 0, W * .82, .2, L * .74, 'plank', 0x9a8262); b.box(0, H * .8, -L * .37, W * .72, H * .95, L * .17, 'plank', K.mix(col, 0x8a6a40, .4)); b.box(0, H * .75, L * .36, W * .5, H * .5, L * .1, 'plank', col);
  const M = o.masts || [[-L * .28, L * .55], [0, L * .85], [L * .26, L * .72]]; M.forEach(([z, h], i) => { b.beam([0, H * .4, z], [0, H * .4 + h, z], L * .016, 'plank', 0x8a704e, { round: 1, seg: 8 }); for (const [f, w] of [[.5, 1], [.8, .62]]) { const y = H * .4 + h * f, sw = W * 1.9 * w; b.beam([-sw / 2, y, z], [sw / 2, y, z], L * .009, 'plank', 0x7d6243, { round: 1 }); if (o.sail) b.surf(8, 8, (u, v) => [(u - .5) * sw * .94, y - v * h * .27, z + .2 + Math.sin(u * 3.14) * Math.sin(v * 3.14) * L * .05], 'cloth', o.sail, { us: 6, vs: 6 }); else b.beam([-sw * .47, y - .18, z + .05], [sw * .47, y - .18, z + .05], L * .02, 'cloth', 0xd9cdb0, { round: 1 }); } for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.beam([s * W * .47, H, z - 1 + k * .7], [0, H * .4 + h * .78, z], .035, 'cloth', 0x2c241c); b.surf(5, 2, (u, v) => [u * L * .09, H * .4 + h + .9 - v * L * .035 + Math.sin(u * 5) * .1, z], 'cloth', (o.flags || [0xb03028])[i % (o.flags || [1]).length]); }); b.beam([0, H * 1.1, L * .45], [0, H * 2, L * .68], L * .013, 'plank', 0x8a704e, { round: 1 }); return b; };

// ---------- smoke, fire, birds ----------
K.smoke = (parent, x, y, z, s = 1, col = 0xb8b2aa, n = 9) => { const a = []; for (let i = 0; i < n; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.puff.t, color: col, transparent: true, depthWrite: false, opacity: .3 })); parent.add(m); a.push(m); } parent.userData.tick.push(t => a.forEach((m, i) => { const k = ((t * .09 + i / n) % 1); m.position.set(x + (k * k * 6 + Math.sin(t * .5 + i) * .25) * s, y + k * 11 * s, z + Math.cos(t * .4 + i * 2) * .3 * s); m.scale.setScalar((.7 + k * 4.5) * s); m.material.opacity = Math.sin(k * 3.14) * .34; })); };
K.fire = (parent, x, y, z, s = 1, light) => { const a = []; for (let i = 0; i < 7; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.puff.t, color: i % 2 ? 0xff7a1c : 0xffc24a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); parent.add(m); a.push(m); } const L = light && new THREE.PointLight(0xff8a38, 18 * s, 16 * s, 1.8); if (L) { L.position.set(x, y + .8 * s, z); parent.add(L); } parent.userData.tick.push(t => { a.forEach((m, i) => { const k = (t * 1.5 + i / 7) % 1; m.position.set(x + Math.sin(i * 9 + t * 3) * .1 * s, y + k * .85 * s, z + Math.cos(i * 5 + t * 4) * .1 * s); m.scale.setScalar((1 - k * .75) * .62 * s); m.material.opacity = 1 - k; }); if (L) L.intensity = (15 + Math.sin(t * 13) * 3 + Math.sin(t * 7.3) * 3) * s; }); };
K.birds = (parent, n, cx, cy, cz, R, col, s = 1) => { const B = []; for (let i = 0; i < n; i++) { const g = new THREE.Group(), w = []; for (const k of [-1, 1]) { const q = new Batch(1); q.surf(4, 2, (u, v) => [k * u * .62, Math.sin(u * 2.6) * .06, (v - .5) * .26 * (1 - u * .7) - u * u * .16], 'cloth', col); const m = one(q); g.add(m); w.push(m); } const q = new Batch(1); q.sph(0, 0, 0, .06, .06, .24, 'cloth', col, { seg: 8 }); g.add(one(q)); g.scale.setScalar(s); parent.add(g); B.push([g, w, i]); } parent.userData.tick.push(t => B.forEach(([g, w, i]) => { const a = t * .16 * (1 + i % 3 * .2) + i * 2.1, r = R * (.5 + (i * .37 % 1) * .6); g.position.set(cx + Math.cos(a) * r, cy + Math.sin(a * 1.7 + i) * 4 + i % 5, cz + Math.sin(a) * r); g.rotation.set(0, -a, .3); const f = Math.sin(t * 7 + i) * Math.max(0, Math.sin(t * .5 + i)) * .6 + .12; w[0].rotation.z = -f; w[1].rotation.z = f; })); };
})();
