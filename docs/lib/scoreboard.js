window.CadBoard = (() => {
  const esc = s => window.CCViz.esc(String(s));
  const key = "cad-board-stars";
  const stars = new Set(JSON.parse(localStorage.getItem(key)||"[]"));
  const art = {
    "Color Guard":'<path d="M7 35 17 5m-1 3c7-4 11 8 21 3l-5 15c-8 4-13-8-21-3" />',
    Percussion:'<ellipse cx="20" cy="18" rx="15" ry="5"/><path d="M5 18v12q15 10 30 0V18M7 5l15 12M34 4 18 17M9 21l5 12 6-10 6 10 5-12"/>',
    Winds:'<path d="M4 15h19l12-7v22l-12-8H9a5 5 0 0 0 0 10h12v-7M10 11v13m5-13v13m5-13v13"/>',
    BOA:'<path d="M9 28V10l23-5v20M9 15l23-5"/><ellipse cx="5" cy="30" rx="4" ry="3"/><ellipse cx="28" cy="26" rx="4" ry="3"/>'
  };
  function icon(name,division,ranked=false){
    const url=CadMarks.url(name,division==="BOA"?"BOA":division==="Color Guard"?"WGI":"");
    if(ranked&&!url)return "";
    const hue=Array.from(name).reduce((n,c)=>n*31+c.charCodeAt(0)>>>0,0)%360;
    return '<span class="teamIcon" aria-hidden="true" style="--h:'+hue+'">'+
      '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6">'+
      (art[division]||art.BOA)+'</svg>'+(url?'<img loading="lazy" src="'+esc(url)+'" alt="" onerror="this.remove()">':'')+'</span>';
  }
  function star(name,division){
    const id=division+":"+name;
    return '<button type="button" class="fanStar" data-star="'+esc(id)+'" aria-label="Follow '+esc(name)+'" aria-pressed="'+stars.has(id)+'">'+(stars.has(id)?"★":"☆")+'</button>';
  }
  document.addEventListener("click",e=>{
    const button=e.target.closest("[data-star]");
    if(!button)return;
    const id=button.dataset.star;
    if(stars.has(id))stars.delete(id);else stars.add(id);
    localStorage.setItem(key,JSON.stringify([...stars]));
    document.querySelectorAll("[data-star]").forEach(b=>{
      if(b.dataset.star!==id)return;
      b.setAttribute("aria-pressed",stars.has(id));b.textContent=stars.has(id)?"★":"☆";
    });
    window.dispatchEvent(new Event("boardstars"));
  });
  function date(iso){
    if(!iso)return "Date pending";
    return new Date(iso+"T12:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
  }
  function podium(rows,division,label,link){
    if(!rows.length)return "";
    const lead=rows[0].score;
    return '<div class="podium" aria-label="Top scores">'+rows.slice(0,3).map((r,i)=>{
      const rank=rows.findIndex(x=>x.score===r.score)+1;
      const tag=link?"a":"div";
      return '<'+tag+' class="winner" '+(link?'href="'+esc(link(r))+'"':'')+'>'+
        '<div class="resultTag"><b>#'+rank+'</b> '+esc(label)+'</div>'+
        '<div class="teamLine">'+icon(r.corps,division,true)+'<strong>'+esc(r.corps)+'</strong></div>'+
        '<div class="heroScore">'+r.score.toFixed(3)+'<small>'+(lead===r.score?(rows[1]?.score===lead?"Tied lead":"Leader"):(lead-r.score).toFixed(3)+" back")+'</small></div>'+
        '<time>'+esc(date(r.date))+'</time><div class="podiumEvent">'+esc(r.event||"")+'</div></'+tag+'>';
    }).join("")+'</div>';
  }
  function trend(values){
    if(values.length<2)return "";
    const min=Math.min(...values),range=Math.max(...values)-min||1;
    const pts=values.map((v,i)=>[2+i*72/(values.length-1),24-20*(v-min)/range]);
    const [x,y]=pts.at(-1);
    return '<svg class="scoreTrace" role="img" aria-label="Scores in order '+values.join(", ")+'" viewBox="0 0 78 28"><polyline fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" points="'+pts.map(pt=>pt.join(",")).join(" ")+'"/><circle cx="'+x+'" cy="'+y+'" r="3" fill="currentColor"/></svg>';
  }
  function badge(rank){
    return '<span class="placeBadge" data-place="'+rank+'">'+rank+'</span>';
  }
  function selectable(years){
    const now=new Date(),year=now.getFullYear();
    return [...new Set([...years,year,...(now.getMonth()===11?[year+1]:[])])].sort((a,b)=>b-a);
  }
  function opening(year,count,prev,href){
    if(!count)return '<div class="seasonNote"><strong>You beat the judges here!</strong> We’re waiting for the first '+year+' scores too.'+
      (prev?' <a href="'+esc(href)+'">See '+prev+' results →</a>':'')+'</div>';
    return count<=10?'<div class="seasonNote">The season’s just getting started! More scores to come.</div>':"";
  }
  return {badge,selectable,opening,date,podium,star,icon,trend,follows:(name,division)=>stars.has(division+":"+name)};
})();
