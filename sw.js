/* Internetsiz ishlash. Katta, kam o'zgaradigan fayllar keshdan, sahifa va kod avval tarmoqdan olinadi.
   models/, vendor/, fx/, em/, fonts/ yoki rasm almashtirilsa V ni oshiring. */
const V = 'galaxy-2';
const BIG = ['girl', 'boy'].flatMap(w => ['body_color', 'body_normal', 'head_color', 'head_normal', 'opacity_color'].map(k => `models/${w}_${k}.webp`).concat(`models/${w}.glb`));
const FX = ['fx/bark.webp', 'fx/bark_n.webp', 'fx/blossom.webp', 'fx/bokeh.webp', 'fx/cloud1.webp', 'fx/cloud2.webp', 'fx/cloud3.webp', 'fx/env.hdr', 'fx/firs.webp', 'fx/linen_n.webp', 'fx/meadow.webp', 'fx/moon.webp', 'fx/sky.webp', 'fx/wood.webp', 'fx/wood_n.webp', 'fx/basket/arm.jpg', 'fx/basket/basket.bin', 'fx/basket/basket.gltf', 'fx/basket/diff.jpg', 'fx/basket/nor_gl.jpg', 'fonts/cormorant.woff2', 'fonts/digits.woff2', 'fonts/playfair-i.woff2', 'fonts/vibes.woff2'];
const EM = '1f319 1f31f 1f333 1f338 1f381 1f389 1f38a 1f3ae 1f3c6 1f3e0 1f440 1f441 1f448 1f449 1f451 1f48c 1f493 1f494 1f495 1f496 1f497 1f498 1f49d 1f49e 1f4a7 1f4aa 1f4f2 1f4f8 1f501 1f507 1f50a 1f525 1f601 1f604 1f605 1f607 1f609 1f60a 1f60d 1f61c 1f622 1f643 1f648 1f64f 1f90d 1f914 1f929 1f92d 1f947 1f97a 1f9e9 1f9fa 23e9 23f0 23f1 23f8 2600 26a1 2705 2728 2764 2764-200d-1fa79 2b50'.split(' ').map(c => `em/${c}.webp`);
const CORE = ['vendor/RGBELoader.js', 'vendor/RoundedBoxGeometry.js', './', 'scene3d.js', 'manifest.webmanifest', 'vendor/three.module.min.js', 'vendor/GLTFLoader.js', 'vendor/BufferGeometryUtils.js', 'vendor/Water.js', 'umida.jpg', 'puzzle1.jpg', 'puzzle2.jpg', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll([...CORE, ...FX, ...EM, ...BIG])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('galaxy-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  const own = u.origin === location.origin, font = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (!own && !font) return; // xabarnomalarga tegmaydi
  const put = x => { if (x.ok) { const k = x.clone(); e.waitUntil(caches.open(V).then(c => c.put(r.mode === 'navigate' ? './' : r, k))); } return x; };
  if (font || /\/(models|vendor|icons|fx|em|fonts)\/|\.jpg$/.test(u.pathname)) e.respondWith(caches.match(r).then(m => m || fetch(r).then(put)));
  else e.respondWith(fetch(r).then(put).catch(() => caches.match(r.mode === 'navigate' ? './' : r).then(m => m || Response.error())));
});
