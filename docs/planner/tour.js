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
let announced=[], resultYears=new Set();
let cities,names,data=[],current=[],start=0,timer,version=0,demo,speed=1;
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
    paddingTopLeft:[68,155],paddingBottomRight:[68,240],maxZoom:7,animate:false});
}
function stop() {
  cancelAnimationFrame(timer); timer=null;
  $("play").textContent="►"; $("play").setAttribute("aria-label","Play tour");
}
function chooseDay(value) {
  $("timeline").value=value;
  draw();
}
function details(title,rows) {
  stop();
  $("details").innerHTML='<h2>'+esc(title)+'</h2>';
  for(const row of rows) {
    const block=document.createElement("div"); block.className="stop";
    block.innerHTML='<strong>'+esc(row.name)+'</strong><br>'+esc(row.location||"Location unavailable")+
      '<small>'+esc(row.date)+" · "+esc(row.note||"Tour stop")+'</small>';
    if(row.xy) {
      const focus=document.createElement("button"); focus.textContent="Show on map";
      focus.onclick=()=>{
        $("sheet").close();
        chooseDay((Date.parse(row.date)-start)/DAY);
        map.setView(row.xy,6);
      };
      block.append(focus);
    }
    $("details").append(block);
  }
  $("sheet").showModal();
}
function draw() {
  markers.clearLayers();
  const time=start+Number($("timeline").value)*DAY;
  const date=iso(time);
  $("day").textContent=new Date(time).toLocaleDateString("en-US",{month:"long",day:"numeric",year:"numeric",timeZone:"UTC"});
  const performing=new Set(), groups=new Map(), last=new Map(), next=new Map();
  current=[];
  const group=(row,moving)=>{
    current.push(row);
    if(!row.xy) return;
    const key=(moving?"travel":"show")+row.xy.join(",");
    if(!groups.has(key)) groups.set(key,{moving,rows:[]});
    groups.get(key).rows.push(row);
  };
  for(const row of data) {
    if(!included(row))continue;
    if(row.date===date) {performing.add(row.name);group(row,false);last.set(row.name,row);}
    if(row.date<date) last.set(row.name,row);
    if(row.date>date&&!next.has(row.name)) next.set(row.name,row);
  }
  let traveling=0;
  for(const [name,a] of last) {
    const b=next.get(name);
    if(performing.has(name)||!a.xy||!b?.xy||String(a.xy)===String(b.xy)) continue;
    const gap=Date.parse(b.date)-Date.parse(a.date);
    if(gap>7*DAY) continue;
    const t=(time-Date.parse(a.date))/gap;
    const xy=a.xy.map((n,i)=>n+(b.xy[i]-n)*t);
    traveling++;
    group({name,date,location:a.location+" → "+b.location,xy,note:"Estimated between stops. No GPS tracking."},true);
    L.polyline([a.xy,b.xy],{color:"#386f83",weight:1.5,dashArray:"4 5",opacity:.55,interactive:false}).addTo(markers);
  }
  // Offset crowded labels in screen space. Keep a leader to the true point.
  const occupied=[];
  for(const {moving,rows} of groups.values()){
    const first=rows[0], title=first.location+" · "+rows.map(r=>r.name).join(", ");
    const badges=rows.slice(0,3).map(r=>{
      const circuit=$("circuit").value;
      const code=CadMarks.code(r.name,circuit);
      const color=palette(r.name);
      const image=sample?null:CadMarks.url(r.name,circuit);
      return '<b style="--team:hsl('+color+' 54% 30%)">'+esc(code)+
        (image?'<img alt="" src="'+esc(image)+'" onerror="this.remove()">':"")+'</b>';
    }).join("");
    const html='<div class="pin '+(moving?"moving":"")+'">'+badges+(rows.length>3?'<b>+'+(rows.length-3)+'</b>':"")+
      (moving?"":'<span>'+esc(first.location.slice(0,26))+'</span>')+'</div>';
    const origin=map.latLngToContainerPoint(first.xy);
    const w=moving?Math.min(4,rows.length)*26+6:114,h=moving?34:55;
    const size=map.getSize();
    let best=Infinity,offset=L.point(0,0);
    for(let y=-3;y<=3;y++)for(let x=-2;x<=2;x++){
      const dx=x*32,dy=y*30,cx=origin.x+dx,cy=origin.y+dy;
      let cost=dx*dx+dy*dy;
      if(cx<w/2||cx>size.x-w/2||cy<128||cy>size.y-213) cost+=40000;
      for(const r of occupied) if(Math.abs(r.x-cx)<(w+r.w)/2&&Math.abs(r.y-cy)<(h+r.h)/2) cost+=80000;
      if(cost<best){best=cost;offset=L.point(dx,dy);}
    }
    const target=origin.add(offset);
    occupied.push({x:target.x,y:target.y,w,h});
    if(offset.x||offset.y){
      L.polyline([first.xy,map.containerPointToLatLng(target)],{weight:1.5,color:"#344b63",interactive:false}).addTo(markers);
      L.circleMarker(first.xy,{radius:3,stroke:false,fillOpacity:1,fillColor:"#16233d",interactive:false}).addTo(markers);
    }
    const icon=L.divIcon({html,className:"tour-marker",iconSize:[1,1],iconAnchor:[-offset.x,-offset.y]});
    L.marker(first.xy,{icon,title,alt:title,zIndexOffset:moving?0:500,riseOnHover:true})
      .on("click",()=>details(moving?"Estimated travel":first.location,rows)).addTo(markers);
  }
  const itinerary=data.filter(included);
  if(chosen.size){
    for(const name of chosen){
      const legs=itinerary.filter(r=>r.name===name);
      for(let i=1;i<legs.length;i++){
        const a=legs[i-1],b=legs[i];
        if(a.xy&&b.xy)L.polyline([a.xy,b.xy],{color:"hsl("+palette(name)+" 58% 35%)",weight:3,
          dashArray:b.date>date?"5 6":null,opacity:.72,interactive:false}).addTo(markers);
      }
    }
  }
  const upcoming=itinerary.find(r=>r.date>date);
  $("route").hidden=!chosen.size;
  $("route").textContent=upcoming?"Next · "+(upcoming.location||"TBA")+" · "+upcoming.date.slice(5)+" →":"View full itinerary →";
  $("route").onclick=()=>details("Tour itinerary",itinerary);
  const missing=current.filter(r=>!r.xy).length;
  $("summary").textContent=performing.size+(current.some(r=>r.scheduled)?" scheduled":" performing")+" · "+traveling+" estimated in transit";
  $("note").textContent=(missing?missing+" without coordinates. ":"")+"City centers · Travel is estimated, never GPS.";
  flights=[];
  for(const [name,a] of last){
    const b=next.get(name);
    if(!a.xy||!b?.xy||String(a.xy)===String(b.xy))continue;
    const gap=Date.parse(b.date)-Date.parse(a.date);
    if(gap<=0||gap>7*DAY)continue;
    flights.push({name,a,b,gap,time});
  }
  $("prev").disabled=+$("timeline").value===0;
  $("next").disabled=$("timeline").value===$("timeline").max;
  $("play").disabled=+$("timeline").max===0;
  $("list").disabled=!data.length;
  if(!data.length){
    $("summary").textContent="No published appearances for this selection.";
    $("note").textContent="Choose a different season or circuit.";
  }
}
function position(preferred) {
  stop();
  const chosenRows=data.filter(included);
  $("filter").textContent=chosen.size===1?[...chosen][0]:chosen.size?chosen.size+" selected":"All performers";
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
  const shows=sample?demo[year]:resultYears.has(year)?await read("../data/"+(wgi?"wgi/":"")+"seasons/"+year+".json"):[];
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
  performers=[...new Set(data.map(r=>r.name))].sort();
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
  else if(c!=="BOA"){
    const [meta,schedule]=await Promise.all([
      read(c==="DCI"?"../data/meta.json":"../data/wgi/meta.json"),
      c==="DCI"?read("../data/upcoming.json").catch(()=>[]):[]]);
    if(stamp!==version)return;
    announced=schedule.filter(e=>e.date>=today&&e.lineup?.length);
    resultYears=new Set(meta.seasons.filter(s=>s.events&&/^\d{4}$/.test(s.year)).map(s=>String(s.year)));
    years=new Set([...resultYears,...announced.map(e=>e.date.slice(0,4))]);
  }
  $("year").disabled=$("filter").disabled=!years.size;
  $("demo").hidden=!sample&&c==="DCI";
  $("demo").textContent=sample?"FICTIONAL TOUR · PREVIEW":c==="BOA"?"BOA schedule unavailable":"WGI · Use the list for shows without locations";
  for(const y of [...years].sort().reverse()) $("year").add(new Option(y,y));
  const requested=query.get("year");
  if(years.has(requested))$("year").value=requested;
  await load(query.get("date"));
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
let flights=[];
function play(){
  if(timer)return stop();
  if($("next").disabled)chooseDay(0);
  $("play").textContent="Ⅱ"; $("play").setAttribute("aria-label","Pause tour");
  let last=performance.now(),fraction=0;
  function tick(now){
    fraction+=Math.min(100,now-last)*speed/1050;
    last=now;
    if(fraction>=1){
      fraction-=1;
      chooseDay(+$("timeline").value+1);
      if($("next").disabled)return stop();
    }
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
      for(const f of flights){
        const t=(f.time+fraction*DAY-Date.parse(f.a.date))/f.gap;
        const xy=f.a.xy.map((v,i)=>v+(f.b.xy[i]-v)*t);
        if(!f.dot){
          const color="hsl("+palette(f.name)+" 65% 35%)";
          f.line=L.polyline([f.a.xy,xy],{color,weight:3,opacity:.7,interactive:false}).addTo(markers);
          f.dot=L.circleMarker(xy,{radius:6,weight:2,color:"white",fillColor:color,fillOpacity:1,interactive:false}).addTo(markers);
        }
        f.dot.setLatLng(xy);f.line.setLatLngs([f.a.xy,xy]);
      }
    }
    timer=requestAnimationFrame(tick);
  }
  timer=requestAnimationFrame(tick);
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
  $("timeline").oninput=()=>{stop();draw();};
  $("prev").onclick=()=>{stop();chooseDay(+$("timeline").value-1);};
  $("next").onclick=()=>{stop();chooseDay(+$("timeline").value+1);};
  $("fit").onclick=resetView;
  $("list").onclick=()=>details(current.length?"On this date":"Tour stops",current.length?current:data.filter(included));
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
