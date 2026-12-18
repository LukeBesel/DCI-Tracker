const {chromium}=require("playwright"),{start}=require("./serve"),assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});
 const base="http://127.0.0.1:"+port;
 const errors=[];p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(6000);
 await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");sessionStorage.setItem("cad-session","test");});
 const person="f0000000-0000-4000-8000-000000000001",id="f0000000-0000-4000-8000-000000000002";
 let me={id:person,mine:true,name:"Alex Rivera",instruments:["Trumpet","Mellophone"],followers:8,following:12,bio:"Brass player · Class of 2025",handle:"alexbrass",history:[{name:"Blue Stars",type:"DCI",role:"Performer",part:"Trumpet",visibility:"members",start:"2024",end:"2025"}],posts:[{id,kind:"post",caption:"First show of the season"}],visible:true};
 const path=require("node:path").resolve(__dirname,"../../docs/icons/icon-192.png");
 let saved=false,requests=0;
 await p.route("**/*",r=>{
  const req=r.request(),url=new URL(req.url()),name=url.pathname.split("/").pop();
  if(url.origin===base)return r.continue();
  if(!url.hostname.endsWith(".supabase.co"))return r.abort();
  const ok=json=>r.fulfill({json});
  if(name==="user")return ok({id:"test"});
  if(name==="display_profile")return ok({name:me.name});
  if(name==="public_profile")return ok(me);
  if(name==="edit_card"){Object.assign(me,req.postDataJSON().card);return ok({});}
  if(name==="member_stream")return ok([{...me.posts[0],nickname:me.name,ensemble:"Other",posted:"2026-06-01",corps:"Everyone",comments:0}]);
  if(name==="post_people")return ok([{post_id:id,saved,photo:me.photo}]);
  if(name==="connect_member"){
   const body=req.postDataJSON();
   if(body.action==="delete_account"){assert.equal(body.target,person);requests++;}
   else saved=body.action==="save";
   return ok({});
  }
  if(name==="my_network")return ok({people:[],saved:saved?me.posts:[]});
  if(name==="image")return r.fulfill({path});
  if(url.pathname.includes("object/sign/"))return ok({signedURL:"/image"});
  if(name===person){assert.equal(req.headers()["x-upsert"],"true");me.photo=person;return ok({});}
  return ok([]);
 });
 const btn=name=>p.getByRole("button",{name,exact:true});
 await p.goto(base+"/#/community");await p.waitForSelector("#feed article");
 await btn("Account").click();await btn("Edit profile").click();
 await btn("+ Add ensemble").click();let row=p.locator(".historyEntry").last();
 await row.locator("input[name=name]").fill("My custom band");await row.locator("[name=start]").fill("2022");
 await row.locator("[name=visibility]").selectOption("me");await p.check(".cardEditor [name=private]");
 await btn("Save profile").click();await p.waitForSelector(".seasonRow:nth-of-type(2)");
 assert.equal(me.history[1].visibility,"me");assert.equal(me.private,true);
 await p.setInputFiles(".memberTop input",path);await btn("Use photo").click();await p.waitForSelector(".memberTop img");
 for(const width of [320,375,390,430,768,1280,1440]){
  await p.setViewportSize({width,height:844});
  assert.ok(await p.locator(".memberPanel").evaluate(n=>n.scrollWidth<=n.clientWidth+1),"overflow "+width);
  if(process.env.CAD_SHOTS&&[390,1280].includes(width))await p.screenshot({path:process.env.CAD_SHOTS+"/Account-"+width+".png"});
 }
 let warning="";
 p.once("dialog",async d=>{warning=d.message();await d.dismiss();});
 await btn("Request account deletion").click();
 assert.match(warning,/groups you own/);
 assert.equal(/Manage billing separately/.test(warning),await p.evaluate(()=>CadConfig.COMMERCIAL));
 assert.equal(requests,0);
 p.once("dialog",d=>d.accept());
 await btn("Request account deletion").click();
 await p.getByText("Request submitted for review.",{exact:true}).waitFor();
 assert.equal(requests,1);
 await p.keyboard.press("Escape");await p.click(".postMenu summary");await btn("Save").click();await btn("Account").click();await btn("Saved").click();
 await p.waitForSelector(".memberPanel a");await p.keyboard.press("Escape");await btn("Feed").click();
 assert.deepEqual(errors,[]);assert.ok(saved);
 console.log("Account editing, history, privacy, deletion confirmation, photo replacement, saves and responsive layouts passed");
 }finally{await browser.close();srv.close();}
})();
