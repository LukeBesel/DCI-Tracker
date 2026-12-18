"use strict";
const $ = id => document.getElementById(id);
if(window.Capacitor?.isNativePlatform?.() || location.protocol==="file:")$("exit").href="../index.html#/";
const query = new URLSearchParams(location.search);
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const iso = ms => new Date(ms).toISOString().slice(0,10);
const today = iso(Date.now()-new Date().getTimezoneOffset()*60000);
const DAY = 86400000;
const map = L.map("map",{zoomControl:false,minZoom:2,maxZoom:12,zoomSnap:.25,
  maxBounds:[[-80,-190],[85,190]]}).setView([39,-96],4);
map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
map.attributionControl.addAttribution("Census Bureau · Natural Earth");
const markers = L.layerGroup().addTo(map);
let announced=[], resultYears=new Set();
let cities,names,data=[],current=[],start=0,timer,version=0,demo,speed=2;
let chosen=new Set(),draft=new Set(),performers=[],sample=false;
let originAliases={},directory2027={};
let division="World Class",classes=new Map(),classYear="";
const included=row=>chosen.size?chosen.has(row.name):!division||row.unassigned||classes.get(row.name)===division;
// Count appearances so a crossover round does not change a corps' home division.
function classify(events){
 const counts=new Map();
 for(const event of events)for(const group of event.classes||[])for(const entry of group.results||[]){
  if(!entry.corps||!group.class)continue;
  const name=sample?entry.corps:CadMarks.canonical(entry.corps);
  if(!counts.has(name))counts.set(name,new Map());
  const tally=counts.get(name);
  tally.set(group.class,(tally.get(group.class)||0)+1);
 }
 return new Map(performers.map(name=>{
  const ranks=[...(counts.get(name)||[])].sort((a,b)=>b[1]-a[1]);
  const listed=!sample&&$("year").value==="2027"&&directory2027[originAliases[name]||name];
  return [name,listed==="All Age Class"?"All-Age":listed||ranks[0]?.[0]||"Unclassified"];
 }));
}
const palette=name=>[...name].reduce((v,c)=>(v*31+c.codePointAt(0))%360,7);
// The planner worker has its own scope. Save only the public snapshots
// actually used by this tour, including data obtained from GitHub Pages.
const savedInputs=new Set();
async function read(url){
  const path=url.replace(/^\.\.\//,"");
  if(!/^data\/(?:meta|upcoming|seasons\/\d{4})\.json$/.test(path))return readLocal(url);
  const valid=value=>path==="data/meta.json"?Array.isArray(value?.seasons):
    Array.isArray(value)&&value.every(e=>typeof e?.date==="string");
  let cache;
  try{cache=await caches.open("cad-tour-data-1");}catch{/* Storage may be disabled. */}
  const key=new URL(url,location.href).href;
  try{
    const local=()=>readLocal(url);
    let result=window.CadPublic?await CadPublic(path,local):await local();
    if(!valid(result))result=await local();
    if(!valid(result))throw Error("Invalid tour data");
    savedInputs.delete(path);
    if(cache)try{await cache.put(key,Response.json(result));}catch{/* Keep online playback available. */}
    return result;
  }catch(error){
    const saved=await cache?.match(key);
    if(!saved)throw error;
    const result=await saved.json();
    if(!valid(result))throw error;
    savedInputs.add(path);
    return result;
  }
}
const readLocal=async url=>{
  const r=await fetch(url);
  if(!r.ok) throw Error("Unavailable");
  return r.json();
};
function resetView() {
  const locations=[...stops,...[...tracks.values()].map(l=>l[0])].map(r=>r.xy).filter(Boolean);
  if(!locations.length){ map.setView([39,-97],3);return; }
  map.fitBounds(locations.length ? locations : [[26,-123],[49,-69]],{
    paddingTopLeft:[24,90],paddingBottomRight:[24,215],maxZoom:7,animate:false});
}
function stop() {
  cancelAnimationFrame(timer); timer=null;
  $("play").classList.remove("playing"); $("play").setAttribute("aria-label","Play tour");
}
function chooseDay(value) {
  fraction=0;
  $("timeline").value=value;
  draw();
}
function arrivalsSheet(head){
 const wasPlaying=!!timer;
 stop();
 const sheet=$("sheet"),list=$("details"),party=[...head.party];
 const day=iso(start+Number($("timeline").value)*DAY);
 const shows=[...new Set(party.map(m=>m.a.show))];
 list.innerHTML='<small>'+esc(head.a.location)+' · '+party.length+' corps</small><h2>'+esc(shows.join(" / "))+'</h2><p>'+esc(head.a.venue||"City estimate")+' · '+esc(head.a.date)+'</p>';
 let selected=false;
 for(const m of party.sort((a,b)=>a.name.localeCompare(b.name))){
  const row=document.createElement("button");
  row.type="button";row.className="stop rosterStop";
  const next=m.legs.find(r=>r.ms>m.a.ms);
  const miles=routeStats(m.legs,m.a.ms).miles;
  row.innerHTML=badge(m.name)+'<span><strong>'+esc(m.name)+'</strong><small>'+esc(classes.get(m.name)||"")+' · ~'+Math.round(miles).toLocaleString()+' mi</small><small>'+esc(next?"Next · "+next.location+" · "+next.date.slice(5):"Last listed stop")+'</small></span><span aria-hidden="true">›</span>';
  row.setAttribute("aria-label","Follow "+m.name+" on map");
  row.onclick=()=>{selected=true;sheet.close();chosen=new Set([m.name]);position(day);};
  list.append(row);
 }
 sheet.addEventListener("close",()=>{
  if(!selected&&wasPlaying&&!document.hidden&&head.el.isConnected)play();
 },{once:true});
 sheet.showModal();sheet.scrollTop=0;
}
function details(title,rows) {
  stop();
  $("details").innerHTML='<h2>'+esc(title)+'</h2>';
  for(const row of rows) {
    const block=document.createElement("div"); block.className="stop";
    block.innerHTML='<strong>'+esc(row.name)+'</strong><br>'+esc(row.venue||row.location||"Location unavailable")+
      '<small>'+esc(row.date)+" · "+esc(row.note||"Tour stop")+'</small>';
    if((row.practice&&/^https:\/\//.test(row.url))||/^https:\/\/(www\.dci\.org|marching\.musicforall\.org|bostoncrusaders\.org|bluecoats\.com|www\.bluestars\.org)\//.test(row.url)){
      const link=document.createElement("a");link.href=row.url;link.target="_blank";link.rel="noopener";
      link.textContent=row.practice?"Start source ↗":"Official show ↗";block.append(link);
    }
    if(row.xy) {
      const focus=document.createElement("button"); focus.textContent="Show on map";
      focus.onclick=()=>{
        $("sheet").close();
        chooseDay(((row.ms||Date.parse(row.date))-start)/DAY);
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
  for(const [name,legs] of tracks){
    const camp=practice[$("year").value]?.[originAliases[name]||name];
    if(camp&&cities[camp[0]])legs.unshift({name,show:camp[1],practice:true,estimated:/estimat/i.test(camp[1]),url:camp[2],date:"Preseason",location:camp[0],xy:cities[camp[0]],note:camp[1]+" · Departure timing estimated"});
    for(const r of legs)r.ms=r.practice?Date.parse(legs[1].date)-2*DAY:Date.parse(r.date);
  }
  stops=[...byShow.values()];
  for(const r of stops)r.note=(r.venue?"Venue":"City estimate")+(r.xy?" · ":" unavailable · ")+r.cast.join(", ");
}
function badge(name){
  const img=sample?null:CadMarks.url(name,"DCI");
  // A neutral musical symbol remains if an image is unavailable.
  return '<b aria-hidden="true" style="--team:hsl('+palette(name)+' 54% 30%)">'+
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="white"><path d="M9 5l12-3v14a4 3 0 1 1-2-2.6V7L11 9v9a4 3 0 1 1-2-2.6Z"/></svg>'+
    (img?'<img alt="" src="'+esc(img)+'" onerror="this.remove()">':"")+'</b>';
}
let movers=[],practice={},extras=[],fraction=0;
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
function prepareMap(){
 markers.clearLayers();movers=[];
 const spots=new Map();
 for(const r of stops)if(r.xy){
  const k=String(r.xy);if(!spots.has(k))spots.set(k,[]);spots.get(k).push(r);
 }
 for(const rows of spots.values()){
  const dot=L.circleMarker(rows[0].xy,{radius:5,color:"white",weight:1.6,fillColor:"#248560",fillOpacity:1})
    .bindTooltip(rows.map(r=>esc(r.date+" · "+r.show)).join("<br>"))
    .on("click",()=>details(rows[0].location||"Tour stops",rows)).addTo(markers);
  for(const r of rows)r.dot=dot;
 }
 for(const [name,legs] of [...tracks].sort(([a],[b])=>a.localeCompare(b))){
  const color="hsl("+palette(name)+" 52% 36%)";
  if(chosen.size){
   L.polyline(legs.map(l=>l.xy),{color,weight:2,dashArray:"5 6",opacity:.53,interactive:false}).addTo(markers);
   if(legs[0].practice)L.circleMarker(legs[0].xy,{radius:7,weight:3,color:"#fff",fillColor:"#ac5624",fillOpacity:1})
    .bindTooltip(esc(legs[0].show+" · "+legs[0].location)).on("click",()=>details("Tour start",[legs[0]])).addTo(markers);
  }
  const icon=L.divIcon({className:"tour-marker",html:'<div class="pin">'+badge(name)+'</div>',iconSize:[1,1],iconAnchor:[0,0]});
  const marker=L.marker(legs[0].xy,{icon,title:name,alt:name,keyboard:true}).addTo(markers);
  const el=marker.getElement(),pin=el.firstChild;
  el.setAttribute("aria-label",name);
  const line=document.createElement("i");line.className="leader";el.prepend(line);
  const trail=chosen.size?L.polyline([],{color,weight:3,interactive:false}).addTo(markers):null;
  const mover={name,legs,marker,el,pin,line,trail,dx:0,dy:0};
  marker.on("click",()=>mover.party
    ?arrivalsSheet(mover)
    :details(name,legs));
  el.addEventListener("keydown",event=>{
   if(mover.party&&["Enter"," "].includes(event.key)){event.preventDefault();event.stopPropagation();arrivalsSheet(mover);}
  });
  movers.push(mover);
 }
 projectRoutes();
}
let badgeSize=18;
function projectRoutes(){
 const width=map.getSize().x;
 const few=movers.length<=5;
 const base=few?30:width<600?16:width<1000?19:22;
 badgeSize=Math.min(36,base+Math.max(0,Math.round((map.getZoom()-(width<600?3:4))*4)));
 $("map").style.setProperty("--badge",badgeSize+"px");
 const point=xy=>map.project(xy).subtract(map.getPixelOrigin());
 for(const m of movers){
  // Anchor each marker once. Interpolate in layer pixels so Leaflet's
  // integer rounding and daily DOM changes never interrupt the animation.
  m.anchor=map.latLngToLayerPoint(m.legs[0].xy);
  for(const r of m.legs)r.p=point(r.xy);
 }
}
// Hold the arrival briefly, then split the individual markers before travel.
// Key by actual venue, never by the screen distance between different stops.
const arrivalHold=0.38*DAY;
// Keep the playback clock on the show date until every venue has received
// its line. Separate venues can receive corps concurrently.
let arrivals=[];
function showParty(head,members){
 const extra=members.length-1;
 head.party=extra?members:null;
 head.pin.classList.toggle("stack",!!extra);
 if(extra){
  if(!head.count){
   head.count=document.createElement("strong");head.count.className="extra";
   head.pin.append(head.count);
   head.count.addEventListener("click",e=>{e.stopPropagation();if(head.party)arrivalsSheet(head);});
  }
  head.count.textContent="+"+extra;
  head.el.title="View "+members.length+" corps · "+head.a.location;
  head.el.style.zIndex=1600;
 }else if(head.count){head.count.remove();head.count=null;}
 head.el.setAttribute("aria-label",head.el.title);
}
function groupArrivals(time,queue=false){
 arrivals=[];
 const groups=new Map();
 for(const m of movers){
  const {a,b}=m;
  const parked=a&&!a.practice&&time>=a.ms&&(!b||time<=a.ms+arrivalHold||String(a.xy)===String(b.xy));
  const key=parked?JSON.stringify([a.xy,a.venue||a.location,a.venue?"":a.show]):m;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(m);
 }
 const visible=[];
 for(const members of groups.values()){
  // Preserve the visible anchor when a second wave arrives or a group splits.
  for(const m of members){m.line.hidden=false;if(!queue)m.labelGap=0;}
  const visibleHere=members.filter(m=>!m.el.hidden);
  const head=visibleHere.find(m=>m.party)||
   visibleHere.sort((a,b)=>Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy))[0]||members[0];
  const labeled=members.find(m=>m.label);
  if(labeled&&labeled!==head){
   head.label=labeled.label;head.el.append(head.label);labeled.label=null;
  }
  const inside=[head],waiting=[];
  for(const m of members){
   const entering=m!==head&&queue&&!m.el.hidden;
   if(entering){
    waiting.push(m);
    showParty(m,[m]);
   }else if(m!==head){
    inside.push(m);
   }
   m.el.hidden=m!==head&&!entering;
   if(!m.el.hidden)visible.push(m);
   else m.party=null;
  }
  showParty(head,inside);
  if(waiting.length){
   const distance=m=>Math.hypot(m.dx-head.dx-badgeSize/2-15,m.dy-head.dy);
   for(const m of members)m.line.hidden=true;
   head.labelGap=Math.max(...waiting.map(m=>m.dy-head.dy),0);
   waiting.sort((a,b)=>distance(a)-distance(b));
   arrivals.push({head,inside,waiting,elapsed:0});
  }
 }
 return visible;
}
function advanceArrivals(dt){
 for(const line of arrivals){
  const {head,waiting,inside}=line;
  const m=waiting[0];
  line.elapsed+=dt;
  const t=Math.min(1,line.elapsed/Math.max(105,170/Math.sqrt(speed)));
  const ease=t*t*(3-2*t);
  // Only this logo moves. Keep the other waiting logos at their last
  // separated screen offsets so they never jump when a neighbor leaves.
  const target=head.dx+(head.count?badgeSize/2+15:0);
  const dx=m.dx+(target-m.dx)*ease,dy=m.dy+(head.dy-m.dy)*ease;
  place(m,dx,dy,1-.65*ease);
  m.el.style.zIndex=1700;
  m.pin.style.opacity=String(1-ease*ease);
  if(t===1){
   m.el.hidden=true;m.pin.style.opacity="";
   inside.push(waiting.shift());line.elapsed=0;
   showParty(head,inside);
   if(!waiting.length)head.line.hidden=false;
   visibleMovers=visibleMovers.filter(other=>other!==m);
  }
 }
 arrivals=arrivals.filter(line=>line.waiting.length);
}
function place(m,dx,dy,scale=1){
 const x=m.x-m.anchor.x,y=m.y-m.anchor.y;
 m.pin.style.transform="translate3d("+(x+dx)+"px,"+(y+dy)+"px,0) translate(-50%,-50%) scale("+scale+")";
 const len=Math.hypot(dx,dy);
 m.line.style.width=(len>badgeSize/2+1?len:0)+"px";
 m.line.style.transform="translate("+x+"px,"+y+"px) rotate("+Math.atan2(dy,dx)+"rad)";
 if(m.label)m.label.style.transform="translate("+(x+dx)+"px,"+(y+dy+badgeSize/2+4+(m.labelGap||0))+"px) translateX(-50%)";
}
let visibleMovers=[],departed=false;
function animateMap(time,dt=0){
 const afterHold=time>start+Number($("timeline").value)*DAY+arrivalHold;
 if(!arrivals.length&&(!dt||afterHold!==departed)){
  // Departures emerge at the visible stack, including its collision offset.
  if(dt)for(const head of visibleMovers)for(const m of head.party||[]){
   m.dx=head.dx+(m===head?0:badgeSize/2+15);m.dy=head.dy;
  }
  visibleMovers=groupArrivals(time);
  departed=afterHold;
 }
 const radius=badgeSize/2+1;
 for(const m of movers){
  const a=m.a,b=m.b;
  if(!a)continue;
  const leave=a.ms+(a.practice?0:arrivalHold);
  const t=b?Math.max(0,Math.min(1,(time-leave)/Math.max(1,b.ms-leave))):0;
  const smooth=t*t*(3-2*t);
  m.x=b?a.p.x+(b.p.x-a.p.x)*smooth:a.p.x;
  m.y=b?a.p.y+(b.p.y-a.p.y)*smooth:a.p.y;
  m.rx=m.dx*.96;m.ry=m.dy*.96;
  if(m.trail&&b){
   const xy=map.unproject(L.point(m.x,m.y).add(map.getPixelOrigin()));
   m.trail.setLatLngs([...m.completed,xy]);
  }
 }
 if(arrivals.length){
  for(const m of visibleMovers)place(m,m.dx,m.dy);
  advanceArrivals(0);
  return;
 }
 // Relax touching badges in place. Preserve their separation between days,
 // never re-sort positions or fit the camera while playing.
 for(let pass=0;pass<(dt?3:48);pass++){
  for(let i=0;i<visibleMovers.length;i++){
   const m=visibleMovers[i];
   for(let j=0;j<i;j++){
    const n=visibleMovers[j];
    let x=m.x+m.rx-n.x-n.rx,y=m.y+m.ry-n.y-n.ry;
    const clearance=radius*2+(m.party?10:0)+(n.party?10:0);
    if(Math.abs(x)>clearance||Math.abs(y)>clearance)continue;
    if(Math.abs(x)+Math.abs(y)<.001){x=Math.cos(i*2.4);y=Math.sin(i*2.4);}
    const d=Math.hypot(x,y);
    if(d>=clearance)continue;
    const k=(clearance-d)*.49/d;
    m.rx+=x*k;m.ry+=y*k;n.rx-=x*k;n.ry-=y*k;
   }
  }
 }
 const blend=dt?1-Math.exp(-dt/85):1;
 for(const m of visibleMovers){
  if(m.labelGap)m.labelGap*=1-blend;
  m.dx+=(m.rx-m.dx)*blend;m.dy+=(m.ry-m.dy)*blend;
  place(m,m.dx,m.dy);
 }
}
function draw(continuous=false){
 if(!continuous){
  arrivals=[];
  for(const m of movers)m.pin.style.opacity="";
 }
 const time=start+Number($("timeline").value)*DAY,date=iso(time);
 $("day").textContent=new Date(time).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});
 const now=stops.filter(r=>r.date===date),next=stops.find(r=>r.date>date);
 const labels=new Set();
 let traveling=0;
 for(const r of stops)if(r.dot)r.dot.setStyle({fillColor:"#248560"});
 for(const r of now)if(r.dot)r.dot.setStyle({fillColor:"#da7129"});
 for(const m of movers){
  const i=m.legs.findIndex(r=>r.ms>time);
  m.a=i<0?m.legs.at(-1):m.legs[Math.max(0,i-1)];
  m.b=i>0?m.legs[i]:null;
  const here=m.a.date===date&&!m.a.practice;
  const moving=!here&&m.b&&String(m.a.xy)!==String(m.b.xy);
  if(moving)traveling++;
  m.pin.className="pin "+(here?"show":moving?"travel":i===0?"first":"last");
  m.el.style.zIndex=here?900:moving?500:200;
  m.el.title=m.name+" · "+(moving?"Next · "+m.b.show+" · "+m.b.date:m.a.show+" · "+m.a.location);
  if(m.trail){
   m.completed=m.legs.filter(r=>r.ms<=time).map(r=>r.xy);
   m.trail.setLatLngs(m.completed);
  }
  if(here&&!labels.has(m.a.location)){
   labels.add(m.a.location);
   if(!m.label){m.label=document.createElement("span");m.label.className="cityLabel";m.el.append(m.label);}
   m.el.style.zIndex=1500;m.label.textContent=m.a.location||m.a.show;
  }else if(m.label){m.label.remove();m.label=null;}
 }
 $("route").hidden=!stops.length;
 $("route").textContent=now.length?now[0].show+(now.length>1?" +"+(now.length-1):"")+" →":next?"Next · "+next.show+" · "+next.date.slice(5)+" →":"Season itinerary →";
 $("route").onclick=()=>details(now.length?"On this date":"Season stops",now.length?now:stops);
 const count=data.filter(r=>included(r)&&r.date===date&&!r.unassigned).length;
 $("summary").textContent=!count&&now.some(r=>r.unassigned)?"Lineup pending · "+traveling+" in transit":count+(now.some(r=>r.scheduled)?" scheduled":" performing")+" · "+traveling+" estimated in transit";
 const venues=stops.filter(r=>r.venue).length,centers=stops.filter(r=>r.xy&&!r.venue).length;
 $("note").textContent=[savedInputs.size&&"Saved data",venues&&venues+" venues",centers&&centers+" city centers",stops.length-venues-centers&&(stops.length-venues-centers)+" unplaced","Travel estimated"].filter(Boolean).join(" · ");
 $("prev").disabled=+$("timeline").value===0;
 $("next").disabled=+$("timeline").value===+$("timeline").max;
 $("timeline").disabled=$("play").disabled=+$("timeline").max===0;
 $("list").disabled=!stops.length;
 if(!stops.length){$("summary").textContent="No published appearances for this selection.";$("note").textContent="Choose another season.";}
 if(stops.length&&$("play").disabled)$("summary").textContent="One tour date · Select more corps to play";
 renderInsights(time,date);
 if(!continuous||reduce.matches)animateMap(time+fraction*DAY);
 else {visibleMovers=groupArrivals(time,true);departed=false;}
}
function position(preferred) {
  stop();
  indexTour();
  const chosenRows=data.filter(included);
  $("filter").textContent=!performers.length?"Lineups pending":chosen.size===1?[...chosen][0]:chosen.size?chosen.size+" selected":division||"All corps";
  start=Math.min(Date.parse(chosenRows[0]?.date||today),...[...tracks.values()].map(a=>a[0].ms));
  const end=Date.parse(chosenRows.at(-1)?.date||today);
  $("timeline").max=(end-start)/DAY;
  const wanted=Date.parse(preferred||today);
  resetView();
  prepareMap();
  chooseDay(wanted>=start&&wanted<=end?(wanted-start)/DAY:0);
}
function cityKey(city) {
  return (city||"").trim().toLowerCase().replace(/\s*,\s*/,", ");
}
async function load(preferred) {
  stop();
  const stamp=++version;
  const year=$("year").value;
  $("play").disabled=$("timeline").disabled=true;
  $("retry").hidden=true;
  const shows=sample?demo[year]:resultYears.has(year)?await read("../data/seasons/"+year+".json"):[];
  const fallback=!sample&&!shows.length&&[...resultYears].filter(y=>y<year).sort().at(-1);
  const reference=fallback?await read("../data/seasons/"+fallback+".json").catch(()=>[]):shows;
  if(stamp!==version)return;
  classYear=fallback||year;
  data=appearances(year,shows,sample?[]:announced,city=>cities[names.get(cityKey(city))]);
  if(!sample)for(const row of data)row.name=CadMarks.canonical(row.name);
  performers=[...new Set(data.filter(r=>!r.unassigned).map(r=>r.name))].sort();
  classes=classify(reference);
  if(![...classes.values()].includes(division))division="";
  $("filter").disabled=!performers.length;
  chosen=new Set([...chosen].filter(n=>performers.includes(n)));
  position(preferred);
}
async function seasons(){
  $("year").replaceChildren();
  sample=!!window.CAD_PLANNER_ONLY;
  $("demo").hidden=!sample;
  let years;
  if(sample)years=new Set(Object.keys(demo));
  else{
    const [meta,schedule]=await Promise.all([
      read("../data/meta.json").catch(()=>({seasons:[]})),
      read("../data/upcoming.json").catch(()=>[])]);
    announced=schedule.filter(e=>e.date>=today);
    for(const e of extras.filter(e=>e.date>=today)){
      const match=announced.find(r=>r.date===e.date&&r.location===e.location);
      if(match)match.lineup=[...new Set([...(match.lineup||[]),...e.lineup])];
      else announced.push({...e});
    }
    resultYears=new Set(meta.seasons.filter(s=>s.events&&/^\d{4}$/.test(s.year)).map(s=>String(s.year)));
    years=new Set([...resultYears,...announced.map(e=>e.date.slice(0,4))]);
  }
  if(!years.size)throw Error("No seasons");
  for(const y of [...years].sort().reverse()) $("year").add(new Option(y,y));
  const requested=query.get("year");
  if(years.has(requested))$("year").value=requested;
  await load(query.get("date"));
}
function divisionButtons(){
 const panel=$("divisions");
 panel.replaceChildren();
 const available=new Set(classes.values());
 const order=["World Class","Open Class","All-Age"];
 for(const value of ["",...new Set([...order.filter(c=>available.has(c)),...available])]){
  const btn=document.createElement("button");
  btn.textContent=value||"All corps";
  btn.setAttribute("aria-pressed",String(!draft.size&&value===division));
  btn.onclick=()=>{
   division=value;chosen.clear();
   $("chooser").close();position(iso(start+Number($("timeline").value)*DAY));
  };
  panel.append(btn);
 }
 $("classNote").textContent=!sample&&$("year").value==="2027"?"DCI directory · latest results for unlisted corps":classYear!==$("year").value?"Divisions based on "+classYear+" results":"";
}
function choices(){
  const term=$("search").value.trim().toLowerCase();
  $("choices").replaceChildren();
  for(const name of performers.filter(n=>n.toLowerCase().includes(term))){
    const label=document.createElement("label"),box=document.createElement("input");
    box.type="checkbox"; box.checked=draft.has(name);
    box.onchange=()=>{if(box.checked)draft.add(name);else draft.delete(name);divisionButtons();updateApply();};
    label.append(box); label.insertAdjacentHTML("beforeend",badge(name)); label.append(name); $("choices").append(label);
  }
  if(!$("choices").childElementCount)$("choices").textContent="No matches";
  updateApply();
}
function updateApply(){
  $("apply").disabled=!draft.size;
  $("apply").textContent=draft.size?"Show "+draft.size+" selected":"Select individual corps";
}
function play(){
  if(timer)return stop();
  if($("play").disabled)return;
  if($("next").disabled&&!arrivals.length)chooseDay(0);
  $("play").classList.add("playing");$("play").setAttribute("aria-label","Pause tour");
  let last=performance.now();
  function tick(now){
    const dt=Math.max(1,Math.min(70,now-last));last=now;
    if(arrivals.length){
      advanceArrivals(dt);
      if(!arrivals.length&&$("next").disabled){stop();return;}
      timer=requestAnimationFrame(tick);
      return;
    }
    fraction+=dt*speed/1480;
    if(fraction>=1){
      fraction=0;
      $("timeline").value=+$("timeline").value+1;
      draw(true);
      if($("next").disabled&&!arrivals.length){
       if(!reduce.matches)animateMap(start+(+$("timeline").value)*DAY,dt);
       stop();return;
      }
    }
    if(!reduce.matches)animateMap(start+(+$("timeline").value+fraction)*DAY,dt);
    timer=requestAnimationFrame(tick);
  }
  timer=requestAnimationFrame(tick);
}
async function init(){
  const [atlas,places]=await Promise.all([read("atlas.json"),read("cities.json")]);
  if(window.CAD_PLANNER_ONLY)demo=await read("demo.json");
  const info=await read("practice.json").catch(()=>({train:{},extra:[]}));
  practice=info.train;extras=info.extra;
  cities=Object.assign(places,info.centers||{});
  originAliases=info.aliases||{};directory2027=info.directory2027||{};
  names=new Map(Object.keys(cities).map(k=>[cityKey(k),k]));
  for (const [index,features] of atlas.entries()) L.geoJSON(features,{
    interactive:false,style:feature=>({fillColor:index?["#c6dfb7","#cce5bf","#c3dfb5","#d6e9c6"][palette(feature.properties?.name||"")%4]:"#a9cfae",fillOpacity:1,color:"#f6fbee",weight:1.1})
  }).addTo(map);
  for(const [name,xy] of Object.entries({CANADA:[52,-103],MEXICO:[24,-103],TEXAS:[31,-100],CALIFORNIA:[37,-120],MONTANA:[47,-110],FLORIDA:[27,-81],KANSAS:[38,-99],OHIO:[40,-83],GEORGIA:[33,-83]}))
    L.marker(xy,{interactive:false,keyboard:false,icon:L.divIcon({className:"state",html:name,iconSize:[80,12]})}).addTo(map);
  map.on("moveend",()=>{if(start&&movers.length){projectRoutes();animateMap(start+(+$("timeline").value+fraction)*DAY);}});
  $("statsToggle").onclick=()=>{const open=$("insights").classList.toggle("open");$("statsToggle").setAttribute("aria-expanded",String(open));};
  $("insightClose").onclick=()=>{$("insights").classList.remove("open");$("statsToggle").setAttribute("aria-expanded","false");};
  $("year").onchange=()=>load().catch(failed);
  $("filter").onclick=()=>{
    stop();draft=new Set(chosen);$("search").value="";divisionButtons();choices();$("chooser").showModal();
  };
  $("search").oninput=choices;
  $("clear").onclick=()=>{draft.clear();divisionButtons();choices();};

  $("apply").onclick=()=>{
    const date=iso(start+Number($("timeline").value)*DAY);
    chosen=new Set(draft);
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
  await seasons();
}
function failed(){
  stop();data=[];performers=[];chosen.clear();position();markers.clearLayers();
  $("summary").textContent="Tour unavailable. Check your connection.";
  $("retry").hidden=false;
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
if("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.())
  navigator.serviceWorker.register("./sw.js").catch(()=>{});
$("retry").onclick=()=>location.reload();
init().catch(failed);
