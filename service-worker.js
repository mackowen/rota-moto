'use strict';

importScripts('./asset-manifest.js');
const CACHE_PREFIX = self.RotaMotoAssetManifest.cachePrefix;
const CACHE = self.RotaMotoAssetManifest.cacheName;
const ASSETS = Object.freeze(self.RotaMotoAssetManifest.assets);
const OPTIONAL_ASSETS = new Set(self.RotaMotoAssetManifest.optional);
const assetURLs = new Set(ASSETS.map(asset => new URL(asset, self.registration.scope).href));
const optionalURLs = new Set([...OPTIONAL_ASSETS].map(asset => new URL(asset, self.registration.scope).href));

async function stageShell() {
  await caches.delete(CACHE);
  const cache = await caches.open(CACHE);
  try {
    const results = await Promise.all(ASSETS.map(async asset => {
      const request = new Request(new URL(asset, self.registration.scope), { cache: 'reload' });
      const response = await fetch(request);
      if (!response.ok || response.type === 'opaque' || (response.redirected && new URL(response.url).origin !== self.location.origin)) throw new Error(`shell asset unavailable (${response.status})`);
      return { request, response };
    }).map(promise => promise.catch(error => ({ error }))));
    const failures = results.filter((result, index) => result.error && !optionalURLs.has(new URL(ASSETS[index], self.registration.scope).href));
    if (failures.length) throw new Error(`required shell assets unavailable (${failures.length})`);
    await Promise.all(results.filter(result => !result.error).map(({ request, response }) => cache.put(request, response)));
    results.forEach((result, index) => {
      if (result.error && optionalURLs.has(new URL(ASSETS[index], self.registration.scope).href)) {
        console.warn('Optional offline asset unavailable:', new URL(ASSETS[index], self.registration.scope).pathname);
      }
    });
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

self.addEventListener('install', event => event.waitUntil((async () => {
  await stageShell();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.cache === 'no-store') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || /^\/api(?:\/|$)/u.test(url.pathname) || !assetURLs.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    return await fetch(request);
  })().catch(() => new Response('', { status: 503, statusText: 'Offline asset unavailable', headers: { 'Cache-Control': 'no-store' } })));
});
