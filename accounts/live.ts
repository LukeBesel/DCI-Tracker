// Supabase Edge Function for the separate Cadence Accounts project.
// Live deployment only. Never send Stripe or service credentials to the browser.
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import Stripe from "npm:stripe@23.4.0";

import {validReport} from "./captions.mjs";
import {breakdown} from "./compare.mjs";
const env = (name: string) => Deno.env.get(name) ?? "";
const origin = env("CADENCE_ORIGIN") || "https://cadencescores.com";
const key = env("CADENCE_STRIPE_KEY");
const priceId = "price_1Uno53QoBHoexu4UN6YjiM0n";
const headers = {
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": origin || "null",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => Response.json(body, {status, headers});

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers});
  const path=new URL(req.url).pathname;
  const flags={
    key:/^(rk|sk)_live_/.test(key),
    signing:env("CADENCE_STRIPE_SIGNING").startsWith("whsec_"),
    origin:/^https:\/\/[a-z0-9.-]+$/.test(origin)&&!origin.endsWith(".github.io"),
    sales:env("CADENCE_SALES")==="enabled"
  };
  const stripe = new Stripe(key||"unconfigured", {httpClient: Stripe.createFetchHttpClient()});
  if(req.method==="GET"&&path.endsWith("/status")){
    let priceOK=false;
    if(flags.key)try{
      const price=await stripe.prices.retrieve(priceId);
      priceOK=price.livemode&&price.active&&price.product==="prod_VpT1bhLPmehJXe"&&price.unit_amount===499&&price.currency==="usd"&&price.recurring?.interval==="year"&&price.recurring.interval_count===1;
    }catch{}
    return reply({...flags,priceOK});
  }
  if(req.method!=="POST")return reply({error:"POST only"},405);
  if(!flags.key||!flags.signing)return reply({error:"Billing is disabled"},503);
  if(!path.endsWith("/webhook")&&!flags.origin)return reply({error:"Site unavailable"},503);

  const db = createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{
    auth:{persistSession:false,autoRefreshToken:false}
  });
  const accounts = () => db.from("cadence_members");
  // Read current Stripe state for each event. No client-supplied entitlement,
  // subscription ID or return URL is accepted.
  async function refresh(customer:string) {
    const checked = new Date().toISOString();
    const page = await stripe.subscriptions.list({customer,price:priceId,status:"all",limit:100});
    if (page.has_more) throw Error("Manual review required");
    const sub = page.data.find(s=>s.status==="active") ??
      page.data.find(s=>!["canceled","incomplete_expired"].includes(s.status));
    const item = sub?.items.data.find(i=>i.price.id===priceId);
    const eligible = sub && sub.livemode && item?.price.currency==="usd" &&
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
          req.headers.get("stripe-signature")??"",env("CADENCE_STRIPE_SIGNING"),300,
          Stripe.createSubtleCryptoProvider());
      } catch { return reply({error:"Invalid signature"},400); }
      if(!event.livemode) return reply({error:"Live events only"},400);
      if(["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted",
          "invoice.paid","invoice.payment_failed","checkout.session.completed"].includes(event.type)){
        const obj=event.data.object as {customer?:string};
        if(typeof obj.customer==="string"){
          const {data:member,error}=await accounts().select("user_id").eq("customer_id",obj.customer).maybeSingle();
          if(error)throw error;
          if(member)await refresh(obj.customer);
        }
      }
      return reply({received:true});
    }
    if(req.headers.get("origin")!==origin) return reply({error:"Invalid origin"},403);
    const token=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if(!token) return reply({error:"Sign in required"},401);
    const {data:{user},error}=await db.auth.getUser(token);
    if(error||!user?.email_confirmed_at) return reply({error:"Verified account required"},401);
    const {action,year,left,right,path:report}=await req.json();
    if(action==="checkout"&&!flags.sales)return reply({error:"Sales closed"},503);
    if(action==="compare"||action==="captions"){
      const {data:paid,error}=await accounts().select("user_id").eq("user_id",user.id)
        .eq("status","active").gt("expires_at",new Date().toISOString()).maybeSingle();
      if(error||!paid)return reply({error:"Active membership required"},403);
      if(action==="captions" && report==="access")return reply({active:true});
      if(action==="compare" && (!Number.isInteger(year)||year<2013||year>new Date().getFullYear()))
        return reply({error:"Invalid year"},400);
      const file=action==="compare" ? "captions/"+year+".json" : report;
      if(!validReport(file))return reply({error:"Invalid report"},400);
      const result=await db.storage.from("cadence-captions").download(file);
      if(result.error||!result.data)return reply({error:"Season unavailable"},404);
      const rows=JSON.parse(await result.data.text());
      return reply(action==="compare" ? {shows:breakdown(rows,left,right)} : rows);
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
      if(!created.livemode)throw Error("Live events only");
      customer=created.id;
      const {error}=await accounts().insert({user_id:user.id,customer_id:customer});
      if(error)return reply({error:"Account setup pending. Retry."},409);
    }
    if(action==="portal"){
      const portal=await stripe.billingPortal.sessions.create({customer,configuration:"bpc_1Uno91QoBHoexu4UqC3KCI5t",return_url:back});
      return reply({url:portal.url});
    }
    const sub=await refresh(customer);
    if(action==="refresh")return reply({refreshed:true});
    if(sub)return reply({error:"Existing subscription. Use Manage."},409);
    const price=await stripe.prices.retrieve(priceId);
    if(!price.livemode||price.product!=="prod_VpT1bhLPmehJXe"||!price.active||price.unit_amount!==499||price.currency!=="usd"||
        price.recurring?.interval!=="year"||price.recurring.interval_count!==1)
      return reply({error:"Unexpected price"},503);
    const open=await stripe.checkout.sessions.list({customer,status:"open",limit:10});
    const existing=open.data.find(s=>s.metadata?.cadencePrice===priceId);
    if(existing?.url)return reply({url:existing.url});
    const session=await stripe.checkout.sessions.create({
      mode:"subscription",customer,client_reference_id:user.id,subscription_data:{metadata:{cadence_user:user.id}},metadata:{cadencePrice:priceId},
      line_items:[{price:priceId,quantity:1}],success_url:back,cancel_url:back
    },{idempotencyKey:"cadence-"+user.id+"-"+priceId+"-"+Math.floor(Date.now()/60000)});
    return reply({url:session.url});
  } catch { return reply({error:"Billing request failed"},502); }
});
