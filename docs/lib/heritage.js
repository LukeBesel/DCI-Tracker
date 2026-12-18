// Link directly to each institution’s own induction records.
(()=>{
const dci="https://www.dci.org/dci-hall-of-fame-members/";
const boston="https://bostoncrusaders.org/hall-of-fame/";
const scv="https://www.scvanguard.org/hall-of-fame/";
const museum="https://mpamdcx.org/index.cfm?";
const wgi="https://www.wgi.org/about/hof/";
const mfa="https://education.musicforall.org/past-hall-of-fame-inductees/";
const films=museum+"roomid=802&view=people&option=halloffame";
const link=(url,label)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
const halls=[
 ["World Drum Corps","Founded in 1976. Honors individuals and corps.",museum+"view=wdchof"],
 ["DCI","Jump to the official class directory.",dci],
 ["Boston Crusaders","Local honorees and historic ensembles.",boston],
 ["Vanguard","Meet the people behind Vanguard.",scv],
 ["Carolina Crown","Browse the induction classes.","https://www.carolinacrown.org/hall-of-fame"],
 ["Buglers","Performance, teaching and the art of bugling.",museum+"view=bughof"],
 ["Massachusetts","Regional drum corps and music education.",museum+"view=madchof"],
 ["New Jersey","From performers to photographers and volunteers.",museum+"view=njdchof"],
 ["WGI","Browse year-by-year biographies.",wgi],
 ["Music for All","Meet the people behind scholastic music programs.",mfa]
];
function nav(section){
 return '<nav class="heritageLinks" aria-label="History sections">'+
 [["history","Timeline"],["history/corps","Corps"],["history/finals","Champions"],["uniforms","Uniforms"],["honors","Halls of Fame"],["history/media","Media"]].map(([id,name])=>
 `<a href="#/${id}" ${section===id?'aria-current="page"':""}>${name}</a>`).join("")+'</nav>';
}
function timeline(){
 return `<section class="card"><h2>History by decade</h2><p>Step inside the MPAM + DCX galleries</p>
 <div class="decadeLinks">${Array.from({length:11},(_,i)=>link(museum+"roomid="+(1301+i)+"&view=decade&option="+(1920+i*10),(1920+i*10)+"s")).join("")}</div>
 <div class="heritageMore">${link(museum+"roomid=100&view=rooms","Corps directory")} ${link(museum+"roomid=700&view=rooms","Photos")} ${link(museum+"roomid=200&view=rooms","Results")}</div></section>`;
}
function honors(app,query){
 app.innerHTML=`<section class="archive"><h1 class="page">Halls of Fame</h1>${nav("honors")}
 <div class="heritageMore">${link("https://www.wdchof.org/who-we-are/","World Drum Corps Hall of Fame")} ${link(films,"Induction films · Gail Langan Collection")}</div>
 <div class="threadFilters"><input type="search" aria-label="Find a hall" placeholder="Find a hall or organization"></div>
 <div class="mediaGrid honorList"></div></section>`;
 const q=app.querySelector("input"),grid=app.querySelector(".honorList");
 const term=new URLSearchParams(query).get("q")||"";
 if(halls.some(([name])=>name.toLowerCase().includes(term.toLowerCase())))q.value=term;
 function draw(){
  grid.innerHTML=halls.filter(([name])=>name.toLowerCase().includes(q.value.trim().toLowerCase())).map(([name,desc,url])=>
   `<article class="card">${link(url,"<strong>"+name+"</strong>")}<p>${desc}</p></article>`).join("")||"<p>No matching halls. Try DCI or WGI.</p>";
 }
 q.oninput=draw;draw();
}
window.CadHeritage={nav,timeline,honors};
})();
