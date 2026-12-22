// Gør, at appen åbner hurtigt og uden net, og tager imod notifikationer
const GEM = 'movie-1';
const FILER = ['./', 'config.js', 'manifest.webmanifest', 'ikon-180.png', 'ikon-512.png', 'bodoni.woff2', 'bodoni-kursiv.woff2',
  'jost-300.woff2', 'jost-400.woff2', 'jost-500.woff2', 'dafoe.woff2', 'limelight.woff2', 'kaushan.woff2'];
const HJEM = new URL('./', self.location).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(GEM).then(c => c.addAll(FILER.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('movie-') && n !== GEM).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});

// Siden og config hentes friske, så en ny udgave slår igennem med det samme. Er nettet langsomt, bruger vi den gemte
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  const side = r.mode === 'navigate', frisk = side || u.pathname.endsWith('/config.js'), navn = side ? HJEM : r.url;
  e.respondWith((async () => {
    const c = await caches.open(GEM), gemt = await c.match(navn);
    const net = fetch(side ? HJEM : r.url, { cache: 'no-cache' }).then(async s => { if (s.ok) await c.put(navn, s.clone()); return s; });
    e.waitUntil(net.catch(() => {}));
    if (!gemt) return net;
    if (!frisk) { net.catch(() => {}); return gemt; }
    return Promise.race([net.then(s => s.ok ? s : gemt, () => gemt), new Promise(ok => setTimeout(ok, 2500, gemt))]);
  })());
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (x) { /* vis en almindelig besked */ }
  e.waitUntil((async () => {
    await self.registration.showNotification(d.t || 'Det bliver en movie', { body: d.b || 'Der er nyt i klubben.', icon: 'ikon-512.png', data: { g: d.g || '' } });
    try { await self.navigator.setAppBadge((await self.registration.getNotifications()).length || 1); } catch (x) { /* ikke alle telefoner har tallet på ikonet */ }
    for (const w of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) w.postMessage({ nyt: 1 });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const g = (e.notification.data || {}).g || '';
  e.waitUntil((async () => {
    // Reserve, hvis telefonen åbner appen uden at sende stedet med
    if (g) await (await caches.open('gaa')).put('gaa', new Response(g + '|' + Date.now()));
    const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
    if (w) { await w.focus().catch(() => {}); w.postMessage({ gaa: g }); return; }
    await self.clients.openWindow(HJEM + (g ? '#' + g : ''));
  })());
});
