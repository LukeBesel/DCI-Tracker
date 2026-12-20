// No provider requests. Simulate a show-day publication and a Web Push hint.
const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
const path=require("node:path");
(async()=>{
 const root=process.env.CADENCE_BUILD||path.resolve(__dirname,"../../docs");
 const {srv,port}=await start(0,"no-cache",root);
 const base="http://127.0.0.1:"+port;
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const p=await browser.newPage({viewport:{width:375,height:800},serviceWorkers:"block"});
  p.setDefaultTimeout(9500);
  const errors=[];
  p.on("pageerror",err=>errors.push(err.message));
  const rk=require(path.join(root,"data/rankings.json"));
  const stamp=ms=>new Date(ms).toISOString().slice(0,16).replace("T"," ")+" UTC";
  const now=Date.now(),old=stamp(now-5*3600e3),fresh=stamp(now);
  let failed=true,reads=0,checks=0,indexReads=0;
  await p.addInitScript(()=>{
   localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");
  });
  await p.route("**/*",r=>{
   const u=new URL(r.request().url());
   const raw=u.hostname==="raw.githubusercontent.com";
   if(!raw&&u.origin!==base)return r.abort();
   if(raw&&u.pathname.endsWith("/refs/heads/score-checks/index.json"))
    return r.fulfill({json:{snapshot:fresh,checked:new Date(indexReads++ ? now-600000 : now).toISOString()}});
   if(u.pathname.endsWith("/upcoming.json"))return r.fulfill({json:[{date:new Date(now).toISOString().slice(0,10),lineup:[],name:"Fixture"}]});
   if(u.pathname.endsWith("/meta.json")){
    if(raw)checks++;
    return r.fulfill({json:{...require(path.join(root,"data/meta.json")),updated:raw?fresh:old}});
   }
   if(u.pathname.endsWith("/rankings.json")){
    if(!raw)return r.fulfill({json:{...rk,generated:old}});
    reads++;
    if(failed)return r.fulfill({status:503,json:{}});
    const next=structuredClone(rk);
    next.generated=fresh;
    next.standings["World Class"].rows[0].score+=0.01;
    return r.fulfill({json:next});
   }
   return raw?r.abort():r.continue();
  });
  await p.goto(base+"/#/");
  await p.waitForSelector("#standings");
  await p.waitForFunction(()=>document.querySelector("#updated").classList.contains("stale"));
  const alert=()=>p.evaluate(()=>navigator.serviceWorker.dispatchEvent(new MessageEvent("message",
    {data:{type:"score-alert",title:"Fixture",body:"<b>Test</b> 94.000"}})));
  await alert();
  assert.equal(await p.innerText("#scoreAlert"),"Fixture · <b>Test</b> 94.000");
  assert.equal(await p.locator("#scoreAlert b").count(),0);
  await p.waitForTimeout(300);
  assert.ok(reads>0);
  assert.equal(await p.getAttribute("#updated","data-stamp"),old);
  assert.doesNotMatch(await p.innerText("#updated"),/Index checked/);
  const panel=p.locator("#scoreFreshness");
  assert.match(await panel.locator("summary").innerText(),/Score snapshot/);
  await panel.locator("summary").click();
  assert.match(await panel.innerText(),/No matching index check/);
  const initial=checks;
  failed=false;
  await p.waitForFunction(value=>document.querySelector("#updated").dataset.stamp===value,fresh);
  assert.ok(checks>initial);
  assert.equal(await p.locator("#updated.stale").count(),0);
  assert.match(await p.locator("#updated").textContent(),/Index checked/);
  await p.waitForSelector("#scoreFreshness summary:has-text('Index checked')");
  if(!await panel.evaluate(el=>el.open))await panel.locator("summary").click();
  assert.match(await panel.innerText(),/DCI index checked/);
  const before=checks;
  await p.click("#checkScores");
  await p.waitForSelector("#scoreFreshness small:has-text('No newer snapshot')");
  assert.ok(checks>before);
  assert.ok(indexReads>=2);
  assert.match(await panel.locator("summary").innerText(),/Index checked/);
  await p.context().setOffline(true);
  await p.click("#checkScores");
  assert.match(await panel.innerText(),/Offline/);
  assert.equal(await p.getAttribute("#updated","data-stamp"),fresh);
  assert.deepEqual(errors,[]);
  console.log("Score alert, stale fallback and automatic foreground refresh passed",checks,"checks");
 }finally{await browser.close();srv.close();}
})();
