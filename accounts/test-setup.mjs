import assert from "node:assert/strict";
process.env.STRIPE_TEST_SECRET="sk_test_mock";
process.env.SUPABASE_ACCESS_TOKEN="mock";
process.env.APP_ORIGIN="http://127.0.0.1:8787";
process.env.CADENCE_TEST_EMAIL="test@example.invalid";
const project="ggnjvgvtzmqqmzljpydp";
let count=0;
global.fetch=async (url,options)=>{
 const path=new URL(url).pathname;
 count++;
 if(path.endsWith(project))return Response.json({id:project,name:"Cadence Accounts"});
 if(path.endsWith("/secrets")){
  const secrets=JSON.parse(options.body);
  assert.equal(secrets.length,6);
  assert.ok(secrets.some(s=>s.name==="STRIPE_TEST_WEBHOOK"&&s.value==="whsec_mock"));
  return new Response(null,{status:204});
 }
 if(options.method==="GET")return Response.json({data:[]});
 const form=options.body;
 if(path.endsWith("/prices")){
  assert.equal(form.get("recurring[interval]"),"year");assert.equal(form.get("unit_amount"),"499");
  return Response.json({id:"price_mock",livemode:false,active:true,currency:"usd",unit_amount:499,recurring:{interval:"year",interval_count:1}});
 }
 if(path.endsWith("/configurations"))return Response.json({id:"bpc_mock",livemode:false,features:{subscription_cancel:{enabled:true,mode:"at_period_end"}}});
 assert.ok(path.endsWith("/webhook_endpoints"));assert.match(form.get("url"),/cadence-billing-test\/webhook$/);
 assert.equal(form.get("enabled_events[5]"),"invoice.payment_failed");
 return Response.json({livemode:false,secret:"whsec_mock"});
};
await import("./setup-test.mjs");
assert.equal(count,8);
console.log("Mock-only provisioning passed");
