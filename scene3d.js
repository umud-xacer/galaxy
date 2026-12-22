/* ===== 3D QATLAM (Three.js) =====
   O'yin mantig'i index.html da o'zgarmagan holda qoladi. Bu modul uning holatini
   (faol ekran, hearts, bx, W, H) har kadrda o'qib, 3D sahnada chizadi.
   WebGL yoki kutubxona ishlamasa, body ga "three" klassi qo'shilmaydi va eski 2D ko'rinish qoladi. */
import * as T from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { Water } from './vendor/Water.js';
import { RGBELoader } from './vendor/RGBELoader.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const el = id => document.getElementById(id);
const FOV = 40, DIST = 12, VIEW_H = 2 * DIST * Math.tan(FOV * Math.PI / 360); // z=0 da ko'rinadigan balandlik
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? .25 : 1;

/* ---------- renderer ---------- */
const canvas = document.createElement('canvas');
canvas.id = 'gl';
const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = T.NeutralToneMapping;
const cam = new T.PerspectiveCamera(FOV, 1, .1, 200);
let VW = 1, VH = 1, quality = 1, dpr = 1;
const BUDGET = 1.5e6; // chiziladigan piksellar chegarasi: katta Retina ekranda ham videokarta ulgursin
function resize() {
  VW = innerWidth; VH = innerHeight;
  dpr = Math.max(.7, Math.min(2, devicePixelRatio || 1, Math.sqrt(BUDGET / (VW * VH))) * quality); R.setPixelRatio(dpr); R.setSize(VW, VH, false);
  cam.aspect = VW / VH; cam.updateProjectionMatrix();
}
addEventListener('resize', resize);

/* yaltiroqlik uchun sun'iy studiya yorug'ligi */
const env = (() => {
  const s = new T.Scene(); s.background = new T.Color(0xffd9e6);
  const panel = (c, k, x, y, z, w, h) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(0xffffff, 6, -4, 6, 5, 4, 2.5); panel(0xffe0b0, 4, 6, 3, 2, 2, 5); panel(0xc79bff, 2, -6, -2, -3, 4, 4); panel(0xb0506f, .6, 0, -7, 0, 14, 14);
  const p = new T.PMREMGenerator(R), t = p.fromScene(s, .04).texture; p.dispose(); return t;
})();
/* suratga olingan materiallar (fx/MANBALAR.txt). Kelmasa modul to'xtaydi va 2D ko'rinish qoladi */
const load = new T.TextureLoader(), img = (n, srgb, rep) => load.loadAsync('fx/' + n + '.webp').then(t => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } t.anisotropy = 8; return t; });
const F = {};
try {
  await Promise.all(Object.entries({
    meadow: ['meadow', 1], sky: ['sky', 1], bokeh: ['bokeh', 1], cloud1: ['cloud1', 1], cloud2: ['cloud2', 1], cloud3: ['cloud3', 1], blossom: ['blossom', 1], firs: ['firs', 1], moon: ['moon', 1],
    wood: ['wood', 1, [6, 3.4]], woodN: ['wood_n', 0, [6, 3.4]], bark: ['bark', 1, [2, 1]], barkN: ['bark_n', 0, [2, 1]], linenN: ['linen_n', 0, [2, 2]]
  }).map(async ([k, a]) => { F[k] = await img(...a); }).concat(new RGBELoader().loadAsync('fx/env.hdr').then(t => { t.mapping = T.EquirectangularReflectionMapping; F.hdr = t; })));
} catch (e) { window.no3d && window.no3d(); throw e; }
const skyEnv = (() => { const p = new T.PMREMGenerator(R), t = p.fromEquirectangular(F.hdr).texture; p.dispose(); return t; })(); // haqiqiy shafaq yorug'ligi
/* foto-fon: ufq chizig'i ekrandagi hy (px) balandlikka tushadi va ekranni doim to'ldiradi */
function plate(tex, hor, z) {
  const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex, toneMapped: false, depthWrite: false })), a = tex.image.width / tex.image.height; m.renderOrder = -9;
  m.fit = (hy, pan = 0) => {
    const H = Math.max(hy / hor, (VH - hy) / (1 - hor), VW * 1.12 / a) * 1.1, u = VIEW_H / VH * (DIST - z) / DIST;
    m.scale.set(H * a * u, H * u, 1); m.position.set(pan * (H * a - VW) * .4 * u, (VH / 2 - hy - (.5 - hor) * H) * u, z);
  }; return m;
}
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .28, metalness: .05, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };

/* ---------- shakllar ---------- */
function lobe(s, k) { s.bezierCurveTo(.15 * k, .95, 1.05 * k, 1, 1.05 * k, .3); s.bezierCurveTo(1.05 * k, -.3, .35 * k, -.6, 0, -1); }
function heartShape() {
  const s = new T.Shape(); s.moveTo(0, .45); lobe(s, -1);
  s.bezierCurveTo(.35, -.6, 1.05, -.3, 1.05, .3); s.bezierCurveTo(1.05, 1, .15, .95, 0, .45); return s;
}
function halfHeart(k) { // singan yurakning bir bo'lagi
  const s = new T.Shape(); s.moveTo(0, .45); lobe(s, k);
  s.lineTo(.2, -.6); s.lineTo(-.18, -.25); s.lineTo(.2, .1); s.lineTo(0, .45); return s;
}
function starShape() {
  const s = new T.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .5 : 1.05; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  s.closePath(); return s;
}
/* folga shar: shakl ichida "shishgan parda" tenglamasi yechiladi, chetida payvand choki va burmalari bor */
function balloon(shape, seg, rings, depth = .62) {
  const N = 72, L = 1.25, pts = shape.getSpacedPoints(160), inside = (x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (a.y > y !== b.y > y && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
  const m = new Uint8Array(N * N), h = new Float32Array(N * N), P = i => (i / (N - 1) * 2 - 1) * L;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) m[j * N + i] = inside(P(i), P(j)) ? 1 : 0;
  const q = (2 * L / (N - 1)) ** 2; for (let k = 0; k < 260; k++) for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const o = j * N + i; if (m[o]) h[o] += 1.85 * ((h[o - 1] + h[o + 1] + h[o - N] + h[o + N] + q) / 4 - h[o]); }
  const at = (x, y) => { const u = (x / L + 1) / 2 * (N - 1), v = (y / L + 1) / 2 * (N - 1), i = clamp(u | 0, 0, N - 2), j = clamp(v | 0, 0, N - 2), a = u - i, b = v - j, o = j * N + i; return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + N] * (1 - a) + h[o + N + 1] * a) * b; };
  let max = 0; for (const v of h) max = Math.max(max, v);
  const out = shape.getSpacedPoints(seg).slice(0, seg), pos = [], idx = [], R2 = rings + 1; let n = 0;
  for (const s of [1, -1]) {
    const base = n; pos.push(0, 0, s * depth * Math.sqrt(at(0, 0) / max)); n++;
    for (let k = 1; k <= R2; k++) for (let i = 0; i < seg; i++) {
      const f = k > rings ? 1.045 : 1 - (1 - k / rings) ** 1.7, x = out[i].x * f, y = out[i].y * f, e = clamp((f - .62) / .38, 0, 1) * (k > rings ? 0 : 1), w = Math.sin(i / seg * 6.28318 * 23) * .6 + Math.sin(i / seg * 6.28318 * 37 + 1) * .4;
      const z = k >= rings ? .006 : depth * Math.sqrt(Math.max(0, at(x, y)) / max) * (1 + w * .11 * e * e); pos.push(x, y, s * z); n++;
    }
    for (let i = 0; i < seg; i++) { const a = base + 1 + i, b = base + 1 + (i + 1) % seg; idx.push(...(s > 0 ? [base, a, b] : [base, b, a])); for (let k = 0; k < R2 - 1; k++) { const c = a + k * seg, d = b + k * seg; idx.push(...(s > 0 ? [c, c + seg, d, d, c + seg, d + seg] : [c, d, c + seg, d, d + seg, c + seg])); } }
  }
  const area = T.ShapeUtils.area(out), g = new T.BufferGeometry(); if (area < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.scale(.45, .45, .45); return g;
}
function puff(shape, detail, bevel = .3) { // eni ~1 birlik bo'lgan bo'rtgan shakl
  const g = new T.ExtrudeGeometry(shape, { depth: .16, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .75, bevelSegments: detail, curveSegments: detail * 3, steps: 1 });
  g.translate(0, 0, -.08); g.scale(.4, .4, .4); return g;
}
const G = {
  heart: balloon(heartShape(), 84, 9), heartHi: balloon(heartShape(), 230, 26), star: balloon(starShape(), 80, 8, .42),
  halfL: puff(halfHeart(-1), 3, .14), halfR: puff(halfHeart(1), 3, .14),
  ball: new T.SphereGeometry(1, 24, 16), box: new T.BoxGeometry(1, 1, 1)
};
const foil = (c, o) => mat(c, { metalness: .82, roughness: .2, envMap: skyEnv, envMapIntensity: 1.25, ...o });
const PINKS = [0xe0306f, 0xf5a3b8, 0xc4123f, 0xf0709a, 0xffc4b8].map(c => foil(c));
const M = {
  gold: foil(0xffc04a, { emissive: 0x6a3c00, emissiveIntensity: .3 }),
  bad: foil(0x3a2238, { roughness: .34 }), life: foil(0x2fbf72), white: mat(0xffffff, { roughness: .6 }), ink: mat(0x4a1a35, { roughness: .15 })
};
function makeFalling(kind) {
  const g = new T.Group();
  if (kind === 'gold') g.add(new T.Mesh(G.star, M.gold));
  else if (kind === 'bad') {
    const a = mesh(G.halfL, M.bad, -.06), b = mesh(G.halfR, M.bad, .06); a.rotation.z = .13; b.rotation.z = -.13; g.add(a, b);
  } else if (kind === 'life') {
    g.add(new T.Mesh(G.heart, M.life));
    for (const [w, h] of [[.36, .11], [.11, .36]]) { const c = mesh(G.box, M.white, 0, .02, 0); c.scale.set(w, h, .36); g.add(c); }
  } else g.add(new T.Mesh(G.heart, PINKS[Math.random() * PINKS.length | 0]));
  return g;
}

