const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");

(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const base="http://127.0.0.1:"+port+"/";
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  for(const width of [320,390,768,1440]){
   const page=await browser.newPage({viewport:{width,height:844},hasTouch:width<800,
    isMobile:width<800,serviceWorkers:"block",colorScheme:"dark"});
   page.setDefaultTimeout(9500);
   const errors=[];
   page.on("pageerror",err=>errors.push(err.message));
   await page.route("**/*",route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await page.addInitScript(large=>{
    localStorage.setItem("cad-theme","dark");
    if(large)localStorage.setItem("cad-fontsize","1.2");
    localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");
    localStorage.setItem("cad-install-snooze",String(Date.now()+864e5));
    sessionStorage.setItem("cad-rc-session","1");
   },width===320||width===768);
   for(const [route,ready] of Object.entries({
    "":"#dailyFact a",community:".guestPosts img",captions:".finalsExcerpt tbody",
    "wgi/captions?d=Percussion":".publicRecaps tbody"})){
    await page.goto(base+"#/"+route);
    await page.waitForSelector(ready);
    if(!route){
     const battle=await page.locator("#battleCard").boundingBox(),fact=await page.locator("#dailyFact").boundingBox();
     assert.ok(fact.y>=battle.y+battle.height-1 && Math.abs(fact.x-battle.x)<2);
    }else{
     assert.equal(await page.locator("#signin:visible").count(),0);
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    if(route==="community"){
     const post=page.locator(".guestComposer button");
     assert.ok(await post.evaluate(b=>b.scrollWidth<=b.clientWidth && b.scrollHeight<=b.clientHeight));
    }
   }
   assert.deepEqual(errors,[]);await page.close();console.log("Guest and scoreboard views passed",width);
  }
 }finally{await browser.close();srv.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
