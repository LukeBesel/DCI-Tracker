const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 const base="http://127.0.0.1:"+port;
 try{
  const p=await browser.newPage({viewport:{width:390,height:825},serviceWorkers:"block"});
  p.setDefaultTimeout(8000);
  await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");sessionStorage.setItem("cad-session","mock")});
  let name=null,post,reply,photos=0;
  await p.route("**/*",r=>{
   const req=r.request(),url=new URL(req.url()),path=url.pathname;
   if(url.origin===base)return r.continue();
   if(!url.hostname.endsWith(".supabase.co"))return r.abort();
   const ok=json=>r.fulfill({json});
   if(path.endsWith("/user"))return ok({id:"owner"});
   if(path.endsWith("/display_profile")){
    name=req.postDataJSON().proposed||name;return ok({name,editable:!name});
   }
   if(path.endsWith("/tour_clips")){
    const data=req.postDataJSON();assert.ok(!("nickname" in data));
    post={...data,id:"clip",nickname:name,posted:new Date().toISOString(),likes:0,comments:0};return ok([post]);
   }
   if(path.endsWith("/tour_comments")){
    if(req.method()==="POST"){
     const data=req.postDataJSON();assert.ok(!("nickname" in data));
     reply={...data,id:"reply",nickname:name};
    }
    return ok(reply?[reply]:[]);
   }
   if(path.includes("/object/sign/"))return ok({signedURL:"/mock-photo"});
   if(path.includes("/object/cadence-photos/")){
    assert.equal(req.headers()["content-type"],"image/jpeg");photos++;return ok({});
   }
   if(path.endsWith("/member_stream"))return ok(post?[post]:[]);
   return ok([]);
  });
  await p.goto(base+"/#/community");
  await p.fill(".profileForm [name=first]","Alex");await p.fill(".profileForm [name=last]","Rivera");
  assert.equal(await p.innerText(".profileForm strong"),"Alex Rivera");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Name.png"});
  await p.click(".profileForm button");
  await p.waitForSelector("#feed .empty");
  await p.click("#postBtn");await p.selectOption("#kind","photo");await p.selectOption("#postType","BOA");
  await p.fill('#postVideo [name=corps]',"Example");await p.fill('#postVideo textarea',"Show day");
  const photo=require("path").resolve(__dirname,"../../docs/icons/icon-192.png");
  await p.setInputFiles("#photoField input",photo);await p.check("#postVideo [type=checkbox]");await p.click("#postVideo button");
  await p.waitForSelector(".picture img");assert.equal(await p.innerText(".postHead strong"),"Alex Rivera");await p.getByText("Replies · 0").click();
  assert.equal(await p.locator('.replies [name=name]').count(),0);
  await p.setInputFiles(".replies input[type=file]",photo);await p.click(".replies form button");
  await p.waitForSelector(".replies img");assert.equal(photos,2);assert.equal(reply.body,"");assert.equal(reply.nickname,"Alex Rivera");
  await p.goto(base+"/#/boa/bands");
  const band=p.locator("#boaRows details summary").first();await band.waitFor();
  assert.equal(await band.evaluate(el=>getComputedStyle(el).display),"flex");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Band-finder.png"});
  await band.click();await p.waitForSelector("#boaRows details[open] .line");
  await p.goto(base+"/#/captions");await p.waitForSelector(".plusGate");
  if(await p.evaluate(()=>CadConfig.COMMERCIAL))assert.equal(await p.innerText(".plusGate a"),"$4.99 a year");
  console.log("Profile onboarding, photo posts, photo-only replies, BOA disclosure and Plus passed");
 }finally{await browser.close();srv.close();}
})();
