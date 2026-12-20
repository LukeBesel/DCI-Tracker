const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const p=await browser.newPage({viewport:{width:1370,height:820},colorScheme:"dark",serviceWorkers:"block"});
  const base="http://127.0.0.1:"+port;
  p.setDefaultTimeout(9000);
  await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");});
  let denied=0,privateFiles=0;
  await p.route("**/*",r=>{
    if(/\/data\/(?:wgi\/)?(?:captions|judges|recaps|caption_titles)(?:\/|\.)/.test(r.request().url()))privateFiles++;
    if(r.request().url().startsWith(base+"/"))return r.continue();
    if(r.request().url().endsWith("/cadence-reports")){denied++;return r.fulfill({status:403,json:{}});}
    return r.abort();
  });
  await p.goto(base+"/index.html#/captions");
  await p.waitForSelector(".guestList a");assert.ok(await p.isHidden("#signin"));
  assert.equal(denied,0);
  assert.equal(await p.evaluate(()=>CadTheme.mode()),"auto");
  await p.evaluate(()=>sessionStorage.setItem("cad-session","expired"));
  for(const route of ["wgi/captions","breakdown","judges","wgi/breakdown","wgi/judges","captions"]){
    await p.goto(base+"/index.html#/"+route);
    await p.waitForSelector(".publicSheets");
    await p.waitForSelector(".publicSheets .publicRecaps .recapSource");
    assert.equal(await p.locator(".subtabs a.on").innerText(),route.endsWith("judges")?"Judges":route.endsWith("breakdown")?"Breakdown":"Sheets");
    if(!route.startsWith("wgi/")){
      assert.equal(await p.locator(".finalsExcerpt tbody tr").count(),8);
      assert.equal(await p.locator("#signin,.guestAccount,#showCmpBody").count(),0);
      assert.equal(privateFiles,0);
      continue;
    }
    if(route.endsWith("judges")){
      assert.equal(await p.locator("#app table,#showCmpBody").count(),0);
      assert.equal(privateFiles,0);
      continue;
    }
    assert.equal(await p.locator("#app table").count(),1);
    assert.deepEqual(await p.locator("#app table th").allTextContents(),
      ["#",route.startsWith("wgi/")?"Unit":"Corps","Overall",route.endsWith("breakdown")?"Change":"Back"]);
    assert.equal(await p.locator("#app tbody tr:not(:has(td:nth-child(4))),#app tbody td:nth-child(5),#showCmpBody").count(),0);
    assert.equal(privateFiles,0);
  }
  assert.equal(denied,6);
  await p.goto(base+"/index.html#/event/2026/0");
  await p.waitForSelector(".evres tr");
  assert.equal(await p.locator(".rcmount,.capcta").count(),0);
  await p.goto(base+"/planner/index.html?c=DCI&year=2027&date=2027-08-14");
  await p.waitForSelector(".pin");
  await p.click("#filter");
  const names=await p.locator("#choices label").allTextContents();
  assert.ok(names.includes("Bluecoats")&&!names.includes("The Bluecoats"));
  const logos=await p.evaluate(async()=>{
    const tags=[...document.querySelectorAll(".pin b,#choices b,.statline b")];
    for(const b of tags){
      if(b.textContent.trim()||!b.querySelector("img"))throw Error("Missing logo "+b.closest("label,.tour-marker,.statline")?.outerHTML.slice(0,180));
      await b.querySelector("img").decode();
    }
    await Promise.all(CadMarks.assets.map(url=>{const img=new Image();img.src=url;return img.decode();}));
    return {badges:tags.length,assets:CadMarks.assets.length,pins:document.querySelectorAll(".pin").length};
  });
  assert.equal(await p.locator("#choices b img").count(),names.length);
  console.log("Guest, expired access, overall scores, Auto and local logo checks passed",names.length,logos);
 }finally{await browser.close();srv.close();}
})();
