const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD);
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 const origin="http://127.0.0.1:"+port;
 try{
  for(const provider of ["google","apple","email","cancel"]){
   const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});
   p.setDefaultTimeout(8000);
   let challenge,handled=false;
   await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");sessionStorage.setItem("cad-rc-session","1");});
   // Exercise the dormant account flow only in this isolated test browser.
  await p.addInitScript(()=>Object.defineProperty(window,"CadConfig",{
   configurable:true,set(config){Object.defineProperty(window,"CadConfig",{configurable:true,writable:true,value:{...config,SIGN_IN:true}});}
  }));
  await p.route("**/*",r=>{
    const req=r.request(),url=new URL(req.url()),path=url.pathname;
    if(url.origin===origin)return r.continue();
    if(!url.hostname.endsWith(".supabase.co"))return r.abort();
    const ok=json=>r.fulfill({json});
    if(path.endsWith("/settings"))return ok({external:{google:true,apple:true,email:true}});
    if(path.endsWith("/authorize")){
      assert.equal(url.searchParams.get("provider"),provider==="cancel"?"apple":provider);
      assert.equal(url.searchParams.get("redirect_to"),origin+"/auth/callback/");
      challenge=url.searchParams.get("code_challenge");
      return r.fulfill({status:302,headers:{location:origin+"/auth/callback/?"+(provider==="cancel"?"error=denied":"code=abc")}});
    }
    if(path.endsWith("/otp")){
      assert.equal(url.searchParams.get("redirect_to"),origin+"/auth/callback/");
      return ok({});
    }
    if(path.endsWith("/verify")||path.endsWith("/token")){
      if(provider==="email")assert.equal(req.postDataJSON().token,"123456");
      else{
       assert.equal(req.postDataJSON().auth_code,"abc");
       assert.equal(createHash("sha256").update(req.postDataJSON().code_verifier).digest("base64url"),challenge);
      }
      handled=true;return ok({access_token:"mock",user:{id:"member"}});
    }
    if(path.endsWith("/display_profile"))return ok({name:"Tester"});
    if(path.endsWith("/user"))return ok({id:"member"});
    if(path.endsWith("/member_stream")){
      assert.equal(req.postDataJSON().ensemble_type,"");
      assert.equal(req.postDataJSON().room,null);
      assert.equal(req.headers().authorization,"Bearer mock");
    }
    return ok([]);
   });
   await p.goto(origin+"/#/community");await p.click(".guestAccount");
   if(provider==="email"){
    await p.fill("#mail","test@example.invalid");await p.click('#signin [type="submit"]');
    await p.fill("#otp","123456");await p.click('#signin [type="submit"]');
   }else await p.getByText("Continue with "+(provider==="google"?"Google":"Apple")).click();
   if(provider==="cancel"){
    await p.waitForSelector("#back");assert.equal(await p.evaluate(()=>sessionStorage.getItem("cad-session")),null);
   }else{
    await p.waitForSelector("#feed .empty");assert.ok(handled);
    assert.equal(await p.innerText("#filterSummary"),"Filters");
   }
   assert.ok(!p.url().includes("?code="));await p.close();
   console.log("Simulated",provider,"passed");
  }
  // Email links can open in a different browser, without a PKCE verifier.
  for(const [path,fragment,valid] of [
    ["/","#access_token=mock&refresh_token=unused&type=signup",true],
    ["/auth/callback/","#access_token=mock&type=magiclink",true],
    ["/auth/callback/","#access_token=invalid&type=signup",false],
    ["/","#error=access_denied&error_code=otp_expired",false]
  ]){
    const p=await browser.newPage({serviceWorkers:"block"});
    p.setDefaultTimeout(7000);
    await p.addInitScript(()=>{localStorage.setItem("cad-onboard","1");localStorage.setItem("cad-rc-autoseen","1");});
    await p.route("**/*",r=>{
      const req=r.request(),url=new URL(req.url());
      if(url.origin===origin)return r.continue();
      if(!url.hostname.endsWith(".supabase.co"))return r.abort();
      if(req.method()==="OPTIONS")return r.fulfill({status:204});
      if(req.headers().authorization!=="Bearer mock")return r.fulfill({status:401,json:{}});
      return r.fulfill({json:url.pathname.endsWith("/display_profile")?{name:"Tester"}:url.pathname.endsWith("/user")?
        {id:"member",email:"member@example.invalid",email_confirmed_at:"2026-12-01"}:[]});
    });
    await p.goto(origin+path+fragment);
    await p.waitForSelector(valid?"#emailActions":"#back");
    assert.equal(p.url(),origin+"/auth/callback/");
    assert.equal(await p.evaluate(()=>sessionStorage.getItem("cad-session")),null);
    if(valid){
      await p.click("#emailActions button:first-child");
      await p.waitForSelector("#feed .empty");
      assert.equal(await p.evaluate(()=>sessionStorage.getItem("cad-session")),"mock");
    }
    await p.close();
  }
  console.log("New-tab signup, returning user, invalid session and expired link passed");
 }finally{await browser.close();srv.close();}
})();
