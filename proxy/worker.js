// Notestrata page reader (Cloudflare Worker)
// The live app has it built in at /read?url=<page URL> (see wrangler.jsonc). It can also run as a Worker of its own: https://<worker>/?url=<page URL>
// The worker fetches that public page and returns its HTML, so the app can read pages
// that block direct reading from other sites. Nothing is stored or logged here.
// Only the Notestrata app's own address may use it.

const ALLOWED_ORIGINS = ["https://notestrata.nogimetogo.com", "https://nogimetogo.github.io", "https://nogimetogo.com", "http://localhost:8765"];
const MAX_BYTES = 3_000_000;

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Vary": "Origin",
      // The page belongs to another site: never let the browser run it under this address.
      "Content-Security-Policy": "sandbox; default-src 'none'",
      "X-Content-Type-Options": "nosniff",
    };
    if (!["/", "/read"].includes(new URL(request.url).pathname)) return new Response("not found", { status: 404, headers: cors });
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "GET") return new Response("method not allowed", { status: 405, headers: cors });
    // A page reading its own address sends no Origin, but the browser marks the request (scripts cannot fake these headers).
    const own = request.headers.get("Sec-Fetch-Site") === "same-origin" && request.headers.get("Sec-Fetch-Dest") === "empty";
    if (!own && !ALLOWED_ORIGINS.includes(origin)) return new Response("forbidden", { status: 403, headers: cors });

    const target = new URL(request.url).searchParams.get("url") || "";
    let u;
    try { u = new URL(target); } catch { return new Response("bad url", { status: 400, headers: cors }); }
    if (!/^https?:$/.test(u.protocol) || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/.test(u.hostname)) {
      return new Response("bad url", { status: 400, headers: cors });
    }

    const res = await fetch(u.href, {
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NotestrataReader/1.0)", "Accept": "text/html,text/plain;q=0.9", "Accept-Language": "ja,en;q=0.8" },
      cf: { cacheTtl: 600 },
    }).catch(() => null);
    if (!res) return new Response("fetch failed", { status: 502, headers: cors });
    const type = res.headers.get("content-type") || "";
    if (!/text\/html|text\/plain|application\/xhtml/.test(type)) return new Response("not a web page", { status: 415, headers: cors });
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return new Response("too large", { status: 413, headers: cors });
    return new Response(buf, { status: res.status, headers: { ...cors, "Content-Type": type, "Cache-Control": "no-store" } });
  },
};
