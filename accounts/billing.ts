// Supabase Edge Function for the separate Cadence Accounts project.
// Sandbox only. Never send Stripe or service credentials to the browser.
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import Stripe from "npm:stripe@23.4.0";

const env = (name: string) => Deno.env.get(name) ?? "";
const origin = env("APP_ORIGIN");
const tester=env("CADENCE_TEST_EMAIL").trim().toLowerCase();
const key = env("STRIPE_TEST_SECRET");
const priceId = env("STRIPE_TEST_PRICE");
const headers = {
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": origin || "null",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => Response.json(body, {status, headers});

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers});
  if (req.method !== "POST") return reply({error:"POST only"},405);
  if (!key.startsWith("sk_test_") || !priceId.startsWith("price_") ||
      !tester || !env("STRIPE_TEST_PORTAL").startsWith("bpc_") ||
      !(origin==="http://127.0.0.1:8787" || /^https:\/\/[a-z0-9.-]+$/.test(origin)) ||
      origin==="https://cadencescores.com" || !env("STRIPE_TEST_WEBHOOK").startsWith("whsec_")) {
    return reply({error:"Billing is disabled"},503);
  }
  const stripe = new Stripe(key, {httpClient: Stripe.createFetchHttpClient()});
  const db = createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{
    auth:{persistSession:false,autoRefreshToken:false}
  });
  const accounts = () => db.from("plus_accounts");
  // Read current Stripe state for each event. No client-supplied entitlement,
  // subscription ID or return URL is accepted.
  async function refresh(customer:string) {
    const checked = new Date().toISOString();
    const page = await stripe.subscriptions.list({customer,price:priceId,status:"all",limit:100});
    if (page.has_more) throw Error("Manual review required");
    const sub = page.data.find(s=>s.status==="active") ??
      page.data.find(s=>!["canceled","incomplete_expired"].includes(s.status));
    const item = sub?.items.data.find(i=>i.price.id===priceId);
    const eligible = sub && !sub.livemode && item?.price.currency==="usd" &&
      item.price.unit_amount===499 && item.price.recurring?.interval==="year" &&
      item.price.recurring?.interval_count===1 && item.quantity===1;
    const {error} = await accounts().update({
      subscription_id:sub?.id??null, status:eligible?sub.status:"none",
      expires_at:eligible?new Date(item.current_period_end*1000).toISOString():null,
      cancel_at_period_end:sub?.cancel_at_period_end??false,checked_at:checked
    }).eq("customer_id",customer).lte("checked_at",checked);
    if(error) throw error;
    return sub;
  }
  try {
    if(new URL(req.url).pathname.endsWith("/webhook")){
      let event:Stripe.Event;
      try {
        event=await stripe.webhooks.constructEventAsync(await req.text(),
          req.headers.get("stripe-signature")??"",env("STRIPE_TEST_WEBHOOK"),300,
          Stripe.createSubtleCryptoProvider());
      } catch { return reply({error:"Invalid signature"},400); }
      if(event.livemode) return reply({error:"Sandbox only"},400);
      if(["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted",
          "invoice.paid","invoice.payment_failed","checkout.session.completed"].includes(event.type)){
        const obj=event.data.object as {customer?:string};
        if(typeof obj.customer==="string") await refresh(obj.customer);
      }
      return reply({received:true});
    }
    if(req.headers.get("origin")!==origin) return reply({error:"Invalid origin"},403);
    const token=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if(!token) return reply({error:"Sign in required"},401);
    const {data:{user},error}=await db.auth.getUser(token);
    if(error||!user?.email_confirmed_at) return reply({error:"Verified account required"},401);
    if(user.email?.toLowerCase()!==tester)return reply({error:"Tester access required"},403);
    const {action}=await req.json();
    // Only webhook state or an explicit refresh can change this test entitlement.
    if(action==="sample"){
      const {data:member,error}=await accounts().select("user_id").eq("user_id",user.id)
        .eq("status","active").gt("expires_at",new Date().toISOString()).maybeSingle();
      if(error)throw error;
      if(!member)return reply({error:"Locked · sandbox Plus required"},403);
      return reply({synthetic:true,show:"Example Invitational",scores:["Music 27.1","Visual 25.4","Effect 35.0"]});
    }
    if(!["checkout","portal","refresh"].includes(action))return reply({error:"Unknown action"},400);
    const {data:account,error:lookup}=await accounts().select("customer_id").eq("user_id",user.id).maybeSingle();
    if(lookup)throw lookup;
    let customer=account?.customer_id;
    const back=origin+"/account/";
    if(!customer){
      if(action!=="checkout")return reply({error:"No billing account"},404);
      const created=await stripe.customers.create({email:user.email,metadata:{user:user.id}},
        {idempotencyKey:"cadence-customer-"+user.id});
      if(created.livemode)throw Error("Sandbox only");
      customer=created.id;
      const {error}=await accounts().insert({user_id:user.id,customer_id:customer});
      if(error)return reply({error:"Account setup pending. Retry."},409);
    }
    if(action==="portal"){
      const portal=await stripe.billingPortal.sessions.create({customer,configuration:env("STRIPE_TEST_PORTAL"),return_url:back});
      return reply({url:portal.url});
    }
    const sub=await refresh(customer);
    if(action==="refresh")return reply({refreshed:true});
    if(sub)return reply({error:"Existing subscription. Use Manage."},409);
    const price=await stripe.prices.retrieve(priceId);
    if(price.livemode||!price.active||price.unit_amount!==499||price.currency!=="usd"||
        price.recurring?.interval!=="year"||price.recurring.interval_count!==1)
      return reply({error:"Unexpected price"},503);
    const open=await stripe.checkout.sessions.list({customer,status:"open",limit:10});
    const existing=open.data.find(s=>s.metadata?.cadencePrice===priceId);
    if(existing?.url)return reply({url:existing.url});
    const session=await stripe.checkout.sessions.create({
      mode:"subscription",customer,metadata:{cadencePrice:priceId},
      line_items:[{price:priceId,quantity:1}],success_url:back,cancel_url:back
    },{idempotencyKey:"cadence-"+user.id+"-"+priceId+"-"+Math.floor(Date.now()/60000)});
    return reply({url:session.url});
  } catch { return reply({error:"Billing request failed"},502); }
});