/* ====================== KUNDUZGI DUNYO (menyu + o'yin) ====================== */
const day = new T.Scene(); day.environment = skyEnv;
{ const s = new T.DirectionalLight(0xffeadc, 1.5); s.position.set(4, 7, 8); day.add(s); }
const daySky = plate(F.sky, .5615, -24); day.add(daySky);
const clouds = []; // haqiqiy bulut suratlari, qatlam-qatlam suzadi
for (let i = 0; i < 6; i++) {
  const t = F['cloud' + (i % 3 + 1)], c = new T.Mesh(new T.PlaneGeometry(t.image.width / t.image.height, 1), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, opacity: rnd(.75, .95) }));
  c.userData = { u: (i + rnd(.1, .6)) / 6, v: rnd(.03, .34), z: -22 + i * 2.2, sp: .002 + i * .0011 }; c.scale.set(i % 2 ? 1 : -1, 1, 1).multiplyScalar(rnd(3, 4.6)); c.material.side = T.DoubleSide; c.renderOrder = -8 + i; clouds.push(c); day.add(c);
}
const stringG = (() => { const p = []; for (let i = 0; i <= 14; i++) p.push(new T.Vector3(Math.sin(i * .55) * .035 * i / 6, -.45 - i * .1, Math.cos(i * .5) * .03)); return new T.TubeGeometry(new T.CatmullRomCurve3(p), 26, .006, 4); })(), stringM = mat(0xfff3ea, { roughness: .5 });
const drift = []; // orqada suzib yuruvchi yuraklar
for (let i = 0; i < 16; i++) {
  const m = new T.Mesh(G.heart, PINKS[i % PINKS.length]);
  m.userData = { u: i % 2 ? rnd(0, .27) : rnd(.73, 1), v: Math.random(), z: rnd(-8, -2.5), sp: rnd(.012, .03), ph: rnd(0, 6), s: rnd(.5, 1.05) }; m.add(new T.Mesh(stringG, stringM)); drift.push(m); day.add(m);
}

/* bosh qahramon: ko'zli yurak */
const hero = new T.Group(); day.add(hero);
const heroBody = new T.Group(); hero.add(heroBody);
heroBody.add(new T.Mesh(G.heartHi, foil(0xd01045, { roughness: .16 })));
/* "HA" ekrani uchun ikkinchi yurak, natija uchun kubok-yulduz */
const mate = new T.Mesh(G.heartHi, foil(0xf2a7b0, { roughness: .16 })); day.add(mate);
const trophy = new T.Mesh(G.star, M.gold); day.add(trophy);

/* savat: eni 1 birlik */
const basket = new T.Group(); day.add(basket);
{
  const w1 = mat(0xc9854a, { roughness: .75 }), w2 = mat(0xe3a765, { roughness: .75 }), rim = mat(0xff6fa5, { roughness: .4 });
  const N = 7, H0 = .44, rad = t => .35 + .13 * Math.pow(t, .7);
  basket.add(mesh(new T.CylinderGeometry(.34, .34, .04, 32), w1, 0, -.22));
  basket.add(new T.Mesh(new T.CylinderGeometry(.455, .335, H0, 32, 1, true), mat(0x9a5f33, { roughness: .95, side: T.DoubleSide })));
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), r = mesh(new T.TorusGeometry(rad(t), .034, 8, 40), i % 2 ? w2 : w1, 0, -H0 / 2 + t * H0); r.rotation.x = Math.PI / 2; basket.add(r);
  }
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2, s = mesh(G.box, w2, Math.sin(a) * .425, 0, Math.cos(a) * .425); s.scale.set(.05, H0, .025); s.rotation.set(.27, a, 0, 'YXZ'); basket.add(s);
  }
  const top = mesh(new T.TorusGeometry(.485, .045, 10, 44), rim, 0, H0 / 2 + .01); top.rotation.x = Math.PI / 2; basket.add(top);
  basket.add(mesh(new T.TorusGeometry(.46, .03, 10, 40, Math.PI), w1, 0, H0 / 2));
  const bow = mesh(G.heart, PINKS[0], 0, 0, .47); bow.scale.setScalar(.3); basket.add(bow);
}
new GLTFLoader().loadAsync('fx/basket/basket.gltf').then(g => { // haqiqiy to'qilgan savat
  const b = new T.Box3().setFromObject(g.scene), z = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), o = new T.Group(); g.scene.position.sub(c); o.add(g.scene); if (z.z > z.x) g.scene.parent.rotation.y = Math.PI / 2;
  const w = Math.max(z.x, z.z); const k = new T.Group(); k.add(o); k.scale.set(1.12 / w, .5 / z.y, 1.05 / w);
  g.scene.traverse(m => { if (m.isMesh) { m.material.color.set(0xffd9b8); m.material.envMapIntensity = 1.5; } });
  [...basket.children].forEach(x => { if (!filling.includes(x)) basket.remove(x); }); basket.add(k);
  const bow = makeBow(satin); bow.scale.setScalar(.62); bow.rotation.x = 1.25; bow.position.set(0, .02, .43); basket.add(bow);
}).catch(() => {});
const filling = []; // savat ichida yig'ilayotgan yuraklar
for (let i = 0; i < 12; i++) {
  const a = i * 2.4, r = .1 + .2 * Math.sqrt(i / 12), m = mesh(G.heart, PINKS[i % PINKS.length], Math.cos(a) * r, .1 + (i % 3) * .05, Math.sin(a) * r);
  m.scale.setScalar(.24); m.rotation.set(rnd(-1, 0), rnd(-1, 1), rnd(-1, 1)); m.visible = false; filling.push(m); basket.add(m);
}

/* uchqunlar */
const sparks = [];
for (let i = 0; i < 70; i++) { const m = new T.Mesh(G.heart, PINKS[0]); m.visible = false; m.userData = { life: 0, v: new T.Vector3(), r: 0 }; sparks.push(m); day.add(m); }
let sparkI = 0;
function burst(x, y, kind) {
  for (let i = 0; i < (kind === 'gold' ? 14 : 8); i++) {
    const s = sparks[sparkI++ % sparks.length], a = rnd(0, 6.28), v = rnd(1.2, 3.2);
    s.geometry = kind === 'gold' ? G.star : G.heart; s.material = kind === 'gold' ? M.gold : kind === 'bad' ? M.bad : kind === 'life' ? M.life : PINKS[i % PINKS.length];
    s.position.set(x, y, .3); s.userData.v.set(Math.cos(a) * v, rnd(1.5, 4.2), Math.sin(a) * v); s.userData.life = 1; s.userData.r = rnd(-6, 6); s.visible = true;
  }
}

