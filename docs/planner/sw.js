importScripts("./marks.js");
const key="cad-tour-shell-18";
const assets=["./","tour.css","tour.js","insights.js","practice.json","atlas.json","cities.json","vendor/leaflet.css","vendor/leaflet.js","config.js","marks.js","schedule.js","manifest.webmanifest","icon-192.png","icon-512.png","../lib/public-data.js","../lib/picker.js","../lib/picker.css"];
const scope=self.registration.scope;
const urls=assets.map(a=>new URL(a,scope).href).concat(CadMarks.assets);
self.addEventListener("install",e=>e.waitUntil((async()=>{
  const cache=await caches.open(key);
  await cache.addAll(urls.map(url=>new Request(url,{cache:"reload"})));
  await self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  const previous=(await caches.keys()).filter(k=>/^cad-tour-shell-\d+$/.test(k)&&k!==key);
  const legacy=await Promise.all(previous.map(async k=>{
    const cache=await caches.open(k);
    const old=await cache.match(scope) || await cache.match(scope+"index.html");
    return old&&/My stops|id=["']add["']/.test(await old.text());
  }));
  await self.clients.claim();
  await Promise.all(previous.map(k=>caches.delete(k)));
  // A cache-first worker can already have served the discontinued editor.
  if(legacy.some(Boolean))for(const tab of await self.clients.matchAll({type:"window"})){
    const url=new URL(tab.url);url.search="";url.hash="";
    // Navigation may wait on this worker to finish activating.
    if(url.href===scope||url.href===scope+"index.html")void tab.navigate(tab.url).catch(()=>{});
  }
})()));
self.addEventListener("fetch",e=>{
  const url=new URL(e.request.url);
  // Old links and installed shortcuts still request index.html. Do not
  // substitute a cached redirected response for a manual navigation.
  if(e.request.mode==="navigate" && url.origin+url.pathname===scope+"index.html"){
    e.respondWith(Response.redirect(scope+url.search,302));
    return;
  }
  url.search="";
  if(e.request.method!=="GET"||!urls.includes(url.href))return;
  // Never let cached HTML or scripts pin the app to the retired planner.
  e.respondWith((async()=>{
    const cache=await caches.open(key);
    if(/\.(png|webp|svg)$/.test(url.pathname))return await cache.match(url.href)||fetch(e.request);
    try{
      const response=await fetch(e.request,{cache:"no-cache"});
      if(response.ok){
        // Keep the installed copy in sync after a successful online visit.
        if(!response.redirected&&!/private|no-store/i.test(response.headers.get("cache-control")||""))
          try{await cache.put(url.href,response.clone());}catch{}
        return response;
      }
      return await cache.match(url.href)||response;
    }catch(error){
      const cached=await cache.match(url.href);
      if(cached)return cached;
      throw error;
    }
  })());
});
