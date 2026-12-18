const {chromium}=require("playwright"),{start}=require("./serve"),assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  for(const width of [390,1250]){
   const p=await browser.newPage({viewport:{width,height:815},hasTouch:true,isMobile:width<500,serviceWorkers:"block",colorScheme:width===390?"light":"dark"});
   p.setDefaultTimeout(5000);
   await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");});
   const base="http://127.0.0.1:"+port;
   await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.goto(base+"/#/wgi?d=Percussion");
   if(width===390){
    await p.tap("#wgDivisionClass");await p.waitForSelector(".cadPicker[open]");
    if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Picker.png"});
    await p.tap('.choices button:has-text("Scholastic Concert World")');
    await p.waitForURL(/Scholastic%20Concert%20World/);
   }
   await p.goto(base+"/#/boa");
   await p.click("#boaYear");await p.waitForSelector(".cadPicker[open]");
   await p.keyboard.press("Escape");assert.equal(await p.locator(".cadPicker").count(),0);
   await p.goto(base+"/planner/?c=DCI&tour=1");
   await p.waitForSelector(".pin");await p.click("#year");await p.click('.choices button:has-text("2026")');
   assert.equal(await p.inputValue("#year"),"2026");
  }
  console.log("Touch, desktop, WGI, BOA and map pickers passed");
 }finally{await browser.close();srv.close();}
})();
