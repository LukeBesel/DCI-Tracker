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
 await p.click('#nav [data-route="community"]');await p.waitForSelector(".guestComposer");assert.ok(await p.isHidden("#signin"));
 assert.equal(await p.locator("#feed,#postBtn,#filters").count(),0);
 assert.equal(await p.locator("#statsBtn:visible,#updated:visible,#mapBtn:visible").count(),0);
 await p.click('#nav [data-route="rankings"]');
 assert.ok(await p.isHidden("#mapBtn"));
 // Local owner session. Intercept every backend call so the test cannot publish.
 let post,filter,joined;
 await p.route("https://ggnjvgvtzmqqmzljpydp.supabase.co/**",route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   let json=[];
   if(path.endsWith("/display_profile"))json={name:"Instructor"};
   if(path.endsWith("/user"))json={id:"owner"};
   if(path.endsWith("/tour_groups"))json=[{id:"group",title:"Brass",owner_id:"owner",invite:"sample"}];
   if(path.endsWith("/join_starter"))joined=req.postDataJSON().room;
   if(path.endsWith("/tour_groups")&&joined)json.push({id:joined,title:"DCI Tour Talk",owner_id:null});
   if(path.endsWith("/tour_clips")&&req.method()==="POST"){post={...req.postDataJSON(),id:"test",posted:new Date().toISOString(),likes:0,comments:0};json=[post];}
   if(path.endsWith("/member_stream")){
     filter=req.postDataJSON();
     if(post)json=[post];
     else if(!filter.room)json=[{id:"cb000000-0000-4000-8000-000000000001",kind:"post",ensemble:"Other",corps:"Cadence",nickname:"Cadence",posted:new Date().toISOString(),caption:"Welcome to Cadence! We’re opening Community for fans and performers across DCI, BOA and WGI. What’s the first show you remember seeing live?",likes:0,comments:0},{kind:"post",ensemble:"DCI World Class",corps:"Bluecoats",nickname:"Local test",posted:new Date().toISOString(),caption:"Show day",likes:0,comments:0}];
   }
   return route.fulfill({json});
 });
 await p.evaluate(()=>sessionStorage.setItem("cad-session","mock"));
 await p.goto("http://127.0.0.1:"+port+"/index.html#/community?mode=wgi");
 await p.waitForSelector("#feed article");
 assert.ok((await p.locator("#feed article").first().boundingBox()).y<250);
 assert.equal(filter.ensemble_type,"");
 assert.equal(await p.locator("#authBtn,#inboxCount:visible").count(),0);
 await p.waitForSelector(".launchArt");
 if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Feed.png"});
 for(const width of [320,1350,390]){
  await p.setViewportSize({width,height:844});
  assert.ok(await p.isHidden("#room")&&await p.isHidden("#team")&&await p.isHidden("#sort"));
  await p.click("#filterSummary");
  assert.ok(await p.isVisible("#room")&&await p.isVisible("#team")&&await p.isVisible("#sort"));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Filters-"+width+".png"});
  await p.click("#filterSummary");
 }
 await p.click("#groupsBtn");await p.waitForSelector("#starterList article");
 assert.equal(await p.locator("#starterList article").count(),4);
 for(const width of [320,1350,390]){
  await p.setViewportSize({width,height:844});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Groups-"+width+".png"});
 }
 await p.locator("#starterList button").first().click();
 await p.waitForSelector("#feed .empty");
 assert.equal(filter.room,"ca000000-0000-4000-8000-000000000001");
 await p.click("#postBtn");assert.equal(await p.inputValue("#kind"),"post");assert.equal(await p.locator('#kind option[value="pdf"]').evaluate(o=>o.disabled),true);
 await p.click("#closePost"); // Close the mobile composer to switch feeds.
 assert.ok(await p.isHidden("#room")&&await p.isHidden("#sort"));await p.click("#filterSummary");await p.selectOption("#room","");await p.waitForSelector("#feed article");

 for(const division of ["Percussion","Color Guard","Winds"]){
   await p.click("#filterSummary");
   await p.selectOption("#ensemble",{label:"WGI – "+division});
   await p.click("#filterVideos button:first-of-type");
   await p.waitForSelector("#feed article");
   assert.equal(filter.ensemble_type,"WGI "+division);
 }
 await p.click("#filterSummary");await p.selectOption("#ensemble","BOA");
 await p.waitForSelector('#names option[value="Avon H.S., IN"]',{state:"attached"});
 await p.fill("#team","Avon H.S., IN");await p.click("#filterVideos button:first-of-type");
 await p.waitForSelector("#feed article");
 assert.equal(filter.ensemble_type,"BOA");assert.equal(filter.team,"Avon H.S., IN");
 await p.click("#filterSummary");await p.click("#clearFilters");
 await p.waitForSelector("#feed article");
 await p.waitForSelector("#room option[value=group]",{state:"attached"});
 assert.ok(await p.isHidden("#room")&&await p.isHidden("#sort"));await p.click("#filterSummary");await p.selectOption("#room","group");await p.waitForSelector("#feed .empty");
 await p.click("#postBtn");await p.click("#tagMore");await p.selectOption("#kind","pdf");assert.ok(await p.isVisible("#musicField"));
 await p.selectOption("#kind","announcement");await p.selectOption("#postType","DCI World Class");
 for(const [name,v] of Object.entries({corps:"Brass",caption:"Rehearsal at noon"}))await p.fill("#postVideo [name="+name+"]",v);
 await p.check("#postVideo [type=checkbox]");await p.click("#postVideo button[type=submit]");
 await p.waitForSelector(".announcement");assert.equal(post.group_id,"group");
 await p.getByText("Replies · 0").click();await p.waitForSelector(".replies form");
 await p.click("#brandBtn");await p.click('#modeMenu [href="#/settings"]');await p.waitForSelector("#themeSeg");await p.waitForSelector("#cadSignOut");
 console.log("BOA, WGI, owner announcement, music picker and replies passed");
 }finally{await browser.close();srv.close();}
})();
