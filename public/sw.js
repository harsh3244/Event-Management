// Scope the cache to this deployment, including project subpaths on GitHub Pages.
const base = new URL(self.registration.scope)
const prefix = 'openvenue-shell:' + base.pathname + ':'
const name = prefix + 'v2'
const shell = new URL('./', base).href
const icons = ['manifest.webmanifest', 'favicon.svg'].map((file) => new URL(file, base).href)

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(name)
    await cache.addAll([shell, ...icons])
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key === 'openvenue-shell-v1' || (key.startsWith(prefix) && key !== name)) {
        await caches.delete(key)
      }
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || request.headers.has('authorization') ||
      url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return
  const path = url.pathname.slice(base.pathname.length)
  if (/^(?:__|api)(?:\/|$)/.test(path)) return

  if (request.mode === 'navigate') {
    // Never cache navigations, OAuth results, invite links or personalized pages.
    event.respondWith(fetch(request).catch(async () =>
      (await (await caches.open(name)).match(shell)) || new Response('Offline', { status: 503 }),
    ))
    return
  }

  if (url.search || (!icons.includes(url.href) &&
      !/^assets\/[\w.-]+-[\w-]{8,}\.(?:js|css|woff2?)$/.test(path))) return
  event.respondWith((async () => {
    const cache = await caches.open(name)
    const cached = await cache.match(request)
    if (cached) return cached
    const response = await fetch(request)
    if (response.ok && !response.redirected &&
        !/private|no-store/i.test(response.headers.get('cache-control') || '')) {
      await cache.put(request, response.clone()).catch(() => undefined)
    }
    return response
  })())
})
