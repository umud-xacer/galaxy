/* ===== 3D QATLAM (Three.js) =====
   O'yin mantig'i index.html da o'zgarmagan holda qoladi. Bu modul uning holatini
   (faol ekran, hearts, bx, W, H) har kadrda o'qib, 3D sahnada chizadi.
   WebGL yoki kutubxona ishlamasa, body ga "three" klassi qo'shilmaydi va eski 2D ko'rinish qoladi. */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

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
R.setClearColor(0, 0);
const cam = new T.PerspectiveCamera(FOV, 1, .1, 200);
let VW = 1, VH = 1, dpr = Math.min(2, devicePixelRatio || 1);
function resize() {
  VW = innerWidth; VH = innerHeight;
  R.setPixelRatio(dpr); R.setSize(VW, VH, false);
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
function puff(shape, detail, bevel = .3) { // eni ~1 birlik bo'lgan bo'rtgan shakl
  const g = new T.ExtrudeGeometry(shape, { depth: .16, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .75, bevelSegments: detail, curveSegments: detail * 3, steps: 1 });
  g.translate(0, 0, -.08); g.scale(.4, .4, .4); return g;
}
const G = {
  heart: puff(heartShape(), 5), heartHi: puff(heartShape(), 10), star: puff(starShape(), 3, .2),
  halfL: puff(halfHeart(-1), 3, .14), halfR: puff(halfHeart(1), 3, .14),
  ball: new T.SphereGeometry(1, 24, 16), box: new T.BoxGeometry(1, 1, 1)
};
const PINKS = [0xff5e9c, 0xff8bbd, 0xff3d7f, 0xff7aa8, 0xe8356d].map(c => mat(c));
const M = {
  gold: mat(0xffc93c, { metalness: .55, roughness: .22, emissive: 0x8a5200, emissiveIntensity: .35 }),
  bad: mat(0x4b2347, { roughness: .5 }), life: mat(0x37cf7a), white: mat(0xffffff, { roughness: .6 }), ink: mat(0x4a1a35, { roughness: .15 })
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
const day = new T.Scene(); day.environment = env;
day.add(new T.HemisphereLight(0xffffff, 0xffb3cf, .7));
{ const s = new T.DirectionalLight(0xfff0d0, 1.6); s.position.set(5, 7, 8); day.add(s); }
const sun = mesh(G.ball, new T.MeshBasicMaterial({ color: 0xffdc82 })); sun.scale.setScalar(2.1); day.add(sun);

const clouds = [], cloudMat = mat(0xffffff, { roughness: 1, envMapIntensity: .55, emissive: 0xffc9dc, emissiveIntensity: .25 });
for (let i = 0; i < 7; i++) {
  const c = new T.Group();
  for (const [x, y, r] of [[0, 0, .62], [.6, -.08, .46], [-.62, -.1, .44], [.25, .3, .42], [-.25, .22, .4]]) { const b = mesh(G.ball, cloudMat, x, y, rnd(-.15, .15)); b.scale.setScalar(r); c.add(b); }
  c.userData = { u: Math.random(), v: rnd(.05, .4), z: rnd(-11, -4), sp: rnd(.004, .011) }; c.scale.setScalar(rnd(.8, 1.4)); clouds.push(c); day.add(c);
}
const hills = new T.Group(); day.add(hills);
for (const [x, y, z, r, c] of [[-9, -8.4, -9, 6.4, 0xffb0cd], [4, -9.4, -10, 7.4, 0xffc4d9], [13, -8.2, -9, 6, 0xffa6c8], [-3, -9.6, -5, 6, 0xff9cc2], [8, -9.4, -4.5, 5.6, 0xffb6d2]]) {
  const h = mesh(new T.SphereGeometry(1, 48, 32), mat(c, { roughness: .95, envMapIntensity: .5 }), x, y, z); h.scale.set(r * 1.5, r, r * .8); hills.add(h);
}
const drift = []; // orqada suzib yuruvchi yuraklar
for (let i = 0; i < 22; i++) {
  const m = new T.Mesh(G.heart, PINKS[i % PINKS.length]);
  m.userData = { u: i % 2 ? rnd(0, .27) : rnd(.73, 1), v: Math.random(), z: rnd(-8, -2.5), sp: rnd(.02, .05), ph: rnd(0, 6), s: rnd(.35, .8) }; drift.push(m); day.add(m);
}

/* bosh qahramon: ko'zli yurak */
const hero = new T.Group(); day.add(hero);
const heroBody = new T.Group(); hero.add(heroBody);
heroBody.add(new T.Mesh(G.heartHi, mat(0xff4f90, { roughness: .16 })));
const eyes = [], face = new T.Group(); heroBody.add(face);
for (const s of [-1, 1]) {
  const e = new T.Group(); e.position.set(.17 * s, .1, .16);
  const b = mesh(G.ball, M.ink); b.scale.set(.062, .082, .04);
  const g1 = mesh(G.ball, new T.MeshBasicMaterial({ color: 0xffffff }), .018, .032, .034); g1.scale.setScalar(.02);
  const g2 = mesh(G.ball, g1.material, -.02, -.028, .034); g2.scale.setScalar(.011);
  e.add(b, g1, g2); face.add(e); eyes.push(e);
  const ch = mesh(G.ball, mat(0xff9fc4, { roughness: .9 }), .27 * s, -.02, .13); ch.scale.set(.06, .035, .03); face.add(ch);
}
const smile = mesh(new T.TorusGeometry(.06, .013, 8, 20, Math.PI), M.ink, 0, .01, .19); face.add(smile);
/* "HA" ekrani uchun ikkinchi yurak, natija uchun kubok-yulduz */
const mate = new T.Mesh(G.heartHi, mat(0xffb03a, { roughness: .18 })); day.add(mate);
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
{ const l = new T.DirectionalLight(0xffedc0, 1.5); l.position.set(5, 6, -7); night.add(l); const f = new T.DirectionalLight(0xffb9d8, 1.1); f.position.set(-3, 4, 9); night.add(f); }
const nightStars = starField(700, () => { const a = rnd(-1.5, 1.5); return [Math.sin(a) * 45, rnd(0, 34), -Math.cos(a) * 45, [0xffffff, 0xffe9b0, 0xc9d4ff][Math.random() * 3 | 0]]; }, .5); night.add(nightStars);

const moon = new T.Group(); moon.position.set(4.4, 4.5, -7); night.add(moon);
{
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff3c4'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 46; i++) { x.fillStyle = `rgba(222,186,110,${rnd(.15, .4)})`; x.beginPath(); x.arc(rnd(0, 512), rnd(30, 226), rnd(4, 24), 0, 7); x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const b = mesh(new T.SphereGeometry(1.25, 48, 32), new T.MeshBasicMaterial({ map: t, fog: false })); moon.add(b); moon.userData.ball = b;
  const g = glow(0xffe2a0, 7, .75); g.material.fog = false; moon.add(g);
}

const waterG = new T.PlaneGeometry(90, 60, 70, 60); waterG.rotateX(-Math.PI / 2);
const water = mesh(waterG, new T.MeshStandardMaterial({ color: 0x27337c, roughness: .42, metalness: .3 }), 0, -.55, -10); night.add(water);
const waterY = waterG.attributes.position;
const glints = []; // oyning suvdagi aksi
for (let i = 0; i < 16; i++) { const g = mesh(new T.PlaneGeometry(1, .07), new T.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: .5, depthWrite: false }), 4.2 + rnd(-.3, .3), -.36, -5 + i * .55); g.rotation.x = -Math.PI / 2; g.userData = { w: rnd(.5, 1.5), p: rnd(0, 6) }; glints.push(g); night.add(g); }

