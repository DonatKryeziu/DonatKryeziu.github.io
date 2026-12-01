// Service worker for the installable DK-OS app. It precaches the assets of the current build
// and keeps a copy of every page and note the visitor opens, so the app also works offline.
// Pages and scripts are fetched from the network first, so online visitors always get the
// newest version; Google Fonts are served from the cache because they never change.

export function serviceWorkerSource(precache: string[], version: string): string {
  return `const VERSION = "dkos-${version}"
const PRECACHE = ${JSON.stringify(precache)}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("dkos-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const req = event.request
  if (req.method !== "GET") return
  const url = new URL(req.url)
  const fonts = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com"
  if (url.origin !== self.location.origin && !fonts) return
  if (fonts) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone()
            caches.open(VERSION).then((cache) => cache.put(req, copy))
            return res
          }),
      ),
    )
    return
  }
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === "basic") {
          const copy = res.clone()
          caches.open(VERSION).then((cache) => cache.put(req, copy))
        }
        return res
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: req.mode === "navigate" }).then((hit) => {
          if (hit) return hit
          if (req.mode !== "navigate") return Response.error()
          // a page that was never opened online: send the visitor to the cached home page,
          // where the relative script and style paths resolve correctly
          return caches.match("./").then((home) => (home ? Response.redirect(new URL("./", self.location.href).href, 302) : Response.error()))
        }),
      ),
  )
})
`
}
