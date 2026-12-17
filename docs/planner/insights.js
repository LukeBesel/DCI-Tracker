"use strict";
function distanceMiles(a,b){
 const rad=Math.PI/180;
 const h=Math.sin((b[0]-a[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((b[1]-a[1])*rad/2)**2;
 return 7917.5*Math.asin(Math.sqrt(Math.min(1,h)));
}
function routeStats(legs,clock){
 let miles=0,total=0,visited=0;
 for(let i=1;i<legs.length;i++){
  const a=legs[i-1],b=legs[i],length=distanceMiles(a.xy,b.xy);
  const pct=Math.max(0,Math.min(1,(clock-a.ms)/Math.max(1,b.ms-a.ms)));
  miles+=length*pct;total+=length;
  if(clock>=b.ms)visited++;
 }
 return {miles,total,visited};
}
function scoreChart(scores){
 if(scores.length<2)return "";
 const vals=scores.map(r=>r.score);
 const high=Math.max(...vals),low=Math.min(...vals);
 const points=vals.map((v,i)=>[4+i*278/(vals.length-1),54-(v-low)*46/(high-low||1)]);
 const path=points.map(p=>p.join(",")).join(" ");
 return '<svg role="img" aria-label="Score progression, '+vals.join(", ")+'" viewBox="0 0 286 62"><polygon points="4,60 '+path+' 282,60" fill="#bcebd7" opacity=".65"/><polyline points="'+path+'" fill="none" stroke="#087659" stroke-width="2.5" stroke-linejoin="round"/>'+points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.5" fill="#087659"/>').join("")+'</svg>';
}
function renderInsights(time,date){
 const rows=data.filter(included),byName=new Map();
 for(const row of rows)if(!row.unassigned){
  if(!byName.has(row.name))byName.set(row.name,[]);
  byName.get(row.name).push(row);
 }
 const historical=stops.filter(r=>!r.scheduled&&r.date<=date);
 const planned=stops.filter(r=>r.scheduled&&r.date<=date);
 const upcoming=stops.filter(r=>r.date>date);
 const list=[...byName].map(([name,appear])=>{
  const legs=tracks.get(name)||[],scores=appear.filter(r=>r.date<=date&&Number.isFinite(r.score));
  const last=scores.at(-1),first=scores[0],best=scores.reduce((b,r)=>!b||r.score>b.score?r:b,null);
  return {name,appear,legs,scores,last,best,delta:last?last.score-first.score:0,...routeStats(legs,time)};
 });
 const num=v=>Math.round(v).toLocaleString("en-US");
 const fixed=n=>n.toFixed(3),signed=n=>(n>0?"+":"")+fixed(n);
 const fact=(k,v)=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>';
 $("seasonTitle").textContent=$("year").value+"  /  "+$("circuit").value+"   ·   "+date.slice(5).replace("-"," / ");
 $("seasonName").textContent=chosen.size===1?[...chosen][0]:chosen.size?chosen.size+" performers":"Tour tracker";
 $("totals").innerHTML=fact("Shows played",historical.length)+fact("Stops to go",upcoming.length)+fact("Est. miles so far",num(list.reduce((s,r)=>s+r.miles,0)))+fact(planned.length?"Planned through today":"Performers",planned.length||list.length);
 const block=(name,text)=>'<h3>'+name+'</h3>'+text;
 const item=(name,detail,value)=>'<div class="statline">'+badge(name)+'<div><strong>'+esc(name)+'</strong><small>'+esc(detail)+'</small></div><em>'+esc(value)+'</em></div>';
 let html="";
 if(chosen.size){
  for(const r of list){
   const next=r.appear.find(a=>a.date>date),prev=r.appear.filter(a=>a.date<=date).at(-1);
   const count=r.appear.filter(a=>a.date<=date&&!a.scheduled).length;
   html+='<section>'+item(r.name,count+' performed · '+r.appear.length+' listed',num(r.miles)+' mi');
   if(r.last){
    html+='<div class="duo">'+fact("Latest",fixed(r.last.score))+fact("Season best",fixed(r.best.score))+'</div>'+scoreChart(r.scores);
    html+='<p>'+signed(r.delta)+' since opener'+(r.scores.length>1?' · '+signed(r.last.score-r.scores.at(-2).score)+' since last show':'')+'</p>';
   }else html+='<p>Score history appears when results are posted.</p>';
   if(prev)html+='<p>'+esc((prev.scheduled?"Scheduled":"Latest show")+" · "+prev.show+" · "+prev.date.slice(5))+'</p>';
   if(next)html+='<p>Next · '+esc(next.show+" · "+next.location+" · "+next.date.slice(5))+'</p>';
   const origin=r.legs[0];
   if(origin)html+='<small>Start · '+(origin.practice?'<a target="_blank" rel="noopener" href="'+esc(origin.url)+'">'+esc(origin.show)+'</a>':'First mapped show')+' · '+esc(origin.location)+'</small>';
   html+='<small>Mapped route · '+num(r.total)+' mi · '+new Set(r.legs.map(l=>l.location)).size+' cities</small></section>';
  }
 }else{
  const high=list.filter(r=>r.best).sort((a,b)=>b.best.score-a.best.score);
  if(high.length)html+=block("Season bests · by performer",high.slice(0,5).map(r=>item(r.name,(r.best.division||"")+" · "+r.best.date.slice(5),fixed(r.best.score))).join(""));
  const gains=list.filter(r=>r.scores.length>1&&r.delta>0).sort((a,b)=>b.delta-a.delta);
  if(gains.length)html+=block("Gains since opener",gains.slice(0,3).map(r=>item(r.name,r.scores.length+" scores",signed(r.delta))).join(""));
  if(list.length)html+=block(high.length?"Miles so far":"Longest planned routes",list.sort((a,b)=>high.length?b.miles-a.miles:b.total-a.total).slice(0,4).map(r=>item(r.name,r.appear.length+" appearances",num(high.length?r.miles:r.total)+" mi")).join(""));
  if(!high.length)html+='<p>Choose performers to compare routes. For score trends, replay a completed season.</p>';
 }
 const now=stops.filter(r=>r.date===date);
 html+=block(now.length?"On this date":"Coming up",(now.length?now:upcoming.slice(0,3)).map(r=>'<p><strong>'+esc(r.show)+'</strong><br>'+esc(r.date.slice(5)+" · "+(r.venue||r.location||"Location pending"))+'</p>').join("")||'<p>End of listed tour</p>');
 const scroll=$("insights").scrollTop;
 $("leaders").innerHTML=html;$("insights").scrollTop=scroll;
}
if(typeof module!=="undefined")module.exports={distanceMiles,routeStats};