const deck = x => 1.5 * (1 - (x / 4.5) ** 2);         // SVG dagi yoyning o'zi, 1 birlik = 40 SVG px
const wood = mat(0xb06f58, { roughness: .8 }), wood2 = mat(0x8f5647, { roughness: .8 }), rail = mat(0xff9cc6, { roughness: .4, emissive: 0xff5e9c, emissiveIntensity: .12 });
for (let i = 0; i < 44; i++) {
  const x = -4.5 + (i + .5) * 9 / 44, p = mesh(G.box, i % 2 ? wood : wood2, x, deck(x) - .06, 0); p.scale.set(.19, .1, 1.5); p.rotation.z = Math.atan(-3 * x / 20.25); night.add(p);
}
const arc = (dy, z, r, m) => { const pts = []; for (let i = 0; i <= 30; i++) { const x = -4.5 + i * .3; pts.push(new T.Vector3(x, deck(x) + dy, z)); } night.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 50, r, 8), m)); };
for (const z of [-.75, .75]) {
  arc(z > 0 ? .5 : .7, z, .055, rail); arc(-.16, z, .11, wood2);
  for (let x = -4; x <= 4.01; x += .8) { const h = z > 0 ? .5 : .7, p = mesh(new T.CylinderGeometry(.032, .032, h, 8), rail, x, deck(x) + h / 2, z); night.add(p); }
}
const lamps = [];
for (const s of [-1, 1]) {
  night.add(mesh(new T.CylinderGeometry(.06, .08, 1.7, 10), wood2, 4.5 * s, .75, .75));
  const l = mesh(G.ball, new T.MeshBasicMaterial({ color: 0xffa15a }), 4.5 * s, 1.75, .75); l.scale.set(.22, .27, .22); night.add(l);
  const g = glow(0xff8a4a, 2, .7); g.position.copy(l.position); night.add(g);
  const pl = new T.PointLight(0xff9a55, 9, 7); pl.position.set(4.3 * s, 1.8, 1.3); night.add(pl); lamps.push({ g, pl });
  const bank = mesh(new T.SphereGeometry(1, 32, 20), mat(0x2a7a62, { roughness: 1 }), 7.6 * s, -1, -.4); bank.scale.set(3.7, 1.15, 3.2); night.add(bank);
  for (const [x, z, h] of [[6.2, -1.6, 1.5], [7.4, -.6, 2], [8.4, -2.2, 2.4]]) {
    night.add(mesh(new T.CylinderGeometry(.09, .12, .6, 8), wood2, x * s, .2, z));
    for (let k = 0; k < 3; k++) night.add(mesh(new T.ConeGeometry(.62 - k * .15, h * .45, 9), mat(0x2f8a70, { roughness: .95, flatShading: true }), x * s, .6 + h * .28 * k, z));
  }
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
const girl = person(true), boy = person(false);

/* chizilib boruvchi neon yurak */
const loopPts = heartShape().getSpacedPoints(120).map(p => new T.Vector3(p.x * 1.75, p.y * 1.42, 0)); loopPts.pop();
const neonG = new T.TubeGeometry(new T.CatmullRomCurve3(loopPts, true), 220, .055, 8, true), neonN = neonG.index.count;
const neon = new T.Group(); neon.position.set(0, 3.05, -.35); night.add(neon);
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
photo.add(new T.Mesh(G.heartHi, mat(0xff5e9c, { roughness: .15 })));
{
  const g = new T.ShapeGeometry(heartShape(), 30); g.scale(.4, .4, .4); g.computeBoundingBox();
  const b = g.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, p = g.attributes.position, uv = g.attributes.uv;
  new T.TextureLoader().load('umida.jpg', t => {
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const ia = t.image.width / t.image.height, sa = w / h, ku = ia > sa ? sa / ia : 1, kv = ia > sa ? 1 : ia / sa; // "cover" qirqish
    for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + ((p.getX(i) - b.min.x) / w - .5) * ku, .5 + ((p.getY(i) - b.min.y) / h - .5) * kv);
    uv.needsUpdate = true;
    const m = new T.MeshBasicMaterial({ map: t }), z = .4 * .38 + .004, f = mesh(g, m, 0, 0, z), k = mesh(g, m, 0, 0, -z); k.rotation.y = Math.PI; photo.add(f, k);
  });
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
  { const z = -14, k = (DIST - z) / DIST; sun.position.set((halfW - .5) * k, (VIEW_H / 2 - .5) * k, z); }
  hills.scale.x = clamp(halfW / 7, .55, 1.6); hills.position.y = inGame ? .5 : 0;
  for (const c of clouds) { const d = c.userData; d.u = (d.u + d.sp * dt * calm) % 1; at(c, d.u, d.v, d.z); }
  const rain = id === 'yes';
  for (const m of drift) {
    const d = m.userData; m.visible = !inGame && id !== 'puzzle';
    d.v += (rain ? 5 : -1) * d.sp * dt * calm; if (d.v < 0) d.v += 1; if (d.v > 1) d.v -= 1;
    at(m, d.u, d.v, d.z); m.scale.setScalar(d.s); m.rotation.set(Math.sin(t + d.ph) * .4, t * .7 * calm + d.ph, Math.sin(t * .8 + d.ph) * .3);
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
    blink -= dt; if (blink < -.14) blink = rnd(1.8, 4.5); const lid = blink < 0 ? .12 : 1;
    eyes.forEach(e => e.scale.set(plead ? 1.45 : 1, (plead ? 1.45 : 1) * lid, 1));
    smile.rotation.z = plead || sad ? 0 : Math.PI; smile.position.y = plead || sad ? -.06 : .01; smile.scale.setScalar(plead ? .6 : 1);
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

function drawNight(t, dt) {
  const r = el('bscene').getBoundingClientRect(), up = 11.4 / Math.max(120, r.width), d = VH * up / (2 * Math.tan(FOV * Math.PI / 360));
  const zoom = 1 + .55 * (1 - smooth(since / 3.4)), a = (Math.sin(t * .22) * .2 * calm + sx * .28) + (1 - smooth(since / 3.4)) * -.5;
  cam.position.set(Math.sin(a) * d * zoom, 1.4 + d * .13 * zoom - sy * .8, Math.cos(a) * d * zoom); cam.lookAt(0, 1.55, 0);
  cam.setViewOffset(VW, VH, VW / 2 - (r.left + r.width / 2), VH / 2 - (r.top + r.height / 2), VW, VH);
  night.fog.near = d + 8; night.fog.far = d + 46;

  for (let i = 0; i < waterY.count; i++) { const x = waterY.getX(i), z = waterY.getZ(i); waterY.setY(i, Math.sin(x * .9 + t * 1.1) * .06 + Math.sin(z * 1.3 + t * .8 + x * .4) * .06); }
  waterY.needsUpdate = true; waterG.computeVertexNormals();
  for (const g of glints) { const k = g.userData; g.scale.x = k.w * (1 + .5 * Math.sin(t * 2 + k.p)); g.material.opacity = .3 + .25 * Math.sin(t * 2.4 + k.p); }
  moon.userData.ball.rotation.y = t * .05; nightStars.material.opacity = .8 + .2 * Math.sin(t * 2);
  lamps.forEach((l, i) => { const f = 1 + .12 * Math.sin(t * 7 + i * 2) * calm; l.pl.intensity = 9 * f; l.g.scale.setScalar(2 * f); });

  const walking = el('bscene').classList.contains('walking'), drawn = el('bridge').classList.contains('drawn');
  if (!drawn) drawnAt = t; const q = drawn ? t - drawnAt : 0;
  for (const [p, id, s] of [[girl, 'girl', 1], [boy, 'boy', -1]]) {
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
  neon.scale.setScalar(1 + f * .035 * Math.sin(t * 4.5)); neon.rotation.y = f * Math.sin(t * .8) * .18 * calm;
  R.render(night, cam);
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
const garden = new T.Scene(); garden.environment = env; garden.background = skyTexture([[0, '#ffd3e6'], [.55, '#fff2f5'], [1, '#ffe3d6']]);
garden.add(new T.HemisphereLight(0xffffff, 0xffa9c8, .7)); { const l = new T.DirectionalLight(0xfff0d8, 1.7); l.position.set(4, 7, 7); garden.add(l); }
const gift = new T.Group(); garden.add(gift);
const giftLid = new T.Group(), giftGlow = glow(0xffffff, 1, 0);
{
  const pink = mat(0xff4d8d), pale = mat(0xff7dad), rib = mat(0xffcf5c, { roughness: .25, metalness: .25 });
  const add = (g, m, x, y, z, a, b, c) => { const o = mesh(G.box, m, x, y, z); o.scale.set(a, b, c); g.add(o); };
  add(gift, pink, 0, -.16, 0, .86, .62, .86); add(gift, rib, 0, -.16, 0, .16, .625, .875); add(gift, rib, 0, -.16, 0, .875, .625, .16);
  add(giftLid, pale, 0, 0, 0, .96, .2, .96); add(giftLid, rib, 0, 0, 0, .165, .21, .975); add(giftLid, rib, 0, 0, 0, .975, .21, .165);
  for (const k of [-1, 1]) { const b = mesh(new T.TorusGeometry(.13, .042, 10, 28), rib, .15 * k, .2, 0); b.scale.set(1.25, .85, 1.3); b.rotation.z = .5 * k; giftLid.add(b); }
  const kn = mesh(G.ball, rib, 0, .14, 0); kn.scale.setScalar(.075); giftLid.add(kn); gift.add(giftLid, giftGlow);
}
const tree = new T.Group(); garden.add(tree);
const mound = mesh(new T.SphereGeometry(1, 48, 24), mat(0xffabc9, { roughness: 1, envMapIntensity: .5 }), 0, -5, 0); mound.scale.set(6, 5, 3); tree.add(mound);
const branches = [], blooms = [], tmp = new T.Object3D(), UP = new T.Vector3(0, 1, 0);
(function grow(from, dir, len, w, d, ts) {
  const dur = d ? .32 : .85; branches.push({ from, q: new T.Quaternion().setFromUnitVectors(UP, dir), len, w, ts, dur }); if (d > 5) return;
  const to = from.clone().addScaledVector(dir, len), n = d ? 2 + (Math.random() < .3) : 4, off = rnd(0, 6.28);
  for (let i = 0; i < n; i++) {
    const a = off + i / n * 6.283, tilt = d ? rnd(.35, .6) : rnd(.35, .55), side = new T.Vector3(Math.cos(a), 0, Math.sin(a) * .7);
    grow(to, dir.clone().addScaledVector(side, Math.tan(tilt)).normalize(), d ? len * rnd(.7, .82) : .48, w * .66, d + 1, ts + dur);
  }
})(new T.Vector3(), UP.clone(), 1, .085, 0, .3);
const barkG = new T.CylinderGeometry(.72, 1, 1, 8); barkG.translate(0, .5, 0);
const bark = new T.InstancedMesh(barkG, mat(0x8a4b3c, { roughness: .85 }), branches.length); tree.add(bark);
const inHeart = (x, y, z) => { const a = x * x + 2.25 * z * z + y * y - 1; return a * a * a - x * x * y * y * y - .1125 * z * z * y * y * y <= 0; };
const petalG = puff(heartShape(), 2), petalM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .45 });
const BLOOM = [0xff8fb8, 0xff6fa5, 0xff4d8d, 0xffb3cf, 0xf7a8c4, 0xff3366, 0xffc6dc, 0xe85b8a].map(c => new T.Color(c));
while (blooms.length < 720) {
  const x = rnd(-1.2, 1.2), y = rnd(-1.05, 1.3), z = rnd(-.7, .7); if (!inHeart(x, y, z) || (inHeart(x * 1.45, y * 1.45, z * 1.45) && Math.random() < .8)) continue; // asosan sirtda
  blooms.push({ p: new T.Vector3(x * 1.08, 2.03 + y * .95, z), s: rnd(.13, .27), ts: 2.7 + Math.hypot(x, y, z) * 1.3 + rnd(0, .7), r: [rnd(-.6, .6), rnd(-.9, .9) + x * .5, rnd(-.6, .6)] });
}
const crown = new T.InstancedMesh(petalG, petalM, blooms.length); blooms.forEach((b, i) => crown.setColorAt(i, BLOOM[i % 8])); tree.add(crown);
const petals = [], PET = 60, fall = new T.InstancedMesh(petalG, petalM, PET); for (let i = 0; i < PET; i++) { fall.setColorAt(i, BLOOM[i % 8]); petals.push({ a: 0, p: new T.Vector3(), v: new T.Vector3(), s: 0, ph: 0 }); } tree.add(fall);
for (const m of [bark, crown, fall]) m.frustumCulled = false;
let openAt = -1, treeAt = -1, petT = 0, grown = false;

function drawGarden(t, dt) {
  flatCam(.8); const u = VIEW_H / VH, box = el('gfBox'), opened = box.classList.contains('open');
  if (opened && openAt < 0) openAt = t; const q = opened ? t - openAt : 0;
  const stage = el('gfStage'); if (stage.classList.contains('gone') && treeAt < 0) treeAt = t;
  gift.visible = treeAt < 0 || t - treeAt < .5;
  if (gift.visible) { // quti: CSS aylanishi ta'sir qilmasligi uchun o'lcham offset dan olinadi
    const cx = box.offsetLeft + box.offsetWidth / 2, cy = box.offsetTop + box.offsetHeight / 2, s = box.offsetWidth * u * .92, sink = smooth((q - .5) / 1.1), hop = opened ? 0 : Math.abs(Math.sin(t * 2.6)) * .06 * calm;
    gift.position.set(wx(cx), wy(cy) + (hop - sink * .4) * s, 0); gift.scale.setScalar(s * (1 - sink) + .0001);
    gift.rotation.set(.38 + sy * .2, -.6 + Math.sin(t * .8) * .25 * calm + sx * .5, opened ? 0 : Math.sin(t * 5.2) * .035 * calm);
    const l = smooth(q / 1); giftLid.position.set(l * .5, .22 + l * 2.4, l * .4); giftLid.rotation.set(l * 1.2, 0, -l * 2.2);
    giftGlow.material.opacity = q > 0 ? Math.sin(clamp(q / 1.3, 0, 1) * Math.PI) : 0; giftGlow.position.y = .2; giftGlow.scale.setScalar(1 + q * 3);
  }
  tree.visible = treeAt >= 0; if (tree.visible) {
    const k = t - treeAt, land = VW / VH > 1.05; // joylashuv index.html dagi layout() bilan bir xil
    const S = land ? Math.min(VH * .86 / 3.5, VW * .52 / 2.6) : Math.min(VH * (VH < 720 ? .42 : .5) / 3.45, VW * .92 / 2.6);
    tree.position.set(wx(land ? VW * .7 : VW / 2), wy(land ? VH * .5 + S * 1.62 : VH * .04 + S * 3.4), 0); tree.scale.setScalar(S * u);
    tree.rotation.set(.06, Math.sin(k * .45) * .5 * calm + sx * .35, 0); { const m = smooth(k / .8); mound.scale.set(6 * m + .001, 5, 3 * m + .001); mound.position.y = -5 - (1 - m) * 3; }
    if (!grown) {
      branches.forEach((b, i) => { const g = clamp((k - b.ts) / b.dur, 0, 1), w = g ? b.w * (.5 + .5 * g) : 0; tmp.position.copy(b.from); tmp.quaternion.copy(b.q); tmp.scale.set(w, b.len * g, w); tmp.updateMatrix(); bark.setMatrixAt(i, tmp.matrix); });
      blooms.forEach((b, i) => { const g = clamp((k - b.ts) / .45, 0, 1) - 1, e = g <= -1 ? 0 : 1 + 2.7 * g * g * g + 1.7 * g * g; tmp.position.copy(b.p); tmp.rotation.set(...b.r); tmp.scale.setScalar(b.s * e); tmp.updateMatrix(); crown.setMatrixAt(i, tmp.matrix); });
      bark.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true; grown = k > 6.5;
    }
    petT -= dt; let born = k > 4 && petT <= 0; if (born) petT = rnd(.09, .2);
    petals.forEach((p, i) => {
      if (p.a <= 0 && born) { born = false; const b = blooms[Math.random() * blooms.length | 0]; p.a = 1; p.p.copy(b.p); p.s = b.s * .8; p.ph = rnd(0, 6); p.v.set(rnd(-.1, .2), -rnd(.18, .36), rnd(.02, .25)); }
      if (p.a > 0) {
        p.ph += dt * 2; const down = p.p.y < .03; if (down) p.a -= dt * .35; else { p.p.addScaledVector(p.v, dt); p.p.x += Math.sin(p.ph) * .22 * dt; tmp.rotation.set(p.ph, p.ph * .7, p.ph * .4); }
        if (down) tmp.rotation.set(-1.5, 0, p.ph * 0 + i);
      }
      tmp.position.copy(p.p); tmp.scale.setScalar(p.a > 0 ? p.s * Math.min(1, p.a * 3) : 0); tmp.updateMatrix(); fall.setMatrixAt(i, tmp.matrix);
    }); fall.instanceMatrix.needsUpdate = true;
  }
  R.render(garden, cam);
}

let prev = performance.now(), slow = 0, frames = 0, dead = false;
function frame(now) {
  if (dead) return; requestAnimationFrame(frame);
  const raw = (now - prev) / 1000, dt = Math.min(.05, raw); prev = now; const t = now / 1000;
  const act = document.querySelector('.screen.active'), id = act ? act.id : 'start';
  if (id !== screenId) {
    const kind = k => k === 'bridge' || k === 'congrats' || k === 'gift' ? k : 'day';
    if (screenId && kind(id) !== kind(screenId)) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
    screenId = id; since = 0;
  } else since += dt;
  sx += (px * calm - sx) * Math.min(1, dt * 4); sy += (py * calm - sy) * Math.min(1, dt * 4);
  if (id === 'gift') drawGarden(t, dt); else if (id === 'bridge') drawNight(t, dt); else if (id === 'congrats') drawSpace(t, dt); else drawDay(t, dt, id);
  // sekin telefonda aniqlikni pasaytiramiz
  if (raw < .2) { slow += raw; if (++frames === 90) { if (slow / 90 > .024 && dpr > 1) { dpr = Math.max(1, dpr * .75); resize(); } slow = frames = 0; } }
}

/* menyu kartalari kursorga qarab og'adi */
document.querySelectorAll('.mcard').forEach(c => {
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 18 * calm + 'deg'); c.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 18 * calm + 'deg'); });
  c.addEventListener('pointerleave', () => { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); });
});

canvas.addEventListener('webglcontextlost', () => { dead = true; document.body.classList.remove('three'); canvas.remove(); });
document.body.prepend(canvas); resize();
drawDay(0, 0, 'start'); // xato bo'lsa shu yerda to'xtaydi va 2D ko'rinish qoladi
document.body.classList.add('three');
requestAnimationFrame(frame);
