const {chromium}=require("playwright"),{start}=require("./serve"),assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
 const p=await browser.newPage({viewport:{width:1300,height:830}});
 await p.route("**/*",r=>new URL(r.request().url()).origin==="http://127.0.0.1:"+port?r.continue():r.abort());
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
 await stack.locator(".extra").click();
 assert.equal(await p.locator("#details .stop").count(),count+1);
 await p.click("#sheet .close");await p.click("#play");await p.waitForSelector("#play.playing");await p.click("#play");
 assert.ok(await p.evaluate(()=>Number(document.querySelector("#timeline").value)<5));
 await p.evaluate(()=>{stop();chooseDay(+$("timeline").max);});
 await stack.locator(".extra").click();
 const first=p.locator("#details .rosterStop").first();
 const chosenName=await first.locator("strong").innerText();
 await first.click();assert.equal(await p.innerText("#filter"),chosenName);
 await p.goto(base+"&year=2027");await p.waitForSelector(".pin");
 await p.click("#filter");await p.fill("#search","Boston");await p.locator("#choices label").first().click();await p.click("#apply");
 assert.match(await p.innerText("#leaders"),/Castleton/);
 // Step actual playback frames through a crowded venue on a phone. A line
 // can only lose one logo per frame, and its anchor must stay stationary.
 await p.setViewportSize({width:390,height:844});
 await p.goto(base+"&year=2027&date=2027-08-11");
 await p.waitForSelector(".pin");
 const result=await p.evaluate(()=>{
  const raf=window.requestAnimationFrame,caf=window.cancelAnimationFrame;
  let frame,clock=performance.now(),joins=0,peak=0,paused=false;
  window.requestAnimationFrame=fn=>{frame=fn;return 1;};
  window.cancelAnimationFrame=()=>{frame=null;};
  try{
   play();
   for(let step=0;step<400&&frame;step++){
    clock+=16;frame(clock);
    for(const line of arrivals){
     const {head,inside,waiting}=line;
     peak=Math.max(peak,inside.length+waiting.length);
     if(waiting.some(m=>m.el.hidden))throw Error("Waiting logo vanished");
     if(waiting.slice(1).some(m=>m.pin.style.opacity))throw Error("Simultaneous merge");
     if(inside.length>1&&head.count?.textContent!=="+"+(inside.length-1))throw Error("Wrong count");
     const box=head.pin.querySelector("b").getBoundingClientRect();
     const center=box.x+box.width/2;
     if(line.last){
      const change=inside.length-line.last.count;
      if(change>1||change<0)throw Error("Skipped arrival");
      if(Math.abs(center-line.last.center)>1)throw Error("Anchor moved");
      joins+=change;
     }
     line.last={center,count:inside.length};
     if(!paused&&line.elapsed>30){
      const pin=waiting[0].pin,at=pin.style.transform;
      play();
      if(frame||pin.style.transform!==at)throw Error("Pause moved logo");
      play();paused=true;
     }
    }
   }
   return {joins,peak,paused,finished:!timer,stack:Math.max(...movers.map(m=>m.party?.length||0))};
  }finally{stop();window.requestAnimationFrame=raf;window.cancelAnimationFrame=caf;}
 });
 assert.ok(result.peak>=10&&result.joins>=8&&result.paused&&result.finished&&result.stack>=10,JSON.stringify(result));
 console.log("Markers, trends, origins and sequential arrivals passed",result);
 }finally{await browser.close();srv.close();}
})();
