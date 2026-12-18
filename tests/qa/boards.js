const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
 const p=await browser.newPage({serviceWorkers:"block"});
 const base="http://127.0.0.1:"+port;
 p.setDefaultTimeout(8500);
 await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");});
 await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
 for(const width of [390,1350,320]){
  await p.setViewportSize({width,height:880});
  await p.goto(base+"/index.html#/");
  const topScore=p.locator("#standings tbody tr").first();
  await topScore.waitFor();
  const chart=p.locator("#trendChart");
  assert.ok((await chart.boundingBox()).y<(await topScore.boundingBox()).y,"Progression above standings");
  const favorites=await p.locator("#followMount").boundingBox();
  assert.ok(favorites.y>=(await chart.boundingBox()).y+(await chart.boundingBox()).height-1);
  assert.ok(favorites.y<(await topScore.boundingBox()).y);
  assert.equal(await topScore.locator(".rank").innerText(),"1");
  assert.equal(await topScore.locator(".rank > *").count(),0);
  assert.ok(await topScore.locator("td:nth-child(6)").isVisible(),"Score change stays visible");
  await p.goto(base+"/index.html#/events");
  await p.locator("#newsMount").waitFor();
  await p.locator(".evhead").first().waitFor();
  assert.ok((await p.locator("#newsMount").boundingBox()).y<(await p.locator("#evlist").boundingBox()).y,"News above shows");
  await p.locator(".nextSchedule").click();
  await p.waitForURL(/events.*y=2027/);
  await p.locator(".evhead").first().waitFor();
  await p.click("#fToggle");
  await p.fill("#fQ","Lucas Oil Stadium");
  await p.locator(".evhead").first().click();
  await p.locator(".venueName").first().waitFor();
  assert.match(await p.locator(".venueName").first().innerText(),/Lucas Oil Stadium/i);
  await p.fill("#fQ","");
  for(const route of ["wgi?d=Color%20Guard","boa"]){
   await p.goto(base+"/index.html#/"+route);
   const wgi=route.startsWith("wgi");
   const rows=p.locator(wgi?".boardRows tbody tr":"#boaRows article:first-child .line");
   await rows.first().waitFor();
   if(width<850)assert.ok((await rows.nth(2).boundingBox()).y<570);
   assert.match(await p.locator(wgi?".boardRows time":".scoreDate").first().innerText(),wgi?/Apr 11, 2026/:/Nov 14, 2026/);
   assert.equal(await p.locator("#nav [data-route=map]").count(),0);
   assert.ok(await p.isHidden("#mapBtn"));
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Overflow at "+width+" "+route);
   if(process.env.CAD_SHOTS&&width>320)await p.screenshot({path:process.env.CAD_SHOTS+"/Cadence-"+(wgi?"WGI":"BOA")+"-"+width+".png"});
   assert.equal(await rows.first().locator(".placeBadge").innerText(),"1");
   if(wgi){
    assert.deepEqual(await p.locator(".boardRows .placeBadge").evaluateAll(nodes=>nodes.slice(0,6).map(n=>+n.textContent)),[1,2,3,4,4,6]);
    assert.equal(await p.locator("#wgLatest,#wgBest").count(),0);
    assert.equal(await p.locator(".wgBar > *").evaluateAll(els=>new Set(els.map(e=>e.offsetTop)).size),1);
    await p.fill("#wgFind","Etude");
    assert.equal(await p.locator(".boardRows tbody tr").count(),1);
   }else{
    await p.fill("#findBand","Avon H.S.");await p.waitForSelector("#boaRows article .line");
   }
   const star=p.locator("button.fanStar").first();
   if(await star.getAttribute("aria-pressed")==="false")await star.click();
   await p.click(wgi?"#wgStars":"#boaStars");
   assert.ok(await p.locator('button.fanStar[aria-pressed=true]').count()>0);
  }
 }
 await p.clock.setFixedTime(new Date("2027-01-05T12:00:00Z"));
 for(const url of ["?y=2027","wgi?d=Percussion&y=2027","boa?y=2027"]){
   await p.goto(base+"/index.html#/"+url);
   await p.waitForSelector(".seasonNote a");
   assert.match(await p.innerText(".seasonNote"),/first 2027 scores/);
   await p.click(".seasonNote a");
   await p.waitForSelector(url.startsWith("boa")?"#boaRows .line":url.startsWith("wgi")?".boardRows .rank":"#standings tbody tr");
 }
 await p.goto(base+"/index.html#/wgi/units?d=Percussion&y=2025");
 await p.fill("#unitSearch","pulse");assert.ok(await p.locator("#app tbody tr:visible").count()>0);
 await p.click('#nav [data-route="rankings"]');
 await p.waitForSelector("#wgResults");assert.match(p.url(),/y=2025/);
 assert.ok(await p.isHidden("#mapBtn"));
 await p.goto(base+"/index.html#/?y=2025");
 await p.click("#mapBtn");await p.waitForSelector("#year option[value='2025']",{state:"attached"});
 assert.equal(await p.inputValue("#year"),"2025");
 console.log("WGI and BOA dates, rankings, favorites, search, navigation and layouts passed");
 }finally{await browser.close();srv.close();}
})();
