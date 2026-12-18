const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
const path=require("node:path");
(async()=>{
 const {srv,port}=await start(0,"no-cache",process.env.CADENCE_BUILD||path.resolve(__dirname,"../../dist"));
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const p=await browser.newPage({viewport:{width:375,height:830},acceptDownloads:true,serviceWorkers:"block"});
  p.setDefaultTimeout(5500);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  let rows=[],accounts=[],checkout=false,sales=false;
  await p.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:"+port+"/")?r.continue():r.abort());
  await p.route("https://ggnjvgvtzmqqmzljpydp.supabase.co/**",r=>{
    const req=r.request(),url=new URL(req.url()),json=req.postDataJSON();
    const ok=body=>r.fulfill({json:body,headers:{"Access-Control-Allow-Origin":"*"}});
    if(url.pathname.endsWith("/display_profile"))return ok({name:"Tester"});
    if(url.pathname.endsWith("/settings"))return ok({external:{email:true}});
    if(url.pathname.endsWith("/otp"))return ok({});
    if(url.pathname.endsWith("/verify"))return ok({access_token:"mock"});
    if(url.pathname.endsWith("/status"))return ok({key:true,origin:true,sales,priceOK:true,signing:true});
    assert.equal(req.headers().authorization,"Bearer mock");
    if(url.pathname.endsWith("/cadence_members"))return ok(accounts);
    if(url.pathname.endsWith("/cadence_plans")){
      if(json)rows=[{shows:json.shows,revision:"v1"}];
      return ok(rows);
    }
    if(json.action==="compare"){
      const {breakdown}=require("../../accounts/compare.mjs");
      const data=require("../../.cadence-private/reports/captions/2026.json");
      return ok({shows:breakdown(data,json.left,json.right)});
    }
    if(json.action==="checkout"){checkout=true;return ok({url:"https://invalid.example/"});}
    return ok({});
  });
  await p.goto("http://127.0.0.1:"+port+"/account/index.html");
  await p.waitForSelector("#send .apple:disabled");
  await p.waitForSelector("#salesNotice");assert.equal(await p.isVisible("#checkout"),false);sales="false";
  assert.ok((await p.locator("header").boundingBox()).height<200);
  assert.equal(await p.locator("#send .provider").count(),2);
  await p.fill("#email","test@example.com");await p.click("#send button:not(.provider)");
  await p.fill("#code","123456");await p.click("#check button");
  await p.waitForSelector("#status:text('Free account')");
  assert.ok(await p.isVisible("#salesNotice"));
  assert.equal(await p.isVisible("#checkout"),false);
  assert.equal(checkout,false);
  sales=true; // Browser response fixture only.
  await p.reload();
  await p.click("#checkout");
  await p.waitForSelector("#message:text('Unexpected payment URL')");
  assert.ok(checkout);assert.equal(await p.isVisible("#editor"),false);
  accounts=[{status:"active",expires_at:"2099-12-31"}];await p.click("#refresh");
  await p.waitForSelector("#status:text('Renews')");accounts[0].cancel_at_period_end=true;await p.click("#refresh");
  await p.waitForSelector("#status:text('Ends')");assert.match(await p.innerText("#status"),/2099.*\d+:\d+.*[A-Z]/);
  await p.selectOption("#matchYear","2026");
  await p.selectOption("#leftCorps","Bluecoats");
  await p.selectOption("#rightCorps","Boston Crusaders");
  await p.click("#match button");
  await p.waitForSelector("#matchups summary");
  assert.match(await p.innerText("#matchups"),/3.425/);
  assert.match(await p.innerText("#matchups"),/General Effect/);
  await p.locator("#analysis").screenshot({path:"/tmp/plus-analysis.png"});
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
