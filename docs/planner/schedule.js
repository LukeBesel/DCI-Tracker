// Merge announced appearances with results. A posted result supersedes its
// matching announcement. No inferred lineups or current-location tracking.
(function(root){
  function appearances(year,results,announced,lookup) {
    const seen=new Set(),rows=[];
    function add(event,name,scheduled,time,entry,division){
      if(!name || !event.date?.startsWith(year+"-") || !Number.isFinite(Date.parse(event.date))) return;
      const key=[event.date,event.location,name].join("|");
      if(seen.has(key))return;
      seen.add(key);
      rows.push({score:Number.isFinite(entry?.score)?entry.score:null,place:entry?.place,division,date:event.date,location:event.location,name,xy:event.coordinates||lookup(event.location),show:event.name,venue:event.venue,url:event.url,
        scheduled,note:[scheduled?"Scheduled":"Result posted",event.name,time].filter(Boolean).join(" · ")});
    }
    for(const event of results) for(const cls of event.classes||[])
      for(const entry of cls.results||[]) add(event,entry.corps,false,null,entry,cls.class);
    for(const event of announced) {
      if(!event.lineup?.length && event.date?.startsWith(year+"-"))
        rows.push({date:event.date,location:event.location,name:"Lineup pending",unassigned:true,
          show:event.name,note:event.name,venue:event.venue,url:event.url,xy:event.coordinates||lookup(event.location),scheduled:true});
      for(const name of event.lineup||[]) {
        if(/event concludes|gates open|anthem|intermission|awards|show concludes|scores announced/i.test(name))continue;
        const slot=event.schedule?.find(pair=>pair[1]===name);
        add(event,name,true,slot?.[0]);
      }
    }
    return rows.sort((a,b)=>a.date.localeCompare(b.date));
  }
  root.appearances=appearances;
})(typeof module==="object"?module.exports:window);
