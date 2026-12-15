const prefix = 'trip-planner-'
let current
async function cacheName() {
  if (!current) current = (await caches.keys()).filter((k) => k.startsWith(prefix)).at(-1)
  return current
}
const staticFile = (url) =>
  url.origin === location.origin &&
  /^\/(?:_next\/static\/|images\/|icon-|mark\.svg|manifest.webmanifest)/.test(url.pathname)
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const shell = await fetch('/', { cache: 'reload' })
      if (!shell.ok) throw Error('shell')
      const html = await shell.clone().text()
      const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) => m[1])
      current = prefix + Date.now()
      const cache = await caches.open(current)
      await cache.addAll([
        ...new Set([
          ...assets,
          '/manifest.webmanifest',
          '/mark.svg',
          '/empty.svg',
          '/icon-192.png',
          '/icon-512.png',
          ...['hero', 'dalat', 'hoian', 'phuquoc', 'ninhbinh'].map((n) => '/images/' + n + '.webp'),
        ]),
      ])
      await cache.put('/', shell)
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const name = await cacheName()
      for (const k of await caches.keys()) if (k.startsWith(prefix) && k !== name) await caches.delete(k)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  const r = e.request,
    url = new URL(r.url)
  if (r.method !== 'GET' || url.origin !== location.origin) return
  if (r.mode === 'navigate' && url.pathname === '/') {
    e.respondWith(
      (async () => {
        const c = await caches.open(await cacheName())
        try {
          const res = await fetch(r)
          if (res.ok) await c.put('/', res.clone())
          return res
        } catch {
          return c.match('/')
        }
      })(),
    )
  } else if (staticFile(url)) {
    e.respondWith(
      (async () => {
        const c = await caches.open(await cacheName())
        const cached = await c.match(r)
        if (cached) return cached
        const res = await fetch(r)
        if (res.ok) await c.put(r, res.clone())
        return res
      })(),
    )
  }
})
self.addEventListener('message', (e) => {
  if (Array.isArray(e.data))
    e.waitUntil(
      (async () => {
        const c = await caches.open(await cacheName())
        await Promise.allSettled(e.data.filter((s) => staticFile(new URL(s))).map((s) => c.add(s)))
      })(),
    )
})
