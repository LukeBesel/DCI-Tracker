const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
const path=require("node:path");
(async()=>{
 const {srv,port}=await start(0,"no-cache",path.resolve(__dirname,"../../accounts/site"));
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const p=await browser.newPage({viewport:{width:375,height:830},acceptDownloads:true});
  // The local staging server injects this session-only helper before account.js.
  const stage=require("node:fs").readFileSync(path.resolve(__dirname,"../../accounts/stage.mjs"),"utf8");
  const auth=stage.match(/const sandboxAuth=`([\s\S]*?)`;/)[1];
  await p.route("**/account/account.js",r=>r.fulfill({contentType:"text/javascript",body:auth+require("node:fs").readFileSync(path.resolve(__dirname,"../../accounts/site/account/account.js"),"utf8")}));
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  let rows=[],accounts=[],checkout=false;
  await p.route("https://ggnjvgvtzmqqmzljpydp.supabase.co/**",r=>{
    const req=r.request(),url=new URL(req.url()),json=req.postDataJSON();
    const ok=body=>r.fulfill({json:body,headers:{"Access-Control-Allow-Origin":"*"}});
    if(url.pathname.endsWith("/otp"))return ok({});
    if(url.pathname.endsWith("/verify"))return ok({access_token:"mock"});
    assert.equal(req.headers().authorization,"Bearer mock");
    if(url.pathname.endsWith("/plus_accounts"))return ok(accounts);
    if(url.pathname.endsWith("/season_plans")){
      if(json)rows=[{shows:json.shows,revision:"v1"}];
      return ok(rows);
    }
    if(json.action==="checkout"){checkout=true;return ok({url:"https://invalid.example/"});}
    return ok({});
  });
  await p.goto("http://127.0.0.1:"+port+"/account/index.html");
  await p.fill("#email","test@example.com");await p.click("#send button");
  await p.fill("#code","123456");await p.click("#check button");
  await p.click("#checkout");
  await p.waitForSelector("#message:text('Unexpected payment URL')");
  assert.ok(checkout);assert.equal(await p.isVisible("#editor"),false);
  accounts=[{status:"active",expires_at:"2099-12-31"}];await p.click("#refresh");
  await p.fill("[name=title]","Show night");await p.fill("[name=time]","2027-07-14T19:00");
  await p.fill("[name=location]","Stadium");await p.click("#plan button");
  await p.waitForSelector("#season article");
  assert.match(await p.innerText("#season"),/Leave by/);
  const [file]=await Promise.all([p.waitForEvent("download"),p.click("#calendar")]);
  assert.match(require("node:fs").readFileSync(await file.path(),"utf8"),/TRIGGER:-PT60M/);
  await p.reload();await p.waitForSelector("#season article");
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  accounts[0].status="canceled";await p.click("#refresh");
  await p.waitForSelector("#editor",{state:"hidden"});
  assert.ok(await p.isVisible("#calendar"));assert.deepEqual(errors,[]);
  console.log("Mock checkout, membership, saving, reload, calendar and expiry passed");
 }finally{await browser.close();srv.close();}
})();
