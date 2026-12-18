importScripts("./marks.js");
const key="cad-tour-shell-11";
const assets=["./index.html","tour.css","tour.js","insights.js","practice.json","atlas.json","cities.json","vendor/leaflet.css","vendor/leaflet.js","config.js","marks.js","schedule.js","manifest.webmanifest","icon-192.png","icon-512.png"];
const urls=assets.map(a=>new URL(a,self.registration.scope).href).concat(CadMarks.assets);
self.addEventListener("install",e=>e.waitUntil(caches.open(key).then(c=>c.addAll(urls)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith("cad-tour-shell-")&&k!==key) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  const url=new URL(e.request.url);
  url.search="";
  if(url.href===self.registration.scope) url.pathname+="index.html";
  if(e.request.method!=="GET"||!urls.includes(url.href)) return;
  e.respondWith(caches.open(key).then(async cache=>(await cache.match(url.href))||fetch(e.request)));
});
