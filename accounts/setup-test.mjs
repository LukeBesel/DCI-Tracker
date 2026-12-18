// Run locally in a private terminal. Never send credentials through chat.
// No external packages. Keep all credentials out of output and command args.
import {createHash} from "node:crypto";
const {STRIPE_TEST_SECRET:key,SUPABASE_ACCESS_TOKEN:token,APP_ORIGIN:origin}=process.env;
const tester=process.env.CADENCE_TEST_EMAIL?.trim().toLowerCase();
const project="ggnjvgvtzmqqmzljpydp";
const url="https://"+project+".supabase.co/functions/v1/cadence-billing-test/webhook";
const events=["checkout.session.completed","customer.subscription.created","customer.subscription.updated","customer.subscription.deleted","invoice.paid","invoice.payment_failed"];
if(!key?.startsWith("sk_test_")||!token||!tester?.includes("@")||origin==="https://cadencescores.com"||!(origin==="http://127.0.0.1:8787"||origin?.startsWith("https://"))||new URL(origin).origin!==origin||new URL(origin).hostname.endsWith(".github.io")){
 throw Error("Supply a sandbox key, Supabase access token and exact HTTPS account origin on a commercial host.");
}
const admin="https://api.supabase.com/v1/projects/"+project;
async function call(address,opts){
 const res=await fetch(address,{redirect:"error",...opts});
 if(!res.ok)throw Error(new URL(address).pathname+" returned HTTP "+res.status);
 // A successful secrets write can return an empty 200 or 201.
 if(address===admin+"/secrets"&&opts?.method==="POST")return;
 try{return await res.json();}
 catch{throw Error(new URL(address).pathname+" returned HTTP "+res.status+" without valid JSON");}
}
const authorization="Bearer "+token;
const projectInfo=await call(admin,{headers:{authorization}});
if(projectInfo.id!==project||projectInfo.name!=="Cadence Accounts")throw Error("Wrong Supabase project");
const lookup="cadence_plus_annual_usd_499_v1";
async function stripe(path,values){
 const headers={authorization:"Bearer "+key};
 if(values)headers["Idempotency-Key"]="cadence-"+createHash("sha256").update(path+JSON.stringify(values)).digest("hex");
 return call("https://api.stripe.com/v1/"+path,{method:values?"POST":"GET",headers,body:values?new URLSearchParams(values):undefined});
}
const prices=await stripe("prices?lookup_keys[]="+lookup);
const price=prices.data[0]||await stripe("prices",{
 lookup_key:lookup,"product_data[name]":"Cadence Plus",currency:"usd",unit_amount:"499","recurring[interval]":"year"
});
if(price.livemode!==false||!price.active||price.currency!=="usd"||price.unit_amount!==499||price.recurring?.interval!=="year"||price.recurring.interval_count!==1)throw Error("Wrong price");
const configs=await stripe("billing_portal/configurations?limit=100");
const portal=configs.data.find(c=>c.active&&c.metadata?.cadence===project)||await stripe("billing_portal/configurations",{
 "metadata[cadence]":project,"business_profile[headline]":"Manage Cadence Plus",
 "features[subscription_cancel][enabled]":"true","features[subscription_cancel][mode]":"at_period_end",
 "features[invoice_history][enabled]":"true","features[payment_method_update][enabled]":"true"
});
if(portal.livemode!==false||!portal.features.subscription_cancel.enabled||portal.features.subscription_cancel.mode!=="at_period_end")throw Error("Verify test portal cancellation settings");
const hooks=await stripe("webhook_endpoints?limit=100");
const existing=hooks.data.find(h=>h.url===url);
const secrets={CADENCE_TEST_EMAIL:tester,STRIPE_TEST_SECRET:key,STRIPE_TEST_PRICE:price.id,APP_ORIGIN:origin,STRIPE_TEST_PORTAL:portal.id};
if(existing){
 if(existing.status!=="enabled"||!events.every(e=>existing.enabled_events.includes(e)))throw Error("Check the existing Stripe test destination");
 const names=await call(admin+"/secrets",{headers:{authorization}});
 if(!names.some(s=>s.name==="STRIPE_TEST_WEBHOOK"))throw Error("Save the existing endpoint signing secret in Supabase before retrying.");
}else{
 const values={url};
 events.forEach((e,i)=>values["enabled_events["+i+"]"]=e);
 const hook=await stripe("webhook_endpoints",values);
 if(hook.livemode!==false||!hook.secret?.startsWith("whsec_"))throw Error("Unexpected test webhook");
 secrets.STRIPE_TEST_WEBHOOK=hook.secret;
}
await call(admin+"/secrets",{method:"POST",headers:{authorization,"content-type":"application/json"},body:JSON.stringify(Object.entries(secrets).map(([name,value])=>({name,value})))});
console.log("Sandbox configured. Check verified sign-in, test checkout, cancellation and renewal before considering release.");
