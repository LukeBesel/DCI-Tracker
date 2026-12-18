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
 await p.click('#nav [data-route="community"]');await p.waitForSelector("#postBtn");
 await p.click("#postBtn");assert.ok(await p.isVisible("#signin"));
 await p.waitForSelector("#names option",{state:"attached"});
 assert.match(await p.innerText("#circles"),/Avon H.S./);
 await p.screenshot({path:"/tmp/community.png"});console.log("Community status",await p.innerText("#notice"),await p.innerText("#feed"));
 await p.click('#nav [data-route="map"]');await p.waitForSelector("#year option[value='2027']",{state:"attached"});
 assert.equal(await p.inputValue("#circuit"),"BOA");await p.selectOption("#year","2026");await p.waitForSelector(".pin");
 // Local owner session. Intercept every backend call so the test cannot publish.
 let post;
 await p.route("https://ggnjvgvtzmqqmzljpydp.supabase.co/**",route=>{
   const req=route.request(),path=new URL(req.url()).pathname;
   let json=[];
   if(path.endsWith("/user"))json={id:"owner"};
   if(path.endsWith("/tour_groups"))json=[{id:"group",title:"Brass",owner_id:"owner",invite:"sample"}];
   if(path.endsWith("/tour_clips")){post={...req.postDataJSON(),id:"test",posted:new Date().toISOString(),likes:0,comments:0};json=[post];}
   if(path.endsWith("/tour_stream")&&post)json=[post];
   return route.fulfill({json});
 });
 await p.addInitScript(()=>sessionStorage.setItem("cad-session","mock"));
 await p.goto("http://127.0.0.1:"+port+"/index.html#/community?mode=wgi");
 await p.waitForSelector("#circles button");
 assert.doesNotMatch(await p.innerText("#circles"),/Boston Crusaders/);
 await p.waitForSelector("#room option[value=group]",{state:"attached"});
 await p.selectOption("#room","group");await p.waitForSelector("#feed .empty");
 await p.click("#postBtn");await p.selectOption("#kind","pdf");assert.ok(await p.isVisible("#musicField"));
 await p.selectOption("#kind","announcement");
 for(const [name,v] of Object.entries({nickname:"Instructor",corps:"Brass",caption:"Rehearsal at noon"}))await p.fill("#postVideo [name="+name+"]",v);
 await p.check("#postVideo [type=checkbox]");await p.click("#postVideo button");
 await p.waitForSelector(".announcement");assert.equal(post.group_id,"group");
 await p.getByText("Replies · 0").click();await p.waitForSelector(".replies form");
 console.log("BOA, WGI, owner announcement, music picker and replies passed");
 }finally{await browser.close();srv.close();}
})();
