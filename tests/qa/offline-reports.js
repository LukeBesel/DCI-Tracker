// Loopback only. Simulate a host returning protected files with HTTP 200.
const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
  const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
  const base="http://127.0.0.1:"+port;
  const [serve]=srv.listeners("request");
  srv.removeListener("request",serve);
  srv.on("request",(req,res)=>{
    if(req.url==="/blank")return res.writeHead(200,{"Content-Type":"text/html"}).end("<title>Offline check</title>");
    if(req.url.startsWith("/data/"))return res.writeHead(200,{"Content-Type":"application/json",
      "Cache-Control":req.url.includes("news")?"private, no-store":"public"}).end('{"fixture":true}');
    return serve(req,res);
  });
  const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
  try{
    const ctx=await browser.newContext();
    const p=await ctx.newPage();
    p.setDefaultTimeout(10000);
    await p.goto(base+"/blank");
    const blocked=["captions/2026","caption_titles","recaps/2026","judges/2026","wgi/captions/2026",
      "wgi/judges/2026","%63aptions/2026","unlisted","news"].map(s=>"/data/"+s+".json");
    await p.evaluate(async paths=>{
      const old=await caches.open("cadence-v79");
      await old.put(paths[0],new Response("old report"));
      await caches.open("unrelated");
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    },blocked);
    await p.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    const initial=await p.evaluate(async paths=>{
      const results=await Promise.all([...paths,"/data/meta.json?v=1"].map(async url=>(await fetch(url)).ok));
      return {results,keys:await caches.keys()};
    },blocked);
    assert.ok(initial.results.every(Boolean));
    assert.ok(!initial.keys.includes("cadence-v79") && initial.keys.includes("unrelated"));
    await p.waitForFunction(async()=>!!await caches.match("/data/meta.json"));
    await ctx.setOffline(true);
    const offline=await p.evaluate(async paths=>{
      return Promise.all([...paths,"/data/meta.json?v=2"].map(async url=>{
        try{return (await fetch(url)).ok;}catch{return false;}
      }));
    },blocked);
    assert.deepEqual(offline,[...blocked.map(()=>false),true]);
    console.log("Old cache removed, unrelated cache retained, public scores available, nine restricted/unknown/private paths unavailable offline");
  }finally{await browser.close();srv.close();}
})();
