/* DCI Tracker service worker — network-first with cache fallback.
   Fresh data always wins when online; the app shell and the last-seen data
   keep working offline. Nothing is ever served stale while connected. */
const CACHE = "cadence-v83";
const SHELL = ["./", "index.html", "app.css", "lib/archive.js", "lib/heritage.js", "lib/uniforms.js", "app.js", "social.js", "lib/community.js", "lib/community.css", "boa.json", "planner/marks.js", "charts.js", "recap.js", "arcade.js", "wrapped.js", "install.js",
  "lib/scoreboard.js", "lib/plus.js", "lib/auth.js", "lib/auth.css", "lib/profile.js", "lib/media.js", "lib/picker.js", "lib/picker.css", "lib/public-data.js", "lib/config.js", "lib/live-core.js", "lib/season-utils.js", "onthisday.json", "manifest.webmanifest"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => /^cadence-v\d+$/.test(k) && k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

/* score alerts (Web Push) */
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data.json(); } catch (err) {}
  // Reuse an already delivered score alert. Never send account or group
  // notifications into page content, or treat a push as an entitlement.
  if (/^cadence-scores:(dci|wgi):/i.test(d?.tag) && typeof d.body==="string") {
    e.waitUntil(self.clients.matchAll({type:"window"}).then(windows=>{
      for(const client of windows)if(client.visibilityState==="visible")
        client.postMessage({type:"score-alert",title:String(d.title||"Scores").slice(0,120),body:d.body.slice(0,240)});
    }));
  }
  e.waitUntil(self.registration.showNotification(d.title || "Cadence", {
    body: d.body || "New DCI scores are in.",
    icon: "icons/icon-192.png",
    // status-bar badge must be monochrome-on-transparent or Android
    // flattens it into a white square
    badge: "icons/badge-96.png",
    // tag keyed to the title: each show's scores get their OWN alert, and a
    // re-post for the same show replaces (and re-chimes) its earlier one
    tag: (d.tag || "cadence") + ":" + (d.title || "").slice(0, 48),
    renotify: true,
    data: { url: d.url || "./" },
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data || {}).url || "./";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ("focus" in w) {
      // app already open: route it to the show, then bring it forward
      try { w.postMessage({ type: "navigate", url }); } catch (err) {}
      return w.focus();
    }
    return clients.openWindow(url); // cold start: opens straight to the deep link
  }));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  const scope = self.registration.scope;
  if (req.method !== "GET" || !req.url.startsWith(scope) ||
      req.headers.has("Authorization") || req.cache === "no-store") return;
  // Only public assets belong in the offline cache. Keep account and
  // checkout routes out, even if they move to this origin later.
  const url = new URL(req.url);
  const path = url.pathname.slice(new URL(scope).pathname.length);
  // Allow only known public snapshots. Unknown or encoded paths must
  // never become available offline, even if a host serves a report as 200.
  const snapshot = /^data\/(?:(?:wgi\/)?(?:meta|rankings|seasons\/\d{4})|champions|corps_index|corps\/[a-zA-Z0-9_-]+|db\/(?:index|perfs_\d{4}s)|news|offseason|profiles|records|upcoming)\.json$/;
  if (!SHELL.includes(path || "./") && !/^icons\/[a-zA-Z0-9_.-]+$/.test(path) &&
      !snapshot.test(path)) return;
  // The score poller adds a timestamp on each request. Reuse one entry.
  url.search = "";
  const response = fetch(req, { cache: "no-cache" });
  e.waitUntil(response.then(async res => {
    if (!res.ok || res.redirected || res.status === 206 ||
        /private|no-store/i.test(res.headers.get("Cache-Control") || "")) return;
    const copy = res.clone();
    const cache = await caches.open(CACHE);
    await cache.put(url.href, copy);
  }).catch(() => {}));
  e.respondWith(response.catch(async err => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(url.href);
    if (!saved) throw err;
    return saved;
  }));
});
