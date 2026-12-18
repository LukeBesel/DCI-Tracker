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
 await p.click('#nav [data-route="community"]');await p.waitForSelector("#signin");
 assert.equal(await p.locator("#feed,#postBtn,#filters").count(),0);
 assert.equal(await p.locator("#statsBtn:visible,#updated:visible,#mapBtn:visible").count(),0);
 await p.click('#nav [data-route="rankings"]');
 await p.click('#mapBtn');await p.waitForSelector("#year option[value='2027']",{state:"attached"});
 assert.equal(await p.inputValue("#circuit"),"BOA");await p.selectOption("#year","2026");await p.waitForSelector(".pin");
 // Local owner session. Intercept every backend call so the test cannot publish.
 let post,filter;
 await p.route("https://ggnjvgvtzmqqmzljpydp.supabase.co/**",route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   let json=[];
   if(path.endsWith("/user"))json={id:"owner"};
   if(path.endsWith("/tour_groups"))json=[{id:"group",title:"Brass",owner_id:"owner",invite:"sample"}];
   if(path.endsWith("/tour_clips")){post={...req.postDataJSON(),id:"test",posted:new Date().toISOString(),likes:0,comments:0};json=[post];}
   if(path.endsWith("/member_stream")){
     filter=req.postDataJSON();
     if(post)json=[post];
     else if(!filter.room)json=[{kind:"post",ensemble:"DCI World Class",corps:"Bluecoats",nickname:"Local test",posted:new Date().toISOString(),caption:"Show day",likes:0,comments:0}];
   }
   return route.fulfill({json});
 });
 await p.addInitScript(()=>sessionStorage.setItem("cad-session","mock"));
 await p.goto("http://127.0.0.1:"+port+"/index.html#/community?mode=wgi");
 await p.waitForSelector("#feed article");
 assert.ok((await p.locator("#feed article").boundingBox()).y<250);
 assert.equal(filter.ensemble_type,"");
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
 await p.selectOption("#room","group");await p.waitForSelector("#feed .empty");
 await p.click("#postBtn");await p.selectOption("#kind","pdf");assert.ok(await p.isVisible("#musicField"));
 await p.selectOption("#kind","announcement");await p.selectOption("#postType","DCI World Class");
 for(const [name,v] of Object.entries({nickname:"Instructor",corps:"Brass",caption:"Rehearsal at noon"}))await p.fill("#postVideo [name="+name+"]",v);
 await p.check("#postVideo [type=checkbox]");await p.click("#postVideo button");
 await p.waitForSelector(".announcement");assert.equal(post.group_id,"group");
 await p.getByText("Replies · 0").click();await p.waitForSelector(".replies form");
 await p.click("#brandBtn");await p.click('#modeMenu [href="#/settings"]');await p.waitForSelector("#themeSeg");
 console.log("BOA, WGI, owner announcement, music picker and replies passed");
 }finally{await browser.close();srv.close();}
})();
