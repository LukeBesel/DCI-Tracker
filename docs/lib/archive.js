// History is a circuit-menu destination. All views use existing Cadence results
// or link out to the collection owner. No member lists or third-party embeds.
(()=>{
const esc=s=>window.CCViz.esc(String(s));
const museum="https://mpamdcx.org/index.cfm?";
const wgi="https://www.wgi.org/about/history/";
const boa="https://musicforall.org/music-for-all-history-timeline/";
const sources={
 "Phantom Regiment":"https://regiment.org/who-we-are/our-history/",
 "The Cavaliers":"https://cavaliers.org/history",
 "Santa Clara Vanguard":"https://history.scvanguard.org/",
 "Boston Crusaders":"https://bostoncrusaders.org/about-us/",
 "Carolina Crown":"https://www.carolinacrown.org/drum-corps/history",
 "Blue Devils":"https://bluedevils.org/about/history/",
 "Bluecoats":"https://bluecoats.com/history"
};
const items=[
 [1940,"Boston Crusaders","The corps begins in Boston."],
 [1948,"The Cavaliers","Chicago’s Boy Scout Troop 111 starts a drum corps in Logan Square."],
 [1956,"Phantom Regiment","The Rockford Rangers form in Illinois. They’ll become Phantom Regiment."],
 [1957,"Blue Devils","The Blue Devils organization begins in California."],
 [1961,"Blue Devils","A color guard joins the ensemble."],
 [1970,"Blue Devils","Ten brass players join the percussion line and guard."],
 [1972,"Bluecoats","December 3 becomes the corps’ official founding date."],
 [1973,"Santa Clara Vanguard","Explore Vanguard’s account of its 1973 championship season.", "https://history.scvanguard.org/year_story/1973-scv/"],
 [1975,"BOA","Larry McCormick starts Marching Bands of America.",boa],
 [1976,"BOA","The first marching championship takes place in summer.",boa],
 [1976,"World Drum Corps","The World Drum Corps Hall of Fame is founded.",museum+"view=wdchof"],
 [1977,"WGI","Six people meet in San Francisco to discuss a national color guard organization.",wgi],
 [1980,"BOA","Jacksonville’s Gator Bowl hosts the first fall Grand Nationals.",boa],
 [1981,"Phantom Regiment","Spartacus reaches the field for the first of two consecutive seasons."],
 [1985,"DCI","The Hall of Fame opens with six inductees.",museum+"view=dcihof"],
 [1988,"Carolina Crown","The Charlotte Drum Corps Association forms in January."],
 [1992,"BOA","The National Concert Band Festival debuts as a noncompetitive event.",boa],
 [1993,"WGI","Six groups compete in the new indoor percussion division.",wgi],
 [1993,"Carolina Crown","Crown wins the DCI Division II championship."],
 [2006,"BOA","Bands of America and the Music for All Foundation merge.",boa],
 [2008,"Phantom Regiment","Spartacus returns. Regiment wins by 0.025 points.",museum+"view=curated&curatedroomid=6"],
 [2010,"Bluecoats","Third place brings the corps its first DCI medal."],
 [2013,"Carolina Crown","Crown takes the World Class title."],
 [2015,"WGI","Winds becomes WGI’s third division.",wgi],
 [2016,"Bluecoats","The corps earns its first World Class gold medal."],
 [2018,"DCI","The membership ceiling rises from 150 to 154.", "https://www.dci.org/news/2018-dci-rules-proposal-voting-results/"],
 [2018,"DCI","Two music analysis judges take separate percussion and brass perspectives.", "https://www.dci.org/news/2018-dci-rules-proposal-voting-results/"],
 [2022,"DCI","World and Open Class expand to 165 performers.", "https://www.dci.org/news/directors-meet-in-indy-expand-ensemble-size-limit/"],
 [2026,"BOA","The Honor Band performs in the Rose Parade on New Year’s Day.",boa]
];
const out=(url,text)=>`<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(text)}</a>`;
// Destination IDs for selected outbound repertoire links only.
const index={
 "7th-regiment": 1403,
 "blue-devils": 17,
 "blue-devils-b": 71,
 "blue-knights": 34,
 "blue-stars": 2,
 "bluecoats": 32,
 "boston-crusaders": 37,
 "carolina-crown": 43,
 "colt-cadets": 80,
 "colts": 36,
 "crossmen": 25,
 "genesis": 1645,
 "glassmen": 35,
 "gold": 1572,
 "govenaires": 1868,
 "hawthorne-caballeros": 1853,
 "jersey-surf": 93,
 "madison-scouts": 13,
 "mandarins": 48,
 "music-city": 1624,
 "pacific-crest": 108,
 "phantom-regiment": 19,
 "railmen": 117,
 "reading-buccaneers": 1851,
 "santa-clara-vanguard": 3,
 "seattle-cascades": 125,
 "southwind": 40,
 "spartans": 66,
 "spirit-of-atlanta": 26,
 "star-of-indiana": 31,
 "the-academy": 1455,
 "the-cadets": 21,
 "the-cavaliers": 9,
 "troopers": 6,
 "vanguard-cadets": 398
};
function milestones(){
 const groups=new Map();
 for(const [year,name,body,url] of items){
  const decade=Math.floor(year/10)*10;
  if(!groups.has(decade))groups.set(decade,[]);
  groups.get(decade).push(`<li><b>${year}</b><div>${out(url||sources[name],name)}<p>${body}</p></div></li>`);
 }
 return `<section class="card milestones"><h2>Turning points</h2>${[...groups].reverse().map(([decade,rows],i)=>
 `<details ${i===0?"open":""}><summary>${decade}s <span>${rows.length} moments</span></summary><ol>${rows.join("")}</ol></details>`).join("")}</section>`;
}
function museumLinks(id){
 if(!Number.isInteger(id))return "";
 return `<div class="museumRow"><small>MPAM + DCX Museum</small>${["Repertoire","Photos","History","Scores"].map((label,i)=>out(museum+"view=corpslist&CorpsID="+id+"&tab="+(i+1),label)).join("")}</div>`;
}
function profile(host,slug,name){
 const id=index[slug];
 if(!host?.isConnected)return;
 const links=[sources[name]?out(sources[name],"Official history"):"",
 name==="Phantom Regiment"?out(museum+"view=curated&curatedroomid=6","Spartacus exhibit"):""];
 const notes=items.filter(r=>r[1]===name);
 if(!id&&!notes.length&&!sources[name])return;
 host.innerHTML=`<details class="archiveProfile"><summary>Explore corps history</summary>
 <div class="heritageMore">${links.join("")}</div>${museumLinks(id)}
 ${notes.map(([year,,text,url])=>`<p>${out(url||sources[name],year)} · ${text}</p>`).join("")}</details>`;
}
const media=[
 ["Photography","Before 2000","MPAM + DCX",museum+"roomid=703&view=photos&option=historical"],
 ["Photography","By photographer","MPAM + DCX",museum+"roomid=702&view=photos&option=photographer"],
 ["Photography","By season","MPAM + DCX",museum+"roomid=705&view=photos&option=season"],
 ["Exhibits","Phantom Regiment · Spartacus","MPAM + DCX",museum+"view=curated&curatedroomid=6"],
 ["Exhibits","1940 Wisconsin State Convention","MPAM + DCX",museum+"view=curated&curatedroomid=5"],
 ["Exhibits","Vanguard’s shared history","Santa Clara Vanguard",sources["Santa Clara Vanguard"]],
 ["Video","Uniforms in motion","MPAM + DCX · YouTube","https://youtu.be/kbNVoOm5vW4"],
 ["Video","Bugle Museum tour","MPAM + DCX · YouTube","https://www.youtube.com/watch?v=Q6v2xz56Lok"],
 ["Video","The modern mellophone","MPAM + DCX · YouTube","https://www.youtube.com/watch?v=8HUB-K-Sl0o"],
 ["Video","Induction films","Gail Langan Collection",museum+"roomid=802&view=people&option=halloffame"],
 ["Instruments","Brass through the years","MPAM + DCX",museum+"roomid=1003&view=assets&option=brass"],
 ["Instruments","Historic drums","MPAM + DCX",museum+"roomid=1002&view=assets&option=percussion"],
 ["Directories","Active corps","MPAM + DCX",museum+"roomid=102&view=corps&option=active"],
 ["Directories","International corps","MPAM + DCX",museum+"roomid=103&view=corps&option=international"],
 ["Directories","Results archive","Bands of America","https://marching.musicforall.org/result/"],
 ["Directories","History and timeline","Music for All",boa],
 ["Directories","History of indoor competition","WGI",wgi],
 ["Directories","Hall of Fame members","DCI","https://www.dci.org/dci-hall-of-fame-members/"]
];
function galleries(){
 return `<div class="mediaGrid">${[...new Set(media.map(r=>r[0]))].map(group=>
 `<section class="card"><h2>${group}</h2>${media.filter(r=>r[0]===group).map(([,title,credit,url])=>`<div>${out(url,title)}<small>${credit}</small></div>`).join("")}</section>`).join("")}</div>`;
}
const go=(path,params)=>history.replaceState(history.state,"","#/history/"+path+"?"+new URLSearchParams(params));
function directory(box,rows,profiles,index,params){
 box.innerHTML=`<div class="threadFilters"><input type="search" aria-label="Name, town, hometown or year" placeholder="Name, town or year"><select aria-label="Corps collection"><option value="">All corps</option><option>Recent</option><option>Earlier</option><option>Museum</option></select></div>
 <p role="status"></p><div class="catalog"></div><button type="button" class="moreHistory">Show more</button>`;
 const input=box.querySelector("input"),select=box.querySelector("select"),more=box.querySelector("button");
 const ambiguous=new Set(["cadence","cadets-2","blue-devils-b","blue-devils-c","devils"]);
 const hometown=r=>ambiguous.has(r.slug)?"":profiles[r.slug]?.location||"";
 const latest=Math.max(...rows.map(r=>r.last));
 input.value=params.get("q")||"";
 select.value=params.get("group")||"";
 const list=box.querySelector(".catalog");
 let matches,offset;
 function append(){
  list.insertAdjacentHTML("beforeend",matches.slice(offset,offset+24).map(r=>{
   const name=esc(r.name);
   return `<article class="card"><a class="catalogName" href="#/corps/${encodeURIComponent(r.slug)}"><strong>${name}</strong><span>→</span></a>
    <small>${r.first===r.last?r.first:r.first+"–"+r.last} · ${r.seasons} recorded season${r.seasons===1?"":"s"}</small>
    ${hometown(r)?`<p>${esc(hometown(r))}</p>`:""}
    ${museumLinks(index[r.slug])}</article>`;
  }).join(""));
  offset+=24;more.hidden=offset>=matches.length;
 }
 function draw(){
  const term=input.value.trim().toLowerCase();
  matches=rows.filter(r=>{
   if(select.value==="Recent"&&r.last!==latest||select.value==="Earlier"&&r.last===latest||select.value==="Museum"&&!index[r.slug])return false;
   if(/^\d{4}$/.test(term))return r.series.some(([y])=>y===+term);
   return (r.name+" "+hometown(r)).toLowerCase().includes(term);
  }).sort((a,b)=>b.last-a.last||b.n-a.n||a.name.localeCompare(b.name));
  box.querySelector('[role="status"]').textContent=matches.length?matches.length+" matches · Recent means scored or listed in "+latest:"No matches. Try another year or group.";
  offset=0;list.replaceChildren();append();
 }
 input.oninput=select.onchange=()=>{go("corps",{q:input.value,group:select.value});draw();};
 more.onclick=append;draw();
}
function finals(box,records,corps,params,museumIndex){
 const slugs=new Map(corps.map(r=>[r.name,r.slug]));
 box.innerHTML=`<div class="threadFilters"><select aria-label="Finals class">${Object.keys(records).map(k=>`<option>${esc(k)}</option>`).join("")}</select>
 <select aria-label="Finals season"></select></div><div class="podiumHistory"></div>`;
 const [cls,year]=box.querySelectorAll("select"),panel=box.querySelector(".podiumHistory");
 if(Object.hasOwn(records,params.get("class")||""))cls.value=params.get("class");
 const format=n=>n.toFixed(3);
 function draw(){
  const archive=records[cls.value].finals;
  const years=Object.keys(archive).sort().reverse();
  const all=years.map(y=>{
   const rows=archive[y],lead=rows[0][1];
   return {y,rows,lead,winners:rows.filter(r=>r[1]===lead).map(r=>r[0]),margin:rows.length>1?Math.round((lead-rows[1][1])*1000)/1000:null};
  });
  const best=all.reduce((a,b)=>a.lead>=b.lead?a:b);
  const close=all.filter(r=>r.margin>0).sort((a,b)=>a.margin-b.margin)[0];
  const floor=Math.floor(Math.min(...all.map(r=>r.lead))/10)*10;
  const selected=all.filter(r=>!year.value||year.value===r.y);
  const stat=(r,label,val)=>`<button data-year="${r.y}"><small>${label}</small><b>${val}</b>${r.y} · ${esc(r.winners.join(" & "))}</button>`;
  panel.innerHTML=`<div class="historyStats">${stat(best,"Highest finals score",format(best.lead))}${close?stat(close,"Smallest winning margin",format(close.margin)):""}</div>
   <p>${cls.value==="Open Class"?"Includes earlier Division II results. ":cls.value==="All-Age"?"Includes DCA results through 2012. ":""}${years.length} finals · Scores from ${floor} to 100 · Swipe for earlier years</p>
   <div class="historyBars" aria-label="Finals scores by season">${all.map(r=>
    `<button title="${r.y} · ${format(r.lead)}" aria-label="${r.y} · ${format(r.lead)}" aria-pressed="${r.y===year.value}" data-year="${r.y}"><i style="height:${Math.max(3,72*(r.lead-floor)/(100-floor))}px"></i><span>${r.y}</span></button>`).join("")}</div>

   ${selected.map(({y,rows,margin,winners})=>{
    const missing=margin===null;
    return `<article class="card finalsYear"><header><strong>${y}</strong><span>${missing?"Only winner recorded":margin===0?"Shared title":"Won by "+format(margin)}</span></header>
     ${rows.slice(0,Math.max(2,winners.length)).map(([name,score],i)=>
       `<a href="#/corps/${slugs.get(name)}" class="finalsRow"><span>${esc(name)}<small>${i<winners.length?"Champion":"Runner-up"}</small></span><b>${format(score)}</b></a>`).join("")}
     ${winners.filter(n=>museumIndex[slugs.get(n)]).map(n=>out(museum+"view=corpslist&CorpsID="+museumIndex[slugs.get(n)]+"&tab=1",n+" repertoire · MPAM + DCX")).join(" ")}
     <div class="heritageMore"><a href="#/events?y=${y}">All shows →</a><a href="#/history?y=${y}">Season archive →</a></div></article>`;
   }).join("")}`;
  if(!selected.length)panel.insertAdjacentHTML("afterbegin",`<p role="status">No ${esc(cls.value)} final on file for ${year.value}. Choose another year or view all years.</p>`);
  if(!year.value)panel.insertAdjacentHTML("beforeend",'<a href="#/records">Browse all score records →</a>');
  const bar=panel.querySelector(".historyBars"),active=bar.querySelector('[aria-pressed="true"]');
  if(active)bar.scrollLeft=active.offsetLeft-bar.clientWidth/2+active.offsetWidth/2;
 }
 function options(y){
  const years=Object.keys(records[cls.value].finals).sort().reverse();
  year.innerHTML='<option value="">All years</option>'+years.map(v=>`<option>${v}</option>`).join("");
  if(/^\d{4}$/.test(y)){
   if(!years.includes(y))year.add(new Option(y,y));
   year.value=y;
  }
 }
 function change(){go("finals",{class:cls.value,y:year.value});draw();}
 cls.onchange=()=>{options(year.value);change();};
 year.onchange=change;
 panel.onclick=e=>{const target=e.target.closest("[data-year]");if(target){year.value=target.dataset.year;change();panel.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});}};
 options(params.get("y"));draw();
}
async function view(app,section,query,data,stale){
 const title={corps:"Corps directory",finals:"Championships",media:"Media & exhibits"}[section];
 app.innerHTML=`<section class="archive"><h1 class="page">${title}</h1>${CadHeritage.nav("history/"+section)}<div class="historyBody">Opening archive…</div></section>`;
 const box=app.querySelector(".historyBody"),params=new URLSearchParams(query);
 if(section==="media"){box.innerHTML=galleries();return;}
 const [rows,other]=await Promise.all([data("corps_index.json"),data(section==="corps"?"profiles.json":"records.json")]);
 if(stale())return;
 if(section==="corps")directory(box,rows,other,index,params);
 else finals(box,other,rows,params,index);
}
window.CadArchive={view,milestones,profile};
})();
