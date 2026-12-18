// Selective links to public collection originals. No photos bundled.
// MPAM + DCX room 901 and the MPAM uniform viewer, indexed by catalogue year.
(()=>{
const records=[
  ["Cavaliers", "1975–77", "901_Cavaliers_Blouse_1975-77.jpg", "Corps"],
  ["507 Hornets", "1970", "UN0001-9139.jpg", "Corps"],
  ["Keystone Regiment", "1974", "UN0002-.jpg", "Corps"],
  ["Audubon Bon Bons", "1971", "UN0003-9154.jpg", "Corps"],
  ["Vasella Musketeers", "1965", "UN0004-9160.jpg", "Guard"],
  ["Vasella Musketeers", "1962", "UN0005-9163.jpg", "Corps"],
  ["Belles of St. Mary's", "1960", "UN0006-9172.jpg", "Corps"],
  ["Fawns", "1975", "UN0007-9178.jpg", "Corps"],
  ["St. Nicholas Girls", "1975", "UN0008-9184.jpg", "Corps"],
  ["Saints", "1978", "UN0009-9191.jpg", "Corps"],
  ["St. Ignatius All Girl Cadets", "1965", "UN0010-9198.jpg", "Corps"],
  ["Blue Rock", "1963", "UN0011-6221.jpg", "Corps"],
  ["Cambria Cadets", "1991", "UN0012-6225.jpg", "Corps"],
  ["Viscounts", "1975", "UN0013-6226.jpg", "Corps"],
  ["PAL Cadets", "1965", "UN0014-2-2.jpg", "Corps"],
  ["Marion Glory Cadets", "1986", "UN0015-2-2.jpg", "Corps"],
  ["Skokie Indians", "1955", "UN0016-6236.jpg", "Corps"],
  ["Carolina Crown", "2003", "UN0017-9228.jpg", "Corps"],
  ["Dundalk Cadets", "1960", "UN0018-9233.jpg", "Corps"],
  ["Guelph Royalaires", "1968", "UN0019-9235.jpg", "Corps"],
  ["Colonials", "1975", "UN0020-9240.jpg", "Corps"],
  ["Pittsburgh Rockets", "1975", "UN0021-9244.jpg", "Corps"],
  ["Chicago Royal Airs Senior", "2002", "UN0022-9247.jpg", "Corps"],
  ["Emerald Cadets", "1968", "UN0023-9251.jpg", "Corps"],
  ["Rhode Island Matadors", "1985", "UN0024-9254.jpg", "Corps"],
  ["Yankee Rebels", "1966", "UN0025-9258.jpg", "Corps"],
  ["Rochester Crusaders", "1960", "UN0026-2.jpg", "Corps"],
  ["Reilly Raiders", "1962", "UN0027-2.jpg", "Corps"],
  ["St. Kevin's Emerald Knights", "1960", "UN0029-9932.jpg", "Corps"],
  ["Lambertville Volunteers", "1975", "UN0030-.jpg", "Corps"],
  ["Demons", "1968", "UN0032-9942.jpg", "Corps"],
  ["Archer-Epler Musketeers", "1984", "UN0033-9946.jpg", "Guard"],
  ["General Butler Vagabonds", "1971", "UN0034-9948.jpg", "Corps"],
  ["Reilly Raider/Musketeers", "1968", "UN0035-9949.jpg", "Corps"],
  ["New Bedford Whalers", "1965", "UN0036-9951.jpg", "Corps"],
  ["Blue Rock", "1962", "UN0038-9954.jpg", "Corps"],
  ["Bridgemen", "1984", "UN0039-9955.jpg", "Corps"],
  ["Steel City Ambassadors", "1984", "UN0041-9958.jpg", "Corps"],
  ["Blessed Sacrament Senior Corps", "1998", "UN0043-9962.jpg", "Corps"],
  ["Blue Saints", "2000", "UN0045-9966.jpg", "Corps"],
  ["Brass Regiment", "1975", "UN0047-9970.jpg", "Corps"],
  ["Sunrisers", "1980", "UN0048-9972.jpg", "Corps"],
  ["Reilly Raiders", "2002", "UN0050-9975.jpg", "Corps"],
  ["Crusaders", "1970", "UN0051-9977.jpg", "Corps"],
  ["Reading Buccaneers", "1977", "UN0052-9979.jpg", "Corps"],
  ["Erie Thunderbirds", "1961", "UN0053-9981.jpg", "Corps"],
  ["Mighty St. Joes Alumni", "2007", "UN0054-9984.jpg", "Corps"],
  ["Reilly Raiders", "1958", "UN0055-9986.jpg", "Corps"],
  ["Vanguard Cadets", "2010", "UN0056-9988.jpg", "Corps"],
  ["Colts", "1990", "UN0057-9990.jpg", "Corps"],
  ["Consolidated Edison Lamplighters", "1960", "UN0058-9991.jpg", "Corps"],
  ["Mandarins", "2002", "UN0059-9993.jpg", "Corps"],
  ["Colts", "2007", "UN0060-9995.jpg", "Corps"],
  ["Belvederes", "1965", "UN0062-9998.jpg", "Corps"],
  ["Black Watch", "1978", "UN0064-0456.jpg", "Corps"],
  ["Vagabonds (NY)", "1960", "UN0065-0459.jpg", "Corps"],
  ["Kenwood Cadets", "1975", "UN0066-0462.jpg", "Corps"],
  ["Black Watch", "1984", "UN0067-0463.jpg", "Corps"],
  ["Satan's Angels", "1975", "UN0068-0466.jpg", "Corps"],
  ["Preston Scout House Alumni Band", "2005", "UN0070-0472.jpg", "Corps"],
  ["Rhode Island Matadors", "1965", "UN0073-0478.jpg", "Corps"],
  ["Archer-Epler Musketeers", "1978", "UN0074-0482.jpg", "Guard"],
  ["Tioga Thunderbirds", "1956", "UN0076-0485.jpg", "Corps"],
  ["2nd Signals", "1980", "UN0077-0488.jpg", "Corps"],
  ["Squires", "1985", "UN0078-0490.jpg", "Corps"],
  ["New York Skyliners", "1977", "UN0079-0491.jpg", "Corps"],
  ["St. Joseph's of Newark", "1956", "UN0081-0493.jpg", "Corps"],
  ["Anaheim Kingsmen Alumni Corps", "2007", "UN0082-0494.jpg", "Corps"],
  ["Crossmen", "2012", "UN0083-0495.jpg", "Corps"],
  ["Hawthorne Caballeros", "1977", "UN0084-0498.jpg", "Corps"],
  ["Santa Clara Vanguard", "Undated", "UN0089-0506.jpg", "Corps"],
  ["Little Devils", "1958", "UN0090-0508.jpg", "Corps"],
  ["Jersey Surf", "2005", "UN0093-.jpg", "Corps"],
  ["Phantom Regiment", "Undated", "UN0094-.jpg", "Guard"],
  ["Blue Devils B", "Undated", "UN0122-.jpg", "Corps"],
  ["Blue Devils", "Undated", "UN0123-.jpg", "Corps"],
  ["Sky Ryders", "Undated", "UN0125-.jpg", "Corps"],
  ["Boston Crusaders", "2013", "UN0129-.jpg", "Corps"],
  ["Boston Crusaders", "2010", "UN0131-.jpg", "Corps"],
  ["Bushwackers", "Undated", "UN0134-.jpg", "Corps"],
  ["Black Knights", "1979", "UN0135-5815.jpg", "Corps"],
  ["Black Knights", "1954", "UN0136-.jpg", "Corps"],
  ["Norwood Park Imperials", "1940", "UN0138-.jpg", "Corps"],
  ["Black Knights", "1973", "UN0140-5822.jpg", "Guard"],
  ["Bluecoats", "1988", "UN0141-5400.jpg", "Corps"],
  ["Avon HS World Winter Guard", "2024", "Avon HS World Winter Guard.png", "Guard"],
  ["Holly Springs HS Winter Guard", "2024", "Holly Springs HS Winter Guard.png", "Guard"],
  ["Awaken Independent Winter Guard", "2023", "Awaken Independent Winter Guard.png", "Guard"],
  ["Center Grove HS Winter Guard", "1984", "Center Grove HS Winter Guard.png", "Guard"],
  ["First Flight Winter Guard", "2024", "First Flight Winter Guard.png", "Guard"],
  ["First Flight Winter Guard", "2020", "First Flight Winter Guard (2).png", "Guard"],
  ["Allegiance Color Guard", "2024", "Allegiance Color Guard.png", "Guard"],
  ["Toyota Illusion Magic Drum Corps", "2024", "Toyota Illusion Magic Drum Corps.png", "Corps"],
  ["Liverpool HS Varsity Winter Guard", "2025", "Liverpool HS Varsity Winter Guard.png", "Guard"],
  ["Sonnor de la Prairie Winter Guard", "1989", "Sonnor de la Prairie Winter Guard.png", "Guard"],
  ["Sonnor de la Prairie Winter Guard", "1989", "Sonnor de la Prairie Winter Guard (2).png", "Guard"],
  ["Etude Winter Guard", "2024", "Etude Winter Guard.png", "Guard"],
  ["Etude Winter Guard", "2024", "Etude Winter Guard (2).png", "Guard"],
  ["Etude Winter Guard", "2024", "Etude Winter Guard (3).png", "Guard"],
  ["Etude Winter Guard", "2018", "Etude Winter Guard (4).png", "Guard"],
  ["Etude Winter Guard", "2023", "Etude Winter Guard (5).png", "Guard"],
  ["Fusion Winter Guard", "2024", "Fusion Winter Guard.png", "Guard"],
  ["Fusion Winter Guard", "2024", "Fusion Winter Guard (2).png", "Guard"],
  ["Fusion Winter Guard", "2024", "Fusion Winter Guard (3).png", "Guard"],
  ["Pride of Cincinnati Winter Guard", "1992", "Pride of Cincinnati Winter Guard.png", "Guard"],
  ["FIU World Guard", "2025", "FIU World Guard.png", "Guard"],
  ["Pacificaires Winter Guard", "2025", "Pacificaires Winter Guard.png", "Guard"],
  ["Pacificaires Winter Guard", "2018", "Pacificaires Winter Guard (2).png", "Guard"],
  ["Bluecoats", "2016", "The Bluecoats Drum & Bugle Corps.png", "Corps"],
  ["Bluecoats", "2018", "The Bluecoats Drum & Bugle Corps (2).png", "Corps"],
  ["Bluecoats", "2022", "The Bluecoats Drum & Bugle Corps (3).png", "Corps"],
  ["Bluecoats", "2023", "The Bluecoats Drum & Bugle Corps (4).png", "Corps"],
  ["Bluecoats", "2021", "The Bluecoats Drum & Bugle Corps (5).png", "Corps"],
  ["Bluecoats", "2018", "The Bluecoats Drum & Bugle Corps (6).png", "Corps"],
  ["Bluecoats", "2022", "The Bluecoats Drum & Bugle Corps (7).png", "Corps"],
  ["Bluecoats", "2024", "The Bluecoats Drum & Bugle Corps (8).png", "Corps"],
  ["Bluecoats", "2024", "The Bluecoats Drum & Bugle Corps (9).png", "Corps"],
  ["Bluecoats", "2021", "The Bluecoats Drum & Bugle Corps (10).png", "Corps"],
  ["Bluecoats", "2022", "The Bluecoats Drum & Bugle Corps (11).png", "Corps"],
  ["Bluecoats", "2024", "The Bluecoats Drum & Bugle Corps (12).png", "Corps"],
  ["Juxtaposition Winter Guard", "2017", "Juxtaposition Winter Guard.png", "Guard"],
  ["Juxtaposition Winter Guard", "2015", "Juxtaposition Winter Guard (2).png", "Guard"],
  ["Juxtaposition Winter Guard", "2022", "Juxtaposition Winter Guard (3).png", "Guard"],
  ["Juxtaposition Winter Guard", "2023", "Juxtaposition Winter Guard (4).png", "Guard"],
  ["Northwest Guilford HS Varsity Winter Guard", "2025", "Northwest Guilford HS Varsity \r\nWinter Guard.png", "Guard"],
  ["Northwest Guilford Cadet Winter Guard", "2016", "Northwest Guilford \r\nCadet Winter Guard.png", "Guard"],
  ["Northwest Guilford HS Marching Band", "2017", "Northwest Guilford HS Marching Band.png", "Band"],
  ["Northwest Guilford HS Marching Band", "2017", "Northwest Guilford HS Marching Band (2).png", "Band"],
  ["Wylie HS Varsity Winter Guard", "2025", "Wylie HS Varsity Winter Guard.png", "Guard"],
  ["Stoneman Douglas HS Winter Guard", "2018", "Stoneman Douglas HS Winter Guard.png", "Guard"],
  ["Stoneman Douglas HS Winter Guard", "2019", "Stoneman Douglas HS Winter Guard (2).png", "Guard"],
  ["Stoneman Douglas HS Marching Band", "2018", "Stoneman Douglas HS Marching Band.png", "Band"],
  ["Stoneman Douglas HS Marching Band", "2019", "Stoneman Douglas HS Marching Band (2).png", "Band"],
  ["Juxtaposition Winter Guard", "2017", "Juxtaposition Winter Guard (5).png", "Guard"],
  ["Azle HS Varsity Winter Guard", "2024", "Azle HS Varsity Winter Guard.png", "Guard"],
  ["Azle HS Varsity Winter Guard", "2025", "Azle HS Varsity Winter Guard (2).png", "Guard"],
  ["Azle HS Varsity Winter Guard", "2025", "Azle HS Varsity Winter Guard (3).png", "Guard"],
  ["Tampa Independent (World) Winter Guard", "2025", "Tampa Independent (World) Winter Guard.png", "Guard"],
  ["Phoenix Independent Winter Guard", "2025", "Phoenix Independent Winter Guard.png", "Guard"],
  ["Santa Clara Vanguard", "2000", "Santa Clara Vanguard Drum & Bugle Corps.png", "Corps"],
  ["Bluecoats", "2025", "The Bluecoats Drum & Bugle Corps (13).png", "Corps"],
  ["Bluecoats", "2025", "The Bluecoats Drum & Bugle Corps (14).png", "Corps"],
  ["Etude Winter Guard", "2025", "Etude Winter Guard (6).png", "Guard"],
  ["Cavaliers", "2024", "Cavaliers Drum & Bugle Corps.png", "Corps"],
  ["Velvet Knights", "1982", "Velvet Knights Drum & Bugle Corps.png", "Corps"],
  ["Assembly Line Winter Guard", "2025", "Assembly Line Winter Guard.png", "Guard"],
  ["Assembly Line Winter Guard", "2024", "Assembly Line Winter Guard (2).png", "Guard"],
  ["Tarpon Springs HS Winter Guard", "2014", "Tarpon Springs HS Winter Guard.png", "Guard"],
  ["Tarpon Springs HS Winter Guard", "2016", "Tarpon Springs HS Winter Guard (2).png", "Guard"],
  ["Escapade Winter Guard", "1994", "Escapade Winter Guard.png", "Guard"],
  ["Opus Winter Guard", "2025", "Opus Winter Guard.png", "Guard"]
];
const gallery="https://mpamdcx.org/index.cfm?roomid=901&view=assets&option=uniforms";
const viewer="https://epsscentral.net/mpam_viewer/uniform_viewer/";
const key=s=>s.toLowerCase().replace(/^the /,"").replace(/[^a-z0-9]/g,"");
const link=(url,title)=>`<a target="_blank" rel="noopener noreferrer" href="${url}">${title}</a>`;
// Original, simplified color studies of the jackets. Never extrapolate across years.
const looks={
  UN0141:["#63a8cf","#fff","left","White sash over sky blue"],
  UN0017:["#eee7bc","#192639","bars","Cream with three navy bands"],
  UN0039:["#efca27","#141718","coat","Yellow long coat with black trim"],
  UN0057:["#98271a","#f6e7c1","left","Sweeping cream sash"],
  UN0059:["#9c4d20","#f4cf89","left","Copper with a gold diagonal"],
  UN0060:["#a5301c","#e7c184","bars","Red with gold bands"],
  UN0083:["#171c21","#ede9d9","shoulders","Light shoulder panels on black"],
  UN0084:["#f1e9cb","#8f211c","waist","Red sash at the waist"],
  UN0089:["#155b41","#a02118","right","Green with a red sash"],
  "UN0094-":["#586249","#fff4cb","right","Olive guard jacket with pale sash"],
  "UN0123-":["#095794","#121c26","right","Black lapel on blue"],
  "UN0129-":["#ab362a","#f4ebd2","right","Light sash over red"],
  "UN0131-":["#993020","#17191a","right","Black sash over red"]
};
function sketch([base,trim,style]){
 const accents={
  left:"M76 17 Q65 63 27 70",right:"M32 17 L74 73",
  bars:"M25 45 H75 M25 56 H75 M25 67 H75",waist:"M25 77 H75",
  shoulders:"M16 20 L23 38 M84 20 L77 38",coat:"M26 15 Q49 51 24 101 M74 15 Q51 51 76 101"
 };
 return `<svg viewBox="0 0 100 112" aria-hidden="true"><path fill="${base}" stroke="#0003" d="M38 6h24v5l25 8 10 73-14 2-10-54 3 ${style==="coat"?62:44}H24l3-${style==="coat"?62:44}-10 54L3 92l10-73 25-8Z"/>
 <path fill="#0003" d="M38 7h24L50 21zM74 32l4 65-6-17zM24 46l3 37h-3z"/><path stroke="#0004" d="M50 20v60"/>
 <path fill="none" stroke="${trim}" stroke-width="${style==="bars"||style==="coat"?4:11}" d="${accents[style]}"/></svg>`;
}
const entries=records.map(([name,date,file,type])=>{
 const mpam=file.endsWith(".jpg");
 return {name,date,file,type,look:looks[file.slice(0,7)]||looks[file.slice(0,6)],
  source:mpam?gallery:viewer+"index.html",
  photo:(mpam?"https://mpamdcx.org/assets/":viewer+"img/")+encodeURIComponent(file)};
}).sort((a,b)=>(parseInt(b.date)||0)-(parseInt(a.date)||0)||a.name.localeCompare(b.name));
function display(box,rows,profile){
 const {esc}=CCViz;
 const label=r=>{
  const same=rows.filter(t=>t.date===r.date);
  return esc(r.date+" · "+r.type+(same.length>1?" "+(same.indexOf(r)+1):""));
 };
 box.innerHTML=`<div class="threadTop"><strong>${profile?"Uniform archive":esc(rows[0].name)}</strong>
 ${rows.length===1?`<span>${label(rows[0])}</span>`:`<select aria-label="Uniform year and look">${rows.map((r,i)=>`<option value="${i}">${label(r)}</option>`).join("")}</select>`}</div>
 <div class="threadLook" aria-live="polite"></div>`;
 const pick=box.querySelector("select");
 function show(){
  const r=rows[pick?pick.selectedIndex:0];
  box.querySelector(".threadLook").innerHTML=`${r.look?sketch(r.look):""}<div>
   ${r.look?`<small>Cadence illustration</small><div>${r.look[3]}</div>`:""}
   ${link(r.photo,"View original photo")} · ${link(r.source,r.file.endsWith(".jpg")?"MPAM + DCX":"MPAM viewer")}
   ${profile?'<div><a href="#/uniforms">Explore all uniforms →</a></div>':""}</div>`;
 }
 if(pick)pick.onchange=show;
 show();
}
function profile(box,name,guard=false){
 const guardKey=value=>key(value.replace(/(?: (?:World|Varsity))? Winter Guard$/,""));
 const rows=entries.filter(r=>guard?r.type==="Guard"&&guardKey(r.name)===guardKey(name):key(r.name)===key(name));
 if(!rows.length){box.remove();return;}
 display(box,rows,true);
}
const profiles=new Map(["Bluecoats","Boston Crusaders","Colts","Carolina Crown","Crossmen","Phantom Regiment","Blue Devils","Mandarins","Santa Clara Vanguard","Cavaliers","Bridgemen","Jersey Surf"].map(n=>[n,n==="Cavaliers"?"the-cavaliers":n.toLowerCase().replaceAll(" ","-")]));
function browse(app,query){
 app.innerHTML=`<section class="archive uniforms">
 <h1 class="page">Uniform archive</h1>${CadHeritage.nav("uniforms")}
 <p>Choose a year to explore a look. Dates follow the museum catalog. Photos open at the source.</p>
 <div class="threadFilters"><input type="search" placeholder="Find a group or year" aria-label="Find a group or year">
 <select aria-label="Collection"><option value="">All groups</option><option>Corps</option><option>Guard</option><option>Band</option></select></div>
 <details class="card compareLooks"><summary>Compare jacket illustrations</summary>
 <div class="lookPair"></div></details>
 <p role="status"></p><div class="threadGrid"></div>
 <section class="card threadSources"><h2>Explore the collections</h2>
 ${link(gallery,"MPAM + DCX Museum · Uniforms")}
 ${link(viewer+"index.html","MPAM · Interactive uniform viewer")}
 ${link("https://mpamdcx.org/index.cfm?roomid=902&view=assets&option=Headware","MPAM + DCX · Headwear")}
 ${link("https://www.wdchof.org/who-we-are/","World Drum Corps Hall of Fame · Who we are")}</section></section>`;
 const q=app.querySelector("input"),type=app.querySelector("select"),grid=app.querySelector(".threadGrid");
 const samples=entries.filter(r=>r.look);
 for(const year of ["1990","2007"]){
  const side=document.createElement("div");
  const pick=document.createElement("select");
  pick.setAttribute("aria-label","Compare jacket "+(year==="1990"?"one":"two"));
  for(const [i,row] of samples.entries())pick.add(new Option(row.name+" · "+row.date,i,false,row.name==="Colts"&&row.date===year));
  const preview=document.createElement("div");
  pick.onchange=()=>{
   const row=samples[pick.selectedIndex];
   preview.innerHTML=sketch(row.look)+"<strong>"+CCViz.esc(row.name)+"</strong><small>"+CCViz.esc(row.date+" · "+row.look[3])+"</small>"+link(row.photo,"Original photo");
  };
  pick.onchange();side.append(pick,preview);app.querySelector(".lookPair").append(side);
 }
 q.value=new URLSearchParams(query).get("q")||"";
 function draw(){
  const groups=new Map();
  let count=0;
  for(const row of entries){
   if(type.value&&row.type!==type.value)continue;
   if(!q.value.trim().split(/\s+/).every(term=>key(row.name+" "+row.date).includes(key(term))))continue;
   if(!groups.has(row.name))groups.set(row.name,[]);
   groups.get(row.name).push(row);count++;
  }
  grid.replaceChildren();
  app.querySelector('[role="status"]').textContent=count?`${groups.size} groups · ${count} photos`:"No matches. Try another name or year.";
  const sorted=[...groups.values()].sort((a,b)=>Number(!!b[0].look)-Number(!!a[0].look)||a[0].name.localeCompare(b[0].name));
  for(const rows of sorted){
   const box=document.createElement("article");
   box.className="card threadCard";
   display(box,rows,false);
   const slug=profiles.get(rows[0].name);
   if(slug)box.insertAdjacentHTML("beforeend",`<a href="#/corps/${slug}">Corps profile →</a>`);
   grid.append(box);
  }
 }
 q.oninput=type.onchange=()=>{
  const params=new URLSearchParams();
  if(q.value)params.set("q",q.value);
  if(type.value)params.set("type",type.value);
  history.replaceState(history.state,"","#/uniforms"+(params.toString()?"?"+params:""));
  draw();
 };
 type.value=new URLSearchParams(query).get("type")||"";
 if(type.selectedIndex<0)type.selectedIndex=0;
 draw();
}
window.CadUniforms={browse,profile,hasYear:y=>entries.some(r=>parseInt(r.date)===y)};
})();
