"use strict";
const el=id=>document.getElementById(id);
const base="https://ggnjvgvtzmqqmzljpydp.supabase.co";
const apikey="sb_publishable_NWckeo2X0NXzmofvUM8kJw_XInASIgr";
let token=sessionStorage.getItem("cad-session"),plans=[],saved=false,active=false;
async function request(path,body,method=body?"POST":"GET",extra={}){
  const headers={apikey,"Content-Type":"application/json",...extra};
  if(token)headers.Authorization="Bearer "+token;
  const res=await fetch(base+path,{method,headers,cache:"no-store",body:body?JSON.stringify(body):undefined});
  if(res.status===401){CadAuth.clear();location.reload();throw Error("Sign in again.");}
  if(!res.ok)throw Error(res.status===503?"Service unavailable. Check your account before retrying.":res.status===409?"Request in progress or account changed. Reload before retrying.":"Request failed. Check your code, access or connection and try again.");
  return res.status===204?null:res.json();
}
async function run(fn){
 if(document.body.hasAttribute("inert"))return;
 document.body.inert=true;
 el("message").textContent="";
 try{await fn();}catch(e){el("message").textContent=e.message;el("message").scrollIntoView();}
 finally{document.body.inert=false;}
}
el("send").onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  await request(window.CadAuth?.emailPath||"/auth/v1/otp",{email:el("email").value.trim(),create_user:true});
  el("check").hidden=false;el("message").textContent=window.CadAuth?.instructions||"Check your email for your sign-in code.";
 });
};
el("check").onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  const data=await request("/auth/v1/verify",{type:"email",email:el("email").value.trim(),token:el("code").value.trim()});
  await CadAuth.save(data);location.reload();
 });
};
const billing=action=>request("/functions/v1/cadence-billing-test",{action});
for(const action of ["checkout","portal"])el(action).onclick=()=>run(async()=>{
 const {url}=await billing(action);
 if(!["https://checkout.stripe.com","https://billing.stripe.com"].includes(new URL(url).origin))throw Error("Unexpected payment URL");
 location.assign(url);
});
el("logout").onclick=()=>run(async()=>{
 try{await request("/auth/v1/logout",null,"POST");}finally{CadAuth.clear();location.reload();}
});
const table="/rest/v1/season_plans";
async function load(){
 const [accounts,rows]=await Promise.all([request("/rest/v1/plus_accounts?select=status,expires_at,cancel_at_period_end"),request(table+"?select=shows,revision")]);
 const a=accounts[0];
 active=a?.status==="active"&&Date.parse(a.expires_at)>Date.now();
 el("editor").hidden=!active;el("portal").hidden=!a;el("checkout").hidden=!!a&&!["none","canceled","incomplete_expired"].includes(a.status);
 el("status").textContent=active?"Plus · "+(a.cancel_at_period_end?"Ends ":"Renews ")+new Intl.DateTimeFormat(undefined,{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(new Date(a.expires_at)):a?"Plus inactive · You can still export or delete existing plans.":"Free account · Upgrade to save show nights.";
 saved=rows[0]?.revision||0;
 plans=rows[0]?.shows||[];render();
}
async function save(next){
 const query=saved?"?revision=eq."+saved:"";
 const result=await request(table+query,next?{shows:next}:null,next?(saved?"PATCH":"POST"):"DELETE",{Prefer:"return=representation"});
 if(!result.length)throw Error("Your itinerary changed on another device. Refresh access to see it.");
 await load();
}
el("refresh").onclick=()=>run(async()=>{try{await billing("refresh");}finally{await load();}});
el("delete").onclick=()=>{if(confirm("Delete your whole itinerary from all devices?"))run(()=>save(null));};
const local=time=>new Date(time).toLocaleString([],{dateStyle:"medium",timeStyle:"short"});
function render(){
 el("saved").hidden=!plans.length;el("season").replaceChildren();
 plans.sort((a,b)=>a.start-b.start);
 for(const [i,p] of plans.entries()){
  const card=document.createElement("article"),title=document.createElement("h2"),body=document.createElement("p");
  title.textContent=p.title;
  const leave=p.start-p.travel*60000;
  body.textContent="Leave by "+local(leave)+" · Start "+local(p.start)+"\n"+p.location+"\n"+p.notes;
  if(i&&leave<=plans[i-1].start)body.textContent+="\nTiming conflict · Leave before the previous show starts.";
  card.append(title,body);
  if(active){
   const remove=document.createElement("button");remove.textContent="Remove show";
   remove.onclick=()=>run(()=>save(plans.filter(x=>x.id!==p.id)));card.append(remove);
  }
  el("season").append(card);
 }
}
el("plan").onsubmit=e=>{
 e.preventDefault();const form=e.target,values=Object.fromEntries(new FormData(form));
 run(async()=>{await save([...plans,{...values,id:crypto.randomUUID(),start:new Date(values.time).getTime()}]);form.reset();el("saved").scrollIntoView();});
};
const utc = ms => new Date(ms).toISOString().replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z");
const escapeICS = value => value.replace(/[\\,;]/g,"\\$&").replace(/\r\n?|\n/g,"\\n");
function fold(line){
  const encoder=new TextEncoder();
  let size=0,text="";
  for(const c of line){
    const n=encoder.encode(c).length;
    if(size+n>75){text+="\r\n ";size=1;}
    size+=n;text+=c;
  }
  return text;
}
el("calendar").onclick=()=>{
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Cadence//My Season//EN"];
  for(const p of plans) lines.push("BEGIN:VEVENT","UID:"+escapeICS(String(p.id))+"@cadence.invalid","DTSTAMP:"+utc(Date.now()),
    "DTSTART:"+utc(p.start),"SUMMARY:"+escapeICS(p.title),"LOCATION:"+escapeICS(p.location),
    "DESCRIPTION:"+escapeICS(p.notes),"BEGIN:VALARM","TRIGGER:-PT"+Number(p.travel)+"M",
    "ACTION:DISPLAY","DESCRIPTION:Leave for "+escapeICS(p.title),"END:VALARM","END:VEVENT");
  lines.push("END:VCALENDAR","");
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([lines.map(fold).join("\r\n")],{type:"text/calendar;charset=utf-8"}));
  link.download="cadence-season.ics";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
};
el("print").onclick=()=>window.print();
if(token){
 el("login").hidden=true;el("controls").hidden=false;
 run(async()=>{await load();if(!el("portal").hidden){await billing("refresh");await load();}});
}
