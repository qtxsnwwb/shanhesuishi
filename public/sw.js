/* 山河岁时的离线缓存：看过的页面和数据存起来，断网时也能打开。
   - 网页：先走网络（保证内容新），失败时用缓存，缓存里也没有就退回首页；
   - 带哈希的脚本样式（/_astro/）：内容不变，直接用缓存；
   - 走进城里的模型和贴图（/walk/…?v=指纹）：内容变了地址就变，直接用缓存；存新的时候把同一个文件的旧版删掉；
   - 其余（数据、地图、图标）：先给缓存，同时在后台更新。
   改了缓存策略时把 VERSION 加一，旧缓存会在激活时清掉。 */
const VERSION = 'v2';
const CACHE = `shanhesuishi-${VERSION}`;
const SHELL = ['/', '/catalog/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('shanhesuishi-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

const putInCache = (request, response) => {
  if (response && response.ok && response.type === 'basic') {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => putInCache(request, response))
        .catch(async () => (await caches.match(request)) || (await caches.match('/'))),
    );
    return;
  }

  if (url.pathname.startsWith('/_astro/')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((response) => putInCache(request, response))));
    return;
  }

  if (url.pathname.startsWith('/walk/') && url.searchParams.has('v')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((response) => {
      if (response.ok) { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(async (cache) => { await cache.delete(request, { ignoreSearch: true }); await cache.put(request, copy); })); }
      return response;
    })));
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      const network = fetch(request).then((response) => putInCache(request, response)).catch(() => hit);
      return hit || network;
    }),
  );
});
