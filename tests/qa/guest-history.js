const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {start}=require("./serve");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const base="http://127.0.0.1:"+port;
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  for(const width of [360,1280]){
   const p=await browser.newPage({viewport:{width,height:800},serviceWorkers:"block"});
   p.setDefaultTimeout(8500);
   const errors=[],privateReads=[];
   const snapshot=async name=>{if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/archive-"+name+"-"+width+".png"});};
   p.on("pageerror",e=>errors.push(e.message));
   await p.addInitScript(()=>{
    localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");
    sessionStorage.setItem("cad-rc-session","1");
   });
   await p.route("**/*",r=>{
    const url=r.request().url();
    if(/cadence-reports|\/rest\/v1|\/storage\/v1|\/data\/(?:wgi\/)?(?:captions|recaps|judges)/.test(url))privateReads.push(url);
    return url.startsWith(base+"/")?r.continue():r.abort();
   });
   async function clean(){
    assert.doesNotMatch(await p.innerText("body"),/\bPlus\b|\$4\.99|checkout|subscribe now/i);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),p.url());
   }
   await p.goto(base+"/#/");
   await p.click(".historyLink");
   await p.waitForSelector(".eraDetail h2");await clean();
   assert.equal(await p.locator(".memberEra").count(),3);
   await snapshot("timeline");
   await p.selectOption(".archive select","1972");
   await p.waitForSelector('.eraDetail a[href^="https://www.dcxmuseum.org/"]',{state:"attached"});
   await p.click('[aria-label="Next season"]');
   await p.waitForSelector('a[href="#/events?y=1973"]');
   assert.equal(await p.locator(".decadeLinks a").count(),11);
   await p.selectOption(".archive select","2015");
   await p.click('.eraDetail a[href="#/honors?q=2015"]');
   await p.waitForSelector(".honorList strong");await clean();
   await snapshot("honors");
   assert.equal(await p.inputValue(".threadFilters input"),"2015");
   await p.fill(".threadFilters input","Scott Johnson");
   assert.equal(await p.locator(".honorList strong").count(),2);
   await p.selectOption(".threadFilters select","WGI");
   assert.equal(await p.locator('.honorList a[href^="https://www.wgi.org/"]').count(),1);
   await p.click('.archive a[href="#/uniforms"]');
   await p.waitForSelector(".threadGrid article");await clean();
   assert.ok(await p.locator(".threadGrid article").count()>=100);
   await snapshot("uniforms");
   await p.fill(".threadFilters input","Bluecoats");
   assert.equal(await p.locator(".threadGrid article").count(),1);
   await p.selectOption(".threadGrid select",{label:"1988 · Corps"});
   await p.waitForSelector('.threadGrid svg');
   assert.match(await p.innerText(".threadGrid"),/sky blue/);
   await p.goto(base+"/#/corps/colts");
   await p.waitForSelector("#corpsLooks svg");
   await snapshot("corps");
   assert.match(await p.innerText("#corpsLooks"),/gold bands/);
   await p.selectOption("#corpsLooks select","1");
   assert.match(await p.innerText("#corpsLooks"),/cream sash/);await clean();
   await p.goto(base+"/#/wgi/unit/etude?y=2026&d=Color%20Guard");
   await p.waitForSelector("#unitLooks select");await clean();
   await p.goto(base+"/#/boa/bands");
   await p.fill("#findBand","Avon H.S.");
   await p.click("#boaRows summary");
   await p.click('#boaRows a[href^="#/uniforms"]');
   await p.waitForSelector(".threadGrid article");
   assert.match(await p.innerText(".threadGrid"),/Avon HS World Winter Guard/);await clean();
   await p.goto(base+"/#/community");
   await p.fill(".guestComposer input","<b>guest</b>");await p.click(".guestComposer button");
   assert.equal(await p.innerText(".guestPosts article:first-child p"),"<b>guest</b>");
   await p.click(".guestPosts article:first-child button");
   await p.waitForSelector('.guestPosts [aria-pressed="true"]');await clean();
   await p.goto(base+"/#/captions?y=2026");
   await p.waitForSelector('.guestList a[href^="https://www.dci.org/"]');
   await p.fill('.guestPreview input',"Bluecoats");assert.ok(await p.locator(".guestList a").count());await clean();
   await p.goto(base+"/#/wgi/captions?d=Percussion");
   await p.waitForSelector('.guestList a[href^="https://recaps.competitionsuite.com/"]');await clean();
   await p.goto(base+"/#/community");await p.waitForSelector(".guestComposer");
   assert.doesNotMatch(await p.innerText(".guestPosts"),/<b>guest/);
   assert.deepEqual(privateReads,[]);assert.deepEqual(errors,[]);
   await p.close();console.log("Guest privacy, history, DCI and WGI recaps passed at",width);
  }
 }finally{await browser.close();srv.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
