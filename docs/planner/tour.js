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
let cities, names, data=[], current=[], start=0, timer, point, version=0, archiveError=false;
const storageKey="cadence-personal-stops-v1";
const stops=()=>JSON.parse(localStorage.getItem(storageKey)||"[]");
const personal=()=>stops().filter(x=>x.circuit===$("circuit").value);
const read=async url=>{
  const r=await fetch(url);
  if(!r.ok) throw Error("Unavailable");
  return r.json();
};
function resetView() {
  const locations=current.map(x=>x.xy).filter(Boolean);
  map.fitBounds(locations.length ? locations : [[26,-123],[49,-69]],{
    paddingTopLeft:[68,155],paddingBottomRight:[68,240],maxZoom:7,animate:false});
}
function stop() {
  clearInterval(timer); timer=null;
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
      '<small>'+esc(row.date)+" · "+esc(row.note||"Personal stop")+'</small>';
    if(row.xy) {
      const focus=document.createElement("button"); focus.textContent="Show on map";
      focus.onclick=()=>{
        $("sheet").close();
        chooseDay((Date.parse(row.date)-start)/DAY);
        map.setView(row.xy,6);
      };
      block.append(focus);
    }
    if(row.id) {
      const remove=document.createElement("button"); remove.textContent="Delete stop";
      remove.onclick=()=>{
        if(!confirm("Delete this saved stop?")) return;
        localStorage.setItem(storageKey,JSON.stringify(stops().filter(s=>s.id!==row.id)));
        $("sheet").close(); load();
      };
      block.append(remove);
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
    if($("filter").value && row.name!==$("filter").value) continue;
    if(row.date===date) {performing.add(row.name);group(row,false);}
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
    const badges=rows.slice(0,3).map(r=>'<b>'+esc(r.name.replace(/^The /i,"").split(/\s+/).map(x=>x[0]).join("").slice(0,3).toUpperCase())+'</b>').join("");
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
  const archive=$("year").value!=="mine";
  const missing=current.filter(r=>!r.xy).length;
  $("summary").textContent=data.length ? performing.size+(archive?" performing":performing.size===1?" group planned":" groups planned")+" · "+traveling+" estimated in transit" : "Build your free tour map";
  $("note").textContent=archiveError?"Archive unavailable. Showing personal stops only.":!data.length?
    "Add a stop or tap the map. Personal plans stay on this device. No official feed loaded.":
    (missing?missing+" entries without coordinates. ":"")+(archive?"City centers. ":"Personal stops. ")+"Dashed routes are estimates, never live locations.";
  $("prev").disabled=+$("timeline").value===0;
  $("next").disabled=$("timeline").value===$("timeline").max;
  $("play").disabled=+$("timeline").max===0;
  $("list").disabled=!data.length;
}
function position(preferred) {
  stop();
  const chosen=data.filter(r=>!$("filter").value||r.name===$("filter").value);
  start=Date.parse(chosen[0]?.date||today);
  const end=Date.parse(chosen.at(-1)?.date||today);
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
  let rows=personal();
  if(year!=="mine"){
    try{
      const shows=await read("../data/seasons/"+year+".json");
      rows=[];
      for(const show of shows){
        if(!show.date||!show.date.startsWith(year+"-")||!Number.isFinite(Date.parse(show.date))) continue;
        const xy=cities[names.get(cityKey(show.location))];
        const unique=new Set();
        for(const cls of show.classes||[]) for(const r of cls.results||[]) {
          if(!r.corps||unique.has(r.corps)) continue;
          unique.add(r.corps);
          rows.push({date:show.date,name:r.corps,location:show.location,xy,note:show.name});
        }
      }
      if(stamp!==version) return;
      archiveError=false;
    } catch {
      if(stamp!==version) return;
      archiveError=true; $("year").value="mine";
    }
  }
  data=rows.sort((a,b)=>a.date.localeCompare(b.date));
  const performers=[...new Set(data.map(r=>r.name))].sort();
  $("filter").replaceChildren(new Option("All performers",""),...performers.map(n=>new Option(n,n)));
  position(preferred);
}
async function circuit() {
  const stamp=++version;
  const c=$("circuit").value;
  localStorage.setItem("cad-tour-circuit",c);
  document.title="Cadence - "+c+" · Tour map";
  $("exit").hidden=!fromApp;
  const d=query.get("d");
  $("exit").href="../index.html#/"+(c==="DCI"?"":c.toLowerCase())+(c==="WGI"&&d?"?d="+encodeURIComponent(d):"");
  $("year").replaceChildren(new Option("My stops","mine"));
  archiveError=false;
  if(fromApp&&c==="DCI"&&!window.CAD_PLANNER_ONLY) {
    try {
      const meta=await read("../data/meta.json");
      if(stamp!==version) return;
      for(const s of [...meta.seasons].reverse()) if(s.events&&/^\d{4}$/.test(s.year))
        $("year").add(new Option(String(s.year),String(s.year)));
      const requested=query.get("year");
      $("year").selectedIndex=Math.max(0,[...$("year").options].findIndex(o=>o.value===requested));
      if(!$("year").selectedIndex&&$("year").options.length>1) $("year").selectedIndex=1;
    }catch { if(stamp!==version) return; archiveError=true; }
  }
  await load(query.get("date"));
}
function edit(xy) {
  stop(); point=xy;
  $("form").reset();
  $("city").setCustomValidity("");
  $("date").value=iso(start+Number($("timeline").value)*DAY);
  $("city").value=point?point.join(", "):"";
  $("editor").showModal();
}
async function init(){
  const [atlas,places]=await Promise.all([read("atlas.json"),read("cities.json")]);
  cities=places;
  names=new Map(Object.keys(cities).map(k=>[cityKey(k),k]));
  for (const [index,features] of atlas.entries()) L.geoJSON(features,{
    interactive:false,style:{fillColor:index?"#f3f1e7":"#dce5de",fillOpacity:1,color:"#bbc9c4",weight:1}
  }).addTo(map);
  for(const [name,xy] of Object.entries({CANADA:[52,-103],MEXICO:[24,-103],TEXAS:[31,-100],CALIFORNIA:[37,-120],MONTANA:[47,-110],FLORIDA:[27,-81],KANSAS:[38,-99],OHIO:[40,-83],GEORGIA:[33,-83]}))
    L.marker(xy,{interactive:false,keyboard:false,icon:L.divIcon({className:"state",html:name,iconSize:[80,12]})}).addTo(map);
  map.on("moveend",()=>{if(start)draw();});
  $("circuit").onchange=circuit;
  $("year").onchange=()=>load();
  $("filter").onchange=()=>position();
  $("play").onclick=()=>{
    if(timer) return stop();
    if($("next").disabled) chooseDay(0);
    $("play").textContent="Ⅱ"; $("play").setAttribute("aria-label","Pause tour");
    timer=setInterval(()=>{chooseDay(+$("timeline").value+1);if($("next").disabled)stop();},850);
  };
  $("timeline").oninput=()=>{stop();draw();};
  $("prev").onclick=()=>{stop();chooseDay(+$("timeline").value-1);};
  $("next").onclick=()=>{stop();chooseDay(+$("timeline").value+1);};
  $("fit").onclick=resetView;
  $("list").onclick=()=>details(current.length?"Today’s stops":"Tour stops",current.length?current:data.filter(r=>!$("filter").value||r.name===$("filter").value));
  $("add").onclick=()=>edit(null);
  map.on("click",e=>{if($("year").value==="mine")edit([+e.latlng.lat.toFixed(4),+e.latlng.lng.toFixed(4)]);});
  document.querySelectorAll(".close").forEach(b=>b.onclick=()=>b.closest("dialog").close());
  $("city").oninput=()=>{
    point=null;
    $("city").setCustomValidity("");
    const q=cityKey($("city").value);
    const options=[];
    if(q.length>=2) for(const [key,name] of names) {
      if(key.startsWith(q)) options.push(new Option(name,name));
      if(options.length===15) break;
    }
    $("matches").replaceChildren(...options);
  };
  $("form").onsubmit=e=>{
    e.preventDefault();
    const city=$("city"),xy=point||cities[names.get(cityKey(city.value))];
    if(!xy){city.setCustomValidity("Choose a listed city or tap a location on the map.");city.reportValidity();return;}
    const date=$("date").value;
    const row={name:$("group").value.trim(),date,xy,location:city.value.trim(),note:$("notes").value.trim(),
      circuit:$("circuit").value,id:crypto.randomUUID()};
    if(!row.name) return $("group").focus();
    localStorage.setItem(storageKey,JSON.stringify([...stops(),row]));
    $("editor").close(); $("year").value="mine";load(date);
  };
  await circuit();
  if(query.has("edit"))edit(null);
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
if("serviceWorker" in navigator && !window.Capacitor?.isNativePlatform?.())
  navigator.serviceWorker.register("./sw.js").catch(()=>{});
init().catch(()=>{$("summary").textContent="Map unavailable. Reconnect and reload to try again.";});