/* ====================== KECHKI KO'PRIK ====================== */
function skyTexture(stops) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([o, k]) => g.addColorStop(o, k)); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function dot(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(.35, outer); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
const softDot = dot('rgba(255,255,255,1)', 'rgba(255,255,255,.35)');
const glow = (color, s, o = 1) => { const p = new T.Sprite(new T.SpriteMaterial({ map: softDot, color, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false })); p.scale.setScalar(s); return p; };
function starField(n, place, size) {
  const p = new Float32Array(n * 3), c = new Float32Array(n * 3), k = new T.Color();
  for (let i = 0; i < n; i++) { const v = place(i); p.set(v.slice(0, 3), i * 3); k.set(v[3] || 0xffffff); c.set([k.r, k.g, k.b], i * 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
  return new T.Points(g, new T.PointsMaterial({ size, map: softDot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
}

const night = new T.Scene(); night.environment = env; night.environmentIntensity = .16;
night.background = skyTexture([[0, '#0c0e2c'], [.5, '#272a63'], [1, '#4b3f80']]); night.fog = new T.Fog(0x2c2c66, 22, 60);
night.add(new T.HemisphereLight(0x8f9cff, 0x2a1b45, 1.1));
{
  const l = new T.DirectionalLight(0xdfe6ff, 2.2); l.position.set(2.6, 8, -6); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .02;
  Object.assign(l.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 22 }); night.add(l);
  const f = new T.DirectionalLight(0xffdcc8, 1.7); f.position.set(-2.5, 4.5, 9); night.add(f);
}
const nightStars = starField(700, () => { const a = rnd(-1.5, 1.5); return [Math.sin(a) * 45, rnd(0, 34), -Math.cos(a) * 45, [0xffffff, 0xffe9b0, 0xc9d4ff][Math.random() * 3 | 0]]; }, .5); night.add(nightStars);

const moon = new T.Group(); moon.position.set(.35, 4.5, -15); night.add(moon);
{
  const b = mesh(new T.SphereGeometry(1.7, 48, 32), new T.MeshBasicMaterial({ map: F.moon, color: new T.Color(2.15, 1.85, 1.38), fog: false, toneMapped: false })); b.rotation.x = .2; moon.add(b); moon.userData.ball = b;
  const g = glow(0xffd9a8, 9, .5); g.material.fog = false; moon.add(g);
}

for (const [n, x, y, z, k, o] of [[3, -3.4, 6.1, -17, 4.2, .5], [2, 5.5, 7.6, -19, 5.5, .42], [2, -11, 9.5, -22, 6.5, .35], [3, 11, 5.4, -20, 4.5, .4]]) { // oy nuridagi bulutlar
  const t = F['cloud' + n], c = mesh(new T.PlaneGeometry(t.image.width / t.image.height, 1), new T.MeshBasicMaterial({ map: t, color: 0x8f86c8, transparent: true, opacity: o, depthWrite: false, fog: false }), x, y, z); c.scale.setScalar(k); night.add(c);
}
/* suv: oy, ko'prik va odamlarni haqiqiy aks ettiradi; to'lqin teksturasi shu yerda hisoblanadi */
const ripples = (() => {
  const n = 256, w = [], h = (x, y) => { let v = 0; for (const [a, b, p, k] of w) v += k * Math.sin((a * x + b * y) / n * 6.28318 + p); return v; };
  for (let i = 0; i < 26; i++) { const a = Math.round(rnd(-14, 14)), b = Math.round(rnd(-14, 14)), l = Math.hypot(a, b) || 1; w.push([a, b, rnd(0, 6.28), 1.6 / Math.pow(l, 1.05)]); }
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const z = h(i, j), v = new T.Vector3((z - h(i + 1, j)) * 5, (z - h(i, j + 1)) * 5, 1).normalize(), o = (j * n + i) * 4; d.data.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], o); }
  x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
})();
const water = new Water(new T.PlaneGeometry(160, 160), { textureWidth: 512, textureHeight: 512, waterNormals: ripples, sunDirection: new T.Vector3(.35, 4.5, -15).normalize(), sunColor: 0xffe6b0, waterColor: 0x0b1440, distortionScale: .7, fog: true });
water.rotation.x = -Math.PI / 2; water.position.set(0, -.5, 0); water.material.uniforms.size.value = 5; { const mirror = water.onBeforeRender; let n = 0; water.onBeforeRender = (...a) => { if (n++ % 2 === 0) mirror(...a); }; } night.add(water);

const deck = x => 1.5 * (1 - (x / 4.5) ** 2);         // SVG dagi yoyning o'zi, 1 birlik = 40 SVG px
function woodTexture() { // yog'och tolalari
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#8a6245'; x.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(${Math.random() < .5 ? '48,28,16' : '190,142,102'},${rnd(.05, .28)})`; x.lineWidth = rnd(.5, 2.4); const a = rnd(0, 128), b = rnd(-6, 6); x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + b, 170, a - b, 340, a + b * .5, 512); x.stroke(); }
  for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(40,22,12,.5)'; x.beginPath(); x.ellipse(rnd(10, 118), rnd(20, 490), rnd(2, 5), rnd(5, 11), 0, 0, 7); x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
const woodMap = woodTexture(), shade = o => { o.castShadow = o.receiveShadow = true; return o; };
const planks = [0xffffff, 0xd8c7ba, 0xf0ddc8, 0xc4ad9d].map(c => mat(c, { map: woodMap, roughness: .82 })), wood2 = mat(0x7a5540, { map: woodMap, roughness: .85 }), rail = mat(0xa87a5c, { map: woodMap, roughness: .7 });
for (let i = 0; i < 56; i++) {
  const x = -4.5 + (i + .5) * 9 / 56, p = shade(mesh(G.box, planks[Math.random() * 4 | 0], x, deck(x) - .06 + rnd(-.006, .006), rnd(-.02, .02))); p.scale.set(.152, .09, 1.62); p.rotation.z = Math.atan(-3 * x / 20.25); night.add(p);
}
const arc = (dy, z, r, m) => { const pts = []; for (let i = 0; i <= 30; i++) { const x = -4.5 + i * .3; pts.push(new T.Vector3(x, deck(x) + dy, z)); } night.add(shade(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, r, 10), m))); };
const bulbs = [];
for (const z of [-.8, .8]) {
  const H = z > 0 ? .5 : .95; // oldingi panjara past: odamlar to'silmasin
  arc(H, z, .05, rail); arc(H * .52, z, .024, rail); arc(-.17, z, .11, wood2);
  for (let x = -4; x <= 4.01; x += 1) { const p = shade(mesh(new T.CylinderGeometry(.04, .05, H + .1, 10), rail, x, deck(x) + H / 2, z)); night.add(p); const k = mesh(G.ball, rail, x, deck(x) + H + .07, z); k.scale.setScalar(.065); night.add(k); }
  for (let i = 0; i < 40; i++) { const x = -4 + i * .2, sag = Math.abs(Math.sin(x * Math.PI)) * .1; bulbs.push([x, deck(x) + H - .03 - sag, z + Math.sign(z) * .05, i % 3 ? 0xffd9a0 : 0xff9cc6]); }
}
const fairy = starField(bulbs.length, i => bulbs[i], .24); night.add(fairy); const fairyCore = starField(bulbs.length, i => bulbs[i], .09); night.add(fairyCore);
const lamps = [];
for (const s of [-1, 1]) {
  const post = sprig(3, 2.35); post.position.set(4.62 * s, -.12, .85); night.add(post);
  const l = mesh(new T.CylinderGeometry(.1, .065, .26, 6), new T.MeshBasicMaterial({ color: 0xffd59a, transparent: true, opacity: .85 }), 4.62 * s, 1.86, .87); night.add(l);
  const g = glow(0xff8a4a, 2, .7); g.position.copy(l.position); night.add(g);
  const pl = new T.PointLight(0xff9a55, 9, 7); pl.position.set(4.3 * s, 1.8, 1.3); night.add(pl); lamps.push({ g, pl });
  const bank = shade(mesh(new T.SphereGeometry(1, 48, 28), mat(0x24452f, { roughness: 1, envMapIntensity: .4 }), 8.1 * s, -1.02, -.6)); bank.scale.set(4.1, 1.2, 3.6);
  { const p = bank.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .035 * Math.sin(x * 9 + z * 7) + .025 * Math.sin(z * 17 - x * 5); p.setXYZ(i, x * k, y * k, z * k); } bank.geometry.computeVertexNormals(); }
  night.add(bank);
  for (const [x, z, h] of [[6.3, -2, 2.6], [7.5, -1.1, 3.5], [8.7, -2.6, 4.2], [9.6, -.8, 3.1], [7, -3.2, 3.7]]) { const p = sprig(h * 10 % 3 | 0, h * 1.35); p.position.set(x * s, -.12, z); p.scale.x = s * (h > 3 ? 1 : -1); night.add(p); }
  const blades = new T.InstancedMesh(new T.ConeGeometry(.018, .2, 3), mat(0x4a7a4c, { roughness: 1, envMapIntensity: .5 }), 700), o = new T.Object3D();
  for (let i = 0; i < 700; i++) { const a = rnd(0, 6.28), k = Math.sqrt(Math.random()) * .93; o.position.set(8.1 * s + Math.cos(a) * k * 4.1, -1.02 + Math.sqrt(1 - k * k) * 1.2 + .05, -.6 + Math.sin(a) * k * 3.6); o.rotation.set(rnd(-.35, .35), rnd(0, 3), rnd(-.35, .35)); o.scale.setScalar(rnd(.5, 1.2)); o.updateMatrix(); blades.setMatrixAt(i, o.matrix); }
  night.add(blades);
}
function sprig(i, h) { // archa va ko'cha chirog'i: haqiqiy 3D modeldan olingan suratlar (atlas: 480+480+384+192 px)
  const [x, w] = [[0, 480], [480, 480], [960, 384], [1344, 192]][i], g = new T.PlaneGeometry(h * w / 1024, h); g.translate(0, h / 2, 0);
  const uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (x + uv.getX(k) * w) / 1536);
  return new T.Mesh(g, new T.MeshBasicMaterial({ map: F.firs, color: i === 3 ? 0xb9b2d8 : new T.Color(1.25, 1.5, 1.9), alphaTest: .42, alphaToCoverage: true, side: T.DoubleSide }));
}

function person(girl) {
  const g = new T.Group(), skin = mat(0xffd0b0, { roughness: .7 }), hair = mat(girl ? 0x4a2418 : 0x2b1a14, { roughness: .55 }), cloth = mat(girl ? 0xff5e9c : 0x4f8dff, { roughness: .6 }), pants = mat(girl ? 0xffd0b0 : 0x2c3566, { roughness: .8 });
  const legs = [-1, 1].map(s => { const l = new T.Group(); l.position.set(.075 * s, .34, 0); const b = mesh(new T.CapsuleGeometry(.05, .2, 4, 8), pants, 0, -.15); const sh = mesh(G.ball, mat(girl ? 0xffffff : 0xf2f2f2), 0, -.3, .03); sh.scale.set(.065, .045, .1); l.add(b, sh); g.add(l); return l; });
  g.add(girl ? mesh(new T.ConeGeometry(.25, .52, 20), cloth, 0, .52) : mesh(new T.CapsuleGeometry(.15, .24, 6, 14), cloth, 0, .5));
  const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set((girl ? .11 : .17) * s, .66, 0); const m = mesh(new T.CapsuleGeometry(.038, .2, 4, 8), girl ? skin : cloth, 0, -.13); a.add(m); a.rotation.z = .3 * s; g.add(a); return a; });
  const head = new T.Group(); head.position.y = .94; g.add(head);
  const sk = mesh(G.ball, skin); sk.scale.setScalar(.22); head.add(sk);
  const cap = mesh(new T.SphereGeometry(.24, 24, 16, 0, 6.3, 0, 1.6), hair, 0, .02, -.02); cap.rotation.x = -.45; head.add(cap);
  if (girl) {
    const back = mesh(new T.CapsuleGeometry(.17, .26, 6, 14), hair, 0, -.12, -.12); head.add(back);
    for (const s of [-1, 1]) { const b = mesh(G.ball, mat(0xff3d7f), .07 * s + .1, .23, .03); b.scale.set(.07, .05, .04); b.rotation.z = .5 * s; head.add(b); }
  } else { const f = mesh(G.ball, hair, .03, .17, .13); f.scale.set(.17, .07, .09); f.rotation.z = -.2; head.add(f); }
  for (const s of [-1, 1]) { const e = mesh(G.ball, M.ink, .075 * s, .01, .2); e.scale.set(.024, .034, .015); head.add(e); const c = mesh(G.ball, mat(0xff9d9d, { roughness: 1 }), .125 * s, -.05, .175); c.scale.set(.035, .022, .015); head.add(c); }
  g.scale.setScalar(1.12); night.add(g); return { g, legs, arms, head };
}
const girl = person(true), boy = person(false); // modellar yuklanguncha (yoki yuklanmasa) turadigan soddalari

