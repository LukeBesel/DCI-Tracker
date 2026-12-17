// Run after npm ci with PW_EXECUTABLE optional, as in runner.js.
const { chromium } = require("playwright");
const { start } = require("./serve");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_EXECUTABLE });
  const { srv, port } = await start(0, "no-cache");
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const base = "http://127.0.0.1:" + port;
    await page.goto(base + "/manifest.webmanifest");
    await page.evaluate(() => caches.open("another-project").then(() => true));
    await page.goto(base + "/#/about");
    await page.getByText("MPAM + DCX Museum").waitFor({timeout: 8000});
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    assert.equal(await page.evaluate(() => caches.has("another-project")), true);
    await page.evaluate(async () => {
      for (const t of [1, 2]) await (await fetch("data/meta.json?t=" + t)).json();
    });
    await page.waitForFunction(async () => !!(await caches.match("data/meta.json")), null, {timeout: 5000});
    const keys = await page.evaluate(async () => {
      const name = (await caches.keys()).find(n => /^cadence-v\d+$/.test(n));
      return (await (await caches.open(name)).keys()).map(r => r.url);
    });
    assert.deepEqual(keys.filter(k => k.includes("data/meta.json")), [base + "/data/meta.json"]);
    await page.context().setOffline(true);
    assert.equal(await page.evaluate(async () =>
      (await (await fetch("data/meta.json?t=3")).json()).seasons.length > 0), true);
    console.log("PASS: source credits, cache isolation, timestamp deduplication and offline data");
  } finally {
    srv.close();
    await browser.close();
  }
})();
