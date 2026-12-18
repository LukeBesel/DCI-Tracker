// Read-only caption service. Billing stays on the web-only cadence-live endpoint.
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { validReport } from "./captions.mjs";
const env=(key:string)=>Deno.env.get(key);
const origins=new Set(["https://localhost","capacitor://localhost","https://cadencescores.com","https://cadence-6mp.pages.dev","https://lukebesel.github.io"]);
Deno.serve(async req=>{
 const origin=req.headers.get("origin")??"";
 const headers={"Access-Control-Allow-Origin":origins.has(origin)?origin:"null","Vary":"Origin","Cache-Control":"private, no-store",
  "Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type"};
 const reply=(status:number,error:string)=>Response.json({error},{status,headers});
 if(!origins.has(origin))return reply(403,"Unsupported origin");
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply(405,"POST only");
 const token=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply(401,"Sign in required");
 const body=await req.json().catch(()=>null);
 if(body?.action!=="captions"||!(body.path==="access"||validReport(body.path)))return reply(400,"Unknown report");
 try{
  const db=createClient(env("SUPABASE_URL")!,env("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error}=await db.auth.getUser(token);
  if(error||!user?.email_confirmed_at||user.is_anonymous)return reply(401,"Verified sign-in required");
  const preview=env("CADENCE_SALES")!=="enabled"&&env("CADENCE_REPORT_PREVIEW")!=="disabled";
  let member=false;
  if(!preview||body.path==="access"){
   const {data,error}=await db.from("cadence_members").select("user_id").eq("user_id",user.id)
    .eq("status","active").gt("expires_at",new Date().toISOString()).maybeSingle();
   if(error&&!preview)return reply(503,"Access unavailable");
   member=!!data&&!error;
   if(!member&&!preview)return reply(403,"Membership required");
  }
  if(body.path==="access")return Response.json({active:true,preview,member},{headers});
  const file=await db.storage.from("cadence-captions").download(body.path);
  if(file.error||!file.data)return reply(404,"Season unavailable");
  return new Response(file.data,{headers:{...headers,"Content-Type":"application/json","X-Content-Type-Options":"nosniff"}});
 }catch{return reply(503,"Reports unavailable");}
});