/* ---------- haqiqiy odam modellari (Microsoft Rocketbox, MIT) ---------- */
const CM = .0092; // 1 sm = sahna birligi
const qA = new T.Quaternion(), qB = new T.Quaternion(), vA = new T.Vector3(), vB = new T.Vector3(), vC = new T.Vector3(), vD = new T.Vector3(), vE = new T.Vector3();
function turn(bone, dq) { bone.getWorldQuaternion(qA).premultiply(dq); bone.parent.getWorldQuaternion(qB).invert(); bone.quaternion.copy(qB.multiply(qA)); bone.updateWorldMatrix(false, true); }
const aim = new T.Quaternion();
function reach(h, side, target, pole, w) { // qo'lni nishonga cho'zish (ikki bo'g'imli IK)
  if (w <= 0) return; const up = h.b[side + '_UpperArm'], fo = h.b[side + '_Forearm'], ha = h.b[side + '_Hand'], keep = [up.quaternion.clone(), fo.quaternion.clone()];
  const a = up.getWorldPosition(vA), b = fo.getWorldPosition(vB), c = ha.getWorldPosition(vC), l1 = a.distanceTo(b), l2 = b.distanceTo(c), dir = vD.copy(target).sub(a), d = Math.min(dir.length(), (l1 + l2) * .995); dir.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = vE.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
  const el = a.clone().addScaledVector(dir, x).addScaledVector(n, y);
  turn(up, aim.setFromUnitVectors(b.clone().sub(a).normalize(), el.clone().sub(a).normalize()));
  const b2 = fo.getWorldPosition(new T.Vector3()), c2 = ha.getWorldPosition(new T.Vector3()), end = a.clone().addScaledVector(dir, d);
  turn(fo, aim.setFromUnitVectors(c2.sub(b2).normalize(), end.sub(b2).normalize()));
  up.quaternion.copy(keep[0].slerp(up.quaternion, w)); fo.quaternion.copy(keep[1].slerp(fo.quaternion, w)); up.updateWorldMatrix(false, true);
}
const tex = new T.TextureLoader(), pic = (u, srgb) => tex.loadAsync(u).then(t => { if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; });
async function human(who, stride) {
  const [g, bc, bn, hc, hn, oc] = await Promise.all([new GLTFLoader().loadAsync(`models/${who}.glb`), pic(`models/${who}_body_color.webp`, 1), pic(`models/${who}_body_normal.webp`), pic(`models/${who}_head_color.webp`, 1), pic(`models/${who}_head_normal.webp`), pic(`models/${who}_opacity_color.webp`, 1)]);
  const M3 = { body: mat(0xffffff, { map: bc, normalMap: bn, roughness: .82 }), head: mat(0xffffff, { map: hc, normalMap: hn, roughness: .58 }), opacity: mat(0xffffff, { map: oc, roughness: .6, alphaTest: .35, side: T.DoubleSide }) };
  const root = new T.Group(), b = {}, faces = []; g.scene.scale.multiplyScalar(CM); root.add(g.scene);
  g.scene.traverse(o => { if (o.isBone) b[o.name.replace('Bip01_', '')] = o; if (o.isMesh) { o.material = M3[o.material.name]; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.morphTargetInfluences) faces.push(o); } });
  const mix = new T.AnimationMixer(g.scene), act = {}; for (const c of g.animations) { act[c.name] = mix.clipAction(c); act[c.name].play(); }
  return { root, b, faces, mix, act, stride: stride * CM, dist: 0, x: null, w: 0, blink: rnd(1, 3) };
}
let couple = null;
const pause = ms => new Promise(r => setTimeout(r, ms));
let warming = 0;
async function warm(scene, gap, reflect) { // shader va teksturalarni oldindan, bo'lib-bo'lib tayyorlash: sahna ochilganda qotmasin
  warming++; const c = new T.PerspectiveCamera(60, 1, .1, 200), seen = new Set(); c.position.set(0, 2.5, 9); c.lookAt(0, 2.4, 0);
  scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'emissiveMap']) if (m[k] && m[k].image) seen.add(m[k]); });
  const jobs = [R.compileAsync(scene, c)];
  if (reflect) { const rt = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType }); R.setRenderTarget(rt); jobs.push(R.compileAsync(scene, c)); R.setRenderTarget(null); } // suvdagi aks boshqa shader variantini ishlatadi
  await Promise.all(jobs).catch(() => {});
  for (const t of seen) { R.initTexture(t); if (gap) await pause(gap); }
  await new Promise(requestAnimationFrame); // ekranning o'ziga, 1 piksel ichida: haqiqiy shader va geometriya tayyor bo'ladi
  R.setScissor(0, 0, 1, 1); R.setScissorTest(true); R.shadowMap.needsUpdate = true; try { R.render(scene, c); } finally { R.setScissorTest(false); }
  warming--; if (gap) await pause(gap * 2);
}
const loadCouple = () => Promise.all([human('girl', 129.67), human('boy', 108.6)]).then(([a, b]) => { couple = [a, b]; night.add(a.root, b.root); girl.g.visible = boy.g.visible = false; }).catch(e => console.warn('Modellar yuklanmadi, sodda figuralar qoladi', e));
const Y = new T.Vector3(0, 1, 0), hold = new T.Vector3(), pole = new T.Vector3(), nod = new T.Quaternion();
function animateCouple(t, dt, q) {
  couple.forEach((h, i) => {
    const s = i ? -1 : 1, x = ((parseFloat(el(i ? 'boy' : 'girl').style.left) || 50) / 100 * 440 - 220) / 40;
    const moved = h.x === null || Math.abs(x - h.x) > .5 ? 0 : Math.abs(x - h.x); h.x = x; h.dist += moved;
    h.w += (clamp(moved / Math.max(dt, .001) / .45, 0, 1) - h.w) * Math.min(1, dt * 7);
    const W = h.act.walk, I = h.act.idle; W.time = (h.dist / h.stride % 1) * W.getClip().duration; I.time = (t * .85 + i * 1.1) % I.getClip().duration; // oyoq sirpanmasligi uchun qadam masofaga bog'langan
    W.setEffectiveWeight(Math.max(.0001, h.w)); I.setEffectiveWeight(Math.max(.0001, 1 - h.w)); h.mix.update(0);
    const near = smooth(q / 1.4); h.root.position.set(x, deck(x), 0); h.root.rotation.y = s * (Math.PI / 2 - .5 * near); h.root.updateMatrixWorld(true);
    // qo'l ushlashish
    const g = smooth((q - .5) / 1.3), sway = Math.sin(t * .9) * .02 * calm;
    if (g > 0) for (const side of ['L', 'R']) { const z = (side === 'L' ? -1 : 1) * s * .13 + .06; hold.set(-s * .055 + sway, deck(0) + .93 + Math.sin(t * 1.4) * .008, z); pole.set(-s * .35, -1, Math.sign(z - .06) * .55); reach(h, side, hold, pole, g); }
    // bir-biriga qarash: qiz biroz yuqoriga, yigit pastga
    const right = vA.set(0, 0, s); turn(h.b.Head, nod.setFromAxisAngle(right, near * (i ? -.09 : .1) + Math.sin(t * .7 + i) * .02)); turn(h.b.Head, nod.setFromAxisAngle(Y, near * (s * .02 + Math.sin(t * .5 + i * 2) * .05)));
    // mimika
    h.blink -= dt; if (h.blink < -.16) h.blink = rnd(2, 5); const lid = h.blink < 0 ? Math.sin(-h.blink / .16 * Math.PI) : 0, smile = .3 + 1.3 * smooth((q - .6) / 1.5);
    for (const f of h.faces) { const d = f.morphTargetDictionary, m = f.morphTargetInfluences; m[d.blinkL] = m[d.blinkR] = lid; m[d.smileL] = smile; m[d.smileR] = smile * .92; m[d.cheekL] = m[d.cheekR] = smile * .6; m[d.brow] = .7 * smooth((q - .3) / 1); }
  });
}

