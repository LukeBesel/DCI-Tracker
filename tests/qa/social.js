const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start();
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844}});
 p.setDefaultTimeout(9000);p.on("pageerror",e=>console.log("error",e.message));
 await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");});
 await p.goto("http://127.0.0.1:"+port+"/index.html#/boa");
 await p.waitForSelector("#boaRows article");assert.match(await p.innerText("#boaRows"),/Avon H.S./);
 await p.click('#nav [data-route="events"]');await p.waitForSelector("#findBand");
 await p.waitForSelector("text=2027 schedule");await p.fill("#findBand","Obetz");assert.equal(await p.locator("#boaRows article").count(),1);
 await p.click('#nav [data-route="community"]');await p.waitForSelector("#postBtn");
 await p.click("#postBtn");assert.ok(await p.isVisible("#signin"));
 await p.waitForSelector("#names option",{state:"attached"});
 await p.screenshot({path:"/tmp/community.png"});console.log("Community status",await p.innerText("#notice"),await p.innerText("#feed"));
 await p.click('#nav [data-route="map"]');await p.waitForSelector("#year option[value='2027']",{state:"attached"});
 assert.equal(await p.inputValue("#circuit"),"BOA");await p.selectOption("#year","2026");await p.waitForSelector(".pin");
 console.log("BOA & community pages passed");
 }finally{await browser.close();srv.close();}
})();
