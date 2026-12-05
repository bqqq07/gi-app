// الشبكة أولاً، وإذا ما فيه إنترنت نرجع لآخر نسخة محفوظة (القائمة والبحث يشتغلون أوفلاين)
const CACHE = 'gi-v2';
const SHELL = ['./', 'index.html', 'style.css', 'data.js', 'app.js', 'manifest.webmanifest', 'icon-180.png',
  'https://raw.githubusercontent.com/bqqq818/gi-data-repo/main/gi_data.json',
  'https://data.jsdelivr.com/v1/packages/gh/bqqq818/gipdf@main?structure=flat'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(url.origin === self.location.origin || SHELL.includes(url.href))) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request).then(hit => hit || Response.error()))
  );
});