/* chizilib boruvchi neon yurak */
const loopPts = heartShape().getSpacedPoints(120).map(p => new T.Vector3(p.x * 1.75, p.y * 1.42, 0)); loopPts.pop();
const neonG = new T.TubeGeometry(new T.CatmullRomCurve3(loopPts, true), 220, .034, 8, true), neonN = neonG.index.count;
const neon = new T.Group(); neon.position.set(0, 3.0, -.5); night.add(neon);
const neonLine = new T.Mesh(neonG, new T.MeshBasicMaterial({ color: 0xff8bbd })); neon.add(neonLine);
const neonFill = new T.Mesh(new T.ShapeGeometry(heartShape(), 20), new T.MeshBasicMaterial({ color: 0xff5e9c, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); neonFill.scale.set(1.75, 1.42, 1); neonFill.position.z = -.05; neon.add(neonFill);
const neonHalo = glow(0xff5e9c, 6, 0); neonHalo.position.z = -.3; neon.add(neonHalo);
const pen = glow(0xffffff, .9, 0); neon.add(pen);

/* ====================== GALAKTIKA (tabrik) ====================== */
const space = new T.Scene(); space.environment = env; space.background = skyTexture([[0, '#090a24'], [.55, '#1b1a4a'], [1, '#2d1747']]);
space.add(new T.HemisphereLight(0xffffff, 0xff8bbd, .8)); { const l = new T.DirectionalLight(0xffffff, 1.6); l.position.set(3, 5, 8); space.add(l); }
const galaxy = new T.Group(); galaxy.position.set(0, 0, -11); galaxy.rotation.x = .95; space.add(galaxy);
const spiral = starField(7000, i => {
  const r = Math.pow(Math.random(), .65) * 13, a = r * .5 + (i % 3) * 2.094, s = .25 + r * .11, g = () => (Math.random() + Math.random() - 1) * s;
  return [Math.cos(a) * r + g(), g() * .45, Math.sin(a) * r + g(), r < 3 ? 0xffe3a8 : r < 7 ? 0xff8bc2 : 0x9d8bff];
}, .17); galaxy.add(spiral);
galaxy.add(glow(0xffc47a, 8, .55));
const farStars = starField(900, () => [rnd(-40, 40), rnd(-26, 26), rnd(-45, -18), 0xffffff], .28); space.add(farStars);
const photo = new T.Group(); space.add(photo);
{ // rasm bosilgan folga shar, orqasida pushti hoshiya
  const rim = new T.Mesh(G.heartHi, foil(0xe0306f, { roughness: .16 })); rim.scale.set(1.09, 1.09, .3); photo.add(rim);
  const g = G.heartHi.clone(); g.computeBoundingBox(); const b = g.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, p = g.attributes.position, uv = new Float32Array(p.count * 2);
  load.loadAsync('umida.jpg').then(t => {
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const ia = t.image.width / t.image.height, sa = w / h, ku = ia > sa ? sa / ia : 1, kv = ia > sa ? 1 : ia / sa; // "cover" qirqish
    for (let i = 0; i < p.count; i++) { uv[i * 2] = .5 + ((p.getX(i) - b.min.x) / w - .5) * ku; uv[i * 2 + 1] = .5 + ((p.getY(i) - b.min.y) / h - .5) * kv; }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    photo.add(new T.Mesh(g, new T.MeshPhysicalMaterial({ map: t, color: 0x8a8a8a, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .62, roughness: .3, clearcoat: .5, clearcoatRoughness: .2, envMap: env, envMapIntensity: .5 })));
  }).catch(() => {});
}
const orbiters = []; for (let i = 0; i < 14; i++) { const m = new T.Mesh(i % 3 ? G.heart : G.star, i % 3 ? PINKS[i % 5] : M.gold); m.userData = { a: i / 14 * 6.283, r: rnd(.75, 1), y: rnd(-.2, .2) }; orbiters.push(m); space.add(m); }

/* ====================== HAR KADR ====================== */
let px = 0, py = 0, sx = 0, sy = 0;
addEventListener('pointermove', e => { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; });
const wx = x => (x - VW / 2) * VIEW_H / VH, wy = y => (VH / 2 - y) * VIEW_H / VH; // ekran px -> z=0 tekisligi
let screenId = '', since = 0, drawnAt = 0, photoAt = 0, squash = 0, blink = 2, lean = 0;

function flatCam(par) { cam.clearViewOffset(); cam.position.set(sx * par, -sy * par * .6, DIST); cam.lookAt(0, 0, 0); }
function setHero(o, r, k, t) { const u = VIEW_H / VH; o.position.set(wx(r.left + r.width / 2), wy(r.top + r.height / 2), 0); o.scale.setScalar(r.height * u * k * (1 + Math.max(0, Math.sin(t * 5)) ** 6 * .06)); }

function drawDay(t, dt, id) {
  const inGame = id === 'game'; flatCam(inGame || id === 'puzzle' ? 0 : .7);
  const halfW = VIEW_H * VW / VH / 2;
  const at = (o, u, v, z) => { const k = (DIST - z) / DIST; o.position.set((u * 2 - 1) * (halfW + 1.5) * k, (1 - v * 2) * (VIEW_H / 2 + .8) * k, z); };
  daySky.fit(VH * (inGame ? .7 : .62), Math.sin(t * .03) * .8 * calm - sx * .25);
  for (const c of clouds) { const d = c.userData; d.u = (d.u + d.sp * dt * calm) % 1; const k = (DIST - d.z) / DIST, w = halfW * k + 5; c.position.set((d.u * 2 - 1) * w, (1 - d.v * 2) * VIEW_H / 2 * k, d.z); }
  const rain = id === 'yes';
  for (const m of drift) {
    const d = m.userData; m.visible = !inGame && id !== 'puzzle';
    d.v += (rain ? -4 : -1) * d.sp * dt * calm; if (d.v < 0) d.v += 1; if (d.v > 1) d.v -= 1;
    at(m, d.u, d.v, d.z); m.scale.setScalar(d.s); m.rotation.set(Math.sin(t + d.ph) * .4, Math.sin(t * .5 * calm + d.ph) * .7, Math.sin(t * .8 + d.ph) * .14);
  }

  /* qahramon */
  const slot = inGame || id === 'puzzle' ? null : el(id).querySelector('.mascot,.qemo');
  const r = slot && slot.getBoundingClientRect(), rec = id === 'over' && el('newrec').classList.contains('on');
  hero.visible = !!r && !rec; trophy.visible = !!r && rec; mate.visible = !!r && rain;
  if (r) {
    setHero(hero, r, 1.02, t); setHero(trophy, r, 1, t); trophy.rotation.y = t * 1.6;
    const plead = id === 'ask', sad = id === 'over';
    hero.position.y += Math.sin(t * 2) * .07 * calm;
    heroBody.rotation.set(sy * .35 + (plead ? .12 : 0), sx * .7 + Math.sin(t * .9) * .25 * calm, Math.sin(t * 1.6) * .08 * calm);
    heroBody.scale.set(1, sad ? .93 : 1, plead ? 1 + .06 * Math.sin(t * 5) : 1); if (sad) heroBody.rotation.z += .16;
    if (rain) { // ikki yurak bir-biri atrofida
      const s = hero.scale.x * .8, a = t * 1.3 * calm; hero.scale.setScalar(s); setHero(mate, r, .8, t + .3);
      const ox = Math.cos(a) * s * .52, oz = Math.sin(a) * s * .52; mate.position.set(hero.position.x - ox, hero.position.y, -oz); hero.position.x += ox; hero.position.z = oz; mate.rotation.set(0, Math.sin(t) * .4, .1);
    }
  }

  /* o'yin: mantiqdagi piksel koordinatalar aynan z=0 ga tushadi */
  basket.visible = inGame;
  const u = VIEW_H / VH, live = new Set();
  if (inGame) {
    for (const h of hearts) {
      let m = h.m3; if (!m) { m = h.m3 = makeFalling(h.kind); m.userData = { h, spin: rnd(1.2, 2.6) * (Math.random() < .5 ? -1 : 1), ph: rnd(0, 6) }; day.add(m); falling.add(m); }
      live.add(m);
      const z = -9 * (1 - smooth((h.y + 50) / (VH * .55))), k = (DIST - z) / DIST; // uzoqdan uchib keladi, ekrandagi joyi esa aniq
      m.position.set(wx(h.x) * k, wy(h.y) * k, z); m.scale.setScalar((h.kind === 'gold' ? 56 : 50) * u);
      m.rotation.set(Math.sin(t * 2 + m.userData.ph) * .35, Math.sin(t * m.userData.spin + m.userData.ph) * 1.1, h.rot * Math.PI / 180 * .5);
    }
    lean += ((btarget - bx) / 220 - lean) * Math.min(1, dt * 12); squash *= Math.exp(-dt * 9);
    basket.position.set(wx(bx), wy(VH - 68), 0); const s = 116 * u; basket.scale.set(s * (1 + squash * .12), s * (1 - squash * .16), s * (1 + squash * .12));
    basket.rotation.set(.42, 0, clamp(-lean, -.4, .4));
    filling.forEach((f, i) => f.visible = caughtN > i * 2);
  }
  for (const m of falling) if (!live.has(m)) {
    const h = m.userData.h; day.remove(m); falling.delete(m);
    if (inGame && h.y < VH) { burst(wx(h.x), wy(h.y), h.kind); squash = 1; }
  }
  for (const s of sparks) if (s.visible) {
    const d = s.userData; d.life -= dt * 1.5; if (d.life <= 0 || !inGame) { s.visible = false; continue; }
    d.v.y -= 9 * dt; s.position.addScaledVector(d.v, dt); s.rotation.x += d.r * dt; s.rotation.y += d.r * dt; s.scale.setScalar(.34 * d.life);
  }
  R.render(day, cam);
}
const falling = new Set();

let push = 0;
function drawNight(t, dt) {
  if (since === 0) push = 0;
  const r = el('bscene').getBoundingClientRect(), up = 11.4 / Math.max(120, r.width), d = VH * up / (2 * Math.tan(FOV * Math.PI / 360));
  const met = el('bridge').classList.contains('drawn'); push += ((met ? 1 : 0) - push) * Math.min(1, dt * 1.1);
  const zoom = (1 + .4 * (1 - smooth(since / 3.4))) * (1 - .66 * push), a = (Math.sin(t * .22) * .2 * calm + sx * .28) + (1 - smooth(since / 3.4)) * -.5;
  const ly = 1.55 + 1 * push; cam.position.set(Math.sin(a) * d * zoom, ly + d * (.12 - .09 * push) * zoom - sy * .5, Math.cos(a) * d * zoom); cam.lookAt(0, ly, 0);
  cam.setViewOffset(VW, VH, VW / 2 - (r.left + r.width / 2), VH / 2 - (r.top + r.height / 2), VW, VH);
  night.fog.near = d + 8; night.fog.far = d + 46;

  water.material.uniforms.time.value = t * .35; fairy.material.opacity = .75 + .25 * Math.sin(t * 1.8);
  moon.userData.ball.rotation.y = t * .05; nightStars.material.opacity = .8 + .2 * Math.sin(t * 2);
  lamps.forEach((l, i) => { const f = 1 + .12 * Math.sin(t * 7 + i * 2) * calm; l.pl.intensity = 9 * f; l.g.scale.setScalar(2 * f); });

  const walking = el('bscene').classList.contains('walking'), drawn = el('bridge').classList.contains('drawn');
  if (!drawn) drawnAt = t; const q = drawn ? t - drawnAt : 0;
  if (couple) animateCouple(t, dt, q); else for (const [p, id, s] of [[girl, 'girl', 1], [boy, 'boy', -1]]) {
    const x = ((parseFloat(el(id).style.left) || 50) / 100 * 440 - 220) / 40, w = Math.sin(t * 9 + (s > 0 ? 0 : 1));
    p.g.position.set(x, deck(x) + (walking ? Math.abs(w) * .05 : 0), 0);
    p.g.rotation.y = s * (1.45 - .55 * smooth(q / 1.2)); // uchrashgach biroz bizga burilishadi
    p.legs.forEach((l, i) => l.rotation.x = walking ? w * (i ? .6 : -.6) : 0);
    p.arms.forEach((l, i) => l.rotation.x = walking ? w * (i ? -.5 : .5) : -1.15 * smooth(q / .8));
    p.head.rotation.z = drawn ? Math.sin(t * 1.5) * .08 * s : 0;
  }
  const pr = smooth(q / 2); neonG.setDrawRange(0, Math.floor(neonN * pr / 6) * 6); neonLine.visible = pr > 0;
  const f = smooth((q - 2) / 1); neonFill.material.opacity = .26 * f; neonHalo.material.opacity = .15 * pr + .3 * f;
  pen.material.opacity = pr > 0 && pr < 1 ? 1 : 0; if (pr < 1) pen.position.copy(loopPts[Math.floor(pr * (loopPts.length - 1))]);
  neon.scale.setScalar(.8 * (1 + f * .035 * Math.sin(t * 4.5))); neon.rotation.y = f * Math.sin(t * .8) * .18 * calm;
  R.shadowMap.needsUpdate = tick % 3 === 0; R.render(night, cam);
}

function drawSpace(t, dt) {
  flatCam(1); spiral.rotation.y = -t * .06 * calm; galaxy.rotation.z = Math.sin(t * .1) * .15; farStars.rotation.z = t * .006;
  const ph = el('photoheart'), on = ph.classList.contains('hshow'); if (!on) photoAt = t; const q = on ? t - photoAt : 0;
  photo.visible = on; const u = VIEW_H / VH, cr = ph.parentElement.getBoundingClientRect();
  // rasmning o'zi CSS da masshtablanadi, shuning uchun joyni offset orqali olamiz
  const cx = cr.left + ph.offsetLeft + ph.offsetWidth / 2, cy = cr.top + ph.offsetTop - ph.parentElement.scrollTop + ph.offsetHeight / 2, s = ph.offsetWidth * u;
  const e = q < 1.1 ? 1 - Math.pow(1 - q / 1.1, 3) : 1, beat = 1 + Math.max(0, Math.sin(t * 4.8)) ** 8 * .06;
  photo.position.set(wx(cx), wy(cy), 0); photo.scale.setScalar(Math.max(.001, s * e * beat));
  photo.rotation.set(sy * .25, (1 - e) * -9 + Math.sin(t * .9) * .38 * calm + sx * .4, Math.sin(t * .7) * .05);
  for (const m of orbiters) { const d = m.userData, a = d.a + t * .55 * calm; m.visible = on; m.position.set(photo.position.x + Math.cos(a) * s * d.r, photo.position.y + d.y * s + Math.sin(a) * s * .12, Math.sin(a) * s * d.r); m.scale.setScalar(Math.max(.001, s * .13 * e)); m.rotation.set(0, a * 2, a); }
  R.render(space, cam);
}

/* ====================== SOVG'A QUTISI + SEVGI DARAXTI ====================== */
/* atlas tasma: markaz chizig'i P(s), eni yo'nalishi B, yarim eni w(s), burmalar f(s) */
function ribbon(P, B, w, f, notch = 0, ns = 60, nu = 14) {
  const pos = [], uv = [], idx = [], a = new T.Vector3(), b = new T.Vector3(), t = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i <= ns; i++) for (let j = 0; j <= nu; j++) {
    const u = j / nu * 2 - 1, s = i / ns * (1 - notch * (1 - Math.abs(u))); P(s, a); P(Math.min(1, s + .01), b); P(Math.max(0, s - .01), t); t.subVectors(b, t).normalize(); const side = B(s); n.crossVectors(t, side).normalize();
    a.addScaledVector(side, u * w(s)).addScaledVector(n, Math.sin(u * 7.5 + s * 3) * f(s) + Math.sin(u * 14 + 1) * f(s) * .35); pos.push(a.x, a.y, a.z); uv.push(j / nu, i / ns);
  }
  for (let i = 0; i < ns; i++) for (let j = 0; j < nu; j++) { const o = i * (nu + 1) + j; idx.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const satin = new T.MeshPhysicalMaterial({ color: 0xa80f30, roughness: .36, metalness: .12, anisotropy: .75, sheen: 1, sheenRoughness: .35, sheenColor: 0xff6f8a, envMap: env, envMapIntensity: .95, side: T.DoubleSide });
function makeBow(m) { // haqiqiy bant: ikki qavat halqa, tugun va ikki uchi
  const g = new T.Group(), add = q => { const o = new T.Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const loop = (a, L, h, lift, w0) => { const c = Math.cos(a), k = Math.sin(a), side = new T.Vector3(-k, 0, c); add(ribbon((s, v) => { const x = L * Math.sin(Math.PI * s), y = -h * Math.sin(2 * Math.PI * s) * .5 + lift * x; return v.set(c * x, y + .035, k * x); }, () => side, s => w0 * (.34 + .66 * Math.pow(Math.sin(Math.PI * clamp(s, .001, .999)), .7)), s => .017 * (1 - .8 * Math.sin(Math.PI * s)))); };
  loop(.12, .36, .25, .42, .1); loop(Math.PI - .12, .36, .25, .42, .1); loop(.75, .27, .19, .75, .08); loop(Math.PI + .7, .27, .19, .75, .08);
  for (const [a, L, b] of [[1.15, .5, 1], [2.25, .47, -1]]) { const c = Math.cos(a), k = Math.sin(a), side = new T.Vector3(-k, 0, c); add(ribbon((s, v) => { const x = .03 + L * s, y = .045 * (1 - s) + .035 * Math.sin(s * 8.5) * (1 - s * .6) + .012, q = b * .05 * Math.sin(s * 3.4); return v.set(c * x - k * q, y, k * x + c * q); }, () => side, s => .035 + .04 * smooth(s * 2.2), s => .012 * (1 - s), .16)); }
  const kn = new T.SphereGeometry(1, 40, 24), p = kn.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + .07 * Math.sin(x * 11 + y * 2) + .03 * Math.sin(x * 23); p.setXYZ(i, x * (.8 + .2 * Math.abs(y)), y * f, z * f); } kn.scale(.062, .056, .075); kn.computeVertexNormals(); add(kn).position.y = .06;
  return g;
}
/* gulbarg: egilgan bitta sakura bargi */
const petalG = (() => { const g = new T.PlaneGeometry(1, 1, 6, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + .5, w = .4 * Math.pow(Math.sin(Math.min(1, v * .93 + .05) * 2.5), .75); p.setXYZ(i, u * w, v * .95 - .5 - .13 * Math.max(0, 1 - Math.abs(u) * 2.4) * smooth((v - .7) / .3), .22 * v * v + .35 * (u * w) ** 2); } g.computeVertexNormals(); return g; })();
const petalM = mat(0xffffff, { roughness: .6, emissive: 0xff9db4, emissiveIntensity: .38, side: T.DoubleSide }), BLOOM = [0xffd3df, 0xffb9cd, 0xffe4ea, 0xf9a3bd, 0xffc7d6].map(c => new T.Color(c));
const petalSet = n => { const m = new T.InstancedMesh(petalG, petalM, n); for (let i = 0; i < n; i++) m.setColorAt(i, BLOOM[i % 5]); m.frustumCulled = false; m.castShadow = true; return m; };
const tmp = new T.Object3D(), UP = new T.Vector3(0, 1, 0);
/* gul shodalari: 4 xil surat bitta atlasda, har nusxaga o'z katagi */
function clusters(n) {
  const g = new T.PlaneGeometry(1, 1), cell = new Float32Array(n * 2); for (let i = 0; i < n; i++) { cell[i * 2] = i % 2; cell[i * 2 + 1] = (i >> 1) % 2; } g.setAttribute('cell', new T.InstancedBufferAttribute(cell, 2));
  const m = new T.MeshBasicMaterial({ map: F.blossom, color: new T.Color(1.1, .98, .93), alphaTest: .45, alphaToCoverage: true, side: T.DoubleSide, toneMapped: false });
  m.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 cell;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = (vMapUv + cell) * .5;'); };
  const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; return o;
}

/* --- 1-sahna: stol ustidagi sovg'a --- */
const desk = new T.Scene(); desk.environment = skyEnv; desk.environmentIntensity = .8; desk.background = F.bokeh;
{ const l = new T.DirectionalLight(0xffe6d2, 2.6); l.position.set(-2.6, 4.2, 2.6); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.radius = 6; l.shadow.bias = -.0004; l.shadow.normalBias = .012; Object.assign(l.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 1, far: 11 }); desk.add(l); const b = new T.DirectionalLight(0xffb6c8, .45); b.position.set(3, 2, -4); desk.add(b); }
{
  const fade = document.createElement('canvas'); fade.width = 4; fade.height = 128; const x = fade.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#000'); g.addColorStop(.09, '#fff'); x.fillStyle = g; x.fillRect(0, 0, 4, 128);
  const top = new T.Mesh(new T.PlaneGeometry(16, 9), mat(0xe6dcd2, { map: F.wood, normalMap: F.woodN, roughness: .6, alphaMap: new T.CanvasTexture(fade), transparent: true })); top.rotation.x = -Math.PI / 2; top.position.set(0, -.47, 2.7); top.receiveShadow = true; desk.add(top);
}
const bokehs = []; for (let i = 0; i < 14; i++) { const p = glow([0xffd9b0, 0xffb3c8, 0xfff0e0][i % 3], rnd(.35, 1.1), rnd(.12, .32)); p.position.set(rnd(-6, 6), rnd(1, 4.6), rnd(-6, -3)); p.userData = { o: p.material.opacity, ph: rnd(0, 6) }; bokehs.push(p); desk.add(p); }
const gift = new T.Group(); desk.add(gift);
const giftLid = new T.Group(), giftGlow = glow(0xfff0d8, 1, 0);
{
  // qog'oz: oltin folga yurakchalar bosilgan
  const face = (metal) => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = metal ? '#00b400' : '#f6bcc8'; x.fillRect(0, 0, 512, 512); x.fillStyle = metal ? '#005a78' : '#e0a24e';
    for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { x.save(); x.translate((i + (j % 2 ? .5 : 0)) * 57 + 28, j * 57 + 24); x.scale(8.5, 8.5); x.beginPath(); x.moveTo(0, -.45); x.bezierCurveTo(-.15, -.95, -1.05, -1, -1.05, -.3); x.bezierCurveTo(-1.05, .3, -.35, .6, 0, 1); x.bezierCurveTo(.35, .6, 1.05, .3, 1.05, -.3); x.bezierCurveTo(1.05, -1, .15, -.95, 0, -.45); x.fill(); x.restore(); }
    const t = new T.CanvasTexture(c); if (!metal) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const mr = face(true), paper = mat(0xffffff, { map: face(false), roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1, normalMap: F.linenN, normalScale: new T.Vector2(.55, .55) }), plain = mat(0xf0aebb, { roughness: .62, normalMap: F.linenN, normalScale: new T.Vector2(.55, .55) });
  const add = (g, m, x, y, z, a, b, c, rr = .012) => { const o = mesh(new RoundedBoxGeometry(a, b, c, 3, rr), m, x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); };
  add(gift, paper, 0, -.17, 0, .88, .6, .88); add(gift, satin, 0, -.17, 0, .15, .604, .888, .006); add(gift, satin, 0, -.17, 0, .888, .604, .15, .006);
  add(giftLid, plain, 0, 0, 0, .95, .19, .95, .016); add(giftLid, satin, 0, 0, 0, .152, .196, .959, .008); add(giftLid, satin, 0, 0, 0, .959, .196, .152, .008);
  const bow = makeBow(satin); bow.position.y = .095; bow.rotation.y = -.5; bow.scale.setScalar(1.12); giftLid.add(bow); gift.add(giftLid);
  const hollow = mesh(new T.PlaneGeometry(.8, .8), new T.MeshBasicMaterial({ color: 0x5a1a2c }), 0, .1315, 0); hollow.rotation.x = -Math.PI / 2; gift.add(hollow);
  const inside = clusters(64); for (let i = 0; i < 64; i++) { const x = (i % 8 - 3.5) * .098 + rnd(-.02, .02), z = ((i >> 3) - 3.5) * .098 + rnd(-.02, .02), q = Math.hypot(x, z); tmp.position.set(x, .15 + (.45 - q) * .22 + rnd(0, .03), z); tmp.rotation.set(-1.0 + z * .8, x * 1.2, rnd(0, 6)); tmp.scale.setScalar(rnd(.17, .22)); tmp.updateMatrix(); inside.setMatrixAt(i, tmp.matrix); const l = rnd(.82, 1.05); inside.setColorAt(i, new T.Color(l, l * rnd(.6, .84), l * rnd(.68, .86))); } gift.add(inside, giftGlow);
  const lying = petalSet(34); for (let i = 0; i < 34; i++) { const a = rnd(0, 6.28), q = rnd(.62, 2.1); tmp.position.set(Math.cos(a) * q, -.455, Math.sin(a) * q * .8 + .25); tmp.rotation.set(-1.57 + rnd(-.2, .2), rnd(-.2, .2), rnd(0, 6)); tmp.scale.setScalar(rnd(.06, .1)); tmp.updateMatrix(); lying.setMatrixAt(i, tmp.matrix); } desk.add(lying);
}
const drizzle = petalSet(46), dz = []; for (let i = 0; i < 46; i++) dz.push({ x: rnd(-3, 3), y: rnd(-.4, 3), z: rnd(-2, 1.3), v: rnd(.1, .22), ph: rnd(0, 6), s: rnd(.055, .1), up: 0 }); desk.add(drizzle);

/* --- 2-sahna: o'tloqdagi sakura --- */
const garden = new T.Scene(); garden.environment = skyEnv; { const l = new T.DirectionalLight(0xffe9da, 1.6); l.position.set(-3, 6, 6); garden.add(l); }
const meadow = plate(F.meadow, .5378, -16); garden.add(meadow);
const tree = new T.Group(); garden.add(tree);
const treeShade = mesh(new T.PlaneGeometry(3.4, .85), new T.MeshBasicMaterial({ map: softDot, color: 0x1d1a14, transparent: true, opacity: .62, depthWrite: false }), 0, -.03, -.1); tree.add(treeShade);
const branches = [], blooms = [], tips = [];
const outside = v => { const x = v.x / 1.0, y = (v.y - 2.03) / .9, z = v.z, a = x * x + 2.25 * z * z + y * y - 1; return v.y > 1.45 && a * a * a - x * x * y * y * y - .1125 * z * z * y * y * y > 0; }; // yurak shaklidan chiqqan shox o'smaydi
const grow = (from, dir, len, w, d, ts) => {
  if (d > 1 && outside(from.clone().addScaledVector(dir, len))) return;
  const dur = d ? .32 : .85; branches.push({ from, q: new T.Quaternion().setFromUnitVectors(UP, dir), len, w, ts, dur }); if (d > 4) { tips.push(from.clone().addScaledVector(dir, len * .6)); return; }
  const to = from.clone().addScaledVector(dir, len), n = d ? 2 + (Math.random() < .3) : 4, off = rnd(0, 6.28);
  for (let i = 0; i < n; i++) {
    const a = off + i / n * 6.283, tilt = d ? rnd(.35, .6) : rnd(.35, .55), side = new T.Vector3(Math.cos(a), 0, Math.sin(a) * .34);
    grow(to, dir.clone().addScaledVector(side, Math.tan(tilt)).normalize(), d ? len * rnd(.7, .82) : .48, w * .7, d + 1, ts + dur);
  }
};
/* tana: yagona silliq egri shakl, ildiz tomoni kengaygan */
const trunk = (() => {
  const C = new T.CatmullRomCurve3([[0, -.08, 0], [.015, .12, 0], [.05, .36, .02], [.005, .64, .04], [.03, 1.02, .02]].map(v => new T.Vector3(...v))), ns = 40, nu = 28, pos = [], uv = [], idx = [], c = new T.Vector3();
  for (let i = 0; i <= ns; i++) { const s = i / ns; C.getPoint(s, c); for (let j = 0; j <= nu; j++) { const a = j / nu * 6.28318, w = (.062 + .035 * (1 - s) + .085 * Math.pow(1 - s, 7)) * (1 + (.07 + .16 * Math.pow(1 - s, 5)) * Math.sin(a * 5 + s * 2) + .04 * Math.sin(a * 9 - s * 6)); pos.push(c.x + Math.cos(a) * w, c.y, c.z + Math.sin(a) * w); uv.push(j / nu, s * 1.6); } }
  for (let i = 0; i < ns; i++) for (let j = 0; j < nu; j++) { const o = i * (nu + 1) + j; idx.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
})();
{ const p = new T.Vector3(.03, .98, .02), off = rnd(0, 6.28); for (let i = 0; i < 5; i++) { const a = off + i / 5 * 6.283; grow(p, new T.Vector3(Math.cos(a) * Math.tan(rnd(.4, .62)), 1, Math.sin(a) * .3).normalize(), .46, .056, 1, 1.15); } }
const barkG = new T.CylinderGeometry(.72, 1, 1, 14); barkG.translate(0, .5, 0);
const barkM = mat(0xe0c4b4, { map: F.bark, normalMap: F.barkN, normalScale: new T.Vector2(1.6, 1.6), roughness: .95 }), trunkMesh = new T.Mesh(trunk, barkM), bark = new T.InstancedMesh(barkG, barkM, branches.length); tree.add(trunkMesh); tree.add(bark);
const inHeart = (x, y, z) => { const a = x * x + 2.25 * z * z + y * y - 1; return a * a * a - x * x * y * y * y - .1125 * z * z * y * y * y <= 0; };
while (blooms.length < 900) {
  const x = rnd(-1.2, 1.2), y = rnd(-1.05, 1.3), z = rnd(-.7, .7); if (!inHeart(x, y, z) || (inHeart(x * 1.4, y * 1.4, z * 1.4) && Math.random() < (z > 0 ? .6 : .88))) continue; // asosan sirtda
  blooms.push({ p: new T.Vector3(x * 1.08, 2.03 + y * .95, z), s: rnd(.24, .4), ts: 2.7 + Math.hypot(x, y, z) * 1.3 + rnd(0, .7), r: [rnd(-.55, .35) - y * .25, rnd(-.6, .6) + x * .45, rnd(-3, 3)], l: clamp(.8 + .2 * y - .1 * x + .28 * z + rnd(-.07, .07), .5, 1.06) });
}
for (const p of tips) if (p.z > -.1) for (const k of [0, .16]) blooms.push({ p: p.clone().add(new T.Vector3(rnd(-.05, .05), rnd(-.05, .05), .1 + k)), s: rnd(.28, .38), ts: 2.9 + rnd(0, 1), r: [rnd(-.4, .2), rnd(-.4, .4), rnd(-3, 3)], l: rnd(.78, .98) });
blooms.sort((a, b) => a.p.z - b.p.z);
const crown = clusters(blooms.length), TINT = [[1.04, .74, .78], [1.04, .62, .68], [1.06, .86, .86], [1, .5, .58]]; blooms.forEach((b, i) => { const c = TINT[Math.random() * 4 | 0]; crown.setColorAt(i, new T.Color(c[0] * b.l, c[1] * b.l * b.l, c[2] * b.l)); }); tree.add(crown);
const petals = [], PET = 60, fall = petalSet(PET), carpet = petalSet(240); for (let i = 0; i < 240; i++) { const a = rnd(0, 6.28), q = Math.sqrt(Math.random()), z = Math.sin(a) * q * .85 + .1; tmp.position.set(Math.cos(a) * q * 1.75, -z * .3 - .01, z); tmp.rotation.set(-1.3 + rnd(-.3, .3), rnd(-.3, .3), rnd(0, 6)); tmp.scale.setScalar(rnd(.035, .06)); tmp.updateMatrix(); carpet.setMatrixAt(i, tmp.matrix); } tree.add(carpet); for (let i = 0; i < PET; i++) { petals.push({ a: 0, p: new T.Vector3(), v: new T.Vector3(), s: 0, ph: 0 }); } tree.add(fall);
for (const m of [bark, crown, fall]) m.frustumCulled = false; for (const m of [fall, carpet]) m.castShadow = false;
let openAt = -1, treeAt = -1, petT = 0, grown = false;

function drawGift(t, dt, box, q) { // stol sahnasi: kamera biroz tepadan qaraydi, quti sahifadagi tugma ustida turadi
  const w = box.offsetWidth * 1.06, d = VH / w / (2 * Math.tan(FOV * Math.PI / 360)), pitch = .36 + sy * .05, yaw = Math.sin(t * .35) * .1 * calm + sx * .22, z = d * (1 - .12 * smooth(q / 1.2));
  cam.position.set(Math.sin(yaw) * Math.cos(pitch) * z, Math.sin(pitch) * z, Math.cos(yaw) * Math.cos(pitch) * z); cam.lookAt(0, 0, 0);
  cam.setViewOffset(VW, VH, VW / 2 - (box.offsetLeft + box.offsetWidth / 2), VH / 2 - (box.offsetTop + box.offsetHeight / 2), VW, VH);
  const k = (t * .45) % 1, tap = q > 0 ? 0 : Math.max(0, Math.sin(k * 25)) * Math.exp(-k * 9) * calm; gift.rotation.y = .62; // vaqti-vaqti bilan qopqoq "sabrsizlanib" qimirlaydi
  const l = smooth(q / 1.05); giftLid.position.set(l * .75, .215 + tap * .03 + l * 1.7, l * -.35); giftLid.rotation.set(l * -.7, l * .5, tap * .03 - l * 1.1);
  giftGlow.material.opacity = q > 0 ? .5 * Math.sin(clamp(q / 1.6, 0, 1) * Math.PI) : 0; giftGlow.position.y = .3; giftGlow.scale.setScalar(1.2 + q * 1.6);
  for (const b of bokehs) b.material.opacity = b.userData.o * (.7 + .3 * Math.sin(t * .8 + b.userData.ph));
  dz.forEach((p, i) => {
    if (q > .15 && !p.up && i % 2) { p.up = 1; p.x = rnd(-.3, .3); p.y = .2; p.z = rnd(-.3, .3); p.vx = rnd(-1, 1); p.vz = rnd(-.6, .9); p.vy = rnd(1.6, 3); }
    p.ph += dt * 1.6; if (p.up) { p.vy -= 2.4 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += Math.max(p.vy, -.3) * dt; } else { p.y -= p.v * dt; p.x += Math.sin(p.ph) * .12 * dt; if (p.y < -.44) { p.y = 3; p.x = rnd(-3, 3); } }
    tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.ph, p.ph * .6, p.ph * .3); tmp.scale.setScalar(p.s); tmp.updateMatrix(); drizzle.setMatrixAt(i, tmp.matrix);
  }); drizzle.instanceMatrix.needsUpdate = true;
  R.shadowMap.needsUpdate = tick % 2 === 0; R.render(desk, cam);
}
function drawGarden(t, dt) {
  const u = VIEW_H / VH, box = el('gfBox'), opened = box.classList.contains('open');
  if (opened && openAt < 0) openAt = t; const q = opened ? t - openAt : 0;
  if (el('gfStage').classList.contains('gone') && treeAt < 0) { treeAt = t; canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900 }); }
  if (treeAt < 0) return drawGift(t, dt, box, q);
  flatCam(.8);
  tree.visible = treeAt >= 0; if (tree.visible) {
    const k = t - treeAt, land = VW / VH > 1.05; // joylashuv index.html dagi layout() bilan bir xil
    const S = land ? Math.min(VH * .86 / 3.5, VW * .52 / 2.6) : Math.min(VH * (VH < 720 ? .42 : .5) / 3.45, VW * .92 / 2.6);
    tree.position.set(wx(land ? VW * .7 : VW / 2), wy(land ? VH * .5 + S * 1.62 : VH * .04 + S * 3.4), 0); tree.scale.setScalar(S * u);
    tree.rotation.set(.06, Math.sin(k * .45) * .5 * calm + sx * .35, 0); meadow.fit((land ? VH * .5 + S * 1.62 : VH * .04 + S * 3.4) - S * .5, sx * -.2); trunkMesh.scale.set(...(g => [.35 + .65 * g, g + .001, .35 + .65 * g])(smooth((k - .25) / .95))); treeShade.material.opacity = .62 * smooth((k - 1) / 4); carpet.count = 240 * smooth((k - 4.5) / 9) | 0;
    if (!grown) {
      branches.forEach((b, i) => { const g = clamp((k - b.ts) / b.dur, 0, 1), w = g ? b.w * (.5 + .5 * g) : 0; tmp.position.copy(b.from); tmp.quaternion.copy(b.q); tmp.scale.set(w, b.len * g, w); tmp.updateMatrix(); bark.setMatrixAt(i, tmp.matrix); });
      blooms.forEach((b, i) => { const g = clamp((k - b.ts) / .45, 0, 1) - 1, e = g <= -1 ? 0 : 1 + 2.7 * g * g * g + 1.7 * g * g; tmp.position.copy(b.p); tmp.rotation.set(...b.r); tmp.scale.setScalar(b.s * e); tmp.updateMatrix(); crown.setMatrixAt(i, tmp.matrix); });
      bark.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true; grown = k > 6.5;
    }
    petT -= dt; let born = k > 4 && petT <= 0; if (born) petT = rnd(.09, .2);
    petals.forEach((p, i) => {
      if (p.a <= 0 && born) { born = false; const b = blooms[Math.random() * blooms.length | 0]; p.a = 1; p.p.copy(b.p); p.s = rnd(.045, .075); p.ph = rnd(0, 6); p.v.set(rnd(-.1, .2), -rnd(.18, .36), rnd(.02, .3)); }
      if (p.a > 0) {
        p.ph += dt * 2; const down = p.p.y < -p.p.z * .3; if (down) p.a -= dt * .35; else { p.p.addScaledVector(p.v, dt); p.p.x += Math.sin(p.ph) * .22 * dt; tmp.rotation.set(p.ph, p.ph * .7, p.ph * .4); }
        if (down) tmp.rotation.set(-1.5, 0, p.ph * 0 + i);
      }
      tmp.position.copy(p.p); tmp.scale.setScalar(p.a > 0 ? p.s * Math.min(1, p.a * 3) : 0); tmp.updateMatrix(); fall.setMatrixAt(i, tmp.matrix);
    }); fall.instanceMatrix.needsUpdate = true;
  }
  R.render(garden, cam);
}

