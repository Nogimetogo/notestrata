// Notestrata service worker: keeps the app usable offline and receives shares.
// Only same-origin files are cached; requests to Wikipedia etc. pass straight through.
const CACHE = "notestrata-v11";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== "notestrata-share").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Share menu (POST ./share): keep the shared text and images for a moment, then open the app.
async function receiveShare(req) {
  const form = await req.formData();
  const imgs = form.getAll("images").filter((f) => f && typeof f !== "string" && f.size);
  const c = await caches.open("notestrata-share");
  await Promise.all(imgs.map((f, i) => c.put(`_share/img${i}`, new Response(f, { headers: { "content-type": f.type || "image/png" } }))));
  await c.put("_share/meta", new Response(JSON.stringify({ title: form.get("title") || "", text: form.get("text") || "", url: form.get("url") || "", n: imgs.length })));
  return Response.redirect("./?shared=1", 303);
}

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.method === "POST" && url.pathname.endsWith("/share")) { e.respondWith(receiveShare(req)); return; }
  if (req.method !== "GET") return;
  // The page itself: network first (to get updates), cache when offline or when the site answers with an error
  // (so an installed app still opens, and its maps can be saved to a file, after its old address stops).
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((res) => {
      if (res.status >= 400) return caches.match("./").then((hit) => hit || res);
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put("./", copy)); return res;
    }).catch(() => caches.match("./")));
    return;
  }
  // Big OCR files (vendor/) are cached the first time they are used, so reading works offline afterwards.
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && url.pathname.includes("/vendor/")) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
