// Reproduce Pages' clean URL redirects with a real controlling service worker.
// A normal refresh alone misses the second navigation through the old link.
const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const base="http://127.0.0.1:"+port;
 const [serve]=srv.listeners("request");
 srv.removeListener("request",serve);
 srv.on("request",(req,res)=>{
   const url=new URL(req.url,base);
   if(url.pathname.endsWith("/index.html")){
     res.writeHead(308,{Location:url.pathname.slice(0,-10)+url.search});
     return res.end();
   }
   serve(req,res);
 });
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
   const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
   p.setDefaultTimeout(8500);
   await p.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");});
   await p.goto(base+"/#/");
   for(let i=0;i<3;i++){
     await p.tap("#mapBtn");
     await p.waitForSelector(".pin");
     await p.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith("/planner/sw.js"));
     assert.equal(new URL(p.url()).pathname,"/planner/");
     await p.tap("#play");
     await p.waitForFunction(()=>Number(document.getElementById("timeline").value)>0);
     await p.tap("#exit");
     await p.waitForSelector("#mapBtn");
   }
   await p.goto(base+"/planner/index.html?year=2026&date=2026-07-14");
   await p.waitForSelector(".pin");
   assert.equal(await p.inputValue("#year"),"2026");
   assert.match(await p.innerText("#day"),/July 14, 2026/);
   console.log("Three return trips with playback and legacy dated map links passed");
 }finally{await browser.close();srv.close();}
})();
