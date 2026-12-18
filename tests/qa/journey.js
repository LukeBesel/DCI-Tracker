const {chromium}=require("playwright"),{start}=require("./serve"),assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start();
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
 const p=await browser.newPage({viewport:{width:1300,height:830}});
 p.setDefaultTimeout(8000);
 const base="http://127.0.0.1:"+port+"/planner/index.html?c=DCI";
 await p.goto(base+"&year=2026&date=2026-07-14");await p.waitForSelector(".pin");
 assert.equal(await p.locator("#play svg").count(),1);
 const marker=await p.locator(".tour-marker").first().elementHandle();
 await p.click("#play");await p.waitForFunction(()=>document.querySelector("#day").innerText.includes("16,"));await p.click("#play");
 assert.ok(await marker.evaluate(n=>n.isConnected));
 await p.click("#filter");await p.fill("#search","Bluecoats");await p.locator("#choices label").first().click();await p.click("#apply");
 await p.waitForSelector("#leaders svg");
 await p.waitForTimeout(350);await p.screenshot({path:"/tmp/detail.png"});
 await p.goto(base+"&year=2027");await p.waitForSelector(".pin");
 const origins=await p.evaluate(()=>{
  division="";position("2027-08-14");
  return Object.fromEntries([...tracks].map(([name,legs])=>[name,legs[0].practice&&legs[0].location]));
 });
 assert.equal(origins.Govenaires,"St. Peter, MN");
 assert.equal(Object.keys(origins).length,57);
 assert.ok(Object.values(origins).every(Boolean));
 const stack=p.locator(".tour-marker:not([hidden]) .pin.stack").first();
 const count=Number((await stack.locator(".extra").innerText()).slice(1));
 await stack.evaluate(el=>el.click());
 assert.equal(await p.locator("#details .stop").count(),count+1);
 await p.click("#sheet .close");await p.click("#play");await p.waitForSelector("#play.playing");await p.click("#play");
 assert.ok(await p.evaluate(()=>Number(document.querySelector("#timeline").value)<5));
 await p.click("#filter");await p.fill("#search","Boston");await p.locator("#choices label").first().click();await p.click("#apply");
 assert.match(await p.innerText("#leaders"),/Castleton/);
 console.log("Persistent marker, score trend and training origin passed");
 }finally{await browser.close();srv.close();}
})();
