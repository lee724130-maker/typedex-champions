/* TypeDex PWA Service Worker · 构建时注入预缓存清单（数据内核与全部分包） */
const CACHE = '__CACHE_VERSION__';
const PRECACHE = __PRECACHE__;
const SHELL = ['./', './index.html', ...PRECACHE];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 导航请求：缓存优先 + 后台更新（stale-while-revalidate）
  // 离线时直接返回缓存的 index.html，并让 SW 稳定接管后续子资源请求
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.match('./index.html', { ignoreVary: true }).then(cached => {
        const update = fetch(req).then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put('./index.html', copy));
          }
          return res;
        }).catch(() => null);
        return cached || update.then(r => r || new Response('Offline', { status: 503 }));
      })
    );
    return;
  }

  // 静态资源：缓存优先，未命中则拉取并写入缓存
  e.respondWith(
    caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }))
  );
});