let prev = performance.now(); const laps = []; let dead = false, tick = 0, before = 0, futile = 0;
function frame(now) {
  if (dead) return; requestAnimationFrame(frame);
  const raw = (now - prev) / 1000, dt = Math.min(.05, raw); prev = now; tick++; const t = now / 1000;
  const act = document.querySelector('.screen.active'), id = act ? act.id : 'start';
  if (id !== screenId) {
    const kind = k => k === 'bridge' || k === 'congrats' || k === 'gift' ? k : 'day';
    if (screenId && kind(id) !== kind(screenId)) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
    screenId = id; since = 0;
  } else since += dt;
  sx += (px * calm - sx) * Math.min(1, dt * 4); sy += (py * calm - sy) * Math.min(1, dt * 4);
  if (id === 'gift') drawGarden(t, dt); else if (id === 'bridge') drawNight(t, dt); else if (id === 'congrats') drawSpace(t, dt); else drawDay(t, dt, id);
  // ulgurmasa, aniqlik pasayadi. O'rtacha emas, mediana: bir martalik to'xtalish aybdor emas.
  // Pasaytirish foyda bermasa (batareya tejash rejimi 30 kadr bersa), aniqlik qaytariladi
  if (warming || since < .8) laps.length = 0; else if (laps.push(raw) === 45) {
    const mid = laps.sort((a, b) => a - b)[22]; laps.length = 0;
    if (before && mid > before * .93) { if (++futile === 2) { quality = Math.min(1, quality / .64); resize(); } } else if (before) futile = 0;
    before = 0; if (mid > .0205 && futile < 2 && dpr * .8 > (VW < 700 ? 1.1 : .75)) { before = mid; quality *= .8; resize(); }
  }
}

/* menyu kartalari kursorga qarab og'adi */
document.querySelectorAll('.mcard').forEach(c => {
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 18 * calm + 'deg'); c.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 18 * calm + 'deg'); });
  c.addEventListener('pointerleave', () => { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); });
});

canvas.addEventListener('webglcontextlost', () => { dead = true; document.body.classList.remove('three'); canvas.remove(); });
document.body.prepend(canvas); resize();
drawDay(0, 0, 'start'); // xato bo'lsa shu yerda to'xtaydi va 2D ko'rinish qoladi
await warm(desk); await warm(garden); await warm(day); // yuklanish ekrani ortida
document.body.classList.add('three');
prev = performance.now(); requestAnimationFrame(frame);
(async () => { await pause(1200); await loadCouple(); await warm(night, 40, true); await warm(space, 40); })();
