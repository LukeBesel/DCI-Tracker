const {chromium}=require("playwright"),{start}=require("./serve"),assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const context=await browser.newContext({viewport:{width:390,height:834},serviceWorkers:"block"});
  const base="http://127.0.0.1:"+port,id="fcda0000-0000-4000-a000-000000000011";
  const p=await context.newPage();p.setDefaultTimeout(6500);
  let reaction,role,files=[],dirs=[],logins=0;
  await context.addInitScript(()=>{
   localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");
   const mq=matchMedia.bind(window);window.matchMedia=q=>q.includes("display-mode: standalone")?{matches:true}:mq(q);
   Object.defineProperty(navigator,"share",{value:async ({url})=>window.shared=url});
  });
  await context.route("**/*",r=>{
   const req=r.request(),url=new URL(req.url()),path=url.pathname;
   if(url.origin===base)return r.continue();
   if(!url.hostname.endsWith(".supabase.co"))return r.abort();
   const ok=json=>r.fulfill({json});
   if(path.endsWith("/settings"))return ok({external:{google:true}});
   if(path.endsWith("/authorize"))return r.fulfill({status:302,headers:{location:base+"/auth/callback/?code=abc"}});
   if(path.endsWith("/token")){logins++;return ok({access_token:"mock",user:{id:"owner"}});}
   if(path.endsWith("/display_profile"))return ok({name:"Director"});
   if(path.endsWith("/user"))return ok({id:"owner"});
   if(path.endsWith("/tour_groups"))return ok([{id:"brass",title:"Brass section",owner_id:"owner",invite:"fixture"}]);
   if(path.endsWith("/tour_members"))return ok([{group_id:"brass",approved:true,user_id:"two",nickname:"Soloist",coowner:role}]);
   if(path.endsWith("/set_coowner"))role=req.postDataJSON().enabled;
   if(path.endsWith("/shared_post")){
    assert.equal(req.headers().authorization,"Bearer mock");assert.equal(req.postDataJSON().post_id,id);
    return ok([{id,group_id:"brass",nickname:"Instructor",corps:"Brass",ensemble:"Other",kind:"post",caption:"Great run!",posted:"2026-08-05",comments:0}]);
   }
   if(path.endsWith("/tour_likes"))reaction=req.postDataJSON()?.reaction;
   if(path.endsWith("/tour_folders")){
    if(req.method()==="POST")dirs.push({...req.postDataJSON(),creator:"owner",id:"folder"});
    return ok(dirs);
   }
   if(path.endsWith("/group_library"))return ok(files);
   if(path.endsWith("/tour_clips")){
    files.push({...req.postDataJSON(),id:"test",nickname:"Director",can_move:true});
    return ok(files);
   }
   return ok([]);
  });
  await p.goto(base+"/#/community?post="+id);
  await p.waitForSelector("#signin");assert.equal(await p.locator("#feed").count(),0);
  p.on("dialog",d=>d.accept());
  await p.click(".provider");await p.waitForSelector("#feed article");
  assert.equal(logins,1);assert.equal(p.url(),base+"/#/community?post="+id);
  assert.equal(await p.inputValue("#room"),"brass");
  await p.click('[aria-label^="React"]');
  for(const width of [320,1350,390]){
   await p.setViewportSize({width,height:834});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Overflow at "+width);
  }
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Reactions.png"});
  await p.click('[aria-label="Standing O"]');await p.waitForSelector('[aria-label="React · 1"]');assert.equal(reaction,"clap");
  await p.getByText("Share",{exact:true}).click();assert.equal(await p.evaluate(()=>window.shared),"https://cadencescores.com/#/community?post="+id);
  await p.getByText("Files",{exact:true}).click();await p.click("#library summary");
  await p.fill("#library input","Warmups");await p.click("#library form button");await p.click(".libGrid button");
  await p.getByText("＋ Upload").click();assert.equal(await p.inputValue("#destination"),"folder");
  await p.fill("#postVideo textarea","Long tones");
  await p.setInputFiles("#musicField input",{name:"test.pdf",mimeType:"application/pdf",buffer:Buffer.from("%PDF-fixture")});
  await p.check("#postVideo [type=checkbox]");await p.click("#postVideo button");
  await p.waitForSelector(".fileRows article");assert.equal(files[0].folder_id,"folder");
  await p.getByText("All folders").click();await p.waitForSelector(".libGrid button");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Folders.png"});
  await p.click("#groupsBtn");await p.click("#myGroups summary");await p.getByText("Make co-owner").click();
  await p.waitForSelector('button:has-text("Revoke role")',{state:"attached"});assert.equal(role,true);
  console.log("Installed-window simulation, private shared post, reactions, folder upload and role control passed");
 }finally{await browser.close();srv.close();}
})();
