const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start();
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}});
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
  await p.click("#nav [data-route=map]");
  await p.waitForSelector("#year option[value='2026']",{state:"attached"});
  assert.equal(await p.inputValue("#year"),"2027");
  assert.equal(await p.innerText("#speed"),"2×");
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
  await p.selectOption("#circuit","BOA");
  await p.waitForSelector("#demo");
  assert.match(await p.innerText("#demo"),/Dated stops/);
  await p.waitForSelector("#year option[value='2027']",{state:"attached"});
  await p.waitForSelector("#filter:disabled");
  assert.equal(await p.locator(".pin").count(),0);
  await p.selectOption("#circuit","WGI");
  await p.waitForSelector("#list:enabled");
  await p.click("#list");
  assert.doesNotMatch(await p.innerText("#details"),/Sample|Copper Horizon/);
  assert.equal(await p.locator("#add,#editor").count(),0);
  console.log("Tour checks passed");
 }finally{await browser.close();srv.close();}
})();
