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
   await page.goto(base+"#/history?y=2008");
   for(const [route,ready] of Object.entries({
    history:".eraDetail h2","history/corps":".catalogName","history/finals":".finalsYear",
    uniforms:".threadGrid article",honors:".honorList strong","history/media":".mediaGrid a"})){
    if(route!=="history"){
     const tab=page.locator('.heritageLinks a[href="#/'+route+'"]');
     if(width<800)await tab.tap();else await tab.click();
    }
    await page.waitForSelector(ready);
    if(route==="history"){
     await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    }
    if(route==="history/corps")await page.locator(".moreHistory").click();
    if(route==="history/finals"){
     const heights=await page.locator(".historyBars i").evaluateAll(a=>a.map(e=>e.clientHeight));
     assert.ok(new Set(heights).size>6);
    }
    // Test text bounds instead of decorative pseudo-elements (rotated arrows and field art).
    const overflow=await page.evaluate(()=>{
     const walker=document.createTreeWalker(document.querySelector(".archive"),NodeFilter.SHOW_TEXT);
     const bad=[],range=document.createRange();
     while(walker.nextNode()){
      const node=walker.currentNode;
      if(!node.textContent.trim()||node.parentElement.closest("select,.historyBars"))continue;
      range.selectNodeContents(node);
      for(const rect of range.getClientRects()){
       if(rect.left< -1 || rect.right>innerWidth+1)bad.push(node.textContent.slice(0,55));
      }
     }
     return bad.slice(0,4);
    });
    if(process.env.CAD_SHOTS)await page.screenshot({path:process.env.CAD_SHOTS+"/dark-"+width+"-"+route.replace("/","-")+".png"});
    assert.deepEqual(overflow,[],route+" at "+width+" "+JSON.stringify(overflow));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert.equal(await page.locator('.heritageLinks [aria-current="page"]').count(),1);
    assert.ok(await page.locator(".archive a[target]").evaluateAll(links=>links.every(a=>a.protocol==="https:"&&a.rel.includes("noopener"))));
   }
   assert.deepEqual(errors,[]);await page.close();console.log("All archive views passed",width);
  }
 }finally{await browser.close();srv.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
