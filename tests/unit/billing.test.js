const test = require("node:test");
const assert = require("node:assert/strict");

test("checkout is sandbox-only, browser-bound and rechecks subscription status", async t => {
  const { sandbox } = await import("../../billing/sandbox.mjs");
  assert.throws(() => sandbox("sk_live_fake"));
  let status = "active";
  const calls = [];
  const server = sandbox("sk_test_fake", async (url, options) => {
    calls.push([url, options.body]);
    return Response.json({ livemode: false, id: "cs_test_fake", customer: "cus_fake",
      url: "https://checkout.stripe.com/test", status: "complete", payment_status: "paid",
      subscription: { status } });
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  const get = (path, cookie = "") => fetch(origin + path, {headers: {cookie}});
  const post = (path, cookie = "", source = origin) => fetch(origin + path, {
    method: "POST", redirect: "manual", headers: {origin: source, cookie}
  });
  assert.equal((await get("/planner")).status, 403);
  assert.equal((await post("/checkout", "", "https://example.com")).status, 403);
  const checkout = await post("/checkout");
  assert.equal(checkout.status, 303);
  const cookie = checkout.headers.get("set-cookie").split(";")[0];
  assert.equal(calls[0][1].get("line_items[0][price_data][unit_amount]"), "299");
  assert.equal(calls[0][1].get("line_items[0][price_data][recurring][interval]"), "year");
  assert.match(await (await get("/planner", cookie)).text(), /My show night/);
  assert.equal((await post("/manage", cookie)).status, 303);
  assert.equal(calls.at(-1)[1].get("customer"), "cus_fake");
  status = "canceled";
  assert.equal((await get("/planner", cookie)).status, 402);
});
