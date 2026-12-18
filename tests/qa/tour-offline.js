// Isolated loopback server. Exercise the planner worker across actual reloads.
const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const base="http://127.0.0.1:"+port;
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const ctx=await browser.newContext({viewport:{width:360,height:760}});
  const p=await ctx.newPage();
  p.setDefaultTimeout(8000);
  await p.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await p.goto(base+"/planner/?tour=1");
  await p.waitForSelector(".pin");
  await p.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const coverage=()=>p.evaluate(()=>({years:document.querySelectorAll("#year option").length,shows:stops.length,corps:tracks.size,days:document.getElementById("timeline").max}));
  const online=await coverage();
  await new Promise(resolve=>srv.close(resolve));
  await ctx.setOffline(true);
  await p.reload();
  await p.waitForSelector(".pin,#retry:not([hidden])");
  assert.ok(await p.locator(".pin").count(),await p.innerText("#summary"));
  assert.deepEqual(await coverage(),online);
  assert.match(await p.innerText("#note"),/Saved data/);
  assert.equal(await p.inputValue("#year"),"2027");
  await p.click("#play");
  await p.waitForFunction(()=>Number(document.getElementById("timeline").value)>0);
  await p.click("#play");
  console.log("Offline map reload and playback passed");
 }finally{await browser.close();if(srv.listening)srv.close();}
})();
