'use strict'
importScripts('./cache-list.js')
const at = (file) => new URL(file, self.registration.scope).href
const allowed = new Set(CACHE_LIST.map(at))
async function populate(onlyMissing) {
  const store = await caches.open(CACHE_ID)
  const pending = CACHE_LIST.slice()
  async function download() {
    while (pending.length) {
      const url = at(pending.shift())
      if (onlyMissing && (await store.match(url))) continue
      const r = await fetch(url, { cache: 'reload' })
      if (!r.ok || r.redirected) throw Error('资源下载失败')
      await store.put(url, r)
    }
  }
  await Promise.all(Array.from({ length: 4 }, download))
}
self.addEventListener('install', (event) => event.waitUntil(populate(false)))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const id of await caches.keys())
        if (id.startsWith('lm-offline-') && id !== CACHE_ID) await caches.delete(id)
      await clients.claim()
    })(),
  ),
)
self.addEventListener('message', (event) => {
  if (event.data === 'activate') event.waitUntil(self.skipWaiting())
  if (event.data === 'repair')
    event.waitUntil(
      populate(true).then(
        () => event.ports[0].postMessage(true),
        () => event.ports[0].postMessage(false),
      ),
    )
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  let url = new URL(req.url)
  url.search = ''
  url.hash = ''
  const key = url.href === self.registration.scope ? at('index.html') : url.href
  if (!allowed.has(key)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_ID)
      const cached = await cache.match(key)
      if (cached) return cached
      const response = await fetch(key)
      if (response.ok && !response.redirected) await cache.put(key, response.clone())
      return response
    })(),
  )
})
