"use strict";
const el = id => document.getElementById(id);
const key = "cadence-plus-test-plans";
const plans = JSON.parse(localStorage.getItem(key) || "[]");
const local = time => new Date(time).toLocaleString([], {dateStyle:"medium", timeStyle:"short"});
function render(){
  plans.sort((a,b)=>a.start-b.start);
  localStorage.setItem(key, JSON.stringify(plans));
  el("season").replaceChildren();
  el("calendar").disabled = !plans.length;
  for(const plan of plans){
    const card=document.createElement("article");
    const title=document.createElement("h2");
    title.textContent=plan.title;
    const body=document.createElement("p");
    body.textContent="Leave by "+local(plan.start-plan.travel*60000)+"\nShow starts "+local(plan.start)+"\n"+plan.location+"\n"+plan.notes;
    const remove=document.createElement("button");
    remove.textContent="Remove from itinerary";
    remove.onclick=()=>{plans.splice(plans.indexOf(plan),1);render();};
    card.append(title,body,remove);
    el("season").append(card);
  }
}
el("plan").onsubmit=event=>{
  event.preventDefault();
  const values=Object.fromEntries(new FormData(event.target));
  plans.push({...values,id:crypto.randomUUID(),start:new Date(values.time).getTime()});
  event.target.reset();
  render();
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
  for(const p of plans) lines.push("BEGIN:VEVENT","UID:"+p.id+"@cadence.invalid","DTSTAMP:"+utc(Date.now()),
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
render();
