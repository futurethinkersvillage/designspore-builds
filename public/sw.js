/* Makes the guest pages work without phone signal: /guide, /arrive and /booking/<code>.
   It does nothing for the rest of the site. */
const CACHE = 'wgr-guest-1'
const PAGES = /^\/(guide|arrive|booking\/[\w-]{20,})$/
const FILES = /^\/(_next\/static|_next\/image|booking\/map|icon)/

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('wgr-guest-') && k !== CACHE) await caches.delete(k)
  await self.clients.claim()
})()))

const inTime = (p, ms) => new Promise((ok, no) => { setTimeout(() => no(new Error('slow')), ms); p.then(ok, no) })
const keep = async (key, res) => { if (res.ok && !res.redirected) await (await caches.open(CACHE)).put(key, res.clone()); return res }

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') {
    if (!PAGES.test(u.pathname)) return
    // New first. With no signal, or a very slow one, the saved page.
    const net = fetch(e.request).then(r => keep(u.pathname, r))
    e.respondWith(inTime(net, 6000).catch(async () => (await caches.match(u.pathname)) || (await caches.match('/guide')) || net))
  } else if (FILES.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)))
  }
})

/* The page tells us which files it uses. */
self.addEventListener('message', e => {
  if (!e.data || e.data.do !== 'save') return
  e.waitUntil((async () => {
    const c = await caches.open(CACHE)
    let ok = true
    await Promise.all(e.data.urls.map(async raw => {
      const u = new URL(raw, location.origin)
      if (u.origin !== location.origin) return
      const page = PAGES.test(u.pathname)
      if (!page && !FILES.test(u.pathname)) return
      if (!page && await c.match(u.href)) return
      try {
        const r = await fetch(u.href)
        if (!r.ok || r.redirected) { ok = false; return }
        const text = page ? await r.clone().text() : ''
        await c.put(page ? u.pathname : u.href, r)
        // A saved page is no use without its own scripts and styles.
        await Promise.all([...new Set(text.match(/static\/(?:chunks|css)\/[\w./%()\[\]-]+\.(?:js|css)/g))].map(async f => {
          const file = new URL('/_next/' + f, location.origin).href
          if (!await c.match(file)) await c.add(file)
        }))
      } catch { ok = false }
    }))
    // Files of old versions pile up. The oldest ones go first.
    const all = (await c.keys()).filter(r => !PAGES.test(new URL(r.url).pathname))
    for (const r of all.slice(0, Math.max(0, all.length - 150))) await c.delete(r)
    e.source.postMessage({ saved: ok })
  })())
})
