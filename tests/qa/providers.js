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
    if(path.endsWith("/otp"))return ok({});
    if(path.endsWith("/verify")||path.endsWith("/token")){
      if(provider==="email")assert.equal(req.postDataJSON().token,"123456");
      else{
       assert.equal(req.postDataJSON().auth_code,"abc");
       assert.equal(createHash("sha256").update(req.postDataJSON().code_verifier).digest("base64url"),challenge);
      }
      handled=true;return ok({access_token:"mock",user:{id:"member"}});
    }
    if(path.endsWith("/user"))return ok({id:"member"});
    if(path.endsWith("/member_stream")){
      assert.equal(req.postDataJSON().ensemble_type,"");
      assert.equal(req.postDataJSON().room,null);
      assert.equal(req.headers().authorization,"Bearer mock");
    }
    return ok([]);
   });
   await p.goto(origin+"/#/community");
   if(provider==="email"){
    await p.fill("#mail","test@example.invalid");await p.click('#signin [type="submit"]');
    await p.fill("#otp","123456");await p.click('#signin [type="submit"]');
   }else await p.getByText("Continue with "+(provider==="google"?"Google":"Apple")).click();
   if(provider==="cancel"){
    await p.waitForSelector("#back");assert.equal(await p.evaluate(()=>sessionStorage.getItem("cad-session")),null);
   }else{
    await p.waitForSelector("#feed .empty");assert.ok(handled);
    assert.equal(await p.innerText("#filterSummary"),"All circuits");
   }
   assert.ok(!p.url().includes("?code="));await p.close();
   console.log("Simulated",provider,"passed");
  }
 }finally{await browser.close();srv.close();}
})();
