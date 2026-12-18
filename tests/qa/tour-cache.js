const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const [serve]=srv.listeners("request");
 srv.removeListener("request",serve);
 let legacy=true;
 srv.on("request",(req,res)=>{
   if(!legacy||req.url!=="/planner/sw.js")return serve(req,res);
   res.writeHead(200,{"content-type":"text/javascript","cache-control":"no-store"});
   res.end(`
     const url=self.registration.scope+"index.html";
     self.oninstall=e=>e.waitUntil(caches.open("cad-tour-shell-1").then(c=>c.put(url,
       new Response('<button id="add">+ Stop</button>My stops',{headers:{"content-type":"text/html"}}))));
     self.onactivate=e=>e.waitUntil(self.clients.claim());
     self.onfetch=e=>{if(e.request.mode==="navigate")e.respondWith(caches.match(url))};
   `);
 });
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const p=await browser.newPage();
  await p.route("**/*",r=>new URL(r.request().url()).origin==="http://127.0.0.1:"+port?r.continue():r.abort());
  p.setDefaultTimeout(10000);
  const base="http://127.0.0.1:"+port+"/planner/";
  await p.goto(base+"config.js");
  await p.evaluate(async()=>{await navigator.serviceWorker.register("./sw.js");await navigator.serviceWorker.ready;});
  await p.goto(base+"index.html?c=DCI&from=app&tour=1");
  await p.waitForSelector("#add");
  legacy=false;
  await p.evaluate(()=>{navigator.serviceWorker.ready.then(r=>r.update())});
  await p.waitForSelector(".pin");
  assert.equal(await p.locator("#add,#circuit").count(),0);
  assert.equal(await p.evaluate(()=>caches.has("cad-tour-shell-1")),false);
  await p.click("#play");
  await p.waitForFunction(()=>+document.querySelector("#timeline").value>0);
  console.log("Legacy map upgraded and playback started");
 }finally{await browser.close();srv.close();}
})();
