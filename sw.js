/* Internetsiz ishlash. Katta, kam o'zgaradigan fayllar keshdan, sahifa va kod avval tarmoqdan olinadi.
   models/, vendor/ yoki rasm almashtirilsa V ni oshiring. */
const V = 'galaxy-1';
const BIG = ['girl', 'boy'].flatMap(w => ['body_color', 'body_normal', 'head_color', 'head_normal', 'opacity_color'].map(k => `models/${w}_${k}.webp`).concat(`models/${w}.glb`));
const CORE = ['./', 'scene3d.js', 'manifest.webmanifest', 'vendor/three.module.min.js', 'vendor/GLTFLoader.js', 'vendor/BufferGeometryUtils.js', 'vendor/Water.js', 'umida.jpg', 'puzzle1.jpg', 'puzzle2.jpg', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll([...CORE, ...BIG])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('galaxy-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  const own = u.origin === location.origin, font = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname); if (!own && !font) return; // xabarnomalarga tegmaydi
  const put = x => { if (x.ok) { const k = x.clone(); e.waitUntil(caches.open(V).then(c => c.put(r.mode === 'navigate' ? './' : r, k))); } return x; };
  if (font || /\/(models|vendor|icons)\/|\.jpg$/.test(u.pathname)) e.respondWith(caches.match(r).then(m => m || fetch(r).then(put)));
  else e.respondWith(fetch(r).then(put).catch(() => caches.match(r.mode === 'navigate' ? './' : r).then(m => m || Response.error())));
});
