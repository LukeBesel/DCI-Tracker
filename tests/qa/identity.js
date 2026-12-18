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
  let name=null,post,reply,photos=0,pilot=false,clips=0;
  await p.route("**/*",r=>{
   const req=r.request(),url=new URL(req.url()),path=url.pathname;
   if(url.origin===base)return r.continue();
   if(!url.hostname.endsWith(".supabase.co"))return r.abort();
   const ok=json=>r.fulfill({json});
   if(path.endsWith("/video_uploads_enabled"))return ok(pilot);
   if(path.endsWith("/mock-photo"))return r.fulfill({path:require("path").resolve(__dirname,"../../docs/icons/icon-192.png")});
   if(path.includes("/object/cadence-clips/")){clips++;return ok({});}
   if(path.endsWith("/user"))return ok({id:"owner"});
   if(path.endsWith("/display_profile")){
    name=req.postDataJSON().proposed||name;return ok({name,editable:!name});
   }
   if(path.endsWith("/tour_clips")){
    if(req.method()==="GET")return ok(post?.show_tag?[{id:post.id,show_tag:post.show_tag}]:[]);
    const data=req.postDataJSON();assert.ok(!("nickname" in data));
    post={...data,id:"f0000000-0000-4000-8000-000000000003",nickname:name,posted:new Date().toISOString(),likes:0,comments:0};return ok([post]);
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
   if(path.endsWith("/member_stream"))return ok(post?[{...post,show_tag:undefined}]:[]);
   return ok([]);
  });
  await p.goto(base+"/#/community");
  await p.fill(".profileForm [name=first]","Alex");await p.fill(".profileForm [name=last]","Rivera");
  assert.equal(await p.innerText(".profileForm strong"),"Alex Rivera");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Name.png"});
  await p.click(".profileForm button");
  await p.waitForSelector("#feed .empty");
  assert.equal(await p.locator("#tagBand").count(),0);
  await p.click("#postBtn");await p.click("#tagMore");await p.selectOption("#kind","video");
  assert.equal(await p.locator('[name="video"]').count(),0);
  assert.equal(await p.isVisible("#videoField input[type=url]"),true);
  await p.selectOption("#kind","post");await p.click("#tagMore");
  assert.equal(await p.innerText(".authorRow strong"),"Alex Rivera");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/NewPost.png"});
  const localTime=await p.evaluate(()=>new Date(2026,6,11,23,55).getTime());
  await p.clock.setFixedTime(localTime);
  await p.click("#tagShow");
  await p.waitForSelector(".showChooser .nearDay:text('Tomorrow')");
  const days=await p.locator(".showChooser .nearDay").allTextContents();
  assert.deepEqual([...new Set(days)],["Today","Yesterday","Tomorrow"]);
  assert.equal(await p.locator(".showChooser section button").first().locator(".nearDay").innerText(),"Today");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Nearby.png"});
  for(const circuit of ["DCI","WGI"]){
   await p.fill(".showChooser input",circuit);
   await p.waitForSelector(".showChooser section button small:text('"+circuit+"')");
  }
  await p.fill(".showChooser input","Grand National Championships");
  await p.waitForSelector(".showChooser section button");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/Shows.png"});
  await p.locator(".showChooser section button").first().click();
  assert.equal(await p.inputValue("#postType"),"BOA");
  await p.click("#tagMore");
  await p.fill('#postVideo [name=corps]',"Example");await p.click("#tagMore");
  const photo=require("path").resolve(__dirname,"../../docs/icons/icon-192.png");
  if(process.env.CAD_SHOTS)await p.screenshot({path:process.env.CAD_SHOTS+"/AddPhoto.png"});
  await p.setInputFiles("#photoField input",{name:"bad.jpg",mimeType:"image/jpeg",buffer:Buffer.from("invalid")});
  await p.waitForSelector(".uploadPreview:text('Couldn’t open')");
  await p.setInputFiles("#photoField input",photo);
  await p.click(".uploadPreview button");
  assert.equal(await p.inputValue("#photoField input"),"");assert.equal(await p.inputValue("#kind"),"post");
  const picking=p.waitForEvent("filechooser");
  await p.click("#addPhoto");await (await picking).setFiles(photo);
  await p.waitForSelector(".uploadPreview img");
  await p.waitForSelector(".uploadPreview span:text('192 × 192')");
  for(const width of [320,1280,390]){
   await p.setViewportSize({width,height:825});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  if(process.env.CAD_SHOTS){await p.mouse.move(1,1);await p.screenshot({path:process.env.CAD_SHOTS+"/Composer.png"});}
  await p.check("#postVideo [type=checkbox]");await p.getByText("Publish post",{exact:true}).click();
  await p.waitForSelector(".picture img");
  assert.match(await p.innerText(".eventTag"),/Grand National/);
  assert.equal(post.caption,"");
  await p.click(".picture img");await p.waitForSelector(".fullPhoto img");await p.keyboard.press("Escape");
  await p.waitForSelector(".fullPhoto",{state:"detached"});
  assert.equal(await p.innerText(".postHead strong"),"Alex Rivera");await p.getByText("Replies · 0").click();
  assert.equal(await p.locator('.replies [name=name]').count(),0);
  await p.setInputFiles(".replies input[type=file]",photo);await p.waitForSelector(".replies .uploadPreview img");await p.click(".replies form > button");
  await p.waitForSelector(".replies img.sharedPhoto");assert.equal(photos,2);assert.equal(reply.body,"");assert.equal(reply.nickname,"Alex Rivera");
  await p.click("#postBtn");await p.fill("#postVideo textarea","Just text");
  await p.click("#postVideo button[type=submit]");
  await p.waitForSelector(".clip p:text('Just text')");
  assert.equal(post.kind,"post");assert.ok(!post.show_tag);
  const dimensions=await p.evaluate(async()=>{
   const canvas=document.createElement("canvas");canvas.width=4800;canvas.height=3200;
   const source=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
   const result=await CadMedia.photo(new File([source],"sample.png",{type:source.type}));
   const img=await createImageBitmap(result);
   return [img.width,img.height,result.size<=6291456];
  });
  assert.deepEqual(dimensions,[3840,2560,true]);
  assert.equal(clips,0);
  pilot=true;
  await p.reload();await p.waitForSelector("#postBtn");
  assert.equal(await p.locator('#videoField input[type=file]').count(),0);
  // Only the isolated pilot fixture opts into the future uploader.
  await p.route("**/lib/config.js*",async route=>{
   const response=await route.fetch();
   await route.fulfill({response,body:(await response.text()).replace("DIRECT_VIDEO: false","DIRECT_VIDEO: true")});
  });
  await p.reload();
  await p.waitForSelector('#videoField input[type=file]',{state:"attached"});
  await p.click("#postBtn");await p.click("#tagMore");await p.selectOption("#kind","video");
  assert.ok(await p.isVisible("#videoField input[type=file]"));
  await p.fill("#postVideo textarea","Practice");await p.check("#postVideo [type=checkbox]");
  await p.setInputFiles("#videoField input[type=file]",{name:"invalid.mp4",mimeType:"video/mp4",buffer:Buffer.from("bad")});
  await p.getByText("Publish post",{exact:true}).click();
  await p.waitForSelector("#notice:text('video length')");
  assert.equal(clips,0);
  if(process.env.CAD_CLIP){
   await p.setInputFiles("#videoField input[type=file]",process.env.CAD_CLIP);
   await p.getByText("Publish post",{exact:true}).click();
   await p.waitForSelector("text=Play video");assert.equal(clips,1);
  }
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
