const {chromium}=require("playwright");
const {start}=require("./serve");
const assert=require("node:assert/strict");
const path=require("node:path");
(async()=>{
 const {srv,port}=await start(0,"no-cache",path.resolve(__dirname,"../../preview-site"));
 const browser=await chromium.launch({executablePath:process.env.PW_EXECUTABLE});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}});
  p.setDefaultTimeout(6500);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("response",r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const base="http://127.0.0.1:"+port;
  await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await p.goto(base+"/index.html#/");
  await p.waitForTimeout(2000);
  console.log((await p.innerText("body")).slice(0,340),errors);
  await p.screenshot({path:"/tmp/preview-home.png"});
  await p.click("#nav [data-route=map]");
  await p.waitForSelector(".pin");
  assert.ok(await p.isVisible("#demo"));
  await p.screenshot({path:"/tmp/preview-map.png"});
  await p.click("#filter");
  for(const q of ["Copper","Violet"]){
    await p.fill("#search",q);
    await p.locator("#choices input").check();
  }
  await p.click("#apply");
  assert.match(await p.innerText("#filter"),/2 selected/);
  await p.click("#play");
  await p.waitForFunction(()=>+document.getElementById("timeline").value>=1);
  await p.click("#play");
  await p.screenshot({path:"/tmp/preview-two.png"});
  await p.click("#exit");
  for(const hash of ["#/events","#/corps","#/compare","#/captions","#/wgi","#/wgi/events","#/boa","#/about"]){
    await p.goto(base+"/index.html"+hash);
    await p.waitForTimeout(600);
    const body=await p.innerText("#app");
    console.log(hash,body.slice(0,62));
    assert.ok(!/Couldn't load|Page not found|First Data Build|undefined/.test(body));
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();srv.close();}
})();
