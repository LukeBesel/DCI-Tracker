const {chromium}=require("playwright"),{start}=require("./serve"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
 const base="http://127.0.0.1:"+port;
 const dir=path.resolve(__dirname,"../../.cadence-private/reports");
 require("node:child_process").execFileSync("python3",[path.resolve(__dirname,"../../scraper/build_reports.py")]);
 for(const native of [false,true]){
  const ctx=await browser.newContext({viewport:{width:360,height:780},serviceWorkers:"block",userAgent:"Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile"});
  ctx.setDefaultTimeout(14000);
  await ctx.addInitScript(isNative=>{
   localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");
   if(isNative)window.Capacitor={isNativePlatform:()=>true};
   else{
    const mq=matchMedia.bind(window);window.matchMedia=q=>q.includes("display-mode: standalone")?{matches:true}:mq(q);
    if(location.pathname.includes("/auth/callback/"))sessionStorage.clear();
   }
  },native);
  let paid=false,refresh=0,oauth=0;
  // Exercise the dormant account flow only in this isolated test browser.
  await ctx.addInitScript(()=>Object.defineProperty(window,"CadConfig",{
   configurable:true,set(config){Object.defineProperty(window,"CadConfig",{configurable:true,writable:true,value:{...config,SIGN_IN:true}});}
  }));
  await ctx.route("**/*",r=>{
   const req=r.request(),url=new URL(req.url()),name=url.pathname.split("/").pop(),ok=json=>r.fulfill({json});
   if(url.origin===base)return r.continue();
   if(!url.hostname.endsWith(".supabase.co"))return r.abort();
   if(name==="settings")return ok({external:{google:true}});
   if(name==="authorize")return r.fulfill({status:302,headers:{location:base+"/auth/callback/?code=fixture"}});
   if(name==="token"||name==="verify"){
    if(url.searchParams.get("grant_type")==="refresh_token")refresh++;
    if(url.searchParams.get("grant_type")==="pkce"){assert.ok(req.postDataJSON().code_verifier);oauth++;}
    return ok({access_token:"mock",refresh_token:"refresh"+refresh,expires_in:3600,user:{id:"tester"}});
   }
   if(name==="cadence-reports"){
    assert.equal(req.headers().authorization,"Bearer mock");
    const report=req.postDataJSON().path;
    if(report==="access")return ok({active:true,member:paid,preview:true});
    const file=path.resolve(dir,report);
    assert.ok(file.startsWith(dir+path.sep));
    return fs.existsSync(file)?r.fulfill({path:file}):r.fulfill({status:404,json:{}});
   }
   if(name==="display_profile")return ok({name:"Tester"});
   return ok([]);
  });
  let p=await ctx.newPage();
  const target=base+"/#/captions?year=2026";
  await p.goto(target);await p.waitForSelector(".finalsExcerpt tbody");await p.selectOption(".recapPick select[aria-label=Show]",{index:1});await p.click("#openReports");await p.waitForSelector("#signin");
  assert.equal(await p.isVisible("#statsBtn"),false);
  if(native){
   await p.fill("#mail","fixture@example.org");await p.click("#signin [type=submit]");
   await p.fill("#otp","123456");await p.click("#signin [type=submit]");
  }else await p.click(".google:enabled");
  await p.waitForSelector(".subtabs");
  assert.equal(ctx.pages().length,1);assert.equal(oauth,native?0:1);
  assert.equal(new URL(p.url()).hash.startsWith("#/captions"),true);
  assert.equal(await p.isVisible("#statsBtn"),false);
  await p.waitForSelector("#app table:not(.publicRecaps table)");
  await p.waitForSelector("#showCmpBody table");
  assert.match(await p.innerText("#showCmpBody"),/All-Age World Championship Finals/);
  assert.ok(await p.locator("#showCmpBody table thead th").count()>5);
  await p.click("#titlesTog");await p.waitForSelector("#titlesWrap table");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Reports.png"});
  if(native){
   await p.close();p=await ctx.newPage();await p.goto(target);await p.waitForSelector("#app table:not(.publicRecaps table)");assert.equal(refresh,1);
  }
  paid=true;await p.reload();await p.waitForSelector("#statsBtn");
  await p.goto(base+"/#/");await p.waitForSelector("#statsBtn",{state:"hidden"});
  await p.goto(base+"/#/wgi/captions");await p.waitForSelector("#statsBtn");
  await p.evaluate(()=>window.cadSignOut().catch(()=>{})).catch(()=>{});
  await p.waitForSelector(".guestAccount");assert.ok(await p.isHidden("#signin"));
  assert.equal(await p.evaluate(()=>localStorage.getItem("cad-refresh:/")||sessionStorage.getItem("cad-session")),null);
  await ctx.close();
  console.log(native?"Native code, restore and logout passed":"Android standalone OAuth, lost tab storage and return passed");
 }
 }finally{await browser.close();srv.close();}
})();
