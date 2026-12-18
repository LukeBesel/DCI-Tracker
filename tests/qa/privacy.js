const assert = require("node:assert/strict");
const {start} = require("./serve");
const {chromium, webkit} = require("playwright");
const {existsSync} = require("node:fs");
const path = require("node:path");

(async () => {
  const root = process.env.CADENCE_BUILD || path.resolve(__dirname, "../../docs");
  const {srv, port} = await start(0, "no-store", root);
  const origin = "http://127.0.0.1:" + port;
  const engine = process.env.CADENCE_WEBKIT ? webkit : chromium;
  const browser = await engine.launch({executablePath: process.env.PW_EXECUTABLE});
  try {
    for (const [width, colorScheme] of [[320,"light"], [390,"dark"], [1280,"light"]]) {
      const page = await browser.newPage({viewport:{width,height:820}, colorScheme,
        javaScriptEnabled:false, serviceWorkers:"block"});
      const external = [];
      await page.route("**/*", r => {
        if (new URL(r.request().url()).origin === origin) return r.continue();
        external.push(r.request().url());
        return r.abort();
      });
      const res = await page.goto(origin + "/privacy/");
      assert.equal(res.status(), 200);
      assert.match(res.headers()["content-type"], /text\/html/);
      assert.equal(await page.locator("h1").innerText(), "Cadence Privacy Policy");
      assert.equal(await page.locator("script,iframe,form").count(), 0);
      assert.deepEqual(external, []);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector("header img").naturalWidth > 0 &&
        [...document.querySelectorAll("a[href^='#']")].every(a => document.getElementById(a.hash.slice(1)))));
      const google = await page.locator("#google").innerText();
      for (const item of ["identifier","email","verification","picture","Supabase"]) assert.ok(google.includes(item), item);
      const device = await page.locator("#device").innerText();
      assert.match(device,/Google sign-in uses a temporary code and verifier/);
      assert.match(device,/Show activity notifications.*your own Activity list/);
      assert.match(await page.locator("#community").innerText(), /Profile viewers.*excluded from ensemble search/s);
      const controls = await page.locator("#controls").innerText();
      assert.match(controls,/Request account deletion/);
      assert.match(controls,/manual review/);
      assert.match(controls,/Co-owners do not automatically inherit ownership/);
      assert.match(await page.locator("#community").innerText(),/Guest posts and reactions/);
      assert.equal(await page.locator("#controls a[href^='https://myaccount.google.com/']").getAttribute("href"),
        "https://myaccount.google.com/connections");
      assert.equal(await page.locator("#contact a").getAttribute("href"),"https://github.com/LukeBesel/DCI-Tracker/issues");
      assert.match(await page.locator("#contact").innerText(), /Issues are public/);
      assert.equal(await page.locator("#controls a[href*='community']").getAttribute("href"), "../#/community");
      if (process.env.CAD_SHOTS) await page.screenshot({path:path.join(process.env.CAD_SHOTS,"privacy-"+width+".png")});
      await page.locator('nav a[href="#controls"]').click();
      assert.ok(await page.locator("#controls").evaluate(el => el.getBoundingClientRect().top < innerHeight));
      await page.close();
    }
    const p = await browser.newPage({viewport:{width:375,height:810},serviceWorkers:"block"});
    p.setDefaultTimeout(9000);
    await p.addInitScript(() => {
      localStorage.setItem("cad-onboard","1");
      localStorage.setItem("cad-rc-autoseen","1");
      sessionStorage.setItem("cad-rc-session","1");
    });
    await p.route("**/*", r => {
      const u = new URL(r.request().url());
      if (u.origin === origin) return r.continue();
      if (u.pathname.endsWith("/auth/v1/settings")) return r.fulfill({json:{external:{google:true}}});
      return r.abort();
    });
    const routes = [["/#/about", "#app a"], ["/#/community", "#signin a"], ["/", "footer a"]];
    if (existsSync(path.join(root,"account/account.js"))) routes.push(["/account/", "#send a"]);
    await p.goto(origin + "/#/suggestions");
    await p.waitForURL(origin + "/#/about");
    assert.equal(await p.locator("footer .credit").textContent(),"Independent project · About · Privacy");
    assert.equal(await p.locator('a[href*="suggestion"]').count(),0);
    for (const [route, selector] of routes) {
      await p.goto(origin + route);
      if(selector==="#signin a")await p.click(".guestAccount");
      const link = p.locator(selector + '[href$="privacy/"]');
      await link.waitFor({state:"visible"});
      assert.equal(await link.evaluate(a => a.href), origin + "/privacy/");
      await link.click();
      await p.waitForURL(origin + "/privacy/");
    }
    console.log(engine.name(), "public policy, navigation, mobile and desktop passed", routes.length, "entry points");
  } finally {
    await browser.close();
    srv.close();
  }
})();
