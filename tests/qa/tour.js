const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}});
  await p.route("**/*",r=>new URL(r.request().url()).origin==="http://127.0.0.1:"+port?r.continue():r.abort());
  p.setDefaultTimeout(7500);
  p.on("pageerror",e=>console.error(e));
  await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");});
  const base="http://127.0.0.1:"+port;
  await p.goto(base+"/index.html#/");
  for(const [mode,label] of [["boa","BOA"],["wgi:Percussion","WGI Percussion"],["dci","DCI"]]){
    await p.click("#brandBtn");
    await p.click('.modeitem[data-mode="'+mode+'"]');
    await p.waitForFunction(x=>document.querySelector("#brandMode").textContent===" - "+x,label);
    for(const width of [320,390,1280]){
      await p.setViewportSize({width,height:844});
      assert.ok(await p.evaluate(()=>document.querySelector(".brandname").offsetWidth>0 &&
       document.querySelector(".topbar").scrollWidth<=innerWidth+1),"header fits "+width+" "+mode);
    }
  }
  assert.equal(await p.locator('#nav [data-route=data]').count(),0);
  await p.setViewportSize({width:390,height:844});
  await p.click("#mapBtn");
  await p.waitForSelector("#year option[value='2026']",{state:"attached"});
  assert.equal(await p.inputValue("#year"),"2027");
  assert.equal(await p.innerText("#speed"),"2×");
  await p.waitForSelector(".pin");
  for(const width of [320,390,1280,390]){
    await p.setViewportSize({width,height:844});
    const positions=await p.locator("header .row>*").evaluateAll(els=>els.map(el=>el.getBoundingClientRect().top));
    assert.equal(new Set(positions).size,1);
    assert.ok(await p.evaluate(()=>document.querySelector("header .row").scrollWidth<=document.querySelector("header").clientWidth+1));
  }
  await p.waitForTimeout(350);
  assert.ok(await p.locator(".pin b").first().evaluate(b=>b.offsetWidth<=20));
  await p.screenshot({path:"/tmp/tour-default.png"});
  assert.equal(await p.innerText("#filter"),"World Class");
  assert.ok(await p.evaluate(()=>tracks.has("Bluecoats")&&!tracks.has("7th Regiment")));
  await p.click("#filter");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Divisions.png"});
  await p.locator("#divisions button",{hasText:"Open Class"}).click();
  assert.ok(await p.evaluate(()=>!tracks.has("Bluecoats")&&tracks.has("7th Regiment")));
  await p.click("#filter");
  await p.locator("#divisions button",{hasText:"All corps"}).click();
  assert.ok(await p.evaluate(()=>tracks.has("Bluecoats")&&tracks.has("7th Regiment")));
  await p.click("#play");await p.waitForFunction(()=>+document.querySelector("#timeline").value>0);await p.click("#play");
  await p.click("#speed");await p.click("#speed");
  assert.equal(await p.innerText("#speed"),"0.5×");
  await p.click("#list");
  assert.match(await p.innerText("#details"),/Lucas Oil Stadium/);
  assert.match(await p.innerText("#details"),/Lineup pending/);
  await p.click("#sheet .close");
  await p.goto(base+"/planner/index.html?c=DCI&from=app&year=2026&date=2026-07-14");
  await p.waitForSelector(".pin");
  console.log(await p.innerText("#summary"));
  assert.equal(await p.locator(".cityLabel").count(),3);
  await p.screenshot({path:"/tmp/tour-mobile.png"});
  await p.click("#play");
  await p.waitForFunction(()=>document.querySelector("#day").textContent.includes("15,"));
  await p.click("#play");
  await p.click("#filter");
  for(const name of ["Bluecoats","Phantom Regiment"]){
    await p.fill("#search",name); await p.getByText(name,{exact:true}).last().click();
  }
  await p.click("#apply");
  assert.match(await p.innerText("#filter"),/2 selected/);
  assert.equal(await p.locator("#circuit,#add,#editor").count(),0);
  assert.ok(await p.locator(".pin b").first().evaluate(b=>b.offsetWidth>=30));
  console.log("Tour checks passed");
 }finally{await browser.close();srv.close();}
})();
