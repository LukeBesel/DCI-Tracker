const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {start}=require("./serve");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const base="http://127.0.0.1:"+port;
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  for(const width of [320,360,390,1280]){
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
   await p.waitForSelector("#battleCard + #dailyFact a");
   assert.match(await p.innerText("#dailyFact"),/Daily fun fact/);
   await p.click("#brandBtn");
   assert.equal(await p.locator('#modeMenu [data-mode="history"]').count(),0);
   await p.click("#brandBtn");
   await p.goto(base+"/#/community");
   await p.waitForSelector(".guestComposer");
   const pics=p.locator(".guestPosts article img");
   assert.equal(await pics.count(),3);
   for(const pic of await pics.all()){
    await pic.scrollIntoViewIfNeeded();await pic.evaluate(el=>el.decode());
   }
   await p.setInputFiles(".guestComposer input[type=file]",require("path").resolve(__dirname,"../../docs/feed/oregon.jpg"));
   await p.waitForSelector(".guestPhoto img");
   await p.click(".guestComposer button");
   await p.waitForSelector(".guestPosts article:first-child img[alt='Your test photo']");
   assert.ok(await p.locator(".guestPosts article:first-child img").evaluate(img=>img.naturalWidth>0));
   assert.doesNotMatch(await p.innerText("#app"),/sign in/i);
   await p.fill(".guestComposer input[maxlength]","draft");
   assert.equal(await p.locator(".guestAccount,#signin,#openReports").count(),0);
   assert.equal(await p.inputValue(".guestComposer input[maxlength]"),"draft");
   assert.ok(await p.locator(".guestComposer button").evaluate(b=>b.offsetHeight<=48));
   await p.fill(".guestComposer input[maxlength]","<b>guest</b>");await p.click(".guestComposer button");
   assert.equal(await p.innerText(".guestPosts article:first-child p"),"<b>guest</b>");
   await p.click(".guestPosts article:first-child button");
   await p.waitForSelector('.guestPosts [aria-pressed="true"]');await clean();
   await p.goto(base+"/#/captions?y=2026");
   await p.waitForSelector('.guestList a[href^="https://www.dci.org/"]');
   assert.doesNotMatch(await p.innerText("#app"),/sign in/i);
   await p.waitForSelector(".finalsExcerpt .rt tbody tr");
   assert.equal(await p.locator(".guestAccount,#signin,#openReports").count(),0);
   assert.equal(await p.locator(".finalsExcerpt tbody tr").count(),8);
   assert.equal(await p.locator(".finalsExcerpt tbody tr:first-child td.capwin b").first().innerText(),"9.90");
   await p.click(".excerptWinners summary");
   assert.match(await p.innerText(".excerptWinners p"),/39.850/);
   await p.click(".excerptWinners summary");
   await p.selectOption(".recapPick select[aria-label=Corps]","Blue Devils");
   assert.equal(await p.locator(".finalsExcerpt tbody tr").count(),1);
   assert.equal(await p.locator(".finalsExcerpt tbody td.capwin").count(),0);
   await p.selectOption(".recapPick select[aria-label=Corps]","");
   const classPicker='.guestScores select[aria-label=Class]';
   const allClasses=["World Class","Open Class","All-Age","International"];
   await p.click(classPicker);
   assert.deepEqual(await p.locator("dialog.cadPicker .choices button").allTextContents(),allClasses);
   await p.click('dialog.cadPicker button:text-is("Open Class")');
   assert.match(await p.innerText(".publicRecaps"),/Open Class/);
   for(const name of ["International","World Class","All-Age"]){
     await p.selectOption(classPicker,name);
     assert.equal(new URLSearchParams(p.url().split("?")[1]).get("c"),name);
     assert.deepEqual(await p.locator(classPicker+" option").allTextContents(),allClasses);
   }
   assert.match(await p.innerText(".publicRecaps"),/All-Age/);
   const pick=".recapPick select[aria-label=Show]";
   const selected=await p.inputValue(pick);
   await p.click(".subtabs a:text-is('Breakdown')");
   await p.waitForSelector(".publicRecaps th:text-is('Change')");
   assert.equal(await p.inputValue(pick),selected);
   await p.click(".subtabs a:text-is('Judges')");
   await p.waitForSelector(".recapSource:has-text('Open judge sheet')");
   assert.equal(await p.inputValue(pick),selected);
   await p.click(".subtabs a:text-is('Sheets')");
   await p.waitForSelector(".publicRecaps th:text-is('Back')");
   assert.equal(await p.inputValue(pick),selected);
   await p.fill(".guestPreview input","Bluecoats");
   await p.selectOption(".recapPick select[aria-label=Corps]","Bluecoats");
   assert.equal(await p.locator(".finalsExcerpt tbody tr").count(),1);
   assert.equal(await p.locator(".publicRecaps").evaluate(el=>getComputedStyle(el).maxHeight),"none");
   assert.ok(await p.locator(".guestList a").count());await clean();
   await p.goto(base+"/#/wgi/captions?d=Percussion");
   await p.waitForSelector('.guestList a[href^="https://recaps.competitionsuite.com/"]');await clean();
   assert.doesNotMatch(await p.innerText("#app"),/sign in/i);
   assert.equal(await p.locator(classPicker+" option").count(),9);
   await p.selectOption(classPicker,"Scholastic Concert World");
   assert.match(await p.innerText(".publicRecaps"),/Scholastic Concert World/);
   await p.click(".subtabs a:text-is('Breakdown')");
   await p.waitForSelector(".publicRecaps th:text-is('Change')");
   assert.equal(await p.inputValue(classPicker),"Scholastic Concert World");
   assert.match(await p.innerText("h1.page"),/Percussion/);
   await p.click(".subtabs a:text-is('Judges')");
   await p.waitForSelector(".recapSource:has-text('Open judge sheet')");
   assert.match(await p.innerText("h1.page"),/Percussion/);
   await p.goto(base+"/#/community");await p.waitForSelector(".guestComposer");
   assert.doesNotMatch(await p.innerText(".guestPosts"),/<b>guest/);
   assert.deepEqual(privateReads,[]);assert.deepEqual(errors,[]);
   await p.close();console.log("Guest photos, daily fact, DCI and WGI recaps passed at",width);
  }
 }finally{await browser.close();srv.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
