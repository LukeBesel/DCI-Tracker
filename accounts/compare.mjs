// Only compare complete same-show, same-class scores with reconcilable totals.
export function breakdown(rows,left,right){
  if(!left||!right||left===right)return [];
  const shows=new Map();
  for(const r of rows){
    if(![left,right].includes(r[3]))continue;
    if(![6,10,14,16].every(i=>Number.isFinite(r[i]))||!Number.isFinite(r[15]??0))continue;
    if(Math.abs(r[6]+r[10]+r[14]-(r[15]||0)-r[16])>.011)continue;
    const id=JSON.stringify(r.slice(0,3));
    if(!shows.has(id))shows.set(id,new Map());
    shows.get(id).set(r[3],r);
  }
  const out=[];
  for(const pair of shows.values()){
    const a=pair.get(left),b=pair.get(right);
    if(!a||!b)continue;
    const diff=i=>Number(((a[i]??0)-(b[i]??0)).toFixed(3));
    out.push({date:a[0],name:a[1],division:a[2],left:a[16],right:b[16],gap:diff(16),
      parts:[["General Effect",diff(6)],["Visual",diff(10)],["Music",diff(14)],["Penalties",-diff(15)]]});
  }
  return out.sort((a,b)=>b.date.localeCompare(a.date));
}
