"use strict";
const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const circuits = ["DCI","WGI","BOA"];
const initial = query.get("c") || localStorage.getItem("cad-tour-circuit");
$("circuit").value = circuits.includes(initial) ? initial : "DCI";
const fromApp = query.get("from") === "app";
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const iso = ms => new Date(ms).toISOString().slice(0,10);
const today = iso(Date.now()-new Date().getTimezoneOffset()*60000);
const DAY = 86400000;
const map = L.map("map",{zoomControl:false,minZoom:2,maxZoom:12,zoomSnap:.25,
  maxBounds:[[-80,-190],[85,190]]}).setView([39,-96],4);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
map.attributionControl.addAttribution("Census Bureau · Natural Earth");
const markers = L.layerGroup().addTo(map);
let boa=[],announced=[], resultYears=new Set();
let cities,names,data=[],current=[],start=0,timer,version=0,demo,speed=2;
let chosen=new Set(),draft=new Set(),performers=[],sample=false;
const included=row=>!chosen.size||chosen.has(row.name);
const palette=name=>[...name].reduce((v,c)=>(v*31+c.codePointAt(0))%360,7);
const read=async url=>{
  const r=await fetch(url);
  if(!r.ok) throw Error("Unavailable");
  return r.json();
};
function resetView() {
  const locations=data.filter(included).map(r=>r.xy).filter(Boolean);
  if(!locations.length){ map.setView([39,-97],3);return; }
  map.fitBounds(locations.length ? locations : [[26,-123],[49,-69]],{
    paddingTopLeft:[23,132],paddingBottomRight:[23,228],maxZoom:7,animate:false});
}
function stop() {
  cancelAnimationFrame(timer); timer=null;
  $("play").textContent="►"; $("play").setAttribute("aria-label","Play tour");
}
function chooseDay(value) {
  fraction=0;
  $("timeline").value=value;
  draw();
}
function details(title,rows) {
  stop();
  $("details").innerHTML='<h2>'+esc(title)+'</h2>';
  for(const row of rows) {
    const block=document.createElement("div"); block.className="stop";
    block.innerHTML='<strong>'+esc(row.name)+'</strong><br>'+esc(row.venue||row.location||"Location unavailable")+
      '<small>'+esc(row.date)+" · "+esc(row.note||"Tour stop")+'</small>';
    if(row.url?.startsWith("https://www.dci.org/")||row.url?.startsWith("https://marching.musicforall.org/")){
      const link=document.createElement("a");link.href=row.url;link.target="_blank";link.rel="noopener";
      link.textContent="Official show ↗";block.append(link);
    }
    if(row.xy) {
      const focus=document.createElement("button"); focus.textContent="Show on map";
      focus.onclick=()=>{
        $("sheet").close();
        chooseDay((Date.parse(row.date)-start)/DAY);
        map.setView(row.xy,row.venue?11:8);
      };
      block.append(focus);
    }
    $("details").append(block);
  }
  $("sheet").showModal();
}
let stops=[],tracks=new Map();
function indexTour(){
  const byShow=new Map();
  tracks=new Map();
  for(const r of data.filter(included)){
    const key=JSON.stringify([r.date,r.show,r.location]);
    if(!byShow.has(key))byShow.set(key,{...r,name:r.show,cast:[]});
    byShow.get(key).cast.push(r.name);
    if(!r.xy||r.unassigned)continue;
    if(!tracks.has(r.name))tracks.set(r.name,[]);
    tracks.get(r.name).push(r);
  }
  stops=[...byShow.values()];
  for(const r of stops)r.note=(r.venue?"Venue":"City estimate")+(r.xy?" · ":" unavailable · ")+r.cast.join(", ");
}
function badge(name){
  const c=$("circuit").value,img=sample?null:CadMarks.url(name,c);
  return '<b style="--team:hsl('+palette(name)+' 54% 30%)">'+esc(CadMarks.code(name,c))+
    (img?'<img alt="" src="'+esc(img)+'" onerror="this.remove()">':"")+'</b>';
}
function draw(){
  markers.clearLayers();flights=[];
  const time=start+Number($("timeline").value)*DAY,date=iso(time);
  $("day").textContent=new Date(time).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});
  const pins=new Map(),groups=new Map();
  for(const r of stops)if(r.xy){
    const key=String(r.xy);
    if(!pins.has(key))pins.set(key,[]);
    pins.get(key).push(r);
  }
  for(const rows of pins.values()){
    const active=rows.some(r=>r.date===date);
    L.circleMarker(rows[0].xy,{radius:active?8:5,color:"white",weight:2,fillColor:active?"#e16025":"#087765",fillOpacity:1})
      .bindTooltip(rows.map(r=>esc(r.date+" · "+r.show)).join("<br>"))
      .on("click",()=>details(rows[0].location||"Tour stops",rows)).addTo(markers);
  }
  let traveling=0;
  for(const [name,legs] of tracks){
    const i=legs.findIndex(r=>r.date>date);
    const a=i<0?legs.at(-1):legs[Math.max(0,i-1)],b=i>0?legs[i]:null;
    const moving=!!b&&String(a.xy)!==String(b.xy);
    const here=a.date===date;
    const label=here?"show":i===0?"first":i<0?"last":moving?"travel":"stay";
    const key=JSON.stringify([label,a.xy,a.date,...(label==='first'||(here&&!timer)?[]:[b?.xy,b?.date])]);
    if(!groups.has(key))groups.set(key,{a,b,moving,label,rows:[]});
    const note=label==="first"?"First published stop":label==="last"?"Last published stop":here?a.note:"Next · "+b.show+" · "+b.date;
    groups.get(key).rows.push({...(!here&&b?b:a),note:here||b?note:note+" · "+a.show});
    if(label==="travel")traveling++;
    if(chosen.size)for(let j=1;j<legs.length;j++)
      L.polyline([legs[j-1].xy,legs[j].xy],{color:"hsl("+palette(name)+" 58% 35%)",weight:3,
        dashArray:legs[j].date>date?"5 6":null,opacity:.65,interactive:false}).addTo(markers);
  }
  const occupied=[];
  for(const {a,b,moving,label,rows} of [...groups.values()].sort((a,b)=>Number(b.label==="show")-Number(a.label==="show"))){
    const gap=moving?Date.parse(b.date)-Date.parse(a.date):0;
    const point=f=>!gap?a.xy:a.xy.map((v,j)=>v+(b.xy[j]-v)*(time+f*DAY-Date.parse(a.date))/gap);
    const title=(label==="travel"?"Next · "+b.show+" · "+b.date:a.show+" · "+a.date)+" · "+rows.map(r=>r.name).join(", ");
    const badges=rows.slice(0,3).map(r=>badge(r.name)).join("")+(rows.length>3?'<b class="extra">+'+(rows.length-3)+'</b>':"");
    const show=label==="show";
    const html='<div class="pin '+label+'">'+badges+(show?'<span>'+esc(a.location||a.show)+'</span>':"")+'</div>';
    const origin=map.latLngToContainerPoint(point(0)),size=map.getSize();
    const w=show?112:Math.min(4,rows.length)*22+4,h=show?50:25;
    let offset=L.point(0,0),best=Infinity;
    for(let x=-3;x<=3;x++)for(let y=-4;y<=4;y++){
      const dx=x*24,dy=y*24,cx=origin.x+dx,cy=origin.y+dy;
      let cost=dx*dx+dy*dy;
      if(cx<w/2||cx>size.x-w/2||cy<110+h/2||cy>size.y-226-h/2)cost+=40000;
      for(const r of occupied)if(Math.abs(cx-r.x)<(w+r.w)/2&&Math.abs(cy-r.y)<(h+r.h)/2)cost+=80000;
      if(cost<best){offset=L.point(dx,dy);best=cost;}
    }
    const target=origin.add(offset);
    occupied.push({x:target.x,y:target.y,w,h});
    const leader=offset.x||offset.y?L.polyline([point(0),map.containerPointToLatLng(target)],{color:"#273f5c",weight:1.4,opacity:.75,interactive:false}).addTo(markers):null;
    const icon=L.divIcon({html,className:"tour-marker",iconSize:[1,1],iconAnchor:[-offset.x,-offset.y]});
    const marker=L.marker(point(0),{icon,title,alt:title,zIndexOffset:show?1200:label==="travel"?600:0,riseOnHover:true})
      .on("click",()=>details(title.split(" · ").slice(0,label==="travel"?2:1).join(" · "),rows)).addTo(markers);
    if(moving){
      if(!chosen.size)L.polyline([a.xy,b.xy],{color:"#386f83",weight:1.4,dashArray:"4 5",opacity:.48,interactive:false}).addTo(markers);
      flights.push(f=>{
        const location=point(f);
        marker.setLatLng(location);
        if(leader)leader.setLatLngs([location,map.containerPointToLatLng(map.latLngToContainerPoint(location).add(offset))]);
        if(show&&f>.08)marker.getElement()?.firstChild.classList.replace("show","travel");
      });
    }
  }
  const now=stops.filter(r=>r.date===date),next=stops.find(r=>r.date>date);
  const count=data.filter(r=>included(r)&&r.date===date&&!r.unassigned).length;
  $("route").hidden=!stops.length;
  $("route").textContent=now.length?now[0].show+(now.length>1?" +"+(now.length-1):"")+" →":next?"Next · "+next.show+" · "+next.date.slice(5)+" →":"Season itinerary →";
  $("route").onclick=()=>details(now.length?"Today’s shows":"Season stops",now.length?now:stops);
  $("summary").textContent=count+(now.some(r=>r.scheduled)?" scheduled":" performing")+" · "+traveling+" estimated in transit";
  const venues=stops.filter(r=>r.venue).length;
  const cities=stops.filter(r=>r.xy&&!r.venue).length;
  $("note").textContent=[venues&&venues+" venues",cities&&cities+" city centers",stops.length-venues-cities&&(stops.length-venues-cities)+" unplaced","Travel estimated"].filter(Boolean).join(" · ");
  if(fraction)for(const move of flights)move(fraction);
  $("prev").disabled=+$("timeline").value===0;
  $("next").disabled=+$("timeline").value===+$("timeline").max;
  $("play").disabled=+$("timeline").max===0;
  $("list").disabled=!stops.length;
  if(!stops.length){$("summary").textContent="No published appearances for this selection.";$("note").textContent="Choose a different season or circuit.";}
}
function position(preferred) {
  stop();
  indexTour();
  const chosenRows=data.filter(included);
  $("filter").textContent=!performers.length?"Lineups pending":chosen.size===1?[...chosen][0]:chosen.size?chosen.size+" selected":"All performers";
  start=Date.parse(chosenRows[0]?.date||today);
  const end=Date.parse(chosenRows.at(-1)?.date||today);
  $("timeline").max=(end-start)/DAY;
  const wanted=Date.parse(preferred||today);
  chooseDay(wanted>=start&&wanted<=end?(wanted-start)/DAY:0);
  resetView();
}
function cityKey(city) {
  return (city||"").trim().toLowerCase().replace(/\s*,\s*/,", ");
}
async function load(preferred) {
  stop();
  const stamp=++version;
  const year=$("year").value;
  const wgi=$("circuit").value==="WGI";
  const shows=sample?demo[year]:$("circuit").value==="BOA"?boa.filter(e=>e.date.startsWith(year)):resultYears.has(year)?await read("../data/"+(wgi?"wgi/":"")+"seasons/"+year+".json"):[];
  if(!sample&&wgi&&query.get("d"))for(const e of shows)
    e.classes=e.classes.filter(cl=>cl.division===query.get("d"));
  if(stamp!==version)return;
  data=appearances(year,shows,sample?[]:announced,city=>cities[names.get(cityKey(city))]);
  if(sample&&$("circuit").value!=="DCI"){
    const c=$("circuit").value;
    for(const r of data){
      r.name+=c==="BOA"?" HS":" "+(query.get("d")||"Guard");
      r.date=iso(Date.parse(r.date)+(c==="BOA"?95:-110)*DAY);
    }
  }
  performers=[...new Set(data.filter(r=>!r.unassigned).map(r=>r.name))].sort();
  $("filter").disabled=!performers.length;
  chosen=new Set([...chosen].filter(n=>performers.includes(n)));
  position(preferred);
}
async function circuit() {
  const stamp=++version;
  const c=$("circuit").value;
  localStorage.setItem("cad-tour-circuit",c);
  document.title="Cadence - "+c+" · Tour map";
  $("exit").hidden=!!window.CAD_PLANNER_ONLY;
  const d=query.get("d");
  $("exit").href="../index.html#/"+(c==="DCI"?"":c.toLowerCase())+(c==="WGI"&&d?"?d="+encodeURIComponent(d):"");
  $("year").replaceChildren();
  sample=!!window.CAD_PLANNER_ONLY;
  let years=new Set();
  announced=[]; resultYears=new Set();
  if(sample)years=new Set(Object.keys(demo));
  else if(c==="BOA"){
    const content=await read("../boa.json");
    if(stamp!==version)return;
    boa=content.results;
    announced=content.schedule.filter(e=>e.date);
    years=new Set([...boa,...announced].map(e=>e.date.slice(0,4)));
  }else{
    const [meta,schedule]=await Promise.all([
      read(c==="DCI"?"../data/meta.json":"../data/wgi/meta.json"),
      c==="DCI"?read("../data/upcoming.json").catch(()=>[]):[]]);
    if(stamp!==version)return;
    announced=schedule.filter(e=>e.date>=today);
    resultYears=new Set(meta.seasons.filter(s=>s.events&&/^\d{4}$/.test(s.year)).map(s=>String(s.year)));
    years=new Set([...resultYears,...announced.map(e=>e.date.slice(0,4))]);
  }
  $("year").disabled=!years.size;
  $("demo").hidden=!sample&&c==="DCI";
  $("demo").textContent=sample?"FICTIONAL TOUR · PREVIEW":c==="BOA"?"BOA · Dated stops only":"WGI · Use the list for shows without locations";
  for(const y of [...years].sort().reverse()) $("year").add(new Option(y,y));
  const requested=c===initial?query.get("year"):null;
  if(years.has(requested))$("year").value=requested;
  await load(c===initial?query.get("date"):null);
}
function choices(){
  const term=$("search").value.trim().toLowerCase();
  $("choices").replaceChildren();
  for(const name of performers.filter(n=>n.toLowerCase().includes(term))){
    const label=document.createElement("label"),box=document.createElement("input");
    box.type="checkbox"; box.checked=draft.has(name);
    box.onchange=()=>{if(box.checked)draft.add(name);else draft.delete(name);updateApply();};
    label.append(box,name); $("choices").append(label);
  }
  if(!$("choices").childElementCount)$("choices").textContent="No matches";
  updateApply();
}
function updateApply(){
  $("apply").textContent=draft.size?"Follow "+draft.size+" selected":"Show everyone";
}
let flights=[],fraction=0;
function play(){
  if(timer)return stop();
  if($("next").disabled)chooseDay(0);
  $("play").textContent="Ⅱ"; $("play").setAttribute("aria-label","Pause tour");
  let last=performance.now();
  function tick(now){
    fraction+=Math.min(100,now-last)*speed/1050;
    last=now;
    if(fraction>=1){
      fraction=0;
      chooseDay(+$("timeline").value+1);
      if($("next").disabled)return stop();
    }
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
      for(const move of flights)move(fraction);
    }
    timer=requestAnimationFrame(tick);
  }
  timer=requestAnimationFrame(tick);draw();
}
async function init(){
  const [atlas,places]=await Promise.all([read("atlas.json"),read("cities.json")]);
  if(window.CAD_PLANNER_ONLY)demo=await read("demo.json");
  cities=places;
  names=new Map(Object.keys(cities).map(k=>[cityKey(k),k]));
  for (const [index,features] of atlas.entries()) L.geoJSON(features,{
    interactive:false,style:{fillColor:index?"#f3f1e7":"#dce5de",fillOpacity:1,color:"#bbc9c4",weight:1}
  }).addTo(map);
  for(const [name,xy] of Object.entries({CANADA:[52,-103],MEXICO:[24,-103],TEXAS:[31,-100],CALIFORNIA:[37,-120],MONTANA:[47,-110],FLORIDA:[27,-81],KANSAS:[38,-99],OHIO:[40,-83],GEORGIA:[33,-83]}))
    L.marker(xy,{interactive:false,keyboard:false,icon:L.divIcon({className:"state",html:name,iconSize:[80,12]})}).addTo(map);
  map.on("moveend",()=>{if(start)draw();});
  $("circuit").onchange=()=>{chosen.clear();circuit().catch(failed);};
  $("year").onchange=()=>load().catch(failed);
  $("filter").onclick=()=>{
    stop();draft=new Set(chosen);$("search").value="";choices();$("chooser").showModal();$("search").focus();
  };
  $("search").oninput=choices;
  $("clear").onclick=()=>{draft.clear();choices();};
  $("all").onclick=()=>{draft=new Set(performers);choices();};
  $("apply").onclick=()=>{
    const date=iso(start+Number($("timeline").value)*DAY);
    chosen=draft.size===performers.length?new Set():new Set(draft);
    $("chooser").close();position(date);
  };
  $("speed").onclick=()=>{speed=speed === 4 ? 0.5 : speed * 2;$("speed").textContent=speed+"×";};
  $("play").onclick=play;
  $("timeline").oninput=()=>{fraction=0;stop();draw();};
  $("prev").onclick=()=>{stop();chooseDay(+$("timeline").value-1);};
  $("next").onclick=()=>{stop();chooseDay(+$("timeline").value+1);};
  $("fit").onclick=resetView;
  $("list").onclick=()=>details("Season stops",stops);
  document.querySelectorAll(".close").forEach(b=>b.onclick=()=>b.closest("dialog").close());
  await circuit();
}
function failed(){
  stop();data=[];performers=[];chosen.clear();position();markers.clearLayers();$("summary").textContent="Season unavailable. Choose another year or reload.";
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
if("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.())
  navigator.serviceWorker.register("./sw.js").catch(()=>{});
init().catch(()=>{$("summary").textContent="Map unavailable. Reconnect and reload to try again.";});
